import { decodeJwt } from "jose";

import { loadCredentials, saveCredentials } from "./token-store.js";

export async function ensureFreshToken(baseUrl: string, accessToken: string, refreshToken?: string): Promise<string> {
  try {
    const payload = decodeJwt(accessToken);
    const exp = payload.exp;
    if (exp && exp * 1000 > Date.now() + 60_000) {
      return accessToken;
    }
  } catch {
    // Token can't be decoded, try refresh
  }

  if (!refreshToken) {
    return accessToken;
  }

  const res = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken })
  });

  if (!res.ok) {
    throw new Error("Token refresh failed. Please run `ba login` again.");
  }

  const data = (await res.json()) as {
    accessToken: string;
    refreshToken: string | null;
  };

  const creds = loadCredentials();
  saveCredentials({
    baseUrl: creds?.baseUrl ?? baseUrl,
    accessToken: data.accessToken,
    refreshToken: data.refreshToken ?? refreshToken,
    apiKey: creds?.apiKey
  });

  return data.accessToken;
}
