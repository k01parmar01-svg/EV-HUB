// src/lib/api.ts
// Client API helper keeping Bearer tokens strictly in JS memory (never localStorage)
import { auth } from './firebase.ts';

let memorySessionToken: string | null = null;

export function setSessionToken(token: string | null) {
  memorySessionToken = token;
}

export function getSessionToken(): string | null {
  return memorySessionToken;
}

async function resolveBearerToken(): Promise<string | null> {
  if (memorySessionToken) return memorySessionToken;
  try {
    await auth.authStateReady();
    if (auth.currentUser) {
      return await auth.currentUser.getIdToken();
    }
  } catch {
    // Ignore Firebase state errors when unauthenticated
  }
  return null;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { requireToken?: boolean } = {},
): Promise<T> {
  const { requireToken, ...fetchOpts } = options;
  const headers = new Headers(fetchOpts.headers);

  const token = await resolveBearerToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else if (requireToken) {
    throw new Error('Please sign in to continue.');
  }

  if (typeof fetchOpts.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...fetchOpts,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}
