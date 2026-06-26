/**
 * app.js — Main Application Controller
 * ════════════════════════════════════════════════════════════════
 * Handles:
 *  - Page routing (SPA-style)
 *  - Auth (admin login / logout)
 *  - UI rendering for all pages
 *  - Event handling
 *
 * Depends on:  db.js (loaded first),  api.js (loaded second)
 * ════════════════════════════════════════════════════════════════
 */

/* ── App State ── */
let isAdmin         = false;
let currentRestId   = null;
let cart            = {};   /* { [Item_ID]: quantity } */

/* ── Bootstrap ── */
document.addEventListener('DOMContentLoaded', () => {
  dbSeed();               /* seed localStorage if first visit */
  renderRestaurants();
  updateHeroStats();
});


/* ════════════════════════════════════════════
   PAGE ROUTING
════════════════════════════════════════════ */

function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');

  if (name === 'home')        { renderRestaurants(); updateHeroStats(); }
  if (name === 'admin')       renderAdmin();
  if (name === 'orders-user') renderUserOrders();
}


/* ════════════════════════════════════════════
   TOAST NOTIFICATIONS
════════════════════════════════════════════ */

function showToast(message, type = 'gold') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className   = `toast ${type} show`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 3000);
}


/* ════════════════════════════════════════════
   AUTH — ADMIN LOGIN / LOGOUT
════════════════════════════════════════════ */

function openLogin()  { document.getElementById('loginOverlay').classList.add('open'); }
function closeLogin() { document.getElementById('loginOverlay').classList.remove('open'); }

async function doLogin() {
  const username = document.getElementById('loginUser').value.trim();
  const password = document.getElementById('loginPass').value.trim();

  if (!username || !password) {
    showToast('Enter username and password', 'red');
    return;
  }

  try {
    await apiFetch('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });

    isAdmin = true;
    closeLogin();
    document.getElementById('adminLoginBtn').style.display  = 'none';
    document.getElementById('adminPanelBtn').style.display  = 'inline-block';
    document.getElementById('logoutBtn').style.display      = 'inline-block';
    showPage('admin');
    showToast('Welcome back, Admin');
  } catch (err) {
    showToast('Invalid credentials', 'red');
  }
}

function doLogout() {
  isAdmin = false;
  document.getElementById('adminLoginBtn').style.display  = 'inline-block';
  document.getElementById('adminPanelBtn').style.display  = 'none';
  document.getElementById('logoutBtn').style.display      = 'none';
  showPage('home');
}


/* ════════════════════════════════════════════
   HOME PAGE
════════════════════════════════════════════ */

async function updateHeroStats() {
  const stats = await apiGetStats();
  document.getElementById('heroRestCount').textContent  = String(stats.totalRestaurants).padStart(2, '0');
  document.getElementById('heroItemCount').textContent  = String(stats.totalItems).padStart(2, '0');
  document.getElementById('heroOrderCount').textContent = String(stats.totalOrders).padStart(2, '0');
}

async function renderRestaurants(filter = '') {
  const restaurants = await apiGetRestaurants();
  const filtered    = restaurants.filter(r =>
    r.Restaurant_Name.toLowerCase().includes(filter.toLowerCase()) ||
    r.Restaurant_Address.toLowerCase().includes(filter.toLowerCase())
  );

  document.getElementById('restCountLabel').textContent =
    `${filtered.length} venue${filtered.length !== 1 ? 's' : ''}`;

  const grid = document.getElementById('restaurantsGrid');

  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-raw" style="grid-column:1/-1">No restaurants found</div>';
    return;
  }

  grid.innerHTML = filtered.map((r, i) => `
    <div class="rest-card" onclick="openMenu(${r.Restaurant_ID})">
      <div class="rc-num">${String(i + 1).padStart(2, '0')}</div>
      <span class="rc-emoji">${r.emoji || '🍽'}</span>
      <div class="rc-name">${r.Restaurant_Name}</div>
      <div class="rc-addr">${r.Restaurant_Address}</div>
      <div class="rc-cta">View Menu <span>→</span></div>
    </div>
  `).join('');
}

