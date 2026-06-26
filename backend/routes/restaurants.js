/**
 * backend/routes/restaurants.js
 * ════════════════════════════════════════════════════════════════
 * Express router for /api/restaurants
 *
 * GET    /api/restaurants          — list all restaurants
 * POST   /api/restaurants          — add a restaurant
 * DELETE /api/restaurants/:id      — delete restaurant + cascade items
 * ════════════════════════════════════════════════════════════════
 */

'use strict';

const express = require('express');
const router  = express.Router();
const { query, execute } = require('../db/connection');

/* ── GET /api/restaurants ── */
router.get('/', async (req, res) => {
  try {
    const rows = await query('SELECT * FROM restaurant ORDER BY Restaurant_ID');
    res.json(rows);
  } catch (err) {
    console.error('[restaurants] GET /', err);
    res.status(500).json({ error: 'Failed to fetch restaurants.' });
  }
});

/* ── POST /api/restaurants ── */
router.post('/', async (req, res) => {
  const { Restaurant_Name, Restaurant_Address } = req.body;

  if (!Restaurant_Name?.trim() || !Restaurant_Address?.trim()) {
    return res.status(400).json({ error: 'Name and address are required.' });
  }

  try {
    const result = await execute(
      'INSERT INTO restaurant (Restaurant_Name, Restaurant_Address) VALUES (?, ?)',
      [Restaurant_Name.trim(), Restaurant_Address.trim()]
    );
    const [newRow] = await query('SELECT * FROM restaurant WHERE Restaurant_ID = ?', [result.insertId]);
    res.status(201).json(newRow);
  } catch (err) {
    console.error('[restaurants] POST /', err);
    res.status(500).json({ error: 'Failed to add restaurant.' });
  }
});

/* ── DELETE /api/restaurants/:id ── */
router.delete('/:id', async (req, res) => {
  const id = parseInt(req.params.id);

  try {
    /* ON DELETE CASCADE on food_item handles item cleanup automatically */
    const result = await execute('DELETE FROM restaurant WHERE Restaurant_ID = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    res.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('[restaurants] DELETE /:id', err);
    res.status(500).json({ error: 'Failed to delete restaurant.' });
  }
});

module.exports = router;