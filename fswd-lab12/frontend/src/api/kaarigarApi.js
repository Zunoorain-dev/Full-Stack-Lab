const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(
  path,
  { method = 'GET', body, role = 'customer', customerId = 'abdullah' } = {},
) {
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

  const trace = {
    method,
    path: `/api${path || ''}`,
    status: res.status,
    requestId: res.headers.get('x-request-id') || '',
    responseTime: res.headers.get('x-response-time') || '',
    flow: res.headers.get('x-request-flow') || '',
  };

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(payload.messages)
      ? payload.messages.join(' • ')
      : payload.message || `HTTP ${res.status} error`;
    const err = new Error(msg);
    err.status = res.status;
    err.trace = trace;
    throw err;
  }

  return { ...payload, trace };
}

export const kaarigarApi = {
  getInfo: () => request(''),

  getProducts: (filters = {}) => {
    const params = new URLSearchParams();
    params.set('limit', '50');
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    if (filters.category && filters.category !== 'All') params.set('category', filters.category);
    if (filters.inStockOnly) params.set('inStock', 'true');
    if (filters.maxPrice && filters.maxPrice < 10000) params.set('maxPrice', String(filters.maxPrice));
    if (filters.sort && filters.sort !== 'featured') params.set('sort', filters.sort);
    return request(`/products?${params.toString()}`);
  },

  createProduct: (body, session) =>
    request('/products', { method: 'POST', body, ...session }),

  updateProduct: (id, body, session) =>
    request(`/products/${id}`, { method: 'PATCH', body, ...session }),

  deleteProduct: (id, session) =>
    request(`/products/${id}`, { method: 'DELETE', ...session }),

  getReviews: (productId) => request(`/products/${productId}/reviews`),

  addReview: (productId, body, session) =>
    request(`/products/${productId}/reviews`, { method: 'POST', body, ...session }),

  getCart: (session) => request('/cart', session),

  addToCart: (productId, qty, session) =>
    request('/cart/items', { method: 'POST', body: { productId, qty }, ...session }),

  updateCartQty: (productId, qty, session) =>
    request(`/cart/items/${productId}`, { method: 'PATCH', body: { qty }, ...session }),

  removeCartItem: (productId, session) =>
    request(`/cart/items/${productId}`, { method: 'DELETE', ...session }),

  clearCart: (session) => request('/cart', { method: 'DELETE', ...session }),

  getOrders: (session) => request('/orders', session),

  checkout: (body, session) =>
    request('/orders', { method: 'POST', body, ...session }),

  cancelOrder: (orderId, session) =>
    request(`/orders/${orderId}/cancel`, { method: 'POST', ...session }),

  updateOrderStatus: (orderId, status, session) =>
    request(`/orders/${orderId}/status`, { method: 'PATCH', body: { status }, ...session }),
};
