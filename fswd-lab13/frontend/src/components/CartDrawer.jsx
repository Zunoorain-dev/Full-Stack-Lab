import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useCartTotals } from '../hooks/useCartTotals';
import { FREE_SHIPPING_THRESHOLD } from '../data/seedData';

const INITIAL_CHECKOUT = {
  fullName: 'Muhammad Abdullah Khan',
  phone: '03001234567',
  address: 'House 12, Street 4, E-9',
  city: 'Islamabad',
  paymentMethod: 'cod',
};

export function CartDrawer() {
  const { state, dispatch, actions } = useStore();
  const { lines, itemCount, subtotal, shippingFee, freeShippingRemaining, total } = useCartTotals();
  const [form, setForm] = useState(INITIAL_CHECKOUT);
  const [formError, setFormError] = useState('');

  if (!state.isCartOpen) return null;

  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleCheckout = async (e) => {
    e.preventDefault();
    setFormError('');
    const result = await actions.placeOrder(form);
    if (!result.ok && result.error) {
      setFormError(result.error);
    }
  };

  return (
    <div
      className="drawer-backdrop"
      onClick={() => dispatch({ type: 'SET_CART_OPEN', payload: false })}
    >
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Shopping cart">
        <div className="drawer-header">
          <div>
            <h2>Live Backend Cart</h2>
            <p className="muted">
              x-customer-id: @{state.session.customerId} · {itemCount} item(s)
            </p>
          </div>
          <button
            className="icon-btn"
            aria-label="Close cart"
            onClick={() => dispatch({ type: 'SET_CART_OPEN', payload: false })}
          >
            ✕
          </button>
        </div>

        <div className="shipping-bar">
          {freeShippingRemaining === 0 && itemCount > 0 ? (
            <span className="free-msg">Unlocked Free Shipping across Pakistan!</span>
          ) : (
            <span>
              Add <strong>Rs. {freeShippingRemaining.toLocaleString()}</strong> more for free
              shipping
            </span>
          )}
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="drawer-body">
          {state.session.role !== 'customer' ? (
            <div className="empty-state compact">
              <p>Cart endpoints require <code>x-role: customer</code>.</p>
              <button
                className="btn-primary btn-sm"
                onClick={() => dispatch({ type: 'SET_SESSION', payload: { role: 'customer' } })}
              >
                Switch to Customer Role
              </button>
            </div>
          ) : lines.length === 0 ? (
            <div className="empty-state compact">
              <p>Your backend cart is currently empty.</p>
              <button
                className="btn-primary btn-sm"
                onClick={() => dispatch({ type: 'SET_CART_OPEN', payload: false })}
              >
                Browse Crafts
              </button>
            </div>
          ) : (
            <>
              <div className="cart-lines">
                {lines.map((line) => (
                  <div key={line.productId} className="cart-line">
                    <div className="cart-line-info">
                      <strong>{line.name}</strong>
                      <span className="muted">
                        Rs. {line.unitPrice.toLocaleString()} × {line.qty} = Rs.{' '}
                        {line.lineTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="qty-controls">
                      <button
                        disabled={state.busyAction}
                        aria-label="Decrease quantity"
                        onClick={() => actions.updateCartQty(line.productId, line.qty - 1)}
                      >
                        −
                      </button>
                      <span>{line.qty}</span>
                      <button
                        disabled={state.busyAction || line.qty >= Math.min(10, line.available)}
                        aria-label="Increase quantity"
                        onClick={() => actions.updateCartQty(line.productId, line.qty + 1)}
                      >
                        +
                      </button>
                      <button
                        disabled={state.busyAction}
                        className="remove-btn"
                        aria-label="Remove item"
                        onClick={() => actions.removeCartItem(line.productId)}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="totals-box">
                <div className="total-row">
                  <span>Subtotal</span>
                  <span>Rs. {subtotal.toLocaleString()}</span>
                </div>
                <div className="total-row">
                  <span>Shipping</span>
                  <span>{shippingFee === 0 ? 'FREE' : `Rs. ${shippingFee}`}</span>
                </div>
                <div className="total-row grand">
                  <span>Total</span>
                  <span>Rs. {total.toLocaleString()}</span>
                </div>
              </div>

              <form className="checkout-form" onSubmit={handleCheckout}>
                <h3>POST /api/orders (Live Checkout)</h3>
                <input
                  type="text"
                  placeholder="Full Name (min 3 chars)"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
                <input
                  type="tel"
                  placeholder="Phone (03XXXXXXXXX)"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Street Address (min 8 chars)"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
                <div className="form-split">
                  <input
                    type="text"
                    placeholder="City"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                  <select
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  >
                    <option value="cod">Cash on Delivery</option>
                    <option value="card">Card</option>
                    <option value="jazzcash">JazzCash</option>
                    <option value="easypaisa">EasyPaisa</option>
                  </select>
                </div>
                {formError && <p className="form-error">{formError}</p>}
                <button
                  type="submit"
                  className="btn-primary full-width"
                  disabled={state.busyAction}
                >
                  {state.busyAction ? 'Placing Order…' : `Place Order · Rs. ${total.toLocaleString()}`}
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
