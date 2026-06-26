/**
 * js/api.js — Frontend API Layer
 * ════════════════════════════════════════════════════════════════
 * Every function makes a real fetch() call to the Express backend
 * (backend/server.js) which talks to MySQL via connection.js.
 *
 * HOW IT WORKS:
 *   Browser → fetch('/api/...') → Express → MySQL → response → UI
 *
 * BASE_URL:
 *   Served by Express (npm start):  '' (same origin, e.g. localhost:3000)
 *   Opened as a file (file://):     'http://localhost:3000' (fallback)
 * ════════════════════════════════════════════════════════════════
 */

const BASE_URL = window.location.protocol === 'file:'
  ? 'http://localhost:4000'
  : '';

/* ── Shared fetch wrapper ── */
async function apiFetch(path, options = {}) {
  const res = await fetch(BASE_URL + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}


/* ════════════════════════════════════════════
   RESTAURANTS  ←→  backend/routes/restaurants.js
════════════════════════════════════════════ */

/* Maps known seed IDs to emojis; new restaurants get a random one */
const EMOJI_MAP   = { 101:'🍚', 102:'🌶️', 103:'🥪', 104:'☕' };
const EMOJI_POOL  = ['🍔','🍕','🍣','🌮','🍜','🥗','🍛','🧆','🍖','🥪','🌯','🍱'];

async function apiGetRestaurants() {
  const rows = await apiFetch('/api/restaurants');
  return rows.map(r => ({
    ...r,
    emoji: EMOJI_MAP[r.Restaurant_ID] ?? EMOJI_POOL[r.Restaurant_ID % EMOJI_POOL.length],
  }));
}

async function apiAddRestaurant(name, address) {
  if (!name || !address) throw new Error('Name and address are required.');
  return apiFetch('/api/restaurants', {
    method: 'POST',
    body: { Restaurant_Name: name, Restaurant_Address: address },
  });
}

async function apiDeleteRestaurant(id) {
  return apiFetch(`/api/restaurants/${id}`, { method: 'DELETE' });
}


/* ════════════════════════════════════════════
   MENU ITEMS  ←→  backend/routes/menu.js
════════════════════════════════════════════ */

async function apiGetAllItems() {
  return apiFetch('/api/items');
}

async function apiGetItemsByRestaurant(restaurantId) {
  return apiFetch(`/api/items?restaurantId=${restaurantId}`);
}

async function apiAddMenuItem(name, price, restaurantId) {
  if (!name)         throw new Error('Item name is required.');
  if (price <= 0)    throw new Error('Price must be greater than 0.');
  if (!restaurantId) throw new Error('Restaurant is required.');
  return apiFetch('/api/items', {
    method: 'POST',
    body: { Item_Name: name, Price: price, Restaurant_ID: restaurantId },
  });
}

async function apiDeleteMenuItem(id) {
  return apiFetch(`/api/items/${id}`, { method: 'DELETE' });
}


/* ════════════════════════════════════════════
   CUSTOMERS  ←→  backend/routes/customers.js
════════════════════════════════════════════ */

async function apiGetCustomers() {
  return apiFetch('/api/customers');
}

/* Upsert: creates customer or returns existing one matched by phone */
async function apiUpsertCustomer(name, phone, address) {
  if (!name)    throw new Error('Name is required.');
  if (!phone)   throw new Error('Phone is required.');
  if (!/^\d{7,15}$/.test(phone)) throw new Error('Phone must be 7–15 digits.');
  if (!address) throw new Error('Address is required.');
  return apiFetch('/api/customers', {
    method: 'POST',
    body: {
      Customer_Name:         name,
      Customer_Phone_Number: phone,
      Customer_Address:      address,
    },
  });
}


/* ════════════════════════════════════════════
   DELIVERY PERSONS  ←→  backend/routes/delivery.js
════════════════════════════════════════════ */

async function apiGetDeliveryPersons() {
  return apiFetch('/api/delivery');
}

async function apiAddDeliveryPerson(name, phone) {
  if (!name)  throw new Error('Name is required.');
  if (!phone) throw new Error('Phone is required.');
  return apiFetch('/api/delivery', {
    method: 'POST',
    body: { DP_Name: name, DP_Phone_Number: phone },
  });
}

async function apiDeleteDeliveryPerson(id) {
  return apiFetch(`/api/delivery/${id}`, { method: 'DELETE' });
}


/* ════════════════════════════════════════════
   ORDERS  ←→  backend/routes/orders.js
════════════════════════════════════════════ */

async function apiGetOrders() {
  return apiFetch('/api/orders');
}

async function apiGetOrdersByCustomer(customerId) {
  return apiFetch(`/api/orders?customerId=${customerId}`);
}

/**
 * Full place-order flow:
 *  1. POST /api/customers  → upsert customer, get Customer_ID
 *  2. POST /api/orders     → insert Order + Order_Detail rows in MySQL
 */
async function apiPlaceOrder(name, phone, address, restaurantId, cart) {
  /* 1. Ensure customer exists */
  const customer = await apiUpsertCustomer(name, phone, address);

  /* 2. Build items array for the order */
  const cartEntries = Object.entries(cart);
  if (!cartEntries.length) throw new Error('Cart is empty.');

  const items = cartEntries.map(([itemId, qty]) => ({
    Item_ID:  parseInt(itemId),
    Quantity: qty,
  }));

  /* 3. Place the order — backend calculates Total_Amount from DB prices */
  const order = await apiFetch('/api/orders', {
    method: 'POST',
    body: {
      Customer_ID:   customer.Customer_ID,
      Restaurant_ID: restaurantId,
      items,
    },
  });

  return { order, customer, totalAmount: order.Total_Amount };
}

async function apiAssignDeliveryPerson(orderId, dpId) {
  return apiFetch(`/api/orders/${orderId}/assign`, {
    method: 'PATCH',
    body: { DP_ID: dpId || null },
  });
}


/* ════════════════════════════════════════════
   STATS  ←→  GET /api/stats
════════════════════════════════════════════ */

async function apiGetStats() {
  return apiFetch('/api/stats');
}
