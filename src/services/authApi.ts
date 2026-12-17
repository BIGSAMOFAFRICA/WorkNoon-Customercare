import type { AuthUser, LoginInput, RegisterInput } from '../types/auth';

export class ApiError extends Error {
  status: number;
  details?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include', // Always send/receive HttpOnly session cookies
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.error || 'Request failed',
      response.status,
      data.details
    );
  }

  return data as T;
}

export const authApi = {
  getSession(): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/me', {
      method: 'GET',
      headers: {
        'X-Worknoon-Auth-Scope':
          typeof window !== 'undefined' &&
          window.location.pathname.startsWith('/admin')
            ? 'admin'
            : 'customer',
      },
    });
  },

  registerCustomer(input: RegisterInput): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  loginCustomer(input: LoginInput): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  loginAdmin(input: LoginInput): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  logout(): Promise<{ message: string }> {
    return requestJson<{ message: string }>('/api/auth/logout', {
      method: 'POST',
    });
  },
};
