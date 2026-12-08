const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');

async function request(path, { method = 'GET', body, userId, headers = {} } = {}) {
  const requestHeaders = { ...headers };
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
  if (userId != null) requestHeaders['x-user-id'] = String(userId);

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    const error = new Error('Не удалось связаться с сервером. Проверьте, запущен ли сервер.');
    error.status = 0;
    throw error;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message = data && typeof data === 'object'
      ? data.message || `Ошибка сервера (${response.status})`
      : `Ошибка сервера (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  login: (login) => request('/auth/login', { method: 'POST', body: { login } }),
  getCategories: () => request('/categories'),
  getProducts: ({ search = '', categoryId, sort = '' } = {}) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (categoryId && categoryId !== 'all') params.set('categoryId', categoryId);
    if (sort) params.set('sort', sort);
    const query = params.toString();
    return request(`/products${query ? `?${query}` : ''}`);
  },
  getProduct: (id) => request(`/products/${id}`),
  createOrder: (userId, productId, quantity) =>
    request('/orders', { method: 'POST', userId, body: { productId, quantity } }),
  getOrders: (userId) => request('/orders', { userId }),
  updateOrder: (userId, id, status) =>
    request(`/orders/${id}`, { method: 'PATCH', userId, body: { status } }),
  deleteOrder: (userId, id) =>
    request(`/orders/${id}`, { method: 'DELETE', userId }),
};
