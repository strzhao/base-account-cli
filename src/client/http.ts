import { ensureFreshToken } from "../auth/refresh.js";
import { loadCredentials, resolveAuth } from "../auth/token-store.js";

export type ApiResponse<T = unknown> = {
  ok: boolean;
  status: number;
  data: T;
};

export async function apiRequest<T = unknown>(
  method: string,
  path: string,
  options?: { query?: Record<string, string>; body?: Record<string, unknown> }
): Promise<ApiResponse<T>> {
  const auth = resolveAuth();
  if (!auth) {
    console.error("Not authenticated. Run `ba login` or set BA_API_KEY.");
    process.exit(1);
  }

  const { baseUrl } = auth;
  let { authHeader } = auth;

  // Auto-refresh JWT tokens (skip for API keys)
  if (!authHeader.includes("ba_k_")) {
    const creds = loadCredentials();
    if (creds?.accessToken && creds?.refreshToken) {
      const freshToken = await ensureFreshToken(baseUrl, creds.accessToken, creds.refreshToken);
      authHeader = `Bearer ${freshToken}`;
    }
  }

  let url = `${baseUrl}${path}`;

  if (options?.query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(options.query)) {
      if (value !== undefined && value !== "") {
        params.set(key, value);
      }
    }
    const qs = params.toString();
    if (qs) {
      url += `?${qs}`;
    }
  }

  const fetchOptions: RequestInit = {
    method,
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json"
    }
  };

  if (options?.body && method !== "GET") {
    fetchOptions.body = JSON.stringify(options.body);
  }

  const res = await fetch(url, fetchOptions);
  const data = (await res.json().catch(() => ({}))) as T;

  return { ok: res.ok, status: res.status, data };
}
