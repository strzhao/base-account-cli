import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

import { CONFIG_DIR, CREDENTIALS_FILE } from "../config.js";

export type StoredCredentials = {
  baseUrl: string;
  accessToken?: string;
  refreshToken?: string;
  apiKey?: string;
};

function ensureConfigDir(): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
}

export function loadCredentials(): StoredCredentials | null {
  if (!existsSync(CREDENTIALS_FILE)) {
    return null;
  }

  try {
    const raw = readFileSync(CREDENTIALS_FILE, "utf-8");
    return JSON.parse(raw) as StoredCredentials;
  } catch {
    return null;
  }
}

export function saveCredentials(creds: StoredCredentials): void {
  ensureConfigDir();
  writeFileSync(CREDENTIALS_FILE, JSON.stringify(creds, null, 2), { mode: 0o600 });
}

export function clearCredentials(): void {
  if (existsSync(CREDENTIALS_FILE)) {
    writeFileSync(CREDENTIALS_FILE, "{}", { mode: 0o600 });
  }
}

export function resolveAuth(): { baseUrl: string; authHeader: string } | null {
  const envKey = process.env.BA_API_KEY;
  const envBaseUrl = process.env.BA_BASE_URL;

  const creds = loadCredentials();
  const baseUrl = envBaseUrl || creds?.baseUrl || "https://user.stringzhao.life";

  // Priority: env API key > stored API key > stored access token
  if (envKey) {
    return { baseUrl, authHeader: `Bearer ${envKey}` };
  }

  if (creds?.apiKey) {
    return { baseUrl, authHeader: `Bearer ${creds.apiKey}` };
  }

  if (creds?.accessToken) {
    return { baseUrl, authHeader: `Bearer ${creds.accessToken}` };
  }

  return null;
}
