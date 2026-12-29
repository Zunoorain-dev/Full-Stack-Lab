import { useStore } from '../context/StoreContext';

const STATUS_FLOW = ['pending', 'confirmed', 'shipped', 'delivered'];

export function OrdersPanel() {
  const { state, dispatch, notify } = useStore();
  const { orders, session } = state;

  const visibleOrders =
    session.role === 'admin'
      ? orders
      : orders.filter((o) => o.customerId === session.customerId);

  const handleCancel = (code) => {
    dispatch({ type: 'CANCEL_ORDER', payload: code });
    notify(`Order ${code} cancelled and item stock restored.`, 'info');
  };

  const handleAdvanceStatus = (order) => {
    const idx = STATUS_FLOW.indexOf(order.status);
    if (idx === -1 || idx >= STATUS_FLOW.length - 1) return;
    const nextStatus = STATUS_FLOW[idx + 1];
    dispatch({ type: 'UPDATE_ORDER_STATUS', payload: { code: order.code, status: nextStatus } });
    notify(`Order ${order.code} updated to "${nextStatus}".`, 'success');
  };

  return (
    <section className="panel-section">
      <div className="section-head">
        <div>
          <h2>
            {session.role === 'admin'
              ? 'All Customer Orders (Admin View)'
              : `My Orders (@${session.customerId})`}
          </h2>
          <p className="muted">
            Orders follow the Lab 10 lifecycle: pending → confirmed → shipped → delivered (or
            cancelled with automatic stock restoration).
          </p>
        </div>
      </div>

      {visibleOrders.length === 0 ? (
        <div className="empty-state">
          <h3>No orders placed yet</h3>
          <p>Add handmade items to your cart and complete checkout to create order KG-1001.</p>
          <button
            className="btn-primary"
            onClick={() => dispatch({ type: 'SET_TAB', payload: 'store' })}
          >
            Go to Storefront
          </button>
        </div>
      ) : (
        <div className="orders-list">
          {visibleOrders.map((order) => (
            <article key={order.code} className="order-card">
              <div className="order-top">
                <div>
                  <strong className="order-code">{order.code}</strong>
                  <span className="muted">
                    {' '}
                    · @{order.customerId} · {order.city} · {order.paymentMethod.toUpperCase()}
                  </span>
                </div>
                <span className={`status-badge status-${order.status}`}>{order.status}</span>
              </div>

              <ul className="order-items">
                {order.items.map((item) => (
                  <li key={item.productId}>
                    <span>
                      {item.qty} × {item.name}
                    </span>
                    <span>Rs. {(item.unitPrice * item.qty).toLocaleString()}</span>
                  </li>
                ))}
              </ul>

              <div className="order-bottom">
                <div>
                  <strong>Total: Rs. {order.total.toLocaleString()}</strong>
                  <span className="muted">
                    {' '}
                    (Shipping: {order.shippingFee === 0 ? 'Free' : `Rs. ${order.shippingFee}`})
                  </span>
                </div>

                <div className="order-actions">
                  {session.role === 'admin' &&
                    order.status !== 'delivered' &&
                    order.status !== 'cancelled' && (
                      <button
                        className="btn-primary btn-sm"
                        onClick={() => handleAdvanceStatus(order)}
                      >
                        Advance to {STATUS_FLOW[STATUS_FLOW.indexOf(order.status) + 1]}
                      </button>
                    )}

                  {order.status !== 'cancelled' && order.status !== 'delivered' && (
                    <button
                      className="btn-danger btn-sm"
                      onClick={() => handleCancel(order.code)}
                    >
                      Cancel & Restore Stock
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
