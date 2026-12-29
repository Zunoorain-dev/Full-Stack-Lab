import { CraftArtwork } from './CraftArtwork';

export function ProductCard({
  product,
  cartQty,
  isWishlisted,
  onAddToCart,
  onToggleWishlist,
  onSelectProduct,
}) {
  const outOfStock = product.stock <= 0;
  const maxReached = cartQty >= Math.min(10, product.stock);

  return (
    <article className="product-card">
      <div className="card-media" onClick={() => onSelectProduct(product.id)}>
        <CraftArtwork motif={product.motif} accent={product.accent} title={product.name} />
        <span className="origin-badge">{product.origin}</span>
        <button
          className={`wish-btn ${isWishlisted ? 'active' : ''}`}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
        >
          {isWishlisted ? '♥' : '♡'}
        </button>
      </div>

      <div className="card-body">
        <div className="card-meta">
          <span className="category-tag">{product.category}</span>
          <span className="rating-tag">
            ★ {product.rating > 0 ? product.rating.toFixed(1) : 'New'} ({product.reviewCount})
          </span>
        </div>

        <h3 className="card-title" onClick={() => onSelectProduct(product.id)}>
          {product.name}
        </h3>
        <p className="card-desc">{product.description}</p>

        <div className="card-footer">
          <div>
            <div className="price">Rs. {product.price.toLocaleString()}</div>
            <div className={`stock-label ${outOfStock ? 'out' : product.stock <= 5 ? 'low' : ''}`}>
              {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
            </div>
          </div>

          <button
            className="btn-primary btn-sm"
            disabled={outOfStock || maxReached}
            onClick={() => onAddToCart(product)}
          >
            {outOfStock ? 'Sold Out' : cartQty > 0 ? `In Cart (${cartQty}) +` : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
