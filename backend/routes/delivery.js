/**
 * backend/routes/delivery.js
 * ════════════════════════════════════════════════════════════════
 * Express router for /api/delivery  (delivery_person table)
 *
 * GET    /api/delivery        — list all delivery persons
 * POST   /api/delivery        — add a delivery person
 * DELETE /api/delivery/:id    — remove a delivery person
 * ════════════════════════════════════════════════════════════════
 */

'use strict';

const express = require('express');
const router  = express.Router();
const { query, execute } = require('../db/connection');

/* ── GET /api/delivery ── */
router.get('/', async (req, res) => {
  try {
    const rows = await query('SELECT * FROM delivery_person ORDER BY DP_ID');
    res.json(rows);
  } catch (err) {
    console.error('[delivery] GET /', err);
    res.status(500).json({ error: 'Failed to fetch delivery persons.' });
  }
});

/* ── POST /api/delivery ── */
router.post('/', async (req, res) => {
  const { DP_Name, DP_Phone_Number } = req.body;

  if (!DP_Name?.trim())         return res.status(400).json({ error: 'Name is required.' });
  if (!DP_Phone_Number?.trim()) return res.status(400).json({ error: 'Phone is required.' });

  try {
    const result = await execute(
      'INSERT INTO delivery_person (DP_Name, DP_Phone_Number) VALUES (?, ?)',
      [DP_Name.trim(), DP_Phone_Number.trim()]
    );
    const [newRow] = await query('SELECT * FROM delivery_person WHERE DP_ID = ?', [result.insertId]);
    res.status(201).json(newRow);
  } catch (err) {
    console.error('[delivery] POST /', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'A delivery person with this phone already exists.' });
    }
    res.status(500).json({ error: 'Failed to add delivery person.' });
  }
});

/* ── DELETE /api/delivery/:id ── */
router.delete('/:id', async (req, res) => {
  const id = parseInt(req.params.id);

  try {
    /*
     * ON DELETE SET NULL in the orders FK means removing a delivery person
     * will not delete orders — it just sets orders.DP_ID to NULL.
     */
    const result = await execute('DELETE FROM delivery_person WHERE DP_ID = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Delivery person not found.' });
    }
    res.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('[delivery] DELETE /:id', err);
    res.status(500).json({ error: 'Failed to remove delivery person.' });
  }
});

module.exports = router;