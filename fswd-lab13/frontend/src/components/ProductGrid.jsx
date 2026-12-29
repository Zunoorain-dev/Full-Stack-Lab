import { ProductCard } from './ProductCard';

export function ProductGrid({
  products,
  cartLines,
  wishlist,
  onAddToCart,
  onToggleWishlist,
  onSelectProduct,
  onResetFilters,
}) {
  if (products.length === 0) {
    return (
      <div className="empty-state">
        <h3>No crafts matched your filters</h3>
        <p>Try clearing your search term, raising the max price, or selecting "All" categories.</p>
        <button className="btn-primary" onClick={onResetFilters}>
          Reset Filters
        </button>
      </div>
    );
  }

  return (
    <section className="product-grid" aria-label="Product catalogue">
      {products.map((product) => {
        const line = cartLines.find((l) => l.productId === product.id);
        return (
          <ProductCard
            key={product.id}
            product={product}
            cartQty={line ? line.qty : 0}
            isWishlisted={wishlist.includes(product.id)}
            onAddToCart={onAddToCart}
            onToggleWishlist={onToggleWishlist}
            onSelectProduct={onSelectProduct}
          />
        );
      })}
    </section>
  );
}
