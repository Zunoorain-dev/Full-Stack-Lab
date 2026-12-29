// End-to-end tests for the Lab 9 request flow. Run: npm test (builds first)
process.env.FLOW_LOG = 'off';

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../dist/main.js');
const { StoreService } = require('../dist/store/store.service.js');

let app;
let base;

before(async () => {
  app = await createApp();
  await app.listen(0);
  base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
});
after(() => app.close());
beforeEach(() => app.get(StoreService).reset());

const ADMIN = { 'x-role': 'admin' };
const customer = (id) => ({ 'x-role': 'customer', 'x-customer-id': id });

async function call(method, path, { body, headers = {} } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
}

const goodProduct = { name: 'Kashmiri Pashmina Stole', category: 'Textiles', origin: 'Neelum Valley', price: 9500, stock: 6 };
const checkout = { fullName: 'Shahzeb Hussain', phone: '03001234567', address: 'House 12, Street 4, E-9', city: 'Islamabad', paymentMethod: 'cod' };

// ---------------------------------------------------------------- the flow itself
test('successful request passes every stage in order', async () => {
  const res = await call('POST', '/products', { body: goodProduct, headers: ADMIN });
  assert.equal(res.status, 201);
  assert.equal(
    res.headers.get('x-request-flow'),
    '1-middleware > 2-guard > 3-interceptor > 4-pipe > 5-controller > 6-interceptor'
  );
  assert.match(res.headers.get('x-response-time'), /^\d+ms$/);
  assert.ok(res.headers.get('x-request-id'));
  assert.equal(res.body.success, true); // envelope added by the interceptor
  assert.ok(res.body.meta.requestId);
});

test('guard stops the request before the pipe and controller', async () => {
  const res = await call('POST', '/products', { body: { name: 'x' }, headers: { 'x-role': 'customer', 'x-customer-id': 'ali' } });
  assert.equal(res.status, 403);
  assert.equal(res.headers.get('x-request-flow'), '1-middleware > 2-guard > 7-filter');
  assert.equal(res.body.success, false);
  assert.equal(res.body.error, 'FORBIDDEN');

  const noHeader = await call('POST', '/products', { body: goodProduct });
  assert.equal(noHeader.status, 401);
});

test('pipe stops a bad body before the controller and lists every problem', async () => {
  const res = await call('POST', '/products', {
    body: { name: 'ab', category: 'Toys', price: 5, stock: -1, prise: 100 },
    headers: ADMIN
  });
  assert.equal(res.status, 400);
  assert.equal(res.headers.get('x-request-flow'), '1-middleware > 2-guard > 3-interceptor > 4-pipe > 7-filter');
  const text = res.body.messages.join(' | ');
  for (const field of ['name', 'category', 'origin', 'price', 'stock', 'prise']) assert.match(text, new RegExp(field));
});

test('custom id pipes convert and validate params', async () => {
  assert.equal((await call('GET', '/products/abc')).status, 400);
  assert.equal((await call('GET', '/products/0')).status, 400);
  const ok = await call('GET', '/products/3');
  assert.equal(ok.body.data.name, 'Peshawari Chappal');
  assert.equal((await call('GET', '/products/99')).status, 404);
  assert.equal((await call('GET', '/orders/xyz', { headers: ADMIN })).status, 400);
});

test('exception filter gives one error shape, also for unknown routes and bad JSON', async () => {
  const missing = await call('GET', '/nothing-here');
  assert.equal(missing.status, 404);
  assert.deepEqual(Object.keys(missing.body).sort(), ['error', 'messages', 'method', 'path', 'requestId', 'statusCode', 'success', 'timestamp'].sort());

  const badJson = await call('POST', '/products', { body: '{"name": ', headers: ADMIN });
  assert.equal(badJson.status, 400);
  assert.equal(badJson.body.success, false);
});

// ---------------------------------------------------------------- products
test('query DTO converts and validates query strings', async () => {
  const res = await call('GET', '/products?category=Textiles&sort=price&limit=2&page=1');
  assert.deepEqual(res.body.data.map((p) => p.price), [1500, 1800]);
  assert.deepEqual(res.body.meta.pagination, { total: 3, page: 1, limit: 2, pages: 2 });

  assert.equal((await call('GET', '/products?q=multan')).body.meta.pagination.total, 2);
  assert.equal((await call('GET', '/products?limit=500')).status, 400);
  assert.equal((await call('GET', '/products?minPrice=5000&maxPrice=1000')).status, 400);
  assert.equal((await call('GET', '/products?color=red')).status, 400);
});

