/**
 * backend/routes/menu.js
 * ════════════════════════════════════════════════════════════════
 * Express router for /api/items  (food_item table)
 *
 * GET    /api/items                       — all items
 * GET    /api/items?restaurantId=:id      — items for one restaurant
 * POST   /api/items                       — add an item
 * DELETE /api/items/:id                   — remove an item
 * ════════════════════════════════════════════════════════════════
 */

'use strict';

const express = require('express');
const router  = express.Router();
const { query, execute } = require('../db/connection');

/* ── GET /api/items ── */
router.get('/', async (req, res) => {
  try {
    const { restaurantId } = req.query;

    let sql    = 'SELECT * FROM food_item';
    let params = [];

    if (restaurantId) {
      sql    += ' WHERE Restaurant_ID = ?';
      params  = [parseInt(restaurantId)];
    }

    sql += ' ORDER BY Item_ID';
    const rows = await query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('[menu] GET /', err);
    res.status(500).json({ error: 'Failed to fetch menu items.' });
  }
});

/* ── POST /api/items ── */
router.post('/', async (req, res) => {
  const { Item_Name, Price, Restaurant_ID } = req.body;

  if (!Item_Name?.trim())               return res.status(400).json({ error: 'Item name is required.' });
  if (!Price || parseFloat(Price) <= 0) return res.status(400).json({ error: 'Price must be > 0.' });
  if (!Restaurant_ID)                   return res.status(400).json({ error: 'Restaurant ID is required.' });

  try {
    const result = await execute(
      'INSERT INTO food_item (Item_Name, Price, Restaurant_ID) VALUES (?, ?, ?)',
      [Item_Name.trim(), parseFloat(Price), parseInt(Restaurant_ID)]
    );
    const [newRow] = await query('SELECT * FROM food_item WHERE Item_ID = ?', [result.insertId]);
    res.status(201).json(newRow);
  } catch (err) {
    console.error('[menu] POST /', err);
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ error: 'Restaurant not found.' });
    }
    res.status(500).json({ error: 'Failed to add item.' });
  }
});

/* ── DELETE /api/items/:id ── */
router.delete('/:id', async (req, res) => {
  const id = parseInt(req.params.id);

  try {
    const result = await execute('DELETE FROM food_item WHERE Item_ID = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Item not found.' });
    }
    res.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('[menu] DELETE /:id', err);
    res.status(500).json({ error: 'Failed to delete item.' });
  }
});

module.exports = router;