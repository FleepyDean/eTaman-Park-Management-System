export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? '' : 'http://localhost:8000');
export const apiUrl = (path) => `${API_BASE_URL}${path}`;

const TOKEN_KEY = 'etaman_token';
export const SESSION_EXPIRED_EVENT = 'etaman:session-expired';

export const getToken = () => sessionStorage.getItem(TOKEN_KEY);
export const setToken = (token) => {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
};

/** fetch() against the eTaman API, sending the login token when there is one. */
export async function apiFetch(path, options = {}) {
  const { json, ...init } = options;
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json');
    init.body = JSON.stringify(json);
  }
  const response = await fetch(apiUrl(path), { ...init, headers });
  if (response.status === 401 && token) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  return response;
}

/** Like apiFetch, but returns the parsed body and throws the server's message on failure. */
export async function apiJson(path, options) {
  const response = await apiFetch(path, options);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result || result.success === false) {
    throw new Error(result?.error || `Ralat pelayan (${response.status})`);
  }
  return result;
}
