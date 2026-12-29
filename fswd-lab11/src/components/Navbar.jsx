import { useStore } from '../context/StoreContext';
import { useCartTotals } from '../hooks/useCartTotals';

const DEMO_CUSTOMERS = ['abdullah', 'ayesha', 'hamza', 'sana'];

export function Navbar() {
  const { state, dispatch, notify } = useStore();
  const { itemCount } = useCartTotals();
  const { session, activeTab, theme, apiMode, orders } = state;

  const myOrdersCount =
    session.role === 'admin'
      ? orders.length
      : orders.filter((o) => o.customerId === session.customerId).length;

  const handleRoleChange = (role) => {
    dispatch({ type: 'SET_SESSION', payload: { role } });
    notify(`Switched active header to x-role: ${role}`, 'info');
  };

  const handleCustomerChange = (customerId) => {
    dispatch({ type: 'SET_SESSION', payload: { customerId } });
    notify(`Active customer switched to "${customerId}" (isolated cart)`, 'info');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand" onClick={() => dispatch({ type: 'SET_TAB', payload: 'store' })}>
          <span className="brand-mark">K</span>
          <div>
            <div className="brand-name">Kaarigar</div>
            <div className="brand-sub">Lab 11 · Components & State</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Main navigation">
          <button
            className={`nav-tab ${activeTab === 'store' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', payload: 'store' })}
          >
            Storefront
          </button>
          <button
            className={`nav-tab ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => dispatch({ type: 'SET_TAB', payload: 'orders' })}
          >
            Orders <span className="pill">{myOrdersCount}</span>
          </button>
          {session.role === 'admin' && (
            <button
              className={`nav-tab ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => dispatch({ type: 'SET_TAB', payload: 'admin' })}
            >
              Admin CRUD
            </button>
          )}
        </nav>

        <div className="nav-controls">
          <span
            className={`mode-badge ${apiMode === 'live' ? 'live' : 'local'}`}
            title="Automatically syncs with Lab 10 NestJS API when running on localhost:3010"
          >
            {apiMode === 'live' ? 'Live Lab 10 API' : 'Local State Store'}
          </span>

          <select
            aria-label="Role selector"
            className="select-compact"
            value={session.role}
            onChange={(e) => handleRoleChange(e.target.value)}
          >
            <option value="customer">Role: Customer</option>
            <option value="admin">Role: Admin</option>
          </select>

          {session.role === 'customer' && (
            <select
              aria-label="Customer account selector"
              className="select-compact"
              value={session.customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
            >
              {DEMO_CUSTOMERS.map((cid) => (
                <option key={cid} value={cid}>
                  User: {cid}
                </option>
              ))}
            </select>
          )}

          <button
            className="icon-btn"
            onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
            title="Toggle Light / Dark Theme"
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>

          <button
            className="cart-btn"
            onClick={() => dispatch({ type: 'SET_CART_OPEN', payload: true })}
          >
            Cart <span className="cart-count">{itemCount}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
