// Kaarigar Store API - Express application
// createApp(db) receives the database so tests can pass an in-memory one.

import express from 'express';
import { attachUser } from './middleware/auth.js';
import { errorHandler, notFoundRoute } from './lib/errors.js';
import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/products.routes.js';
import reviewRoutes from './routes/reviews.routes.js';
import cartRoutes from './routes/cart.routes.js';
import orderRoutes from './routes/orders.routes.js';
import { FREE_SHIPPING_FROM, SHIPPING_FEE } from './lib/pricing.js';

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  if (process.env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      res.on('finish', () => console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode}`));
      next();
    });
  }

  // CORS for the Lab 3 front end (opened from another port or file://)
  app.use((req, res, next) => {
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.use(attachUser(db));

  app.get('/', (req, res) => {
    res.json({
      success: true,
      data: {
        name: 'Kaarigar Store API',
        storage: 'SQLite file (persistent)',
        auth: 'POST /api/auth/login -> token; send "Authorization: Bearer <token>"',
        delivery: `Rs ${SHIPPING_FEE}, free from Rs ${FREE_SHIPPING_FROM}`,
        routes: {
          auth: ['POST /api/auth/signup', 'POST /api/auth/login', 'POST /api/auth/logout', 'GET /api/auth/me'],
          products: ['GET /api/products', 'GET /api/products/categories', 'GET /api/products/:id',
            'POST /api/products (admin)', 'PATCH /api/products/:id (admin)', 'DELETE /api/products/:id (admin)'],
          reviews: ['GET /api/products/:id/reviews', 'POST /api/products/:id/reviews', 'PATCH /api/reviews/:id', 'DELETE /api/reviews/:id'],
          cart: ['GET /api/cart', 'POST /api/cart/items', 'PATCH /api/cart/items/:productId', 'DELETE /api/cart/items/:productId', 'DELETE /api/cart'],
          orders: ['POST /api/orders', 'GET /api/orders', 'GET /api/orders/:id', 'POST /api/orders/:id/cancel', 'PATCH /api/orders/:id/status (admin)']
        }
      }
    });
  });

  app.use('/api/auth', authRoutes(db));
  app.use('/api/products', productRoutes(db));
  app.use('/api/reviews', reviewRoutes(db));
  app.use('/api/cart', cartRoutes(db));
  app.use('/api/orders', orderRoutes(db));

  app.use(notFoundRoute);
  app.use(errorHandler);
  return app;
}
