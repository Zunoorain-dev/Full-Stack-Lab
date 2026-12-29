// /api/auth - signup, login, logout, current user

import { Router } from 'express';
import { ApiError } from '../lib/errors.js';
import { validate, required, text, email, matches } from '../lib/validator.js';
import { hashPassword, verifyPassword, createToken } from '../lib/security.js';
import { requireLogin } from '../middleware/auth.js';

const signupSchema = {
  name: [required(), text(3, 60)],
  email: [required(), email()],
  password: [required(), text(8, 72), matches(/^(?=.*[A-Za-z])(?=.*\d)/, 'must contain at least one letter and one number')]
};

const loginSchema = {
  email: [required(), email()],
  password: [required(), text(1, 72)]
};

export default function authRoutes(db) {
  const router = Router();
  const q = {
    byEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    insert: db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)'),
    byId: db.prepare('SELECT id, name, email, role, created_at AS createdAt FROM users WHERE id = ?'),
    bumpVersion: db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?'),
    stats: db.prepare(
      `SELECT COUNT(*) AS orders, COALESCE(SUM(total), 0) AS spent
       FROM orders WHERE user_id = ? AND status <> 'cancelled'`
    )
  };

  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

  router.post('/signup', (req, res) => {
    const data = validate(signupSchema, req.body);
    const mail = data.email.toLowerCase();
    if (q.byEmail.get(mail)) throw ApiError.conflict('An account with this email already exists. Log in instead');

    q.insert.run(data.name, mail, hashPassword(req.body.password));
    const user = q.byEmail.get(mail);
    res.status(201).json({ success: true, data: { user: publicUser(user), ...createToken(user) } });
  });

  router.post('/login', (req, res) => {
    const data = validate(loginSchema, req.body);
    const user = q.byEmail.get(data.email.toLowerCase());
    // same message for "no such user" and "wrong password" so emails cannot be guessed
    if (!user || !verifyPassword(req.body.password, user.password_hash)) {
      throw ApiError.unauthorized('Email or password is incorrect');
    }
    res.json({ success: true, data: { user: publicUser(user), ...createToken(user) } });
  });

  router.post('/logout', requireLogin, (req, res) => {
    q.bumpVersion.run(req.user.id); // every token issued before now stops working
    res.json({ success: true, message: 'Logged out on all devices' });
  });

  router.get('/me', requireLogin, (req, res) => {
    res.json({ success: true, data: { ...q.byId.get(req.user.id), ...q.stats.get(req.user.id) } });
  });

  return router;
}
