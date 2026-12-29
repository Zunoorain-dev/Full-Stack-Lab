// /api/products - public browsing + admin management + reviews of a product

import { Router } from 'express';
import { ApiError } from '../lib/errors.js';
import { validate, parseId, required, text, int } from '../lib/validator.js';
import { requireAdmin, requireLogin } from '../middleware/auth.js';

const productSchema = {
  name: [required(), text(3, 80)],
  category: [required(), text(3, 40)],
  origin: [required(), text(2, 60)],
  description: [text(0, 500)],
  price: [required(), int(1, 1_000_000)],
  stock: [required(), int(0, 10_000)],
  image: [text(3, 200)]
};

const reviewSchema = {
  rating: [required(), int(1, 5)],
  comment: [required(), text(5, 500)]
};

const SORTS = {
  newest: 'p.id DESC',
  price: 'p.price ASC',
  '-price': 'p.price DESC',
  rating: 'rating DESC, reviewCount DESC',
  name: 'p.name ASC'
};

const SELECT_PRODUCT = `
  SELECT p.id, p.name, p.category, p.origin, p.description, p.price, p.stock, p.image,
         ROUND(COALESCE(AVG(r.rating), 0), 1) AS rating,
         COUNT(r.id) AS reviewCount
  FROM products p
  LEFT JOIN reviews r ON r.product_id = p.id`;

const shape = (row) => ({ ...row, inStock: row.stock > 0 });

export default function productRoutes(db) {
  const router = Router();
  const q = {
    one: db.prepare(`${SELECT_PRODUCT} WHERE p.id = ? AND p.is_active = 1 GROUP BY p.id`),
    categories: db.prepare(
      `SELECT category, COUNT(*) AS products, MIN(price) AS fromPrice
       FROM products WHERE is_active = 1 GROUP BY category ORDER BY category`
    ),
    insert: db.prepare(
      `INSERT INTO products (name, category, origin, description, price, stock, image)
       VALUES (:name, :category, :origin, :description, :price, :stock, :image)`
    ),
    softDelete: db.prepare(`UPDATE products SET is_active = 0, updated_at = datetime('now') WHERE id = ?`),
    reviews: db.prepare(
      `SELECT id, author, rating, comment, verified, created_at AS createdAt
       FROM reviews WHERE product_id = ? ORDER BY id DESC`
    ),
    myReview: db.prepare('SELECT id FROM reviews WHERE product_id = ? AND user_id = ?'),
    bought: db.prepare(
      `SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status <> 'cancelled' LIMIT 1`
    ),
    addReview: db.prepare(
      'INSERT INTO reviews (product_id, user_id, author, rating, comment, verified) VALUES (?, ?, ?, ?, ?, ?)'
    ),
    reviewById: db.prepare('SELECT id, product_id AS productId, author, rating, comment, verified FROM reviews WHERE id = ?')
  };

  function getProductOr404(rawId) {
    const id = parseId(rawId);
    const product = q.one.get(id);
    if (!product) throw ApiError.notFound('Product', id);
    return shape(product);
  }

  // GET /api/products?q=&category=&origin=&minPrice=&maxPrice=&inStock=true&sort=-price&page=1&limit=6
  router.get('/', (req, res) => {
    const { q: search, category, origin, minPrice, maxPrice, inStock, sort = 'newest' } = req.query;
    const where = ['p.is_active = 1'];
    const params = {};

    if (search) {
      where.push('(p.name LIKE :search OR p.description LIKE :search OR p.origin LIKE :search)');
      params.search = `%${search}%`;
    }
    if (category) {
      where.push('p.category = :category');
      params.category = category;
    }
    if (origin) {
      where.push('p.origin LIKE :origin');
      params.origin = `%${origin}%`;
    }
    for (const [key, op] of [['minPrice', '>='], ['maxPrice', '<=']]) {
      const value = req.query[key];
      if (value === undefined) continue;
      if (!Number.isFinite(Number(value))) throw ApiError.badRequest(`${key} must be a number`);
      where.push(`p.price ${op} :${key}`);
      params[key] = Number(value);
    }
    if (inStock === 'true') where.push('p.stock > 0');
    if (!SORTS[sort]) throw ApiError.badRequest(`sort must be one of: ${Object.keys(SORTS).join(', ')}`);

    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);
    const page = Math.max(Number(req.query.page) || 1, 1);

    const whereSql = where.join(' AND ');
    const { total } = db.prepare(`SELECT COUNT(*) AS total FROM products p WHERE ${whereSql}`).get(params);
    const rows = db
      .prepare(`${SELECT_PRODUCT} WHERE ${whereSql} GROUP BY p.id ORDER BY ${SORTS[sort]} LIMIT ${limit} OFFSET ${(page - 1) * limit}`)
      .all(params);

    res.json({ success: true, data: rows.map(shape), meta: { total, page, limit, pages: Math.max(Math.ceil(total / limit), 1) } });
  });

  router.get('/categories', (req, res) => {
    res.json({ success: true, data: q.categories.all() });
  });

  router.get('/:id', (req, res) => {
    const product = getProductOr404(req.params.id);
    res.json({ success: true, data: { ...product, reviews: q.reviews.all(product.id).slice(0, 3) } });
  });

  // ------------------------------------------------------------ admin
  router.post('/', requireAdmin, (req, res) => {
    const data = validate(productSchema, req.body);
    const { lastInsertRowid } = q.insert.run({ description: '', image: null, ...data, price: Number(data.price), stock: Number(data.stock) });
    res.status(201).json({ success: true, data: getProductOr404(Number(lastInsertRowid)) });
  });

  router.patch('/:id', requireAdmin, (req, res) => {
    const product = getProductOr404(req.params.id);
    const changes = validate(productSchema, req.body, { partial: true });
    const sets = Object.keys(changes).map((key) => `${key} = :${key}`).join(', ');
    db.prepare(`UPDATE products SET ${sets}, updated_at = datetime('now') WHERE id = :id`).run({ ...changes, id: product.id });
    res.json({ success: true, data: getProductOr404(product.id) });
  });

  // soft delete: hidden from the store and carts, but old orders still point to it
  router.delete('/:id', requireAdmin, (req, res) => {
    const product = getProductOr404(req.params.id);
    q.softDelete.run(product.id);
    db.prepare('DELETE FROM cart_items WHERE product_id = ?').run(product.id);
    res.json({ success: true, message: `${product.name} removed from the store`, data: product });
  });

  // ------------------------------------------------------------ reviews
  router.get('/:id/reviews', (req, res) => {
    const product = getProductOr404(req.params.id);
    const reviews = q.reviews.all(product.id);
    const breakdown = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => r.rating === stars).length }));
    res.json({ success: true, summary: { rating: product.rating, count: product.reviewCount, breakdown }, data: reviews });
  });

  router.post('/:id/reviews', requireLogin, (req, res) => {
    const product = getProductOr404(req.params.id);
    const data = validate(reviewSchema, req.body);
    if (q.myReview.get(product.id, req.user.id)) {
      throw ApiError.conflict('You have already reviewed this product. Edit your review instead');
    }
    const verified = q.bought.get(req.user.id, product.id) ? 1 : 0;
    const { lastInsertRowid } = q.addReview.run(product.id, req.user.id, req.user.name, data.rating, data.comment, verified);
    res.status(201).json({ success: true, data: q.reviewById.get(Number(lastInsertRowid)) });
  });

  return router;
}
