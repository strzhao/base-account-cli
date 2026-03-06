import { homedir } from "node:os";
import { join } from "node:path";

export const DEFAULT_BASE_URL = "https://user.stringzhao.life";

export const CONFIG_DIR = join(homedir(), ".ba");
export const CREDENTIALS_FILE = join(CONFIG_DIR, "credentials.json");
export const MANIFEST_CACHE_FILE = join(CONFIG_DIR, "manifest-cache.json");

export const MANIFEST_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