function filterRestaurants() {
  renderRestaurants(document.getElementById('searchInput').value);
}


/* ════════════════════════════════════════════
   MENU PAGE
════════════════════════════════════════════ */

async function openMenu(restaurantId) {
  currentRestId = restaurantId;
  cart = {};

  const restaurants = await apiGetRestaurants();
  const r = restaurants.find(x => x.Restaurant_ID === restaurantId);

  document.getElementById('menuRestName').textContent = r.Restaurant_Name;
  document.getElementById('menuRestAddr').textContent = r.Restaurant_Address;

  await renderMenuItems();
  renderCart();
  showPage('menu');
  document.getElementById('myOrdersBtn').style.display = 'inline-block';
}

async function renderMenuItems() {
  const items = await apiGetItemsByRestaurant(currentRestId);
  const el    = document.getElementById('menuItemsList');

  if (!items.length) {
    el.innerHTML = '<div class="empty-raw">No menu items yet</div>';
    return;
  }

  el.innerHTML = items.map(item => `
    <div class="menu-item">
      <div>
        <div class="mi-name">${item.Item_Name}</div>
        <div class="mi-price"><sup>₹</sup>${parseFloat(item.Price).toFixed(2)}</div>
      </div>
      <div class="qty-ctrl">
        <button onclick="changeQty(${item.Item_ID}, -1)">−</button>
        <span id="qty-${item.Item_ID}">${cart[item.Item_ID] || 0}</span>
        <button onclick="changeQty(${item.Item_ID}, 1)">+</button>
      </div>
    </div>
  `).join('');
}

function changeQty(itemId, delta) {
  cart[itemId] = Math.max(0, (cart[itemId] || 0) + delta);
  if (!cart[itemId]) delete cart[itemId];

  const span = document.getElementById('qty-' + itemId);
  if (span) span.textContent = cart[itemId] || 0;

  renderCart();
}

async function renderCart() {
  const allItems   = await apiGetAllItems();
  const entries    = Object.entries(cart);
  const totalCount = entries.reduce((s, [, q]) => s + q, 0);
  const total      = entries.reduce((s, [id, q]) => {
    const item = allItems.find(i => i.Item_ID === parseInt(id));
    return s + (item ? parseFloat(item.Price) * q : 0);
  }, 0);

  document.getElementById('cartCount').textContent  = totalCount;
  document.getElementById('cartTotal').textContent  = '₹' + total.toFixed(2);
  document.getElementById('placeOrderBtn').disabled = totalCount === 0;

  const el = document.getElementById('cartBody');

  if (!totalCount) {
    el.innerHTML = `
      <div class="cart-empty">
        <div class="big">◻</div>
        <p>Cart is empty</p>
      </div>`;
    return;
  }

  el.innerHTML = entries.map(([id, qty]) => {
    const item = allItems.find(i => i.Item_ID === parseInt(id));
    if (!item) return '';
    return `
      <div class="cart-row">
        <span class="cr-name">${item.Item_Name}</span>
        <span class="cr-qty">×${qty}</span>
        <span class="cr-price">₹${(parseFloat(item.Price) * qty).toFixed(2)}</span>
      </div>`;
  }).join('');
}


/* ════════════════════════════════════════════
   PLACE ORDER
════════════════════════════════════════════ */

async function placeOrder() {
  const name    = document.getElementById('customerName').value.trim();
  const phone   = document.getElementById('customerPhone').value.trim();
  const address = document.getElementById('customerAddress').value.trim();

  try {
    const result = await apiPlaceOrder(name, phone, address, currentRestId, cart);
    cart = {};
    document.getElementById('successMsg').textContent =
      `Order #${result.order.Order_ID} confirmed. Total: ₹${parseFloat(result.totalAmount).toFixed(2)}. A rider will be assigned shortly.`;
    showPage('success');
    showToast('Order confirmed ✦');
  } catch (err) {
    showToast(err.message, 'red');
  }
}


/* ════════════════════════════════════════════
   USER ORDERS PAGE
════════════════════════════════════════════ */

