/**
 * backend/db/connection.js
 * ════════════════════════════════════════════════════════════════
 * MySQL2 connection pool for the GRVR application.
 * Uses the schema defined in DBMS.sql.
 *
 * Install dependencies:
 *   npm install mysql2 dotenv
 *
 * Create a .env file in backend/ with:
 *   DB_HOST=localhost
 *   DB_PORT=3306
 *   DB_USER=root
 *   DB_PASSWORD=your_password
 *   DB_NAME=DBMS_Project
 * ════════════════════════════════════════════════════════════════
 */

'use strict';

require('dotenv').config({ path: __dirname + '/../.env' });
const mysql = require('mysql2/promise');

/* ── Connection Pool ── */
const pool = mysql.createPool({
  host:               process.env.DB_HOST     || 'localhost',
  port:               parseInt(process.env.DB_PORT || '3306'),
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME     || 'DBMS_Project',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  timezone:           '+00:00',
});

/* ── Health-check on startup ── */
(async () => {
  try {
    const conn = await pool.getConnection();
    console.log('[DB] Connected to MySQL — database:', process.env.DB_NAME || 'DBMS_Project');
    conn.release();
  } catch (err) {
    console.error('[DB] Connection failed:', err.message);
    process.exit(1);
  }
})();

/**
 * Execute a parameterised query and return rows.
 * @param  {string} sql
 * @param  {any[]}  params
 * @returns {Promise<any[]>}
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Execute a write query (INSERT / UPDATE / DELETE)
 * and return the ResultSetHeader.
 * @param  {string} sql
 * @param  {any[]}  params
 * @returns {Promise<import('mysql2').ResultSetHeader>}
 */
async function execute(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

module.exports = { pool, query, execute };
