// /api/orders - checkout, order history, cancel, admin status updates

import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { ApiError } from '../lib/errors.js';
import { validate, required, text, matches, oneOf } from '../lib/validator.js';
import { requireLogin, requireAdmin } from '../middleware/auth.js';
import { transaction } from '../db.js';
import { readCart } from './cart.routes.js';

const PAYMENT_METHODS = ['cod', 'card', 'easypaisa', 'jazzcash'];

const checkoutSchema = {
  fullName: [required(), text(3, 60)],
  phone: [required(), matches(/^03\d{9}$/, 'must be 11 digits like 03001234567')],
  address: [required(), text(8, 200)],
  city: [required(), text(2, 40)],
  paymentMethod: [required(), oneOf(PAYMENT_METHODS)]
};

// which status can follow which (admin side)
const NEXT_STATUS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
};
const CUSTOMER_CANCELLABLE = ['pending', 'confirmed'];

function newOrderId() {
  const day = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `KG-${day}-${randomBytes(2).toString('hex').toUpperCase()}`;
}

export default function orderRoutes(db) {
  const router = Router();
  router.use(requireLogin);

  const q = {
    order: db.prepare(
      `SELECT id, user_id AS userId, status, payment_method AS paymentMethod, subtotal, shipping_fee AS shippingFee, total,
              ship_name AS fullName, ship_phone AS phone, ship_address AS address, ship_city AS city,
              created_at AS createdAt, updated_at AS updatedAt
       FROM orders WHERE id = ?`
    ),
    items: db.prepare('SELECT product_id AS productId, name, unit_price AS unitPrice, qty, unit_price * qty AS lineTotal FROM order_items WHERE order_id = ?'),
    insertOrder: db.prepare(
      `INSERT INTO orders (id, user_id, payment_method, subtotal, shipping_fee, total, ship_name, ship_phone, ship_address, ship_city)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ),
    insertItem: db.prepare('INSERT INTO order_items (order_id, product_id, name, unit_price, qty) VALUES (?, ?, ?, ?, ?)'),
    // the "stock >= ?" guard makes the update fail safely if stock ran out meanwhile
    takeStock: db.prepare(`UPDATE products SET stock = stock - ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?`),
    returnStock: db.prepare(`UPDATE products SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?`),
    clearCart: db.prepare('DELETE FROM cart_items WHERE user_id = ?'),
    setStatus: db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`)
  };

  const fullOrder = (id) => ({ ...q.order.get(id), items: q.items.all(id) });

  function getOrderFor(user, id) {
    const order = q.order.get(id);
    // customers get 404 (not 403) for other people's orders, so ids cannot be probed
    if (!order || (order.userId !== user.id && user.role !== 'admin')) throw ApiError.notFound('Order', id);
    return order;
  }

  // POST /api/orders - turn the cart into an order (all-or-nothing)
  router.post('/', (req, res) => {
    const shipping = validate(checkoutSchema, req.body);
    const { lines, totals } = readCart(db, req.user.id);
    if (lines.length === 0) throw ApiError.badRequest('Your cart is empty');

    const problems = lines.filter((l) => l.problem).map((l) => `${l.name}: ${l.problem}`);
    if (problems.length) throw ApiError.conflict(`Some items are not available - ${problems.join('; ')}`);

    const orderId = newOrderId();
    transaction(db, () => {
      q.insertOrder.run(orderId, req.user.id, shipping.paymentMethod, totals.subtotal, totals.shippingFee, totals.total,
        shipping.fullName, shipping.phone, shipping.address, shipping.city);
      for (const line of lines) {
        const { changes } = q.takeStock.run(line.qty, line.productId, line.qty);
        if (!changes) throw ApiError.conflict(`${line.name} sold out while you were checking out`);
        q.insertItem.run(orderId, line.productId, line.name, line.unitPrice, line.qty);
      }
      q.clearCart.run(req.user.id);
    });

    res.status(201).location(`/api/orders/${orderId}`).json({ success: true, message: 'Order placed', data: fullOrder(orderId) });
  });

  // GET /api/orders?status=pending - own orders (admin: all orders, optional ?userId=)
  router.get('/', (req, res) => {
    const { status, userId } = req.query;
    if (status && !NEXT_STATUS[status]) throw ApiError.badRequest(`status must be one of: ${Object.keys(NEXT_STATUS).join(', ')}`);

    const where = [];
    const params = [];
    if (req.user.role !== 'admin') {
      where.push('user_id = ?');
      params.push(req.user.id);
    } else if (userId) {
      where.push('user_id = ?');
      params.push(Number(userId));
    }
    if (status) {
      where.push('status = ?');
      params.push(status);
    }
    const sql = `SELECT id FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC, rowid DESC`;
    const orders = db.prepare(sql).all(...params).map((row) => fullOrder(row.id));
    res.json({ success: true, count: orders.length, data: orders });
  });

  router.get('/:id', (req, res) => {
    const order = getOrderFor(req.user, req.params.id);
    res.json({ success: true, data: fullOrder(order.id) });
  });

  // customer (or admin) cancels; stock goes back to the shelf
  router.post('/:id/cancel', (req, res) => {
    const order = getOrderFor(req.user, req.params.id);
    if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
      throw ApiError.conflict(`A ${order.status} order cannot be cancelled`);
    }
    transaction(db, () => {
      q.items.all(order.id).forEach((item) => q.returnStock.run(item.qty, item.productId));
      q.setStatus.run('cancelled', order.id);
    });
    res.json({ success: true, message: 'Order cancelled and stock restored', data: fullOrder(order.id) });
  });

  // PATCH /api/orders/:id/status { status } - admin moves the order forward
  router.patch('/:id/status', requireAdmin, (req, res) => {
    const order = getOrderFor(req.user, req.params.id);
    const { status } = validate({ status: [required(), oneOf(Object.keys(NEXT_STATUS))] }, req.body);
    if (!NEXT_STATUS[order.status].includes(status)) {
      throw ApiError.conflict(`Cannot change ${order.status} -> ${status}. Allowed: ${NEXT_STATUS[order.status].join(', ') || 'none'}`);
    }
    transaction(db, () => {
      if (status === 'cancelled') q.items.all(order.id).forEach((item) => q.returnStock.run(item.qty, item.productId));
      q.setStatus.run(status, order.id);
    });
    res.json({ success: true, data: fullOrder(order.id) });
  });

  return router;
}
