const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, { method = 'GET', body, role = 'customer', customerId = 'abdullah' } = {}) {
  const headers = {
    'x-role': role,
    'x-customer-id': customerId,
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data.messages)
      ? data.messages.join(', ')
      : data.message || `API Error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export const kaarigarApi = {
  checkHealth: () => request(''),
  getProducts: () => request('/products?limit=100'),
  createProduct: (payload, session) =>
    request('/products', { method: 'POST', body: payload, ...session }),
  updateProduct: (id, payload, session) =>
    request(`/products/${id}`, { method: 'PATCH', body: payload, ...session }),
  deleteProduct: (id, session) =>
    request(`/products/${id}`, { method: 'DELETE', ...session }),
  getReviews: (productId) => request(`/products/${productId}/reviews`),
  addReview: (productId, payload, session) =>
    request(`/products/${productId}/reviews`, { method: 'POST', body: payload, ...session }),
  getCart: (session) => request('/cart', session),
  addToCart: (productId, qty, session) =>
    request('/cart/items', { method: 'POST', body: { productId, qty }, ...session }),
  updateCartQty: (productId, qty, session) =>
    request(`/cart/items/${productId}`, { method: 'PATCH', body: { qty }, ...session }),
  removeCartItem: (productId, session) =>
    request(`/cart/items/${productId}`, { method: 'DELETE', ...session }),
  getOrders: (session) => request('/orders', session),
  checkout: (payload, session) =>
    request('/orders', { method: 'POST', body: payload, ...session }),
  cancelOrder: (orderCode, session) =>
    request(`/orders/${orderCode}/cancel`, { method: 'POST', ...session }),
  updateOrderStatus: (orderCode, status, session) =>
    request(`/orders/${orderCode}/status`, { method: 'PATCH', body: { status }, ...session }),
};
