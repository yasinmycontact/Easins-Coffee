const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const dbApi = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '45654';
const SESSION_SECRET = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);
const COOKIE_NAME = 'ec_admin_session';

// In-memory sliding-window rate limiter (anti-brute-force & spam protection)
const loginAttempts = new Map();
const writeAttempts = new Map();

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket?.remoteAddress || '127.0.0.1';
}

function checkRateLimit(store, key, maxHits, windowMs) {
  const now = Date.now();
  const list = (store.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxHits) {
    store.set(key, list);
    return false;
  }
  list.push(now);
  store.set(key, list);
  return true;
}

function clearRateLimit(store, key) {
  store.delete(key);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https://images.unsplash.com",
    "media-src 'self'",
    "frame-src https://maps.google.com https://www.google.com",
    "connect-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ORDER_STATUSES = new Set(['confirmed', 'preparing', 'ready', 'completed', 'cancelled']);
const RES_STATUSES = new Set(['confirmed', 'seated', 'completed', 'cancelled']);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8').trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function isNonEmptyString(v, maxLen = 500) {
  return typeof v === 'string' && v.trim().length > 0 && v.trim().length <= maxLen;
}

function isValidEmail(v) {
  return typeof v === 'string' && v.trim().length <= 160 && EMAIL_RE.test(v.trim());
}

function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