async function renderUserOrders() {
  const phone = document.getElementById('customerPhone')?.value?.trim();

  const [restaurants, customers, dps, allItems] = await Promise.all([
    apiGetRestaurants(),
    apiGetCustomers(),
    apiGetDeliveryPersons(),
    apiGetAllItems(),
  ]);

  let orders = await apiGetOrders();

  if (phone) {
    const cust = customers.find(c => c.Customer_Phone_Number === phone);
    if (cust) orders = orders.filter(o => o.Customer_ID === cust.Customer_ID);
  }

  const el = document.getElementById('userOrdersList');

  if (!orders.length) {
    el.innerHTML = '<div class="empty-raw">No orders found</div>';
    return;
  }

  const rMap = Object.fromEntries(restaurants.map(r => [r.Restaurant_ID, r.Restaurant_Name]));
  const dMap = Object.fromEntries(dps.map(d => [d.DP_ID, d]));

  el.innerHTML = orders.slice().reverse().map(o => {
    const dp         = o.DP_ID ? dMap[o.DP_ID] : null;
    const statusKey  = o.DP_ID ? 'assigned' : 'pending';
    const itemsText  = o.items.map(i => {
      const fi = allItems.find(f => f.Item_ID === i.Item_ID);
      return fi ? `${fi.Item_Name} ×${i.Quantity}` : '';
    }).filter(Boolean).join(' · ');

    return `
      <div class="order-entry" onclick="this.classList.toggle('open')">
        <div class="oe-head">
          <div class="oe-id">#${o.Order_ID}</div>
          <div class="oe-info">
            <h4>${rMap[o.Restaurant_ID] || 'Unknown'}</h4>
            <p>${new Date(o.Order_Date).toLocaleString()}</p>
          </div>
          <div class="oe-total">₹${parseFloat(o.Total_Amount).toFixed(2)}</div>
          <span class="stag ${statusKey}">${o.DP_ID ? 'Assigned' : 'Pending'}</span>
        </div>
        <div class="oe-detail">
          ${itemsText}<br>
          ${dp
            ? `<span>Rider: ${dp.DP_Name} · ${dp.DP_Phone_Number}</span>`
            : `<span>Awaiting rider assignment</span>`}
        </div>
      </div>`;
  }).join('');
}


/* ════════════════════════════════════════════
   ADMIN — NAVIGATION
════════════════════════════════════════════ */

function renderAdmin() { renderDashboard(); }

function adminNav(section, el) {
  document.querySelectorAll('.rail-item').forEach(i  => i.classList.remove('active'));
  el.classList.add('active');
  document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
  document.getElementById('admin-' + section).classList.add('active');

  const renderMap = {
    dashboard:   renderDashboard,
    restaurants: renderAdminRestaurants,
    menu:        renderAdminMenu,
    orders:      renderAdminOrders,
    delivery:    renderAdminDelivery,
  };
  if (renderMap[section]) renderMap[section]();
}


/* ════════════════════════════════════════════
   ADMIN — DASHBOARD
════════════════════════════════════════════ */

async function renderDashboard() {
  const [stats, orders, restaurants, customers, dps] = await Promise.all([
    apiGetStats(),
    apiGetOrders(),
    apiGetRestaurants(),
    apiGetCustomers(),
    apiGetDeliveryPersons(),
  ]);

  document.getElementById('statsGrid').innerHTML = `
    <div class="stat-b"><div class="v gold">${stats.totalOrders}</div><div class="l">Total Orders</div></div>
    <div class="stat-b"><div class="v white">${stats.totalRestaurants}</div><div class="l">Restaurants</div></div>
    <div class="stat-b"><div class="v white">${stats.totalCustomers}</div><div class="l">Customers</div></div>
    <div class="stat-b"><div class="v gold">₹${parseFloat(stats.totalRevenue).toFixed(0)}</div><div class="l">Revenue</div></div>
    <div class="stat-b"><div class="v white">${stats.totalRiders}</div><div class="l">Riders</div></div>
    <div class="stat-b"><div class="v red">${stats.pendingOrders}</div><div class="l">Unassigned</div></div>
  `;

  const rMap = Object.fromEntries(restaurants.map(r => [r.Restaurant_ID, r.Restaurant_Name]));
  const cMap = Object.fromEntries(customers.map(c   => [c.Customer_ID, c.Customer_Name]));
  const dMap = Object.fromEntries(dps.map(d          => [d.DP_ID, d.DP_Name]));

  const rows = orders.slice(-6).reverse().map(o => `
    <tr>
      <td><strong>#${o.Order_ID}</strong></td>
      <td>${cMap[o.Customer_ID] || 'Guest'}</td>
      <td>${rMap[o.Restaurant_ID] || '—'}</td>
      <td><strong style="color:var(--gold)">₹${parseFloat(o.Total_Amount).toFixed(2)}</strong></td>
      <td>${dMap[o.DP_ID] || '<span style="opacity:.3">Unassigned</span>'}</td>
      <td><span class="stag ${o.DP_ID ? 'assigned' : 'pending'}">${o.DP_ID ? 'Assigned' : 'Pending'}</span></td>
    </tr>
  `).join('');

  document.getElementById('recentOrdersTable').innerHTML = `
    <table>
      <thead>
        <tr><th>Order</th><th>Customer</th><th>Restaurant</th><th>Total</th><th>Rider</th><th>Status</th></tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="6" class="empty-raw">No orders yet</td></tr>'}</tbody>
    </table>`;
}


