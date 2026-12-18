import { useSyncExternalStore } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const TOKEN_KEY = 'pingvite_admin_session';

interface Session {
  token: string;
  expiresAt: string;
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function readSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as Session | null;
    return s && new Date(s.expiresAt).getTime() > Date.now() ? s : null;
  } catch {
    return null;
  }
}

let cached: Session | null | undefined;
const snapshot = () => (cached === undefined ? (cached = readSession()) : cached);

export const session = {
  use: () =>
    useSyncExternalStore(
      (l) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
      snapshot,
      () => null
    ),
  set(s: Session | null) {
    cached = s;
    try {
      if (s) localStorage.setItem(TOKEN_KEY, JSON.stringify(s));
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // The session lasts until the tab closes.
    }
    notify();
  },
};

export class AdminError extends Error {
  constructor(
    message: string,
    public status: number,
    public field?: string
  ) {
    super(message);
  }
}

export async function signIn(password: string) {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AdminError(data.error ?? 'Could not sign in.', res.status);
  session.set(data as Session);
}

/**
 * Changes the admin password. Other devices are signed out; this one keeps
 * going with the new token the server sends back.
 */
export async function changePassword(current: string, next: string) {
  const s = readSession();
  const res = await fetch('/api/admin/password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(s ? { Authorization: `Bearer ${s.token}` } : {}),
    },
    body: JSON.stringify({ current, next }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) session.set(null);
  if (!res.ok)
    throw new AdminError(data.error ?? 'Could not change the password.', res.status, data.field);
  session.set(data as Session);
}

/** Calls /api/admin/<op>. Signs out on 401 so the sign-in screen shows. */
export async function adminFetch<T>(
  op: string,
  {
    method = 'GET',
    params,
    body,
  }: { method?: string; params?: Record<string, string | number | undefined>; body?: unknown } = {}
): Promise<T> {
  const s = readSession();
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params ?? {}))
    if (v !== undefined && v !== '') qs.set(k, String(v));
  const res = await fetch(`/api/admin/${op}${qs.size ? `?${qs}` : ''}`, {
    method,
    headers: {
      ...(s ? { Authorization: `Bearer ${s.token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) session.set(null);
  if (!res.ok) throw new AdminError(data.error ?? `Request failed (${res.status}).`, res.status);
  return data as T;
}

/** A page's data. Keeps the last result on screen while a new range loads. */
export function useAdmin<T>(op: string, params: Record<string, string | number | undefined> = {}) {
  return useQuery({
    queryKey: ['admin', op, params],
    queryFn: () => adminFetch<T>(op, { params }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: (n, err) => !(err instanceof AdminError && err.status < 500) && n < 1,
  });
}

/** A change, then the affected pages reload. */
export function useAdminChange<V>(op: string, method: 'POST' | 'PATCH' | 'DELETE') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (vars: V & { params?: Record<string, string> }) => {
      const { params, ...body } = vars as V & { params?: Record<string, string> };
      return adminFetch<unknown>(op, {
        method,
        params,
        body: method === 'DELETE' ? undefined : body,
      });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  });
}
