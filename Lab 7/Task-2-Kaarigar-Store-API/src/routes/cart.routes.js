// /api/cart - the logged-in user's cart, saved in the database

import { Router } from 'express';
import { ApiError } from '../lib/errors.js';
import { validate, parseId, required, int } from '../lib/validator.js';
import { requireLogin } from '../middleware/auth.js';
import { cartTotals, MAX_QTY_PER_ITEM } from '../lib/pricing.js';

const addSchema = {
  productId: [required(), int(1, Number.MAX_SAFE_INTEGER)],
  qty: [int(1, MAX_QTY_PER_ITEM)]
};
const qtySchema = { qty: [required(), int(1, MAX_QTY_PER_ITEM)] };

/** Reads the cart with live prices and stock. Exported for the orders module. */
export function readCart(db, userId) {
  const lines = db
    .prepare(
      `SELECT c.product_id AS productId, p.name, p.image, p.price AS unitPrice, c.qty, p.stock
       FROM cart_items c JOIN products p ON p.id = c.product_id
       WHERE c.user_id = ? AND p.is_active = 1
       ORDER BY p.name`
    )
    .all(userId)
    .map((line) => ({
      ...line,
      lineTotal: line.unitPrice * line.qty,
      problem: line.stock === 0 ? 'Out of stock' : line.qty > line.stock ? `Only ${line.stock} left` : null
    }));
  return { lines, totals: cartTotals(lines) };
}

export default function cartRoutes(db) {
  const router = Router();
  router.use(requireLogin);

  const q = {
    product: db.prepare('SELECT id, name, stock FROM products WHERE id = ? AND is_active = 1'),
    line: db.prepare('SELECT qty FROM cart_items WHERE user_id = ? AND product_id = ?'),
    upsert: db.prepare(
      `INSERT INTO cart_items (user_id, product_id, qty) VALUES (?, ?, ?)
       ON CONFLICT (user_id, product_id) DO UPDATE SET qty = excluded.qty`
    ),
    remove: db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?'),
    clear: db.prepare('DELETE FROM cart_items WHERE user_id = ?')
  };

  function checkStock(productId, qty) {
    const product = q.product.get(productId);
    if (!product) throw ApiError.notFound('Product', productId);
    if (product.stock === 0) throw ApiError.conflict(`${product.name} is out of stock`);
    if (qty > product.stock) throw ApiError.conflict(`Only ${product.stock} of ${product.name} available`);
    return product;
  }

  router.get('/', (req, res) => {
    res.json({ success: true, data: readCart(db, req.user.id) });
  });

  // add (or increase) an item; quantity is capped at 10 like the Lab 3 cart
  router.post('/items', (req, res) => {
    const { productId, qty = 1 } = validate(addSchema, req.body);
    const current = q.line.get(req.user.id, productId)?.qty ?? 0;
    const newQty = current + Number(qty);
    if (newQty > MAX_QTY_PER_ITEM) {
      throw ApiError.badRequest(`You can have at most ${MAX_QTY_PER_ITEM} of one item (you already have ${current})`);
    }
    checkStock(Number(productId), newQty);
    q.upsert.run(req.user.id, Number(productId), newQty);
    res.status(current ? 200 : 201).json({ success: true, data: readCart(db, req.user.id) });
  });

  router.patch('/items/:productId', (req, res) => {
    const productId = parseId(req.params.productId, 'productId');
    if (!q.line.get(req.user.id, productId)) throw ApiError.notFound('Cart item for product', productId);
    const { qty } = validate(qtySchema, req.body);
    checkStock(productId, Number(qty));
    q.upsert.run(req.user.id, productId, Number(qty));
    res.json({ success: true, data: readCart(db, req.user.id) });
  });

  router.delete('/items/:productId', (req, res) => {
    const productId = parseId(req.params.productId, 'productId');
    const { changes } = q.remove.run(req.user.id, productId);
    if (!changes) throw ApiError.notFound('Cart item for product', productId);
    res.json({ success: true, data: readCart(db, req.user.id) });
  });

  router.delete('/', (req, res) => {
    q.clear.run(req.user.id);
    res.json({ success: true, data: readCart(db, req.user.id) });
  });

  return router;
}
