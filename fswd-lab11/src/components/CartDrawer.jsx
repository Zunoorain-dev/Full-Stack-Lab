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
  const { state, dispatch, notify } = useStore();
  const { lines, itemCount, subtotal, shippingFee, freeShippingRemaining, total } = useCartTotals();
  const [form, setForm] = useState(INITIAL_CHECKOUT);
  const [formError, setFormError] = useState('');

  if (!state.isCartOpen) return null;

  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleCheckout = (e) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.address.trim() || !form.city.trim()) {
      setFormError('Please fill in your full name, delivery address, and city.');
      return;
    }
    if (!/^03\d{9}$/.test(form.phone.replace(/-/g, ''))) {
      setFormError('Enter a valid 11-digit Pakistani mobile number (e.g. 03001234567).');
      return;
    }

    const expectedOrderCode = `KG-${state.nextOrderNo}`;
    dispatch({ type: 'PLACE_ORDER', payload: form });
    setFormError('');
    notify(`Order ${expectedOrderCode} placed! Stock updated atomically.`, 'success');
  };

  return (
    <div
      className="drawer-backdrop"
      onClick={() => dispatch({ type: 'SET_CART_OPEN', payload: false })}
    >
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Shopping cart">
        <div className="drawer-header">
          <div>
            <h2>Shopping Cart</h2>
            <p className="muted">Customer: @{state.session.customerId} · {itemCount} item(s)</p>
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
          {lines.length === 0 ? (
            <div className="empty-state compact">
              <p>Your cart is currently empty.</p>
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
                {lines.map(({ product, qty, lineTotal }) => (
                  <div key={product.id} className="cart-line">
                    <div className="cart-line-info">
                      <strong>{product.name}</strong>
                      <span className="muted">
                        Rs. {product.price.toLocaleString()} × {qty} = Rs.{' '}
                        {lineTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="qty-controls">
                      <button
                        aria-label="Decrease quantity"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_CART_QTY',
                            payload: { productId: product.id, qty: qty - 1 },
                          })
                        }
                      >
                        −
                      </button>
                      <span>{qty}</span>
                      <button
                        aria-label="Increase quantity"
                        disabled={qty >= Math.min(10, product.stock)}
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_CART_QTY',
                            payload: { productId: product.id, qty: qty + 1 },
                          })
                        }
                      >
                        +
                      </button>
                      <button
                        className="remove-btn"
                        aria-label="Remove item"
                        onClick={() =>
                          dispatch({ type: 'REMOVE_FROM_CART', payload: product.id })
                        }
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
                <h3>Checkout Details</h3>
                <input
                  type="text"
                  placeholder="Full Name"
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
                  placeholder="Street Address"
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
                    <option value="wallet">JazzCash / EasyPaisa</option>
                  </select>
                </div>
                {formError && <p className="form-error">{formError}</p>}
                <button type="submit" className="btn-primary full-width">
                  Place Order · Rs. {total.toLocaleString()}
                </button>
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
