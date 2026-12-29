// Auth middleware.
//   attachUser(db)  - reads "Authorization: Bearer <token>" (if any) and sets req.user
//   requireLogin    - 401 when nobody is logged in
//   requireAdmin    - 403 when the user is not an admin

import { readToken } from '../lib/security.js';
import { ApiError } from '../lib/errors.js';

export function attachUser(db) {
  const findUser = db.prepare('SELECT id, name, email, role, token_version FROM users WHERE id = ?');

  return (req, res, next) => {
    req.user = null;
    const header = req.get('authorization') ?? '';
    if (!header) return next();

    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) return next(ApiError.unauthorized('Use the header "Authorization: Bearer <token>"'));

    const payload = readToken(token);
    if (!payload) return next(ApiError.unauthorized('Token is invalid or has expired. Please log in again'));

    const user = findUser.get(payload.sub);
    if (!user || user.token_version !== payload.ver) {
      return next(ApiError.unauthorized('Session has ended. Please log in again'));
    }
    req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    next();
  };
}

export function requireLogin(req, res, next) {
  if (!req.user) return next(ApiError.unauthorized());
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.role !== 'admin') return next(ApiError.forbidden('Only an admin can do this'));
  next();
}
