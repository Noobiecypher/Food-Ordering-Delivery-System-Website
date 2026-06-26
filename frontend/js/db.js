/**
 * js/db.js — Database Layer (DEPRECATED for production)
 * ════════════════════════════════════════════════════════════════
 * This file previously powered the app using localStorage when
 * no backend was connected.
 *
 * NOW THAT THE EXPRESS + MYSQL BACKEND IS RUNNING:
 *   All data operations go through js/api.js → fetch() → Express
 *   → MySQL.  This file is no longer the data source.
 *
 * dbSeed() is kept as an empty no-op so app.js doesn't break,
 * but it does nothing — seed data lives in backend/db/seed.sql.
 *
 * To re-seed MySQL:
 *   mysql -u root -p < backend/db/seed.sql
 * ════════════════════════════════════════════════════════════════
 */

function dbSeed() {
  /* No-op: data is seeded into MySQL via backend/db/seed.sql */
  console.log('[db.js] Using MySQL backend — localStorage not in use.');
}
