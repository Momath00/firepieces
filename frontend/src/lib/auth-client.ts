"use client";

import { ApiError, PUBLIC_API_URL } from "./api";

/**
 * Client JWT générique : jetons dans localStorage sous un préfixe propre
 * (« admin » pour le tableau de bord, « customer » pour les comptes clients).
 */
export function createAuthClient(prefix: string) {
  const ACCESS = `${prefix}_access`;
  const REFRESH = `${prefix}_refresh`;
  const LOGOUT_EVENT = `${prefix}:logout`;
  const LOGIN_EVENT = `${prefix}:login`;

  const auth = {
    LOGOUT_EVENT,
    LOGIN_EVENT,
    get access() {
      return typeof window === "undefined" ? null : localStorage.getItem(ACCESS);
    },
    set(access: string, refresh?: string) {
      localStorage.setItem(ACCESS, access);
      if (refresh) localStorage.setItem(REFRESH, refresh);
      window.dispatchEvent(new Event(LOGIN_EVENT));
    },
    clear() {
      localStorage.removeItem(ACCESS);
      localStorage.removeItem(REFRESH);
      window.dispatchEvent(new Event(LOGOUT_EVENT));
    },
    async login(username: string, password: string) {
      const res = await fetch(`${PUBLIC_API_URL}/api/auth/token/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
      const data = await res.json();
      auth.set(data.access, data.refresh);
    },
    async refresh(): Promise<boolean> {
      const refresh = localStorage.getItem(REFRESH);
      if (!refresh) return false;
      const res = await fetch(`${PUBLIC_API_URL}/api/auth/token/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      if (!res.ok) return false;
      localStorage.setItem(ACCESS, (await res.json()).access);
      return true;
    },
  };

  /** Requête authentifiée (rafraîchit le jeton expiré une fois, sinon déconnecte). */
  async function authFetch<T>(path: string, init: RequestInit & { lang?: string } = {}, retry = true): Promise<T> {
    const { lang, ...rest } = init;
    const isForm = rest.body instanceof FormData;
    const res = await fetch(`${PUBLIC_API_URL}/api${path}`, {
      ...rest,
      headers: {
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        ...(lang ? { "Accept-Language": lang } : {}),
        ...(auth.access ? { Authorization: `Bearer ${auth.access}` } : {}),
        ...rest.headers,
      },
    });
    if (res.status === 401 && retry && (await auth.refresh())) return authFetch<T>(path, init, false);
    if (res.status === 401 && auth.access) auth.clear();
    if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
    return res.status === 204 ? (undefined as T) : res.json();
  }

  return { auth, authFetch };
}
