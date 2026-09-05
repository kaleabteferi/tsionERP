const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Fired whenever a request comes back 401 so AuthContext can react (clear
// the session, redirect to /login) without every call site handling it.
export const AUTH_UNAUTHORIZED_EVENT = 'tsion:unauthorized';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  // Let the browser set its own multipart boundary header for FormData bodies.
  const isFormData = options.body instanceof FormData;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401) {
    window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
  }

  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // response wasn't JSON — keep statusText
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function encodeBody(body: unknown): BodyInit | undefined {
  if (body === undefined) return undefined;
  if (body instanceof FormData) return body;
  return JSON.stringify(body);
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: encodeBody(body) }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body: encodeBody(body) }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body: encodeBody(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

// For endpoints that return a binary file (PDF/XLSX) from a POST body,
// where the caller wants a Blob to open/download rather than parsed JSON.
export async function postForBlob(path: string, body: unknown): Promise<Blob> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 401) window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
  if (!res.ok) {
    let message = res.statusText;
    try {
      const errBody = await res.json();
      if (errBody?.error) message = errBody.error;
    } catch {
      // not JSON
    }
    throw new ApiError(res.status, message);
  }
  return res.blob();
}

export { BASE_URL };
