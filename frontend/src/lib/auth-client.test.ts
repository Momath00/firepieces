import { describe, expect, it, vi } from "vitest";
import { jsonResponse } from "@/test/utils";
import { ApiError } from "./api";
import { createAuthClient } from "./auth-client";

describe("createAuthClient", () => {
  it("isole les jetons par préfixe (admin / client)", () => {
    const admin = createAuthClient("admin").auth;
    const customer = createAuthClient("customer").auth;
    customer.set("tok-client", "ref-client");
    expect(customer.access).toBe("tok-client");
    expect(admin.access).toBeNull();
  });

  it("envoie le jeton et la langue", async () => {
    const { auth, authFetch } = createAuthClient("customer");
    auth.set("abc");
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse({ ok: 1 }));
    await authFetch("/auth/me/", { lang: "en" });
    const headers = fetch.mock.calls[0][1]!.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer abc");
    expect(headers["Accept-Language"]).toBe("en");
  });

  it("rafraîchit le jeton expiré puis rejoue la requête", async () => {
    const { auth, authFetch } = createAuthClient("customer");
    auth.set("expired", "refresh-token");
    const fetch = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockResolvedValueOnce(jsonResponse({ access: "fresh" }))
      .mockResolvedValueOnce(jsonResponse({ id: 7 }));
    await expect(authFetch("/auth/me/")).resolves.toEqual({ id: 7 });
    expect(auth.access).toBe("fresh");
    expect((fetch.mock.calls[2][1]!.headers as Record<string, string>).Authorization).toBe("Bearer fresh");
  });

  it("déconnecte si le rafraîchissement échoue", async () => {
    const { auth, authFetch } = createAuthClient("customer");
    auth.set("expired", "bad");
    const onLogout = vi.fn();
    window.addEventListener(auth.LOGOUT_EVENT, onLogout);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(jsonResponse({}, 401)).mockResolvedValueOnce(jsonResponse({}, 401));
    await expect(authFetch("/auth/me/")).rejects.toBeInstanceOf(ApiError);
    expect(auth.access).toBeNull();
    expect(onLogout).toHaveBeenCalled();
  });

  it("garde le nouveau jeton de rafraîchissement (rotation) et ne rafraîchit qu'une fois en parallèle", async () => {
    const { auth, authFetch } = createAuthClient("customer");
    auth.set("expired", "old-refresh");
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      const u = String(url);
      if (u.endsWith("/token/refresh/")) return jsonResponse({ access: "fresh", refresh: "new-refresh" });
      const h = (init!.headers ?? {}) as Record<string, string>;
      return h.Authorization === "Bearer fresh" ? jsonResponse({ ok: 1 }) : jsonResponse({}, 401);
    });
    await Promise.all([authFetch("/a/"), authFetch("/b/"), authFetch("/c/")]);
    expect(fetch.mock.calls.filter(([u]) => String(u).endsWith("/token/refresh/"))).toHaveLength(1);
    expect(localStorage.getItem("customer_refresh")).toBe("new-refresh");
  });

  it("révoque le jeton côté serveur à la déconnexion", () => {
    const { auth } = createAuthClient("customer");
    auth.set("acc", "ref-to-revoke");
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 205 }));
    auth.logout();
    expect(auth.access).toBeNull();
    expect(String(fetch.mock.calls[0][0])).toMatch(/\/api\/auth\/logout\/$/);
    expect(JSON.parse(fetch.mock.calls[0][1]!.body as string)).toEqual({ refresh: "ref-to-revoke" });
  });
});
