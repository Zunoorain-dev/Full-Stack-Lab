import { AdminPanel } from './components/AdminPanel';
import { CartDrawer } from './components/CartDrawer';
import { FilterBar } from './components/FilterBar';
import { HeroBanner } from './components/HeroBanner';
import { Navbar } from './components/Navbar';
import { OrdersPanel } from './components/OrdersPanel';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductGrid } from './components/ProductGrid';
import { ToastContainer } from './components/ToastContainer';
import { useStore } from './context/StoreContext';
import { useCartTotals } from './hooks/useCartTotals';
import { useFilteredProducts } from './hooks/useFilteredProducts';

export default function App() {
  const { state, dispatch, notify } = useStore();
  const filteredProducts = useFilteredProducts();
  const { lines: cartLines } = useCartTotals();

  const handleAddToCart = (product) => {
    dispatch({ type: 'ADD_TO_CART', payload: { productId: product.id, qty: 1 } });
    notify(`Added "${product.name}" to ${state.session.customerId}'s cart.`, 'success');
  };

  const handleToggleWishlist = (productId) => {
    const exists = state.wishlist.includes(productId);
    dispatch({ type: 'TOGGLE_WISHLIST', payload: productId });
    notify(exists ? 'Removed from wishlist.' : 'Saved to wishlist!', 'info');
  };

  return (
    <div className="app-shell">
      <Navbar />

      <main className="main-container">
        {state.activeTab === 'store' && (
          <>
            <HeroBanner visibleCount={filteredProducts.length} />
            <FilterBar
              filters={state.filters}
              resultCount={filteredProducts.length}
              onChange={(patch) => dispatch({ type: 'UPDATE_FILTERS', payload: patch })}
              onReset={() => dispatch({ type: 'RESET_FILTERS' })}
            />
            <ProductGrid
              products={filteredProducts}
              cartLines={cartLines}
              wishlist={state.wishlist}
              onAddToCart={handleAddToCart}
              onToggleWishlist={handleToggleWishlist}
              onSelectProduct={(id) => dispatch({ type: 'SELECT_PRODUCT', payload: id })}
              onResetFilters={() => dispatch({ type: 'RESET_FILTERS' })}
            />
          </>
        )}

        {state.activeTab === 'orders' && <OrdersPanel />}
        {state.activeTab === 'admin' && <AdminPanel />}
      </main>

      <footer className="footer">
        <p>
          <strong>Kaarigar E-Commerce Store — FSWD Lab 11</strong> · Component Architecture &
          State Management · Muhammad Abdullah Khan (241921)
        </p>
      </footer>

      <CartDrawer />
      <ProductDetailModal />
      <ToastContainer />
    </div>
  );
}
