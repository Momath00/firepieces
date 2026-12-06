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
});
