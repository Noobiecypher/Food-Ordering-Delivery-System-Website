/**
 * backend/routes/customers.js
 * ════════════════════════════════════════════════════════════════
 * Express router for /api/customers
 *
 * GET    /api/customers                       — list all customers (admin)
 * GET    /api/customers/lookup?phone=:phone   — find by phone number
 * POST   /api/customers                       — create or return existing
 * ════════════════════════════════════════════════════════════════
 */

'use strict';

const express = require('express');
const router  = express.Router();
const { query, execute } = require('../db/connection');

/* ── GET /api/customers ── */
router.get('/', async (req, res) => {
  try {
    const rows = await query('SELECT * FROM customer ORDER BY Customer_ID');
    res.json(rows);
  } catch (err) {
    console.error('[customers] GET /', err);
    res.status(500).json({ error: 'Failed to fetch customers.' });
  }
});

/* ── GET /api/customers/lookup?phone=:phone ── */
router.get('/lookup', async (req, res) => {
  const { phone } = req.query;
  if (!phone) return res.status(400).json({ error: 'Phone is required.' });

  try {
    const rows = await query(
      'SELECT * FROM customer WHERE Customer_Phone_Number = ?',
      [phone]
    );
    if (!rows.length) return res.status(404).json({ error: 'Customer not found.' });
    res.json(rows[0]);
  } catch (err) {
    console.error('[customers] GET /lookup', err);
    res.status(500).json({ error: 'Lookup failed.' });
  }
});

/* ── POST /api/customers  (upsert by phone) ── */
router.post('/', async (req, res) => {
  const { Customer_Name, Customer_Phone_Number, Customer_Address } = req.body;

  if (!Customer_Name?.trim())         return res.status(400).json({ error: 'Name is required.' });
  if (!Customer_Phone_Number?.trim()) return res.status(400).json({ error: 'Phone is required.' });
  if (!/^\d{7,15}$/.test(Customer_Phone_Number))
                                       return res.status(400).json({ error: 'Phone must be 7–15 digits.' });
  if (!Customer_Address?.trim())      return res.status(400).json({ error: 'Address is required.' });

  try {
    /* Check if customer already exists */
    const existing = await query(
      'SELECT * FROM customer WHERE Customer_Phone_Number = ?',
      [Customer_Phone_Number.trim()]
    );
    if (existing.length) return res.json(existing[0]);

    /* Create new customer */
    const result = await execute(
      'INSERT INTO customer (Customer_Name, Customer_Phone_Number, Customer_Address) VALUES (?, ?, ?)',
      [Customer_Name.trim(), Customer_Phone_Number.trim(), Customer_Address.trim()]
    );
    const [newRow] = await query('SELECT * FROM customer WHERE Customer_ID = ?', [result.insertId]);
    res.status(201).json(newRow);
  } catch (err) {
    console.error('[customers] POST /', err);
    if (err.code === 'ER_DUP_ENTRY') {
      const [row] = await query(
        'SELECT * FROM customer WHERE Customer_Phone_Number = ?',
        [Customer_Phone_Number.trim()]
      );
      return res.json(row);
    }
    res.status(500).json({ error: 'Failed to create customer.' });
  }
});

module.exports = router;