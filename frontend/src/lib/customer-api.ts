"use client";

import { createAuthClient } from "./auth-client";

const client = createAuthClient("customer");

export const customerAuth = client.auth;
export const customerFetch = client.authFetch;
