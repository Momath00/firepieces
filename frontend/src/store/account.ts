"use client";

import { create } from "zustand";
import { customerAuth, customerFetch } from "@/lib/customer-api";
import type { Account } from "@/lib/types";

type AccountState = {
  user: Account | null;
  status: "idle" | "loading" | "guest" | "authenticated";
  load: () => Promise<void>;
  setUser: (user: Account) => void;
  logout: () => void;
};

/** Compte client connecté (chargé une fois, partagé par l'en-tête, la commande, l'espace client). */
export const useAccount = create<AccountState>((set, get) => ({
  user: null,
  status: "idle",
  load: async () => {
    if (get().status === "loading") return;
    if (!customerAuth.access) return set({ user: null, status: "guest" });
    set({ status: "loading" });
    try {
      set({ user: await customerFetch<Account>("/auth/me/"), status: "authenticated" });
    } catch {
      set({ user: null, status: "guest" });
    }
  },
  setUser: (user) => set({ user, status: "authenticated" }),
  logout: () => {
    customerAuth.logout();
    set({ user: null, status: "guest" });
  },
}));
