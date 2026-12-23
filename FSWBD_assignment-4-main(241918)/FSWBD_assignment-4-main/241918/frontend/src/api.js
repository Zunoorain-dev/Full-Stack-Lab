// The browser uses the Vite /api proxy; every request reaches the NestJS server.
export const SESSION_KEY = 'fixflow.session';
export function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); }
  catch { return null; }
}
export async function api(path, { method = 'GET', body, signal } = {}) {
  const token = readSession()?.accessToken;
  let response;
  try {
    response = await fetch('/api' + path, {
      method, signal,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Cannot reach FixFlow. Check that the API and database are running.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    if (response.status === 401 && token && !path.startsWith('/auth/')) {
      sessionStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new Event('fixflow-session-expired'));
    }
    const message = result?.message;
    throw new Error(Array.isArray(message) ? message.join(' • ') : message || 'Server request failed. Please try again.');
  }
  return result.data;
}
