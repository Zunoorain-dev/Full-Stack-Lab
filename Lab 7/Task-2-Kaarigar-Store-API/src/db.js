// Persistent storage with SQLite, using Node's BUILT-IN driver (node:sqlite) -
// no native npm package to compile. Data lives in data/kaarigar.db and
// survives server restarts. Tests use ':memory:'.

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './lib/security.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_DB_FILE = join(ROOT, 'data', 'kaarigar.db');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT    NOT NULL,
  email          TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash  TEXT    NOT NULL,
  role           TEXT    NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  token_version  INTEGER NOT NULL DEFAULT 0,          -- bumped on logout to kill old tokens
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT    NOT NULL,
  category     TEXT    NOT NULL,
  origin       TEXT    NOT NULL,
  description  TEXT    NOT NULL DEFAULT '',
  price        INTEGER NOT NULL CHECK (price > 0),     -- whole rupees
  stock        INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image        TEXT,
  is_active    INTEGER NOT NULL DEFAULT 1,             -- soft delete keeps old orders valid
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author      TEXT    NOT NULL,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT    NOT NULL,
  verified    INTEGER NOT NULL DEFAULT 0,              -- 1 = reviewer bought this product
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, user_id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  qty         INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 10),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id              TEXT    PRIMARY KEY,                 -- e.g. KG-20261206-4F2A
  user_id         INTEGER NOT NULL REFERENCES users(id),
  status          TEXT    NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_method  TEXT    NOT NULL CHECK (payment_method IN ('cod', 'card', 'easypaisa', 'jazzcash')),
  subtotal        INTEGER NOT NULL,
  shipping_fee    INTEGER NOT NULL,
  total           INTEGER NOT NULL,
  ship_name       TEXT    NOT NULL,
  ship_phone      TEXT    NOT NULL,
  ship_address    TEXT    NOT NULL,
  ship_city       TEXT    NOT NULL,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  order_id    TEXT    NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id  INTEGER NOT NULL REFERENCES products(id),
  name        TEXT    NOT NULL,                        -- copied so history never changes
  unit_price  INTEGER NOT NULL,
  qty         INTEGER NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
`;

// Same catalogue as the Lab 3 Kaarigar front end, plus stock levels
const SEED_PRODUCTS = [
  ['Multani Blue Pottery Vase', 'Pottery', 'Multan', 'Hand-thrown and painted with cobalt and turquoise glaze in the kashi-kari style of Multan. About 30 cm tall.', 3800, 14, 'images/vase.svg'],
  ['Hala Ajrak Shawl', 'Textiles', 'Hala, Sindh', 'Block-printed cotton ajrak dyed with indigo and madder in up to 16 stages. 2.5 m long.', 4500, 20, 'images/ajrak.svg'],
  ['Peshawari Chappal', 'Footwear', 'Peshawar', 'Full-grain leather with a tyre-rubber sole and hand-stitched straps. Available in sizes 7-11.', 6200, 9, 'images/chappal.svg'],
  ['Truck-Art Kettle', 'Home Decor', 'Karachi', 'A steel kettle hand-painted by truck artists in bright floral and geometric motifs. Decorative use.', 2900, 25, 'images/kettle.svg'],
  ['Onyx Marble Bowl', 'Home Decor', 'Chagai, Balochistan', 'Carved from a single block of green onyx and hand-polished. 20 cm wide.', 3400, 7, 'images/onyx.svg'],
  ['Swati Embroidered Cushion', 'Textiles', 'Swat', 'Cushion cover with dense Swati embroidery on black cotton. 16 x 16 in, zip closure.', 1800, 30, 'images/cushion.svg'],
  ['Camel-Skin Lamp', 'Home Decor', 'Multan', 'Translucent camel-skin shade painted with naqashi work. Includes E27 holder.', 5600, 5, 'images/lamp.svg'],
  ['Chitrali Pakol Cap', 'Textiles', 'Chitral', 'Rolled-brim woollen cap hand-made from Chitrali patti wool. Sizes S, M, L.', 1500, 40, 'images/pakol.svg']
];

const SEED_REVIEWS = [
  [1, 'Ayesha R.', 5, 'The blue is even richer in person. Arrived very well packed.'],
  [3, 'Hamza T.', 4, 'Proper Peshawari quality. Took a week to soften up.'],
  [2, 'Sana M.', 5, 'Bought it as a gift for my mother. The colours did not run after washing.'],
  [7, 'Bilal K.', 5, 'Looks beautiful in the corner of our drawing room at night.'],
  [4, 'Zoya F.', 4, 'Brightest thing in my kitchen. Smaller than I expected.'],
  [5, 'Usman A.', 5, 'Heavy, cool to the touch and the green banding is lovely.']
];

export const DEMO_ACCOUNTS = {
  admin: { name: 'Kaarigar Admin', email: 'admin@kaarigar.pk', password: 'Admin@123' },
  customer: { name: 'Shahzeb Hussain', email: 'shahzeb@kaarigar.pk', password: 'Shahzeb@123' }
};

/** Runs fn inside BEGIN/COMMIT; any error rolls everything back. */
export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function seed(db) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM products').get();
  if (n > 0) return;

  transaction(db, () => {
    const addProduct = db.prepare(
      'INSERT INTO products (name, category, origin, description, price, stock, image) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    SEED_PRODUCTS.forEach((p) => addProduct.run(...p));

    const addReview = db.prepare('INSERT INTO reviews (product_id, author, rating, comment) VALUES (?, ?, ?, ?)');
    SEED_REVIEWS.forEach((r) => addReview.run(...r));

    const addUser = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    addUser.run(DEMO_ACCOUNTS.admin.name, DEMO_ACCOUNTS.admin.email, hashPassword(DEMO_ACCOUNTS.admin.password), 'admin');
    addUser.run(DEMO_ACCOUNTS.customer.name, DEMO_ACCOUNTS.customer.email, hashPassword(DEMO_ACCOUNTS.customer.password), 'customer');
  });
}

export function openDatabase(file = process.env.DB_FILE || DEFAULT_DB_FILE) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
  db.exec(SCHEMA);
  seed(db);
  return db;
}
