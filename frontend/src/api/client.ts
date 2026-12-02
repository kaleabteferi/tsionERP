// The app's data layer. There is no server any more: requests are handled
// in the browser by src/localApi (a port of the old Express routes) and
// the data is saved to a JSON file in a private GitHub repository. Call
// sites keep using the same paths, e.g. api.get('/supermarkets').

import { handle } from '../localApi/routes';
import { HttpError } from '../localApi/store';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    const res = await handle(method, path, body);
    // Hand out a copy so nothing on screen can accidentally edit stored data.
    return (res.body === undefined ? undefined : JSON.parse(JSON.stringify(res.body))) as T;
  } catch (err) {
    if (err instanceof HttpError) throw new ApiError(err.status, err.message);
    console.error(err);
    throw new ApiError(500, err instanceof Error ? err.message : 'Something went wrong');
  }
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

// Wraps a document/file generator so its errors surface as ApiError like
// every other call.
export async function asApiCall<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError) throw new ApiError(err.status, err.message);
    console.error(err);
    throw new ApiError(500, err instanceof Error ? err.message : 'Something went wrong');
  }
}
