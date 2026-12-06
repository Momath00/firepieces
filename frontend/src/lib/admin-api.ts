"use client";

import { createAuthClient } from "./auth-client";

const client = createAuthClient("admin");

export const auth = client.auth;
export const adminFetch = client.authFetch;
