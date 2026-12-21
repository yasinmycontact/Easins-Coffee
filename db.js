const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = path.join(__dirname, 'coffee_shop.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('drinks', 'pastries')),
    price REAL NOT NULL,
    description TEXT NOT NULL,
    tasting_notes TEXT NOT NULL,
    origin TEXT NOT NULL,
    image_url TEXT NOT NULL,
    is_available INTEGER NOT NULL DEFAULT 1,
    featured INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS team_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    bio TEXT NOT NULL,
    specialty TEXT NOT NULL,
    image_url TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS gallery_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    caption TEXT NOT NULL,
    image_url TEXT NOT NULL,
    fallback_url TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT UNIQUE NOT NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT DEFAULT '',
    pickup_time TEXT NOT NULL,
    notes TEXT DEFAULT '',
    total_amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    menu_item_id INTEGER NOT NULL,
    item_name TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    confirmation_code TEXT UNIQUE NOT NULL,
    guest_name TEXT NOT NULL,
    guest_email TEXT NOT NULL,
    party_size INTEGER NOT NULL CHECK (party_size BETWEEN 1 AND 12),
    reservation_date TEXT NOT NULL,
    reservation_time TEXT NOT NULL,
    seating_preference TEXT NOT NULL DEFAULT 'Tasting Bar',
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'seated', 'completed', 'cancelled')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS store_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

db.prepare("INSERT OR REPLACE INTO store_settings (key, value) VALUES ('brand_name', 'Easins Coffee')").run();
db.prepare("INSERT OR REPLACE INTO store_settings (key, value) VALUES ('address', 'Satarkul, Uttar Badda, Kazibari, Dhaka')").run();
db.prepare("INSERT OR REPLACE INTO store_settings (key, value) VALUES ('phone', '01859636802')").run();
db.prepare("INSERT OR REPLACE INTO store_settings (key, value) VALUES ('email', 'hello@easinscoffee.com')").run();
db.prepare("INSERT OR REPLACE INTO store_settings (key, value) VALUES ('currency', '৳')").run();

// Ensure status column exists on pre-existing reservations table if upgraded in-place
try {
  const cols = db.prepare("PRAGMA table_info('reservations')").all();
  if (!cols.some((c) => c.name === 'status')) {
    db.exec("ALTER TABLE reservations ADD COLUMN status TEXT NOT NULL DEFAULT 'confirmed'");
  }
} catch {}

