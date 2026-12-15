/** Small fetch wrapper for the PHP API in public/api. */

export class ApiError extends Error {
  status: number;
  field?: string;
  constructor(message: string, status: number, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

let csrfToken = '';
let onUnauthorized: (() => void) | null = null;

/** Called when the server says the session has ended (e.g. timed out or the account was deactivated). */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let res: Response;
  try {
    res = await fetch('/api/' + path, { method, headers, body: payload, credentials: 'same-origin' });
  } catch {
    throw new ApiError('Can’t reach the server. Check your connection and try again.', 0);
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // not JSON (e.g. a server error page)
  }

  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `The server returned an error (${res.status}).`;
    if (res.status === 401 && path !== 'auth/login') onUnauthorized?.();
    throw new ApiError(message, res.status, typeof data?.field === 'string' ? data.field : undefined);
  }
  if (typeof data?.csrf === 'string') csrfToken = data.csrf;
  return data as T;
}
