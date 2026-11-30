const rawBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ||
  'http://localhost:8000';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

const AUTH_TOKEN_STORAGE_KEY = 'dealora_auth_token_v1';
const DEFAULT_TIMEOUT_MS = 12000;

export class ApiError extends Error {
  status: number;
  detail: string;
  isNetworkError: boolean;
  isTimeout: boolean;

  constructor(
    message: string,
    options: {
      status?: number;
      detail?: string;
      isNetworkError?: boolean;
      isTimeout?: boolean;
    } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status ?? 0;
    this.detail = options.detail ?? message;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.isTimeout = Boolean(options.isTimeout);
  }
}

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

type QueryParamValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number>;

export function buildUrl(
  path: string,
  params?: Record<string, QueryParamValue>
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        url.searchParams.set(key, value.join(','));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

const inflightGetRequests = new Map<string, Promise<unknown>>();

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params?: Record<string, QueryParamValue>;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  skipAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const method = options.method ?? 'GET';
  const url = buildUrl(path, options.params);

  // Deduplicate identical concurrent GET requests (unless caller provides a custom signal)
  if (method === 'GET' && !options.signal) {
    const existing = inflightGetRequests.get(url);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const execute = async (): Promise<T> => {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort();
      } else {
        options.signal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (!options.skipAuth) {
      const token = getStoredAuthToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        let detail = `Request failed with status ${response.status}`;
        try {
          const errJson = (await response.json()) as { detail?: unknown };
          if (typeof errJson?.detail === 'string') {
            detail = errJson.detail;
          } else if (errJson?.detail !== undefined) {
            detail = JSON.stringify(errJson.detail);
          }
        } catch {
          // Non-JSON error response
        }

        if (response.status === 401 && !options.skipAuth) {
          setStoredAuthToken(null);
        }

        throw new ApiError(detail, { status: response.status, detail });
      }

      if (response.status === 204) {
        return undefined as T;
      }

      return (await response.json()) as T;
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        const timedOut = !options.signal?.aborted;
        throw new ApiError(
          timedOut
            ? 'Backend request timed out. Please try again.'
            : 'Request was cancelled.',
          { isTimeout: timedOut, isNetworkError: timedOut }
        );
      }
      throw new ApiError(
        'Unable to reach the DEALORA backend server. Make sure FastAPI is running on http://localhost:8000.',
        { isNetworkError: true }
      );
    } finally {
      window.clearTimeout(timeoutId);
      if (options.signal) {
        options.signal.removeEventListener('abort', onExternalAbort);
      }
    }
  };

  if (method === 'GET' && !options.signal) {
    const promise = execute().finally(() => {
      inflightGetRequests.delete(url);
    });
    inflightGetRequests.set(url, promise);
    return promise;
  }

  return execute();
}
