import { AdminPanel } from './components/AdminPanel';
import { ApiTraceBar } from './components/ApiTraceBar';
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
  const { state, dispatch, notify, actions } = useStore();
  const filteredProducts = useFilteredProducts();
  const { lines: cartLines } = useCartTotals();

  const handleToggleWishlist = (productId) => {
    const exists = state.wishlist.includes(productId);
    dispatch({ type: 'TOGGLE_WISHLIST', payload: productId });
    notify(exists ? 'Removed from wishlist.' : 'Saved to wishlist!', 'info');
  };

  return (
    <div className="app-shell">
      <Navbar />
      <ApiTraceBar />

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
            {state.loadingProducts ? (
              <div className="empty-state">
                <h3>Loading crafts from NestJS API…</h3>
                <p className="muted">Fetching GET /api/products from localhost:3010</p>
              </div>
            ) : (
              <ProductGrid
                products={filteredProducts}
                cartLines={cartLines}
                wishlist={state.wishlist}
                onAddToCart={(product) => actions.addToCart(product, 1)}
                onToggleWishlist={handleToggleWishlist}
                onSelectProduct={(id) => dispatch({ type: 'SELECT_PRODUCT', payload: id })}
                onResetFilters={() => dispatch({ type: 'RESET_FILTERS' })}
              />
            )}
          </>
        )}

        {state.activeTab === 'orders' && <OrdersPanel />}
        {state.activeTab === 'admin' && <AdminPanel />}
      </main>

      <footer className="footer">
        <p>
          <strong>Kaarigar Full-Stack E-Commerce Store — FSWD Lab 12</strong> · React Frontend ↔
          NestJS Backend Integration · Muhammad Abdullah Khan (241921)
        </p>
      </footer>

      <CartDrawer />
      <ProductDetailModal />
      <ToastContainer />
    </div>
  );
}
