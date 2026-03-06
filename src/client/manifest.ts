import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

import { CONFIG_DIR, MANIFEST_CACHE_FILE, MANIFEST_CACHE_TTL_MS } from "../config.js";
import { apiRequest } from "./http.js";

export type CliOptionDef = {
  name: string;
  short?: string;
  description: string;
  required: boolean;
  type: "string" | "boolean" | "number";
};

export type CliArgDef = {
  name: string;
  description: string;
  required: boolean;
};

export type CliCommandDef = {
  path: string[];
  description: string;
  api: {
    method: string;
    path: string;
  };
  arguments?: CliArgDef[];
  options?: CliOptionDef[];
  outputHint?: "json" | "table";
};

export type CliManifest = {
  version: string;
  commands: CliCommandDef[];
};

type CachedManifest = {
  fetchedAt: number;
  manifest: CliManifest;
};

function loadCache(): CachedManifest | null {
  if (!existsSync(MANIFEST_CACHE_FILE)) {
    return null;
  }
  try {
    const raw = readFileSync(MANIFEST_CACHE_FILE, "utf-8");
    return JSON.parse(raw) as CachedManifest;
  } catch {
    return null;
  }
}

function saveCache(manifest: CliManifest): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
  const cached: CachedManifest = { fetchedAt: Date.now(), manifest };
  writeFileSync(MANIFEST_CACHE_FILE, JSON.stringify(cached, null, 2), { mode: 0o600 });
}

export async function fetchManifest(forceRefresh = false): Promise<CliManifest | null> {
  if (!forceRefresh) {
    const cached = loadCache();
    if (cached && Date.now() - cached.fetchedAt < MANIFEST_CACHE_TTL_MS) {
      return cached.manifest;
    }
  }

  try {
    const res = await apiRequest<CliManifest>("GET", "/api/cli/manifest");
    if (res.ok && res.data.commands) {
      saveCache(res.data);
      return res.data;
    }
  } catch {
    // Network error, fall back to cache
  }

  const cached = loadCache();
  if (cached) {
    return cached.manifest;
  }

  return null;
}