function seedDatabase() {
  const menuCount = db.prepare('SELECT COUNT(*) AS count FROM menu_items').get().count;
  if (menuCount === 0) {
    const insertMenu = db.prepare(`
      INSERT INTO menu_items (slug, name, category, price, description, tasting_notes, origin, image_url, featured, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const items = [
      // Drinks (6 required items, prices in BDT ৳)
      ['espresso', 'Espresso', 'drinks', 220, 'Rich and bold', 'Dark cacao, toasted hazelnut, velvety crema', 'Ethiopia Yirgacheffe · Double Ristretto', 'assets/images/menu-espresso.jpg', 1, 1],
      ['latte', 'Latte', 'drinks', 320, 'Smooth with steamed milk', 'Caramelized almond, sweet cream, balanced espresso', 'Colombia Huila · Microfoam Silk', 'assets/images/menu-latte.jpg', 1, 2],
      ['cappuccino', 'Cappuccino', 'drinks', 290, 'Perfect foam balance', 'Roasted walnut, warm brioche, crisp cocoa dust', 'Guatemala Antigua · Classic 6oz', 'assets/images/menu-cappuccino.jpg', 1, 3],
      ['hot-chocolate', 'Hot Chocolate', 'drinks', 300, 'Rich and creamy', '70% single-estate Valrhona, Madagascar vanilla bean', 'Ecuador Arriba · Whole Milk', 'assets/images/menu-hot-chocolate.jpg', 0, 4],
      ['iced-coffee', 'Iced Coffee', 'drinks', 260, 'Refreshing cold brew', '18-hour slow steep, stone fruit, cacao nib finish', 'Kenya Nyeri · Crystal Ice', 'assets/images/menu-iced-coffee.jpg', 0, 5],
      ['chai-latte', 'Chai Latte', 'drinks', 280, 'Spiced tea blend', 'Crushed green cardamom, Ceylon cinnamon, ginger root', 'Assam Second Flush · Steamed Oat/Dairy', 'assets/images/menu-chai-latte.jpg', 0, 6],
      // Pastries (6 required items, prices in BDT ৳)
      ['croissant', 'Croissant', 'pastries', 220, 'Flaky and buttery', '27-layer laminated French cultured butter, honeycomb crumb', 'Baked 6:00 AM Daily', 'assets/images/menu-croissant.jpg', 1, 7],
      ['blueberry-muffin', 'Blueberry Muffin', 'pastries', 250, 'Bursting with berries', 'Wild Maine blueberries, lemon zest, raw turbinado crust', 'Small-Batch Morning Bake', 'assets/images/menu-blueberry-muffin.jpg', 0, 8],
      ['cinnamon-roll', 'Cinnamon Roll', 'pastries', 280, 'Sweet and gooey', 'Korintje cinnamon swirl, browned-butter cream glaze', 'Served Warm Until Noon', 'assets/images/menu-cinnamon-roll.jpg', 1, 9],
      ['chocolate-chip-cookie', 'Chocolate Chip Cookie', 'pastries', 180, 'Classic favorite', 'Valrhona dark chunks, Maldon flaky sea salt, brown butter', 'Crisp Edge · Soft Center', 'assets/images/menu-cookie.jpg', 0, 10],
      ['scone', 'Scone', 'pastries', 210, 'Perfect with tea', 'Clotted cream crumb, Madagascar vanilla, golden sugar crust', 'Traditional Devonshire Style', 'assets/images/menu-scone.jpg', 0, 11],
      ['danish-pastry', 'Danish Pastry', 'pastries', 250, 'Fruity and sweet', 'Orchard compote, whipped mascarpone custard, crisp pastry', 'Seasonal Fruit Glaze', 'assets/images/menu-danish.jpg', 0, 12],
    ];

    for (const item of items) insertMenu.run(...item);
  }

  const teamCount = db.prepare('SELECT COUNT(*) AS count FROM team_members').get().count;
  if (teamCount === 0) {
    const insertTeam = db.prepare(`
      INSERT INTO team_members (name, role, bio, specialty, image_url, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const team = [
      ['MD. Easin Shahmir', 'Founder & Chief Executive Officer', 'Founder and principal owner guiding the vision, direct-trade specialty sourcing, and uncompromising hospitality standard of Easins Coffee.', 'Executive Vision & Brand Leadership', 'assets/images/team-yasin-sabir.webp', 1],
      ['Al Amin', 'Co-Founder & Chief Operations Officer', 'Oversees daily roastery logistics, quality assurance, supply partnerships, and operational excellence across every guest touchpoint.', 'Operations & Strategic Growth', 'assets/images/team-cofounder-1.jpg', 2],
      ['Mahmudul Hasan Nayeem', 'Co-Founder & Director of Craft & Hospitality', 'Leads barista training, seasonal beverage curation, and warm guest experience across the espresso bar and bakery hearth.', 'Craft Standards & Guest Experience', 'assets/images/team-cofounder-2.jpg', 3],
    ];

    for (const member of team) insertTeam.run(...member);
  } else {
    // Keep Founder bio aligned with Easins Coffee brand and co-founder spelling updated
    db.prepare(`
      UPDATE team_members
      SET bio = REPLACE(bio, 'Local Coffee Shop', 'Easins Coffee')
      WHERE bio LIKE '%Local Coffee Shop%'
    `).run();
    db.prepare(`
      UPDATE team_members
      SET name = 'Mahmudul Hasan Nayeem'
      WHERE name = 'Mahmudul Hasan Naim'
    `).run();
  }

  const galleryCount = db.prepare('SELECT COUNT(*) AS count FROM gallery_items').get().count;
  if (galleryCount === 0) {
    const insertGallery = db.prepare(`
      INSERT INTO gallery_items (title, caption, image_url, fallback_url, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);

    const gallery = [
      ['Coffee Cup', 'Morning light catching freshly pulled single-origin espresso in stoneware.', 'assets/images/gallery-coffee-cup.jpg', 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=85', 1],
      ['Coffee Shop', 'Warm timber, brass fixtures, and quiet conversation at the espresso bar.', 'assets/images/gallery-coffee-shop.jpg', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=85', 2],
      ['Pastries', 'Golden laminated croissants and seasonal bakes fresh off the hearth.', 'assets/images/gallery-pastries.jpg', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1200&q=85', 3],
      ['Coffee Beans', 'Small-batch roasted Arabica cherries cooled on perforated bronze trays.', 'assets/images/gallery-coffee-beans.jpg', 'https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&w=1200&q=85', 4],
      ['Coffee Shop Interior', 'Sun-drenched corners designed for unhurried mornings and creative focus.', 'assets/images/gallery-interior.jpg', 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=1200&q=85', 5],
      ['Latte Art', 'Velvety microfoam poured freehand into caramel-toned crema.', 'assets/images/gallery-latte-art.jpg', 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=85', 6],
    ];

    for (const g of gallery) insertGallery.run(...g);
  }
}

seedDatabase();

function getMenuItems(category = null, includeUnavailable = false) {
  const availClause = includeUnavailable ? '' : 'is_available = 1 AND ';
  if (category && (category === 'drinks' || category === 'pastries')) {
    return db.prepare(`SELECT * FROM menu_items WHERE ${availClause}category = ? ORDER BY sort_order ASC`).all(category);
  }
  const where = includeUnavailable ? '' : 'WHERE is_available = 1 ';
  return db.prepare(`SELECT * FROM menu_items ${where}ORDER BY sort_order ASC`).all();
}

function updateMenuItem(slug, { price, is_available }) {
  const existing = db.prepare('SELECT * FROM menu_items WHERE slug = ?').get(slug);
  if (!existing) return null;
  const newPrice = typeof price === 'number' && price > 0 ? Math.round(price * 100) / 100 : existing.price;
  const newAvail = typeof is_available === 'boolean' ? (is_available ? 1 : 0) : existing.is_available;
  db.prepare('UPDATE menu_items SET price = ?, is_available = ? WHERE slug = ?').run(newPrice, newAvail, slug);
  return db.prepare('SELECT * FROM menu_items WHERE slug = ?').get(slug);
}

function createMenuItem({ name, category, price, description, tasting_notes, origin, image_url }) {
  const baseSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'special';
  const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM menu_items').get().m;
  const fallbackImg = category === 'drinks' ? 'assets/images/menu-espresso.jpg' : 'assets/images/menu-croissant.jpg';
  db.prepare(`
    INSERT INTO menu_items (slug, name, category, price, description, tasting_notes, origin, image_url, featured, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(slug, name, category, Math.round(price * 100) / 100, description, tasting_notes || description, origin || 'Easins Roastery', image_url || fallbackImg, maxOrder + 1);
  return db.prepare('SELECT * FROM menu_items WHERE slug = ?').get(slug);
}

function getTeamMembers() {
  return db.prepare('SELECT * FROM team_members ORDER BY sort_order ASC').all();
}

function getGalleryItems() {
  return db.prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC').all();
}

function createContactMessage({ name, email, subject, message }) {
  const result = db.prepare(`
    INSERT INTO contact_messages (name, email, subject, message)
    VALUES (?, ?, ?, ?)
  `).run(name, email, subject, message);
  return db.prepare('SELECT * FROM contact_messages WHERE id = ?').get(Number(result.lastInsertRowid));
}

function listContactMessages() {
  return db.prepare('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 100').all();
}

function deleteContactMessage(id) {
  const res = db.prepare('DELETE FROM contact_messages WHERE id = ?').run(id);
  return res.changes > 0;
}

function createReservation({ guest_name, guest_email, party_size, reservation_date, reservation_time, seating_preference }) {
  const code = 'EC-RES-' + Math.random().toString(36).substring(2, 7).toUpperCase();
  db.prepare(`
    INSERT INTO reservations (confirmation_code, guest_name, guest_email, party_size, reservation_date, reservation_time, seating_preference)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(code, guest_name, guest_email, party_size, reservation_date, reservation_time, seating_preference || 'Tasting Bar');
  return db.prepare('SELECT * FROM reservations WHERE confirmation_code = ?').get(code);
}

function listReservations() {
  return db.prepare('SELECT * FROM reservations ORDER BY id DESC LIMIT 100').all();
}

function updateReservationStatus(code, status) {
  const res = db.prepare('UPDATE reservations SET status = ? WHERE confirmation_code = ?').run(status, code);
  if (res.changes === 0) return null;
  return db.prepare('SELECT * FROM reservations WHERE confirmation_code = ?').get(code);
}

function createOrder({ customer_name, customer_email, customer_phone, pickup_time, notes, items }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Order must include at least one item.');
  }

  const findItem = db.prepare('SELECT id, name, price FROM menu_items WHERE slug = ? AND is_available = 1');
  const resolvedItems = [];
  let totalAmount = 0;

  for (const entry of items) {
    const qty = Number(entry.quantity);
    if (!entry.slug || !Number.isInteger(qty) || qty <= 0 || qty > 50) {
      throw new Error('Invalid item or quantity.');
    }
    const dbItem = findItem.get(entry.slug);
    if (!dbItem) {
      throw new Error(`Unavailable or unknown menu item: ${entry.slug}`);
    }
    totalAmount += dbItem.price * qty;
    resolvedItems.push({ ...dbItem, quantity: qty });
  }

  totalAmount = Math.round(totalAmount * 100) / 100;
  const orderNumber = 'EC-' + Date.now().toString(36).toUpperCase().slice(-5) + '-' + Math.floor(100 + Math.random() * 900);

  db.exec('BEGIN IMMEDIATE');
  try {
    const orderRes = db.prepare(`
      INSERT INTO orders (order_number, customer_name, customer_email, customer_phone, pickup_time, notes, total_amount)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(orderNumber, customer_name, customer_email, customer_phone || '', pickup_time, notes || '', totalAmount);
    const orderId = Number(orderRes.lastInsertRowid);

    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const ri of resolvedItems) {
      insertOrderItem.run(orderId, ri.id, ri.name, ri.price, ri.quantity);
    }

    db.exec('COMMIT');
    return getOrderByNumber(orderNumber);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function getOrderByNumber(orderNumber) {
  const order = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
  if (!order) return null;
  const items = db.prepare('SELECT item_name, unit_price, quantity FROM order_items WHERE order_id = ?').all(order.id);
  return { ...order, items };
}

function listOrders() {
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 100').all();
  const itemStmt = db.prepare('SELECT item_name, unit_price, quantity FROM order_items WHERE order_id = ?');
  return orders.map((o) => ({ ...o, items: itemStmt.all(o.id) }));
}

function updateOrderStatus(orderNumber, status) {
  const res = db.prepare('UPDATE orders SET status = ? WHERE order_number = ?').run(status, orderNumber);
  if (res.changes === 0) return null;
  return getOrderByNumber(orderNumber);
}

function subscribeNewsletter(email) {
  db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(email.toLowerCase());
  return db.prepare('SELECT * FROM newsletter_subscribers WHERE email = ?').get(email.toLowerCase());
}

function listSubscribers() {
  return db.prepare('SELECT * FROM newsletter_subscribers ORDER BY id DESC LIMIT 100').all();
}

function getStats() {
  return {
    menuItems: db.prepare('SELECT COUNT(*) AS c FROM menu_items').get().c,
    availableMenuItems: db.prepare('SELECT COUNT(*) AS c FROM menu_items WHERE is_available = 1').get().c,
    teamMembers: db.prepare('SELECT COUNT(*) AS c FROM team_members').get().c,
    galleryItems: db.prepare('SELECT COUNT(*) AS c FROM gallery_items').get().c,
    orders: db.prepare('SELECT COUNT(*) AS c FROM orders').get().c,
    revenue: Math.round((db.prepare("SELECT COALESCE(SUM(total_amount), 0) AS s FROM orders WHERE status != 'cancelled'").get().s) * 100) / 100,
    reservations: db.prepare('SELECT COUNT(*) AS c FROM reservations').get().c,
    contactMessages: db.prepare('SELECT COUNT(*) AS c FROM contact_messages').get().c,
    subscribers: db.prepare('SELECT COUNT(*) AS c FROM newsletter_subscribers').get().c,
  };
}

module.exports = {
  db,
  DB_PATH,
  getMenuItems,
  updateMenuItem,
  createMenuItem,
  getTeamMembers,
  getGalleryItems,
  createContactMessage,
  listContactMessages,
  deleteContactMessage,
  createReservation,
  listReservations,
  updateReservationStatus,
  createOrder,
  getOrderByNumber,
  listOrders,
  updateOrderStatus,
  subscribeNewsletter,
  listSubscribers,
  getStats,
};
