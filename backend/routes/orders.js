/**
 * backend/routes/orders.js
 * ════════════════════════════════════════════════════════════════
 * Express router for /api/orders
 *
 * GET    /api/orders                          — all orders (admin)
 * GET    /api/orders?customerId=:id           — orders for a customer
 * POST   /api/orders                          — place a new order
 * PATCH  /api/orders/:id/assign               — assign delivery person
 * ════════════════════════════════════════════════════════════════
 */

'use strict';

const express = require('express');
const router  = express.Router();
const { query, execute, pool } = require('../db/connection');

/* ── GET /api/orders ── */
router.get('/', async (req, res) => {
  try {
    const { customerId } = req.query;

    /* Base query — join order_details so items come back with each order */
    let sql = `
      SELECT
        o.Order_ID, o.Order_Date, o.Total_Amount,
        o.Customer_ID, o.Restaurant_ID, o.DP_ID,
        od.Item_ID, od.Quantity
      FROM orders o
      LEFT JOIN order_details od ON od.Order_ID = o.Order_ID
    `;
    const params = [];

    if (customerId) {
      sql += ' WHERE o.Customer_ID = ?';
      params.push(parseInt(customerId));
    }

    sql += ' ORDER BY o.Order_ID DESC';

    const rows = await query(sql, params);

    /* Group order_details rows back into items[] on each order */
    const ordersMap = new Map();
    for (const row of rows) {
      if (!ordersMap.has(row.Order_ID)) {
        ordersMap.set(row.Order_ID, {
          Order_ID:      row.Order_ID,
          Order_Date:    row.Order_Date,
          Total_Amount:  parseFloat(row.Total_Amount),
          Customer_ID:   row.Customer_ID,
          Restaurant_ID: row.Restaurant_ID,
          DP_ID:         row.DP_ID,
          items:         [],
        });
      }
      if (row.Item_ID) {
        ordersMap.get(row.Order_ID).items.push({
          Item_ID:  row.Item_ID,
          Quantity: row.Quantity,
        });
      }
    }

    res.json([...ordersMap.values()]);
  } catch (err) {
    console.error('[orders] GET /', err);
    res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

/* ── POST /api/orders ── */
router.post('/', async (req, res) => {
  const { Customer_ID, Restaurant_ID, items } = req.body;

  if (!Customer_ID)   return res.status(400).json({ error: 'Customer_ID is required.' });
  if (!Restaurant_ID) return res.status(400).json({ error: 'Restaurant_ID is required.' });
  if (!items?.length) return res.status(400).json({ error: 'Order must contain at least one item.' });

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    /* Fetch item prices to compute Total_Amount */
    const itemIds      = items.map(i => i.Item_ID);
    const placeholders = itemIds.map(() => '?').join(',');
    const [itemRows]   = await conn.execute(
      `SELECT Item_ID, Price FROM food_item WHERE Item_ID IN (${placeholders})`,
      itemIds
    );
    const priceMap = Object.fromEntries(itemRows.map(r => [r.Item_ID, parseFloat(r.Price)]));

    let totalAmount = 0;
    for (const { Item_ID, Quantity } of items) {
      if (!priceMap[Item_ID]) {
        await conn.rollback();
        return res.status(400).json({ error: `Item #${Item_ID} not found.` });
      }
      totalAmount += priceMap[Item_ID] * Quantity;
    }
    totalAmount = parseFloat(totalAmount.toFixed(2));

    /* INSERT INTO orders */
    const [orderResult] = await conn.execute(
      'INSERT INTO orders (Total_Amount, Customer_ID, Restaurant_ID) VALUES (?, ?, ?)',
      [totalAmount, Customer_ID, Restaurant_ID]
    );
    const orderId = orderResult.insertId;

    /* INSERT INTO order_details */
    for (const { Item_ID, Quantity } of items) {
      await conn.execute(
        'INSERT INTO order_details (Order_ID, Item_ID, Quantity) VALUES (?, ?, ?)',
        [orderId, Item_ID, Quantity]
      );
    }

    await conn.commit();

    res.status(201).json({ Order_ID: orderId, Total_Amount: totalAmount });
  } catch (err) {
    await conn.rollback();
    console.error('[orders] POST /', err);
    res.status(500).json({ error: 'Failed to place order.' });
  } finally {
    conn.release();
  }
});

/* ── PATCH /api/orders/:id/assign ── */
router.patch('/:id/assign', async (req, res) => {
  const orderId = parseInt(req.params.id);
  const dpId    = req.body.DP_ID ? parseInt(req.body.DP_ID) : null;

  try {
    const result = await execute(
      'UPDATE orders SET DP_ID = ? WHERE Order_ID = ?',
      [dpId, orderId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    res.json({ success: true, Order_ID: orderId, DP_ID: dpId });
  } catch (err) {
    console.error('[orders] PATCH /:id/assign', err);
    res.status(500).json({ error: 'Failed to assign delivery person.' });
  }
});

module.exports = router;