(function () {
  'use strict';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[m]));
  }

  let cachedOrders = [];

  function renderOrders(filterText = '') {
    const q = filterText.trim().toLowerCase();
    const ob = document.getElementById('ops-orders-body');
    if (!ob) return;
    const list = cachedOrders.filter((o) =>
      !q || (o.order_number + ' ' + o.customer_name + ' ' + o.customer_email).toLowerCase().includes(q)
    );
    ob.innerHTML = list.length === 0
      ? '<tr><td colspan="6" style="color:var(--muted);">No matching pre-orders yet.</td></tr>'
      : list.map((o) => `
        <tr>
          <td><code>${esc(o.order_number)}</code></td>
          <td><strong>${esc(o.customer_name)}</strong><br><small style="color:var(--muted);">${esc(o.customer_email)}</small></td>
          <td>${o.items.map((i) => `${i.quantity}x ${esc(i.item_name)}`).join(', ')}</td>
          <td>${esc(o.pickup_time)}</td>
          <td><strong>৳${Math.round(Number(o.total_amount))}</strong></td>
          <td>
            <select data-order="${esc(o.order_number)}" class="status-select ops-order-status">
              ${['confirmed', 'preparing', 'ready', 'completed', 'cancelled'].map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </td>
        </tr>
      `).join('');

    ob.querySelectorAll('.ops-order-status').forEach((sel) => {
      sel.addEventListener('change', async () => {
        await fetch(`/api/orders/${encodeURIComponent(sel.dataset.order)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: sel.value }),
        });
        loadOps();
      });
    });
  }

  function renderStaticFallback() {
    const badge = document.getElementById('engine-badge');
    if (badge) badge.innerHTML = '<span class="engine-dot" style="background:#F59E0B;"></span><span>Static Preview Mode</span>';

    const staticItems = [
      { name: 'Espresso', category: 'drinks', price: 220, description: 'Rich and bold', image_url: 'assets/images/menu-espresso.jpg' },
      { name: 'Latte', category: 'drinks', price: 320, description: 'Smooth with steamed milk', image_url: 'assets/images/menu-latte.jpg' },
      { name: 'Cappuccino', category: 'drinks', price: 290, description: 'Perfect foam balance', image_url: 'assets/images/menu-cappuccino.jpg' },
      { name: 'Hot Chocolate', category: 'drinks', price: 300, description: 'Rich and creamy', image_url: 'assets/images/menu-hot-chocolate.jpg' },
      { name: 'Iced Coffee', category: 'drinks', price: 260, description: 'Refreshing cold brew', image_url: 'assets/images/menu-iced-coffee.jpg' },
      { name: 'Chai Latte', category: 'drinks', price: 280, description: 'Spiced tea blend', image_url: 'assets/images/menu-chai-latte.jpg' },
      { name: 'Croissant', category: 'pastries', price: 220, description: 'Flaky and buttery', image_url: 'assets/images/menu-croissant.jpg' },
      { name: 'Blueberry Muffin', category: 'pastries', price: 250, description: 'Bursting with berries', image_url: 'assets/images/menu-blueberry-muffin.jpg' },
      { name: 'Cinnamon Roll', category: 'pastries', price: 280, description: 'Sweet and gooey', image_url: 'assets/images/menu-cinnamon-roll.jpg' },
      { name: 'Chocolate Chip Cookie', category: 'pastries', price: 180, description: 'Classic favorite', image_url: 'assets/images/menu-cookie.jpg' },
      { name: 'Scone', category: 'pastries', price: 210, description: 'Perfect with tea', image_url: 'assets/images/menu-scone.jpg' },
      { name: 'Danish Pastry', category: 'pastries', price: 250, description: 'Fruity and sweet', image_url: 'assets/images/menu-danish.jpg' },
    ];

    document.getElementById('ops-orders-body').innerHTML = '<tr><td colspan="6" style="color:var(--muted);">Connect Node.js server (node server.js) for live SQLite order queue.</td></tr>';
    document.getElementById('ops-res-body').innerHTML = '<tr><td colspan="6" style="color:var(--muted);">Connect Node.js server for live reservations.</td></tr>';
    document.getElementById('ops-msg-body').innerHTML = '<tr><td colspan="4" style="color:var(--muted);">Connect Node.js server for live inbox.</td></tr>';
    document.getElementById('ops-sub-body').innerHTML = '<tr><td colspan="2" style="color:var(--muted);">Static preview mode active.</td></tr>';

    document.getElementById('ops-menu-body').innerHTML = staticItems.map((item) => `
      <tr>
        <td style="display:flex;align-items:center;gap:0.75rem;">
          <img class="menu-thumb-sm" src="${esc(item.image_url)}" alt="${esc(item.name)}">
          <div><strong>${esc(item.name)}</strong><br><small style="color:var(--muted);">${esc(item.description)}</small></div>
        </td>
        <td style="text-transform:capitalize;">${esc(item.category)}</td>
        <td><strong>৳${item.price}</strong></td>
        <td><span class="live-status-pill is-open">In Stock</span></td>
      </tr>
    `).join('');
  }

  async function loadOps() {
    try {
      const [statsRes, ordersRes, resRes, msgRes, menuRes, subRes] = await Promise.all([
        fetch('/api/stats'),
        fetch('/api/orders'),
        fetch('/api/reservations'),
        fetch('/api/contact'),
        fetch('/api/menu?all=1'),
        fetch('/api/newsletter'),
      ]);

      if (!statsRes.ok) throw new Error('API_UNAVAILABLE');

      const [stats, ordersData, resData, msgData, menuData, subData] = await Promise.all([
        statsRes.json(),
        ordersRes.json(),
        resRes.json(),
        msgRes.json(),
        menuRes.json(),
        subRes.json(),
      ]);

      document.getElementById('st-rev').textContent = '৳' + Math.round(Number(stats.revenue || 0));
      document.getElementById('st-orders').textContent = stats.orders;
      document.getElementById('st-res').textContent = stats.reservations;
      document.getElementById('st-menu').textContent = `${stats.availableMenuItems}/${stats.menuItems}`;
      document.getElementById('st-comms').textContent = (stats.contactMessages || 0) + (stats.subscribers || 0);

      const drinksCnt = menuData.items.filter((i) => i.category === 'drinks').length;
      const pastriesCnt = menuData.items.filter((i) => i.category === 'pastries').length;
      const totalM = Math.max(1, drinksCnt + pastriesCnt);
      document.getElementById('cnt-drinks').textContent = drinksCnt;
      document.getElementById('cnt-pastries').textContent = pastriesCnt;
      document.getElementById('mix-drinks').style.width = `${Math.round((drinksCnt / totalM) * 100)}%`;
      document.getElementById('mix-pastries').style.width = `${Math.round((pastriesCnt / totalM) * 100)}%`;
      document.getElementById('mix-summary').textContent = `${stats.availableMenuItems} / ${stats.menuItems} Active`;

      cachedOrders = ordersData.orders || [];
      renderOrders(document.getElementById('ops-order-search')?.value || '');

      const rb = document.getElementById('ops-res-body');
      rb.innerHTML = resData.reservations.length === 0
        ? '<tr><td colspan="6" style="color:var(--muted);">No table reservations yet.</td></tr>'
        : resData.reservations.map((r) => `
          <tr>
            <td><code>${esc(r.confirmation_code)}</code></td>
            <td><strong>${esc(r.guest_name)}</strong><br><small style="color:var(--muted);">${esc(r.guest_email)}</small></td>
            <td>${esc(r.reservation_date)} · ${esc(r.reservation_time)}</td>
            <td>${r.party_size}</td>
            <td>${esc(r.seating_preference)}</td>
            <td>
              <select data-res="${esc(r.confirmation_code)}" class="status-select ops-res-status">
                ${['confirmed', 'seated', 'completed', 'cancelled'].map((s) => `<option value="${s}" ${r.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </td>
          </tr>
        `).join('');

      const mb = document.getElementById('ops-msg-body');
      mb.innerHTML = msgData.messages.length === 0
        ? '<tr><td colspan="4" style="color:var(--muted);">No contact messages yet.</td></tr>'
        : msgData.messages.map((m) => `
          <tr>
            <td><strong>${esc(m.name)}</strong><br><small style="color:var(--muted);">${esc(m.email)}</small></td>
            <td>${esc(m.subject)}</td>
            <td>${esc(m.message)}</td>
            <td><button type="button" class="btn-add-order ops-del-msg" data-id="${m.id}">Delete</button></td>
          </tr>
        `).join('');

      const sb = document.getElementById('ops-sub-body');
      sb.innerHTML = (subData.subscribers || []).length === 0
        ? '<tr><td colspan="2" style="color:var(--muted);">No subscribers yet.</td></tr>'
        : subData.subscribers.map((s) => `<tr><td>${esc(s.email)}</td><td><small>${esc(s.created_at)}</small></td></tr>`).join('');

      const mnb = document.getElementById('ops-menu-body');
      mnb.innerHTML = menuData.items.map((item) => `
        <tr>
          <td style="display:flex;align-items:center;gap:0.75rem;">
            <img class="menu-thumb-sm" src="${esc(item.image_url)}" alt="${esc(item.name)}">
            <div><strong>${esc(item.name)}</strong><br><small style="color:var(--muted);">${esc(item.description)}</small></div>
          </td>
          <td style="text-transform:capitalize;">${esc(item.category)}</td>
          <td><strong>৳${Math.round(Number(item.price))}</strong></td>
          <td>
            <button type="button" class="btn-add-order ops-toggle-menu" data-slug="${esc(item.slug)}" data-avail="${item.is_available}">
              ${item.is_available ? 'In Stock (Disable)' : 'Sold Out (Enable)'}
            </button>
          </td>
        </tr>
      `).join('');

      rb.querySelectorAll('.ops-res-status').forEach((sel) => {
        sel.addEventListener('change', async () => {
          await fetch(`/api/reservations/${encodeURIComponent(sel.dataset.res)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: sel.value }),
          });
          loadOps();
        });
      });

      mb.querySelectorAll('.ops-del-msg').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await fetch(`/api/contact/${btn.dataset.id}`, { method: 'DELETE' });
          loadOps();
        });
      });

      mnb.querySelectorAll('.ops-toggle-menu').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await fetch(`/api/menu/${encodeURIComponent(btn.dataset.slug)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_available: btn.dataset.avail !== '1' }),
          });
          loadOps();
        });
      });
    } catch {
      renderStaticFallback();
    }
  }

  const authModal = document.getElementById('admin-auth-modal');
  const adminShell = document.getElementById('admin-shell');
  const loginForm = document.getElementById('admin-login-form');
  const authError = document.getElementById('admin-auth-error');
  const pwInput = document.getElementById('admin-password-input');
  const logoutBtn = document.getElementById('admin-logout-btn');

  function unlockConsole() {
    authModal.classList.add('is-hidden');
    adminShell.classList.remove('is-locked');
    loadOps();
  }

  function lockConsole() {
    authModal.classList.remove('is-hidden');
    adminShell.classList.add('is-locked');
    if (pwInput) {
      pwInput.value = '';
      pwInput.focus();
    }
  }

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  const STATIC_PW_HASH = '512ae843c3bd67a77c90ac5863154a66e44f6e65a1486baa9befe4c9ba80ce8c';

  async function checkSession() {
    try {
      const res = await fetch('/api/admin/session');
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated) {
          unlockConsole();
          return;
        }
      } else if (sessionStorage.getItem('ec_static_admin') === '1') {
        unlockConsole();
        return;
      }
    } catch {
      if (sessionStorage.getItem('ec_static_admin') === '1') {
        unlockConsole();
        return;
      }
    }
    lockConsole();
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      authError.textContent = '';
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: pwInput.value }),
        });
        if (res.status === 404 || res.status === 405) throw new Error('STATIC_MODE');
        const data = await res.json();
        if (res.ok && data.authenticated) {
          unlockConsole();
        } else {
          authError.textContent = data.error || 'Incorrect password.';
        }
      } catch {
        const h = await sha256Hex(pwInput.value);
        if (h === STATIC_PW_HASH) {
          sessionStorage.setItem('ec_static_admin', '1');
          unlockConsole();
        } else {
          authError.textContent = 'Incorrect admin password. Please try again.';
        }
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      sessionStorage.removeItem('ec_static_admin');
      try { await fetch('/api/admin/logout', { method: 'POST' }); } catch {}
      lockConsole();
    });
  }

  document.getElementById('refresh-ops').addEventListener('click', loadOps);
  document.getElementById('ops-order-search').addEventListener('input', (e) => renderOrders(e.target.value));
  document.getElementById('add-menu-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await fetch('/api/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('m-name').value.trim(),
        category: document.getElementById('m-cat').value,
        price: Number(document.getElementById('m-price').value),
        description: document.getElementById('m-desc').value.trim(),
      }),
    });
    e.target.reset();
    loadOps();
  });

  checkSession();
})();
