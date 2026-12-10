// utils/api.js
// One small wrapper around fetch() for every call to our own server. It adds the login token,
// turns server errors into readable messages and gives up after a timeout (the free server
// can take a while to wake up).

import { API_URL } from '../config';

let token = null;
let onUnauthorized = null;

export const setToken = (t) => {
  token = t;
};
// AuthContext registers a function here so an expired session logs the user out.
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// api('/entries', { method: 'POST', body: {...} })  ->  parsed JSON (or null for 204)
export async function api(path, { method = 'GET', body, auth = true, timeoutMs = 60000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    throw new ApiError(
      err.name === 'AbortError'
        ? 'The server took too long to answer. It may be waking up, so try again in a moment.'
        : 'Could not reach the server. Check your internet connection.',
      0,
      'network'
    );
  }
  clearTimeout(timer);

  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    // 204 No Content has no body
  }
  if (!response.ok) {
    const detail = data && data.detail;
    const message =
      (detail && detail.message) || (typeof detail === 'string' ? detail : null) || `Server error (HTTP ${response.status}).`;
    const code = detail && detail.code;
    if (response.status === 401 && code === 'unauthorized' && onUnauthorized) onUnauthorized();
    throw new ApiError(message, response.status, code);
  }
  return data;
}
