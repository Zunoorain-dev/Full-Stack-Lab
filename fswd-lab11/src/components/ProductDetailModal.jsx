import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { CraftArtwork } from './CraftArtwork';

export function ProductDetailModal() {
  const { state, dispatch, notify } = useStore();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  const product = state.products.find((p) => p.id === state.selectedProductId);
  if (!product) return null;

  const productReviews = state.reviews.filter((r) => r.productId === product.id);
  const avgRating =
    productReviews.length > 0
      ? (productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1)
      : 'No ratings yet';

  const alreadyReviewed = productReviews.some(
    (r) => r.customerId.toLowerCase() === state.session.customerId.toLowerCase(),
  );

  const handleReviewSubmit = (e) => {
    e.preventDefault();
    if (comment.trim().length < 5) {
      setError('Please write at least 5 characters for your review.');
      return;
    }
    if (alreadyReviewed) {
      setError(`Customer "${state.session.customerId}" has already reviewed this craft.`);
      return;
    }

    dispatch({
      type: 'ADD_REVIEW',
      payload: { productId: product.id, rating, comment },
    });
    setComment('');
    setRating(5);
    setError('');
    notify('Review posted! Product rating updated immediately.', 'success');
  };

  return (
    <div
      className="modal-backdrop"
      onClick={() => dispatch({ type: 'SELECT_PRODUCT', payload: null })}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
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
              disabled={product.stock <= 0}
              onClick={() => {
                dispatch({ type: 'ADD_TO_CART', payload: { productId: product.id, qty: 1 } });
                notify(`Added "${product.name}" to ${state.session.customerId}'s cart.`, 'success');
              }}
            >
              {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
            </button>
          </div>

          <div className="reviews-pane">
            <div className="reviews-header">
              <h3>Customer Reviews ({productReviews.length})</h3>
              <span className="rating-tag">★ {avgRating}</span>
            </div>

            <div className="reviews-list">
              {productReviews.length === 0 ? (
                <p className="muted">Be the first customer to review this craft.</p>
              ) : (
                productReviews.map((rev) => (
                  <div key={rev.id} className="review-item">
                    <div className="review-top">
                      <strong>@{rev.customerId}</strong>
                      <span className="stars">{'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}</span>
                    </div>
                    <p>{rev.comment}</p>
                  </div>
                ))
              )}
            </div>

            <form className="review-form" onSubmit={handleReviewSubmit}>
              <h4>Write a Review as @{state.session.customerId}</h4>
              {alreadyReviewed ? (
                <p className="muted">
                  You already submitted a review for this product (Lab 10 unique rule: 1 review per
                  customer per product).
                </p>
              ) : (
                <>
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
                    placeholder="Share craftsmanship quality, colors, or delivery experience..."
                    value={comment}
                    onChange={(e) => {
                      setComment(e.target.value);
                      if (error) setError('');
                    }}
                  />
                  {error && <p className="form-error">{error}</p>}
                  <button type="submit" className="btn-primary btn-sm">
                    Submit Review
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
