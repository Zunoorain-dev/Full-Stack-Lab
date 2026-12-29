import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { CraftArtwork } from './CraftArtwork';

export function ProductDetailModal() {
  const { state, dispatch, actions } = useStore();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  const productId = state.selectedProductId;
  const product = state.products.find((p) => p.id === productId);

  useEffect(() => {
    if (productId) {
      actions.loadReviews(productId);
      setError('');
    }
  }, [productId]);

  if (!product) return null;

  const productReviews = state.reviewsByProduct[product.id] || [];

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await actions.addReview(product.id, { rating, comment });
    if (result.ok) {
      setComment('');
      setRating(5);
    } else if (result.error) {
      setError(result.error);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={() => dispatch({ type: 'SELECT_PRODUCT', payload: null })}
    >
      <div
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button
          className="modal-close"
          aria-label="Close product details"
          onClick={() => dispatch({ type: 'SELECT_PRODUCT', payload: null })}
        >
          ✕
        </button>

        <div className="modal-grid">
          <div>
            <CraftArtwork motif={product.motif} accent={product.accent} title={product.name} />
            <div className="modal-meta">
              <span className="category-tag">{product.category}</span>
              <span className="origin-inline">Origin: {product.origin}</span>
            </div>
            <h2>{product.name}</h2>
            <p className="modal-desc">{product.description}</p>
            <div className="modal-price-row">
              <strong className="price-lg">Rs. {product.price.toLocaleString()}</strong>
              <span className="stock-label">{product.stock} available</span>
            </div>
            <button
              className="btn-primary full-width"
              disabled={product.stock <= 0 || state.busyAction}
              onClick={() => actions.addToCart(product, 1)}
            >
              {product.stock > 0 ? 'Add to Cart (POST /api/cart/items)' : 'Out of Stock'}
            </button>
          </div>

          <div className="reviews-pane">
            <div className="reviews-header">
              <h3>Live Reviews ({productReviews.length})</h3>
              <span className="rating-tag">
                ★ {product.rating > 0 ? product.rating.toFixed(1) : 'New'}
              </span>
            </div>

            <div className="reviews-list">
              {productReviews.length === 0 ? (
                <p className="muted">No reviews yet. Submit the first review below!</p>
              ) : (
                productReviews.map((rev) => (
                  <div key={rev.id} className="review-item">
                    <div className="review-top">
                      <strong>@{rev.customerId}</strong>
                      <span className="stars">
                        {'★'.repeat(rev.rating)}
                        {'☆'.repeat(5 - rev.rating)}
                      </span>
                    </div>
                    <p>{rev.comment}</p>
                  </div>
                ))
              )}
            </div>

            <form className="review-form" onSubmit={handleReviewSubmit}>
              <h4>POST /api/products/{product.id}/reviews (@{state.session.customerId})</h4>
              <div className="form-row">
                <label>
                  Rating
                  <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                    <option value={5}>5 — Excellent</option>
                    <option value={4}>4 — Very Good</option>
                    <option value={3}>3 — Good</option>
                    <option value={2}>2 — Fair</option>
                    <option value={1}>1 — Poor</option>
                  </select>
                </label>
              </div>
              <textarea
                rows={3}
                placeholder="Write a review (validated by NestJS DTO + unique customer check)..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              {error && <p className="form-error">{error}</p>}
              <button type="submit" className="btn-primary btn-sm" disabled={state.busyAction}>
                {state.busyAction ? 'Submitting…' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
