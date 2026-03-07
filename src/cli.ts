import { Command } from "commander";

import { resolveAuth } from "./auth/token-store.js";
import { fetchManifest } from "./client/manifest.js";
import { registerAuthCommands } from "./commands/auth-commands.js";
import { registerDynamicCommands } from "./commands/dynamic.js";

export async function run(): Promise<void> {
  const program = new Command();

  program
    .name("ba")
    .description("CLI for base-account system — designed for AI agents")
    .version(__VERSION__);

  // Auth commands are always available
  registerAuthCommands(program);

  // Dynamic commands require authentication
  const auth = resolveAuth();
  if (auth) {
    const manifest = await fetchManifest();
    if (manifest) {
      registerDynamicCommands(program, manifest);
    }
  }

  await program.parseAsync(process.argv);
}
