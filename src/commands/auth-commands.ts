import { Command } from "commander";

import { browserLogin, emailLogin } from "../auth/login.js";
import { clearCredentials, loadCredentials, resolveAuth, saveCredentials } from "../auth/token-store.js";
import { apiRequest } from "../client/http.js";
import { fetchManifest } from "../client/manifest.js";
import { DEFAULT_BASE_URL } from "../config.js";
import { formatOutput } from "../output/formatter.js";

export function registerAuthCommands(program: Command): void {
  program
    .command("login")
    .description("Login via browser authorization (use --email for email+code fallback)")
    .option("--base-url <url>", "Base URL of the auth service", DEFAULT_BASE_URL)
    .option("--email", "Use email + verification code instead of browser")
    .action(async (opts: { baseUrl: string; email?: boolean }) => {
      if (opts.email) {
        await emailLogin(opts.baseUrl);
      } else {
        await browserLogin(opts.baseUrl);
      }
    });

  program
    .command("logout")
    .description("Clear local credentials")
    .action(() => {
      clearCredentials();
      console.log("Logged out.");
    });

  program
    .command("whoami")
    .description("Show current user info")
    .action(async () => {
      const res = await apiRequest("GET", "/api/auth/me");
      if (!res.ok) {
        console.error(formatOutput(res.data));
        process.exit(1);
      }
      console.log(formatOutput(res.data));
    });

  const configCmd = program.command("config").description("Manage CLI configuration");

  configCmd
    .command("set")
    .description("Set a config value")
    .argument("<key>", "Config key (api-key, base-url)")
    .argument("<value>", "Config value")
    .action((key: string, value: string) => {
      const creds = loadCredentials() ?? { baseUrl: DEFAULT_BASE_URL };

      if (key === "api-key") {
        saveCredentials({ ...creds, apiKey: value });
        console.log("API key saved.");
      } else if (key === "base-url") {
        saveCredentials({ ...creds, baseUrl: value });
        console.log(`Base URL set to ${value}`);
      } else {
        console.error(`Unknown config key: ${key}. Available: api-key, base-url`);
        process.exit(1);
      }
    });

  configCmd
    .command("get")
    .description("Get a config value")
    .argument("<key>", "Config key (api-key, base-url)")
    .action((key: string) => {
      const creds = loadCredentials();
      const auth = resolveAuth();

      if (key === "api-key") {
        const apiKey = process.env.BA_API_KEY || creds?.apiKey;
        console.log(apiKey ? `${apiKey.slice(0, 12)}...` : "(not set)");
      } else if (key === "base-url") {
        console.log(auth?.baseUrl ?? DEFAULT_BASE_URL);
      } else {
        console.error(`Unknown config key: ${key}. Available: api-key, base-url`);
        process.exit(1);
      }
    });

  program
    .command("manifest")
    .description("Refresh the command manifest from server")
    .action(async () => {
      const manifest = await fetchManifest(true);
      if (!manifest) {
        console.error("Failed to fetch manifest. Check authentication and connectivity.");
        return process.exit(1);
      }
      console.log(`Manifest refreshed: ${manifest.commands.length} commands (v${manifest.version})`);
    });
}
