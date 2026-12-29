import { useStore } from '../context/StoreContext';
import { FREE_SHIPPING_THRESHOLD } from '../data/seedData';

export function HeroBanner({ visibleCount }) {
  const {
    state: { products, wishlist, session },
    dispatch,
    actions,
  } = useStore();

  const totalStock = products.reduce((sum, p) => sum + p.stock, 0);

  return (
    <section className="hero">
      <div className="hero-content">
        <span className="hero-kicker">Full-Stack Integration · FSWD Lab 12</span>
        <h1>Kaarigar Storefront Connected Live to NestJS REST API</h1>
        <p>
          Every search, category filter, per-customer cart mutation, review submission, checkout
          transaction, and Admin CRUD operation executes live HTTP requests against the NestJS
          backend. Free shipping from Rs. {FREE_SHIPPING_THRESHOLD.toLocaleString()}.
        </p>
        <div className="hero-actions">
          <button
            className="btn-primary"
            onClick={() => dispatch({ type: 'SET_CART_OPEN', payload: true })}
          >
            Open Live Cart ({session.customerId})
          </button>
          <button className="btn-ghost" onClick={actions.refreshAll}>
            Sync with Backend
          </button>
        </div>
      </div>

      <div className="hero-stats">
        <div className="stat-card">
          <span className="stat-num">{visibleCount}</span>
          <span className="stat-label">API Products</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{totalStock}</span>
          <span className="stat-label">Live Stock</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{wishlist.length}</span>
          <span className="stat-label">Wishlisted</span>
        </div>
      </div>
    </section>
  );
}