test('admin can update and delete products', async () => {
  const updated = await call('PATCH', '/products/4', { body: { price: 3100 }, headers: ADMIN });
  assert.equal(updated.body.data.price, 3100);
  assert.equal((await call('PATCH', '/products/4', { body: {}, headers: ADMIN })).status, 400);
  assert.equal((await call('POST', '/products', { body: { ...goodProduct, name: 'Truck-Art Kettle' }, headers: ADMIN })).status, 409);
  assert.equal((await call('DELETE', '/products/4', { headers: ADMIN })).status, 200);
  assert.equal((await call('GET', '/products/4')).status, 404);
});

// ---------------------------------------------------------------- cart / orders / reviews
test('each customer has their own cart with the Lab 3 delivery rule', async () => {
  const ali = customer('ali');
  const sara = customer('sara');

  let cart = (await call('POST', '/cart/items', { body: { productId: 8, qty: 2 }, headers: ali })).body.data;
  assert.equal(cart.subtotal, 3000);
  assert.equal(cart.shippingFee, 250);
  cart = (await call('POST', '/cart/items', { body: { productId: 8, qty: 2 }, headers: ali })).body.data;
  assert.equal(cart.shippingFee, 0); // Rs 6,000 -> free delivery

  assert.equal((await call('GET', '/cart', { headers: sara })).body.data.items, 0);
  assert.equal((await call('POST', '/cart/items', { body: { productId: 8, qty: 7 }, headers: ali })).status, 409); // > 10
  assert.equal((await call('POST', '/cart/items', { body: { productId: 7, qty: 6 }, headers: sara })).status, 409); // stock 5
  assert.equal((await call('GET', '/cart', { headers: { 'x-role': 'customer' } })).status, 401);
  assert.equal((await call('GET', '/cart', { headers: ADMIN })).status, 403);
});

test('checkout, privacy, cancel and admin status flow', async () => {
  const ali = customer('ali');
  await call('POST', '/cart/items', { body: { productId: 3, qty: 2 }, headers: ali });
  assert.equal((await call('POST', '/orders', { body: { ...checkout, phone: '12345' }, headers: ali })).status, 400);

  const order = (await call('POST', '/orders', { body: checkout, headers: ali })).body.data;
  assert.equal(order.id, 'KG-1001');
  assert.equal(order.total, 12400);
  assert.equal((await call('GET', '/products/3')).body.data.stock, 7);
  assert.equal((await call('POST', '/orders', { body: checkout, headers: ali })).status, 400); // empty cart

  assert.equal((await call('GET', '/orders/kg-1001', { headers: customer('sara') })).status, 404);
  assert.equal((await call('GET', '/orders/kg-1001', { headers: ali })).body.data.id, 'KG-1001'); // pipe upper-cases

  assert.equal((await call('PATCH', '/orders/KG-1001/status', { body: { status: 'delivered' }, headers: ADMIN })).status, 409);
  assert.equal((await call('PATCH', '/orders/KG-1001/status', { body: { status: 'confirmed' }, headers: ADMIN })).body.data.status, 'confirmed');

  const cancelled = await call('POST', '/orders/KG-1001/cancel', { headers: ali });
  assert.equal(cancelled.body.data.status, 'cancelled');
  assert.equal((await call('GET', '/products/3')).body.data.stock, 9); // stock restored
  assert.equal((await call('GET', '/orders?status=cancelled', { headers: ADMIN })).body.data.length, 1);
});

test('reviews: one per customer, verified buyer flag', async () => {
  const ali = customer('ali');
  await call('POST', '/cart/items', { body: { productId: 2, qty: 1 }, headers: ali });
  await call('POST', '/orders', { body: checkout, headers: ali });

  const review = await call('POST', '/products/2/reviews', { body: { rating: 5, comment: '  Beautiful ajrak, soft cotton. ' }, headers: ali });
  assert.equal(review.status, 201);
  assert.equal(review.body.data.verifiedBuyer, true);
  assert.equal(review.body.data.comment, 'Beautiful ajrak, soft cotton.'); // trimmed by the DTO
  assert.equal((await call('POST', '/products/2/reviews', { body: { rating: 4, comment: 'Second one' }, headers: ali })).status, 409);
  assert.equal((await call('POST', '/products/2/reviews', { body: { rating: 6, comment: 'Too many stars' }, headers: customer('sara') })).status, 400);

  const list = await call('GET', '/products/2/reviews');
  assert.equal(list.body.data.count, 2);
});