function signToken(expTs) {
  const payload = String(expTs);
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function isAdminAuthenticated(req) {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const exp = Number(payload);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

function requireAdmin(req, res) {
  if (!isAdminAuthenticated(req)) {
    sendJson(res, 401, { error: 'Unauthorized: admin authentication required.' });
    return false;
  }
  return true;
}

async function handleApi(req, res, parsedUrl) {
  const pathname = parsedUrl.pathname;

  // ---- Admin Session Auth ----
  if (req.method === 'GET' && pathname === '/api/admin/session') {
    return sendJson(res, 200, { authenticated: isAdminAuthenticated(req) });
  }

  if (req.method === 'POST' && pathname === '/api/admin/login') {
    const ip = getClientIp(req);
    if (!checkRateLimit(loginAttempts, ip, 5, 5 * 60 * 1000)) {
      return sendJson(res, 429, {
        ok: false,
        error: 'Too many failed login attempts. Please wait 5 minutes and try again.',
      });
    }
    try {
      const body = await readJsonBody(req);
      const supplied = typeof body.password === 'string' ? body.password : '';
      const a = crypto.createHash('sha256').update(supplied).digest();
      const b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
      if (!crypto.timingSafeEqual(a, b)) {
        return sendJson(res, 401, { ok: false, error: 'Incorrect admin password. Please try again.' });
      }
      clearRateLimit(loginAttempts, ip);
      const exp = Date.now() + 12 * 60 * 60 * 1000;
      const token = signToken(exp);
      const payload = JSON.stringify({ ok: true, authenticated: true });
      const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket?.encrypted);
      const cookieFlags = `HttpOnly; SameSite=Lax; Path=/; Max-Age=43200${isHttps ? '; Secure' : ''}`;
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(payload),
        'Set-Cookie': `${COOKIE_NAME}=${encodeURIComponent(token)}; ${cookieFlags}`,
        'Cache-Control': 'no-store',
      });
      res.end(payload);
      return;
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/admin/logout') {
    const payload = JSON.stringify({ ok: true, authenticated: false });
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(payload),
      'Set-Cookie': `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
      'Cache-Control': 'no-store',
    });
    res.end(payload);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, {
      status: 'ok',
      brand: 'Easins Coffee',
      engine: 'sqlite',
      uptimeSeconds: Math.round(process.uptime()),
      stats: dbApi.getStats(),
    });
  }

  if (req.method === 'GET' && pathname === '/api/stats') {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, dbApi.getStats());
  }

  // ---- Menu CRUD ----
  if (req.method === 'GET' && pathname === '/api/menu') {
    const category = parsedUrl.searchParams.get('category');
    const all = parsedUrl.searchParams.get('all') === '1';
    if (all && !requireAdmin(req, res)) return;
    return sendJson(res, 200, { items: dbApi.getMenuItems(category, all) });
  }

  if (req.method === 'POST' && pathname === '/api/menu') {
    if (!requireAdmin(req, res)) return;
    try {
      const body = await readJsonBody(req);
      const price = Number(body.price);
      if (
        !isNonEmptyString(body.name, 80) ||
        (body.category !== 'drinks' && body.category !== 'pastries') ||
        !Number.isFinite(price) || price <= 0 || price > 50000 ||
        !isNonEmptyString(body.description, 200)
      ) {
        return sendJson(res, 400, { error: 'Valid name, category (drinks|pastries), positive price, and description are required.' });
      }
      const created = dbApi.createMenuItem({
        name: body.name.trim(),
        category: body.category,
        price,
        description: body.description.trim(),
        tasting_notes: isNonEmptyString(body.tasting_notes, 200) ? body.tasting_notes.trim() : body.description.trim(),
        origin: isNonEmptyString(body.origin, 100) ? body.origin.trim() : 'Easins Roastery',
      });
      return sendJson(res, 201, { ok: true, item: created });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'PATCH' && pathname.startsWith('/api/menu/')) {
    if (!requireAdmin(req, res)) return;
    try {
      const slug = decodeURIComponent(pathname.replace('/api/menu/', '')).trim();
      const body = await readJsonBody(req);
      let priceVal;
      if (body.price !== undefined) {
        priceVal = Number(body.price);
        if (!Number.isFinite(priceVal) || priceVal <= 0 || priceVal > 50000) {
          return sendJson(res, 400, { error: 'Price must be a positive number up to 50000.' });
        }
      }
      const updated = dbApi.updateMenuItem(slug, {
        price: priceVal,
        is_available: typeof body.is_available === 'boolean' ? body.is_available : undefined,
      });
      if (!updated) return sendJson(res, 404, { error: 'Menu item not found' });
      return sendJson(res, 200, { ok: true, item: updated });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // ---- Team & Gallery ----
  if (req.method === 'GET' && pathname === '/api/team') {
    return sendJson(res, 200, { members: dbApi.getTeamMembers() });
  }

  if (req.method === 'GET' && pathname === '/api/gallery') {
    return sendJson(res, 200, { items: dbApi.getGalleryItems() });
  }

  // ---- Contact Messages ----
  if (req.method === 'GET' && pathname === '/api/contact') {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, { messages: dbApi.listContactMessages() });
  }

  if (req.method === 'POST' && pathname === '/api/contact') {
    if (!checkRateLimit(writeAttempts, getClientIp(req), 25, 10 * 60 * 1000)) {
      return sendJson(res, 429, { error: 'Too many requests. Please slow down.' });
    }
    try {
      const body = await readJsonBody(req);
      if (
        !isNonEmptyString(body.name, 120) ||
        !isValidEmail(body.email) ||
        !isNonEmptyString(body.subject, 200) ||
        !isNonEmptyString(body.message, 3000)
      ) {
        return sendJson(res, 400, { error: 'Please provide a valid name, email, subject, and message.' });
      }
      const saved = dbApi.createContactMessage({
        name: body.name.trim(),
        email: body.email.trim(),
        subject: body.subject.trim(),
        message: body.message.trim(),
      });
      return sendJson(res, 201, {
        ok: true,
        message: 'Thank you! Your message has been sent.',
        record: saved,
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/contact/')) {
    if (!requireAdmin(req, res)) return;
    const id = Number(pathname.replace('/api/contact/', '').trim());
    if (!Number.isInteger(id) || id <= 0) return sendJson(res, 400, { error: 'Invalid ID' });
    const removed = dbApi.deleteContactMessage(id);
    if (!removed) return sendJson(res, 404, { error: 'Message not found' });
    return sendJson(res, 200, { ok: true });
  }

  // ---- Orders ----
  if (req.method === 'GET' && pathname === '/api/orders') {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, { orders: dbApi.listOrders() });
  }

  if (req.method === 'POST' && pathname === '/api/orders') {
    if (!checkRateLimit(writeAttempts, getClientIp(req), 25, 10 * 60 * 1000)) {
      return sendJson(res, 429, { error: 'Too many requests. Please slow down.' });
    }
    try {
      const body = await readJsonBody(req);
      if (
        !isNonEmptyString(body.customer_name, 120) ||
        !isValidEmail(body.customer_email) ||
        !isNonEmptyString(body.pickup_time, 60)
      ) {
        return sendJson(res, 400, { error: 'Valid name, email, and pickup time are required.' });
      }
      const order = dbApi.createOrder({
        customer_name: body.customer_name.trim(),
        customer_email: body.customer_email.trim(),
        customer_phone: typeof body.customer_phone === 'string' ? body.customer_phone.trim().slice(0, 40) : '',
        pickup_time: body.pickup_time.trim(),
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '',
        items: body.items,
      });
      return sendJson(res, 201, { ok: true, order });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'GET' && pathname.startsWith('/api/orders/')) {
    const orderNumber = decodeURIComponent(pathname.replace('/api/orders/', '')).trim();
    const order = dbApi.getOrderByNumber(orderNumber);
    if (!order) return sendJson(res, 404, { error: 'Order not found' });
    if (isAdminAuthenticated(req)) {
      return sendJson(res, 200, { order });
    }
    return sendJson(res, 200, {
      order: {
        order_number: order.order_number,
        status: order.status,
        pickup_time: order.pickup_time,
        total_amount: order.total_amount,
        items: order.items,
        created_at: order.created_at,
      },
    });
  }

  if (req.method === 'PATCH' && pathname.startsWith('/api/orders/')) {
    if (!requireAdmin(req, res)) return;
    try {
      const orderNumber = decodeURIComponent(pathname.replace('/api/orders/', '')).trim();
      const body = await readJsonBody(req);
      if (!ORDER_STATUSES.has(body.status)) {
        return sendJson(res, 400, { error: 'Invalid status' });
      }
      const order = dbApi.updateOrderStatus(orderNumber, body.status);
      if (!order) return sendJson(res, 404, { error: 'Order not found' });
      return sendJson(res, 200, { ok: true, order });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // ---- Reservations ----
  if (req.method === 'GET' && pathname === '/api/reservations') {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, { reservations: dbApi.listReservations() });
  }

  if (req.method === 'POST' && pathname === '/api/reservations') {
    if (!checkRateLimit(writeAttempts, getClientIp(req), 25, 10 * 60 * 1000)) {
      return sendJson(res, 429, { error: 'Too many requests. Please slow down.' });
    }
    try {
      const body = await readJsonBody(req);
      const partySize = Number(body.party_size);
      if (
        !isNonEmptyString(body.guest_name, 120) ||
        !isValidEmail(body.guest_email) ||
        !Number.isInteger(partySize) ||
        partySize < 1 ||
        partySize > 12 ||
        !isNonEmptyString(body.reservation_date, 40) ||
        !isNonEmptyString(body.reservation_time, 40)
      ) {
        return sendJson(res, 400, { error: 'Valid guest name, email, date, time, and party size (1-12) are required.' });
      }
      const reservation = dbApi.createReservation({
        guest_name: body.guest_name.trim(),
        guest_email: body.guest_email.trim(),
        party_size: partySize,
        reservation_date: body.reservation_date.trim(),
        reservation_time: body.reservation_time.trim(),
        seating_preference: typeof body.seating_preference === 'string' ? body.seating_preference.trim().slice(0, 60) : 'Tasting Bar',
      });
      return sendJson(res, 201, { ok: true, reservation });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'PATCH' && pathname.startsWith('/api/reservations/')) {
    if (!requireAdmin(req, res)) return;
    try {
      const code = decodeURIComponent(pathname.replace('/api/reservations/', '')).trim();
      const body = await readJsonBody(req);
      if (!RES_STATUSES.has(body.status)) {
        return sendJson(res, 400, { error: 'Invalid status' });
      }
      const reservation = dbApi.updateReservationStatus(code, body.status);
      if (!reservation) return sendJson(res, 404, { error: 'Reservation not found' });
      return sendJson(res, 200, { ok: true, reservation });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // ---- Newsletter ----
  if (req.method === 'GET' && pathname === '/api/newsletter') {
    if (!requireAdmin(req, res)) return;
    return sendJson(res, 200, { subscribers: dbApi.listSubscribers() });
  }

  if (req.method === 'POST' && pathname === '/api/newsletter') {
    if (!checkRateLimit(writeAttempts, getClientIp(req), 25, 10 * 60 * 1000)) {
      return sendJson(res, 429, { error: 'Too many requests. Please slow down.' });
    }
    try {
      const body = await readJsonBody(req);
      if (!isValidEmail(body.email)) {
        return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      }
      const sub = dbApi.subscribeNewsletter(body.email.trim());
      return sendJson(res, 201, { ok: true, subscriber: sub });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  return sendJson(res, 404, { error: 'API route not found' });
}

function serveStatic(req, res, parsedUrl) {
  let reqPath = decodeURIComponent(parsedUrl.pathname);
  if (reqPath === '/' || reqPath === '') {
    reqPath = '/index.html';
  } else if (reqPath === '/admin' || reqPath === '/admin/') {
    reqPath = '/admin.html';
  }

  const safeRelative = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '');
  const fullPath = path.resolve(ROOT_DIR, '.' + path.sep + safeRelative);

  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  const baseName = path.basename(fullPath).toLowerCase();
  const relSegments = path.relative(ROOT_DIR, fullPath).split(path.sep);
  if (
    relSegments.some((seg) => seg.startsWith('.')) ||
    baseName.endsWith('.db') ||
    baseName.endsWith('.db-wal') ||
    baseName.endsWith('.db-shm') ||
    baseName.endsWith('.log') ||
    baseName.endsWith('.bat') ||
    baseName === 'server.js' ||
    baseName === 'db.js' ||
    baseName === 'package.json' ||
    baseName === 'package-lock.json'
  ) {
    res.writeHead(403, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isMedia = ext === '.mp4' || ext === '.webm';
    const rangeHeader = req.headers.range;

    if (isMedia && rangeHeader) {
      const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? Math.min(parseInt(match[2], 10), stats.size - 1) : stats.size - 1;
        if (start >= stats.size || start > end) {
          res.writeHead(416, { ...SECURITY_HEADERS, 'Content-Range': `bytes */${stats.size}` });
          res.end();
          return;
        }
        res.writeHead(206, {
          ...SECURITY_HEADERS,
          'Content-Range': `bytes ${start}-${end}/${stats.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=86400',
        });
        fs.createReadStream(fullPath, { start, end }).pipe(res);
        return;
      }
    }

    const cacheControl = ext === '.html' || ext === '.js' || ext === '.css'
      ? 'no-cache'
      : 'public, max-age=86400';

    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
    });

    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);
  if (parsedUrl.pathname.startsWith('/api/')) {
    handleApi(req, res, parsedUrl);
    return;
  }
  serveStatic(req, res, parsedUrl);
});

function shutdown() {
  server.close(() => {
    try { dbApi.db.close(); } catch {}
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, () => {
  console.log(`Easins Coffee server running at http://localhost:${PORT}/`);
});
