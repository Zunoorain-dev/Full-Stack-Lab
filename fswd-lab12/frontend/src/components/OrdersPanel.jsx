import { useStore } from '../context/StoreContext';

const STATUS_FLOW = ['pending', 'confirmed', 'shipped', 'delivered'];

export function OrdersPanel() {
  const { state, dispatch, actions } = useStore();
  const { orders, session, busyAction } = state;

  return (
    <section className="panel-section">
      <div className="section-head">
        <div>
          <h2>
            {session.role === 'admin'
              ? 'GET /api/orders — All Orders (Admin)'
              : `GET /api/orders — My Orders (@${session.customerId})`}
          </h2>
          <p className="muted">
            Live orders from the NestJS backend. Cancelling calls{' '}
            <code>POST /api/orders/:id/cancel</code> and restores product stock.
          </p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="empty-state">
          <h3>No orders found on backend</h3>
          <p>Add handmade items to your cart and place an order to see live order tracking.</p>
          <button
            className="btn-primary"
            onClick={() => dispatch({ type: 'SET_TAB', payload: 'store' })}
          >
            Go to Storefront
          </button>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => {
            const orderCode = order.id || order.code;
            const statusIdx = STATUS_FLOW.indexOf(order.status);
            const nextStatus =
              statusIdx >= 0 && statusIdx < STATUS_FLOW.length - 1
                ? STATUS_FLOW[statusIdx + 1]
                : null;

            return (
              <article key={orderCode} className="order-card">
                <div className="order-top">
                  <div>
                    <strong className="order-code">{orderCode}</strong>
                    <span className="muted">
                      {' '}
                      · @{order.customerId} · {order.city} ·{' '}
                      {(order.paymentMethod || '').toUpperCase()}
                    </span>
                  </div>
                  <span className={`status-badge status-${order.status}`}>{order.status}</span>
                </div>

                <ul className="order-items">
                  {(order.items || []).map((item) => (
                    <li key={`${orderCode}-${item.productId}-${item.name}`}>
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
                    {session.role === 'admin' && nextStatus && (
                      <button
                        disabled={busyAction}
                        className="btn-primary btn-sm"
                        onClick={() => actions.updateOrderStatus(orderCode, nextStatus)}
                      >
                        PATCH → {nextStatus}
                      </button>
                    )}

                    {['pending', 'confirmed'].includes(order.status) && (
                      <button
                        disabled={busyAction}
                        className="btn-danger btn-sm"
                        onClick={() => actions.cancelOrder(orderCode)}
                      >
                        Cancel & Restore Stock
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