/* ════════════════════════════════════════════
   ADMIN — RESTAURANTS
════════════════════════════════════════════ */

async function renderAdminRestaurants() {
  const rests = await apiGetRestaurants();
  const rows  = rests.map(r => `
    <tr>
      <td><strong>${r.Restaurant_ID}</strong></td>
      <td><strong>${r.emoji} ${r.Restaurant_Name}</strong></td>
      <td>${r.Restaurant_Address}</td>
      <td><button class="gb gb-danger" onclick="handleDeleteRestaurant(${r.Restaurant_ID})">Remove</button></td>
    </tr>
  `).join('');

  document.getElementById('restaurantsTable').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Name</th><th>Address</th><th>Action</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4" class="empty-raw">No restaurants</td></tr>'}</tbody>
    </table>`;
}

async function addRestaurant() {
  const name = document.getElementById('newRestName').value.trim();
  const addr = document.getElementById('newRestAddr').value.trim();
  try {
    await apiAddRestaurant(name, addr);
    document.getElementById('newRestName').value = '';
    document.getElementById('newRestAddr').value = '';
    renderAdminRestaurants();
    showToast('Restaurant added');
  } catch (err) {
    showToast(err.message, 'red');
  }
}

async function handleDeleteRestaurant(id) {
  if (!confirm('Delete this restaurant and all its menu items?')) return;
  await apiDeleteRestaurant(id);
  renderAdminRestaurants();
  showToast('Deleted');
}


/* ════════════════════════════════════════════
   ADMIN — MENU ITEMS
════════════════════════════════════════════ */

async function renderAdminMenu() {
  const [items, restaurants] = await Promise.all([apiGetAllItems(), apiGetRestaurants()]);
  const rMap = Object.fromEntries(restaurants.map(r => [r.Restaurant_ID, r.Restaurant_Name]));

  document.getElementById('newItemRestaurant').innerHTML =
    restaurants.map(r => `<option value="${r.Restaurant_ID}">${r.Restaurant_Name}</option>`).join('');

  const rows = items.map(i => `
    <tr>
      <td><strong>${i.Item_ID}</strong></td>
      <td><strong>${i.Item_Name}</strong></td>
      <td style="color:var(--gold)"₹${parseFloat(i.Price).toFixed(2)}</td>
      <td>${rMap[i.Restaurant_ID] || '—'}</td>
      <td><button class="gb gb-danger" onclick="handleDeleteMenuItem(${i.Item_ID})">Remove</button></td>
    </tr>
  `).join('');

  document.getElementById('menuItemsTable').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Name</th><th>Price</th><th>Restaurant</th><th>Action</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" class="empty-raw">No items</td></tr>'}</tbody>
    </table>`;
}

