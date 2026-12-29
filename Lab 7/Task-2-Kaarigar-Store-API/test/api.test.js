// End-to-end tests against an in-memory SQLite database.
// Run: npm test

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.NODE_ENV = 'test';
const { openDatabase, DEMO_ACCOUNTS } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');

let server;
let base;
let db;

before(async () => {
  db = openDatabase(':memory:');
  server = createApp(db).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  db.close();
});

async function call(method, path, { body, token } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

async function login(account) {
  const res = await call('POST', '/api/auth/login', { body: { email: account.email, password: account.password } });
  assert.equal(res.status, 200);
  return res.body.data.token;
}

const checkout = {
  fullName: 'Shahzeb Hussain',
  phone: '03001234567',
  address: 'House 12, Street 4, E-9',
  city: 'Islamabad',
  paymentMethod: 'cod'
};

// ---------------------------------------------------------------- auth
test('signup, login, me and logout (old token stops working)', async () => {
  const signup = await call('POST', '/api/auth/signup', { body: { name: 'Test Buyer', email: 'buyer@test.pk', password: 'buyer1234' } });
  assert.equal(signup.status, 201);
  assert.equal(signup.body.data.user.role, 'customer');
  assert.equal(signup.body.data.user.password_hash, undefined);

  assert.equal((await call('POST', '/api/auth/signup', { body: { name: 'Again', email: 'BUYER@test.pk', password: 'buyer1234' } })).status, 409);
  assert.equal((await call('POST', '/api/auth/signup', { body: { name: 'Weak', email: 'weak@test.pk', password: 'short' } })).status, 400);
  assert.equal((await call('POST', '/api/auth/login', { body: { email: 'buyer@test.pk', password: 'wrongpass1' } })).status, 401);

  const token = signup.body.data.token;
  assert.equal((await call('GET', '/api/auth/me', { token })).body.data.email, 'buyer@test.pk');
  assert.equal((await call('POST', '/api/auth/logout', { token })).status, 200);
  assert.equal((await call('GET', '/api/auth/me', { token })).status, 401);
});

test('forged or missing tokens are rejected', async () => {
  assert.equal((await call('GET', '/api/cart')).status, 401);
  assert.equal((await call('GET', '/api/cart', { token: 'abc.def' })).status, 401);
  // take a real token and swap its payload for "I am admin" - the signature no longer matches
  const real = await login(DEMO_ACCOUNTS.customer);
  const signature = real.split('.')[1];
  const forgedPayload = Buffer.from(JSON.stringify({ sub: 1, role: 'admin', ver: 0, exp: 9999999999 })).toString('base64url');
  assert.equal((await call('GET', '/api/cart', { token: `${forgedPayload}.${signature}` })).status, 401);
});

// ---------------------------------------------------------------- products
test('browse products: search, filter, sort, paginate, categories', async () => {
  const all = await call('GET', '/api/products');
  assert.equal(all.body.meta.total, 8);

  const textiles = await call('GET', '/api/products?category=Textiles&sort=price');
  assert.deepEqual(textiles.body.data.map((p) => p.price), [1500, 1800, 4500]);

  const search = await call('GET', '/api/products?q=multan');
  assert.equal(search.body.meta.total, 2);

  const range = await call('GET', '/api/products?minPrice=3000&maxPrice=4000');
  assert.ok(range.body.data.every((p) => p.price >= 3000 && p.price <= 4000));

  const paged = await call('GET', '/api/products?limit=3&page=3');
  assert.equal(paged.body.data.length, 2);

  assert.equal((await call('GET', '/api/products?sort=random')).status, 400);
  assert.equal((await call('GET', '/api/products/categories')).body.data.length, 4);

  const vase = await call('GET', '/api/products/1');
  assert.equal(vase.body.data.rating, 5);
  assert.equal((await call('GET', '/api/products/999')).status, 404);
});

test('only admin can add, edit and remove products', async () => {
  const customer = await login(DEMO_ACCOUNTS.customer);
  const admin = await login(DEMO_ACCOUNTS.admin);
  const product = { name: 'Sindhi Rilli Quilt', category: 'Textiles', origin: 'Thar', price: 8500, stock: 4 };

  assert.equal((await call('POST', '/api/products', { body: product })).status, 401);
  assert.equal((await call('POST', '/api/products', { body: product, token: customer })).status, 403);
  assert.equal((await call('POST', '/api/products', { body: { ...product, price: -5 }, token: admin })).status, 400);

  const created = await call('POST', '/api/products', { body: product, token: admin });
  assert.equal(created.status, 201);
  const id = created.body.data.id;

  const edited = await call('PATCH', `/api/products/${id}`, { body: { price: 7999 }, token: admin });
  assert.equal(edited.body.data.price, 7999);

  assert.equal((await call('DELETE', `/api/products/${id}`, { token: admin })).status, 200);
  assert.equal((await call('GET', `/api/products/${id}`)).status, 404);
});

// ---------------------------------------------------------------- cart + orders
test('cart: add, merge, limits, delivery rule', async () => {
  const token = await login(DEMO_ACCOUNTS.customer);
  await call('DELETE', '/api/cart', { token });

  const first = await call('POST', '/api/cart/items', { body: { productId: 8, qty: 2 }, token });
  assert.equal(first.status, 201);
  assert.equal(first.body.data.totals.subtotal, 3000);
  assert.equal(first.body.data.totals.shippingFee, 250); // below Rs 5,000

  const merged = await call('POST', '/api/cart/items', { body: { productId: 8, qty: 2 }, token });
  assert.equal(merged.body.data.lines[0].qty, 4);
  assert.equal(merged.body.data.totals.shippingFee, 0); // Rs 6,000 -> free

  assert.equal((await call('POST', '/api/cart/items', { body: { productId: 8, qty: 7 }, token })).status, 400); // > 10
  assert.equal((await call('POST', '/api/cart/items', { body: { productId: 7, qty: 6 }, token })).status, 409); // only 5 lamps
  assert.equal((await call('PATCH', '/api/cart/items/8', { body: { qty: 1 }, token })).body.data.totals.subtotal, 1500);
  assert.equal((await call('DELETE', '/api/cart/items/3', { token })).status, 404);
});

test('checkout reduces stock, empties cart; cancel restores stock', async () => {
  const token = await login(DEMO_ACCOUNTS.customer);
  await call('DELETE', '/api/cart', { token });
  const stockBefore = (await call('GET', '/api/products/3')).body.data.stock;

  await call('POST', '/api/cart/items', { body: { productId: 3, qty: 2 }, token });
  assert.equal((await call('POST', '/api/orders', { body: { ...checkout, phone: '123' }, token })).status, 400);

  const order = await call('POST', '/api/orders', { body: checkout, token });
  assert.equal(order.status, 201);
  assert.match(order.body.data.id, /^KG-\d{8}-[0-9A-F]{4}$/);
  assert.equal(order.body.data.total, 12400);
  assert.equal((await call('GET', '/api/products/3')).body.data.stock, stockBefore - 2);
  assert.equal((await call('GET', '/api/cart', { token })).body.data.lines.length, 0);
  assert.equal((await call('POST', '/api/orders', { body: checkout, token })).status, 400); // empty cart

  const cancelled = await call('POST', `/api/orders/${order.body.data.id}/cancel`, { token });
  assert.equal(cancelled.body.data.status, 'cancelled');
  assert.equal((await call('GET', '/api/products/3')).body.data.stock, stockBefore);
  assert.equal((await call('POST', `/api/orders/${order.body.data.id}/cancel`, { token })).status, 409);
});

test('order privacy and admin status flow', async () => {
  const customer = await login(DEMO_ACCOUNTS.customer);
  const admin = await login(DEMO_ACCOUNTS.admin);
  const other = (await call('POST', '/api/auth/signup', { body: { name: 'Other User', email: 'other@test.pk', password: 'other1234' } })).body.data.token;

  await call('POST', '/api/cart/items', { body: { productId: 2, qty: 1 }, token: customer });
  const { id } = (await call('POST', '/api/orders', { body: checkout, token: customer })).body.data;

  assert.equal((await call('GET', `/api/orders/${id}`, { token: other })).status, 404);
  assert.equal((await call('GET', `/api/orders/${id}`, { token: admin })).status, 200);
  assert.equal((await call('PATCH', `/api/orders/${id}/status`, { body: { status: 'shipped' }, token: customer })).status, 403);
  assert.equal((await call('PATCH', `/api/orders/${id}/status`, { body: { status: 'delivered' }, token: admin })).status, 409);

  for (const status of ['confirmed', 'shipped', 'delivered']) {
    assert.equal((await call('PATCH', `/api/orders/${id}/status`, { body: { status }, token: admin })).body.data.status, status);
  }
  assert.equal((await call('POST', `/api/orders/${id}/cancel`, { token: customer })).status, 409);

  const mine = await call('GET', '/api/orders?status=delivered', { token: customer });
  assert.ok(mine.body.data.some((o) => o.id === id));
  assert.equal((await call('GET', '/api/orders', { token: other })).body.count, 0);
});

// ---------------------------------------------------------------- reviews
test('reviews: one per user, verified buyer flag, owner-only edit', async () => {
  const customer = await login(DEMO_ACCOUNTS.customer);
  const other = await login({ email: 'other@test.pk', password: 'other1234' });

  // customer bought product 2 in the previous test -> verified
  const review = await call('POST', '/api/products/2/reviews', { body: { rating: 4, comment: 'Lovely colours, soft cotton.' }, token: customer });
  assert.equal(review.status, 201);
  assert.equal(review.body.data.verified, 1);
  assert.equal((await call('POST', '/api/products/2/reviews', { body: { rating: 5, comment: 'Second try here' }, token: customer })).status, 409);

  const unverified = await call('POST', '/api/products/2/reviews', { body: { rating: 3, comment: 'Saw it at a friend.' }, token: other });
  assert.equal(unverified.body.data.verified, 0);
  assert.equal((await call('POST', '/api/products/2/reviews', { body: { rating: 9, comment: 'too many stars' }, token: other })).status, 400);

  const id = review.body.data.id;
  assert.equal((await call('PATCH', `/api/reviews/${id}`, { body: { rating: 5 }, token: other })).status, 403);
  assert.equal((await call('PATCH', `/api/reviews/${id}`, { body: { rating: 5 }, token: customer })).body.data.rating, 5);

  const summary = await call('GET', '/api/products/2/reviews');
  assert.equal(summary.body.summary.count, 3);
  assert.equal((await call('DELETE', `/api/reviews/${id}`, { token: customer })).status, 200);
});

// ---------------------------------------------------------------- persistence
test('data survives closing and reopening the database file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kaarigar-'));
  const file = join(dir, 'store.db');
  try {
    const first = openDatabase(file);
    first.prepare('UPDATE products SET stock = 123 WHERE id = 1').run();
    first.close();

    const second = openDatabase(file); // seed must NOT run again
    assert.equal(second.prepare('SELECT stock FROM products WHERE id = 1').get().stock, 123);
    assert.equal(second.prepare('SELECT COUNT(*) AS n FROM products').get().n, 8);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
