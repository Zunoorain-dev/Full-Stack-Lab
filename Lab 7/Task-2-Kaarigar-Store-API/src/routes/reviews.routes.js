// /api/reviews/:id - edit or delete a review (owner, or admin for delete)

import { Router } from 'express';
import { ApiError } from '../lib/errors.js';
import { validate, parseId, required, text, int } from '../lib/validator.js';
import { requireLogin } from '../middleware/auth.js';

const reviewUpdateSchema = {
  rating: [required(), int(1, 5)],
  comment: [required(), text(5, 500)]
};

export default function reviewRoutes(db) {
  const router = Router();
  const q = {
    byId: db.prepare('SELECT id, product_id AS productId, user_id AS userId, author, rating, comment, verified FROM reviews WHERE id = ?'),
    remove: db.prepare('DELETE FROM reviews WHERE id = ?')
  };

  function getReviewOr404(rawId) {
    const id = parseId(rawId);
    const review = q.byId.get(id);
    if (!review) throw ApiError.notFound('Review', id);
    return review;
  }

  router.patch('/:id', requireLogin, (req, res) => {
    const review = getReviewOr404(req.params.id);
    if (review.userId !== req.user.id) throw ApiError.forbidden('You can only edit your own review');
    const changes = validate(reviewUpdateSchema, req.body, { partial: true });
    const sets = Object.keys(changes).map((key) => `${key} = :${key}`).join(', ');
    db.prepare(`UPDATE reviews SET ${sets} WHERE id = :id`).run({ ...changes, id: review.id });
    res.json({ success: true, data: q.byId.get(review.id) });
  });

  router.delete('/:id', requireLogin, (req, res) => {
    const review = getReviewOr404(req.params.id);
    const isOwner = review.userId === req.user.id;
    if (!isOwner && req.user.role !== 'admin') throw ApiError.forbidden('You can only delete your own review');
    q.remove.run(review.id);
    res.json({ success: true, data: review });
  });

  return router;
}