async function addMenuItem() {
  const name      = document.getElementById('newItemName').value.trim();
  const price     = parseFloat(document.getElementById('newItemPrice').value);
  const restId    = parseInt(document.getElementById('newItemRestaurant').value);
  try {
    await apiAddMenuItem(name, price, restId);
    document.getElementById('newItemName').value  = '';
    document.getElementById('newItemPrice').value = '';
    renderAdminMenu();
    showToast('Item added');
  } catch (err) {
    showToast(err.message, 'red');
  }
}

async function handleDeleteMenuItem(id) {
  if (!confirm('Remove this menu item?')) return;
  await apiDeleteMenuItem(id);
  renderAdminMenu();
  showToast('Removed');
}


/* ════════════════════════════════════════════
   ADMIN — ORDERS
════════════════════════════════════════════ */

async function renderAdminOrders() {
  const [orders, restaurants, customers, dps] = await Promise.all([
    apiGetOrders(),
    apiGetRestaurants(),
    apiGetCustomers(),
    apiGetDeliveryPersons(),
  ]);

  const rMap = Object.fromEntries(restaurants.map(r => [r.Restaurant_ID, r.Restaurant_Name]));
  const cMap = Object.fromEntries(customers.map(c   => [c.Customer_ID, c.Customer_Name]));

  const rows = orders.slice().reverse().map(o => `
    <tr>
      <td><strong>#${o.Order_ID}</strong></td>
      <td>${cMap[o.Customer_ID] || 'Guest'}</td>
      <td>${rMap[o.Restaurant_ID] || '—'}</td>
      <td style="color:var(--gold)"><strong>₹${parseFloat(o.Total_Amount).toFixed(2)}</strong></td>
      <td>
        <select class="dp-sel" onchange="handleAssignDP(${o.Order_ID}, this.value)">
          ${dps.map(d => `<option value="${d.DP_ID}" ${o.DP_ID === d.DP_ID ? 'selected' : ''}>${d.DP_Name}</option>`).join('')}
          <option value="" ${!o.DP_ID ? 'selected' : ''}>— Unassigned —</option>
        </select>
      </td>
      <td><span class="stag ${o.DP_ID ? 'assigned' : 'pending'}">${o.DP_ID ? 'Assigned' : 'Pending'}</span></td>
    </tr>
  `).join('');

  document.getElementById('ordersTable').innerHTML = `
    <table>
      <thead>
        <tr><th>Order</th><th>Customer</th><th>Restaurant</th><th>Total</th><th>Assign Rider</th><th>Status</th></tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="6" class="empty-raw">No orders yet</td></tr>'}</tbody>
    </table>`;
}

async function handleAssignDP(orderId, dpId) {
  try {
    await apiAssignDeliveryPerson(orderId, dpId || null);
    showToast(dpId ? 'Rider assigned' : 'Rider removed');
    renderAdminOrders();
  } catch (err) {
    showToast(err.message, 'red');
  }
}


/* ════════════════════════════════════════════
   ADMIN — DELIVERY PERSONS
════════════════════════════════════════════ */

async function renderAdminDelivery() {
  const dps  = await apiGetDeliveryPersons();
  const rows = dps.map(d => `
    <tr>
      <td><strong>${d.DP_ID}</strong></td>
      <td><strong>${d.DP_Name}</strong></td>
      <td>${d.DP_Phone_Number}</td>
      <td><button class="gb gb-danger" onclick="handleDeleteDP(${d.DP_ID})">Remove</button></td>
    </tr>
  `).join('');

  document.getElementById('deliveryTable').innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Name</th><th>Phone</th><th>Action</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="4" class="empty-raw">No riders</td></tr>'}</tbody>
    </table>`;
}

async function addDeliveryPerson() {
  const name  = document.getElementById('newDpName').value.trim();
  const phone = document.getElementById('newDpPhone').value.trim();
  try {
    await apiAddDeliveryPerson(name, phone);
    document.getElementById('newDpName').value  = '';
    document.getElementById('newDpPhone').value = '';
    renderAdminDelivery();
    showToast('Rider added');
  } catch (err) {
    showToast(err.message, 'red');
  }
}

async function handleDeleteDP(id) {
  if (!confirm('Remove this rider?')) return;
  await apiDeleteDeliveryPerson(id);
  renderAdminDelivery();
  showToast('Removed');
}