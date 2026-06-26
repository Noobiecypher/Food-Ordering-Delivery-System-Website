/**
 * backend/server.js
 * ════════════════════════════════════════════════════════════════
 * GRVR — Express.js Backend Server
 */

'use strict';

require('dotenv').config({ path: __dirname + '/.env' });
const express = require('express');
const cors    = require('cors');
const path    = require('path');

/* ── Route modules ── */
const restaurantsRouter = require('./routes/restaurants');
const menuRouter        = require('./routes/menu');
const customersRouter   = require('./routes/customers');
const deliveryRouter    = require('./routes/delivery');
const ordersRouter      = require('./routes/orders');
const { query }         = require('./db/connection');

const app  = express();
const PORT = process.env.PORT || 4000;

/* ════════════════════════════════════════════
   MIDDLEWARE
════════════════════════════════════════════ */
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/* Serve static frontend files */
app.use(express.static(path.join(__dirname, '..', 'frontend')));


/* ════════════════════════════════════════════
   AUTH ROUTE  — POST /api/auth/login
════════════════════════════════════════════ */
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const ADMIN_USER = process.env.ADMIN_USERNAME || 'admin';
  const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'admin123';

  if (username === ADMIN_USER && password === ADMIN_PASS) {
    return res.json({ success: true, role: 'admin' });
  }
  res.status(401).json({ error: 'Invalid credentials.' });
});


/* ════════════════════════════════════════════
   STATS ROUTE  — GET /api/stats
════════════════════════════════════════════ */
app.get('/api/stats', async (req, res) => {
  try {
    const [orderRows, restRows, custRows, dpRows, pendingRows, itemRows] = await Promise.all([
      query('SELECT COUNT(*) AS cnt, COALESCE(SUM(Total_Amount),0) AS rev FROM orders'),
      query('SELECT COUNT(*) AS cnt FROM restaurant'),
      query('SELECT COUNT(*) AS cnt FROM customer'),
      query('SELECT COUNT(*) AS cnt FROM delivery_person'),
      query('SELECT COUNT(*) AS cnt FROM orders WHERE DP_ID IS NULL'),
      query('SELECT COUNT(*) AS cnt FROM food_item'),
    ]);

    res.json({
      totalOrders:      orderRows[0].cnt,
      totalRevenue:     parseFloat(orderRows[0].rev),
      totalRestaurants: restRows[0].cnt,
      totalCustomers:   custRows[0].cnt,
      totalRiders:      dpRows[0].cnt,
      pendingOrders:    pendingRows[0].cnt,
      totalItems:       itemRows[0].cnt,
    });
  } catch (err) {
    console.error('[stats] GET /api/stats', err);
    res.status(500).json({ error: 'Failed to fetch stats.' });
  }
});


/* ════════════════════════════════════════════
   API ROUTERS
════════════════════════════════════════════ */
app.use('/api/restaurants', restaurantsRouter);
app.use('/api/items',       menuRouter);
app.use('/api/customers',   customersRouter);
app.use('/api/delivery',    deliveryRouter);
app.use('/api/orders',      ordersRouter);


/* ════════════════════════════════════════════
   CATCH-ALL — serve index.html for SPA
════════════════════════════════════════════ */
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});


/* ════════════════════════════════════════════
   404 & ERROR HANDLERS
════════════════════════════════════════════ */
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

app.use((err, req, res, next) => {
  console.error('[server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});


/* ════════════════════════════════════════════
   START
════════════════════════════════════════════ */
app.listen(PORT, () => {
  console.log(`[server] GRVR backend running at http://localhost:${PORT}`);
});

module.exports = app;