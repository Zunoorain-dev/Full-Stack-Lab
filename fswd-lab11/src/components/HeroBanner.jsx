import { useStore } from '../context/StoreContext';
import { FREE_SHIPPING_THRESHOLD } from '../data/seedData';

export function HeroBanner({ visibleCount }) {
  const {
    state: { products, wishlist, session },
    dispatch,
    notify,
  } = useStore();

  const totalStock = products.reduce((sum, p) => sum + p.stock, 0);

  return (
    <section className="hero">
      <div className="hero-content">
        <span className="hero-kicker">Pakistani Artisanal Marketplace · Lab 11 Upgrade</span>
        <h1>Handcrafted Heritage, Powered by React State Management</h1>
        <p>
          Built on the Lab 10 Kaarigar catalogue with modular components, Context API +{' '}
          <code>useReducer</code>, per-customer carts, atomic checkout stock updates, and live
          filters. Free shipping on orders over Rs. {FREE_SHIPPING_THRESHOLD.toLocaleString()}.
        </p>
        <div className="hero-actions">
          <button
            className="btn-primary"
            onClick={() => dispatch({ type: 'SET_CART_OPEN', payload: true })}
          >
            Open Cart ({session.customerId})
          </button>
          <button
            className="btn-ghost"
            onClick={() => {
              dispatch({ type: 'RESET_ALL' });
              notify('Demo catalogue, carts, and orders reset to initial seed state.', 'info');
            }}
          >
            Reset Demo State
          </button>
        </div>
      </div>

      <div className="hero-stats">
        <div className="stat-card">
          <span className="stat-num">{visibleCount}</span>
          <span className="stat-label">Matching Crafts</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{totalStock}</span>
          <span className="stat-label">Units in Stock</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{wishlist.length}</span>
          <span className="stat-label">Wishlisted</span>
        </div>
      </div>
    </section>
  );
}
