import { Command } from "commander";

import { apiRequest } from "../client/http.js";
import type { CliCommandDef, CliManifest } from "../client/manifest.js";
import { formatOutput } from "../output/formatter.js";

function buildApiPath(template: string, args: Record<string, string>): string {
  let path = template;
  for (const [key, value] of Object.entries(args)) {
    path = path.replace(`:${key}`, encodeURIComponent(value));
  }
  return path;
}

function registerCommand(parent: Command, cmdDef: CliCommandDef, pathIndex: number): void {
  const segment = cmdDef.path[pathIndex];

  if (pathIndex < cmdDef.path.length - 1) {
    // Intermediate group — find or create subcommand group
    let sub = parent.commands.find((c) => c.name() === segment);
    if (!sub) {
      sub = parent.command(segment).description(`${segment} commands`);
    }
    registerCommand(sub, cmdDef, pathIndex + 1);
    return;
  }

  // Leaf command
  const cmd = parent.command(segment).description(cmdDef.description);

  // Register arguments
  if (cmdDef.arguments) {
    for (const arg of cmdDef.arguments) {
      cmd.argument(arg.required ? `<${arg.name}>` : `[${arg.name}]`, arg.description);
    }
  }

  // Register options
  if (cmdDef.options) {
    for (const opt of cmdDef.options) {
      const flag = opt.short ? `-${opt.short}, --${opt.name}` : `--${opt.name}`;
      if (opt.type === "boolean") {
        cmd.option(flag, opt.description);
      } else {
        const flagWithValue = `${flag} <value>`;
        if (opt.required) {
          cmd.requiredOption(flagWithValue, opt.description);
        } else {
          cmd.option(flagWithValue, opt.description);
        }
      }
    }
  }

  cmd.action(async (...actionArgs: unknown[]) => {
    // Commander passes positional args first, then options object, then Command
    const argNames = cmdDef.arguments?.map((a) => a.name) ?? [];
    const positionalArgs: Record<string, string> = {};
    for (let i = 0; i < argNames.length; i++) {
      const val = actionArgs[i];
      if (typeof val === "string") {
        positionalArgs[argNames[i]] = val;
      }
    }

    const opts = (actionArgs[argNames.length] ?? {}) as Record<string, string | boolean>;

    const apiPath = buildApiPath(cmdDef.api.path, positionalArgs);
    const method = cmdDef.api.method;

    let query: Record<string, string> | undefined;
    let body: Record<string, unknown> | undefined;

    if (method === "GET") {
      query = {};
      for (const [key, value] of Object.entries(opts)) {
        if (value !== undefined && value !== false) {
          query[key] = String(value);
        }
      }
    } else {
      body = {};
      for (const [key, value] of Object.entries(opts)) {
        if (value !== undefined) {
          body[key] = value;
        }
      }
    }

    const res = await apiRequest(method, apiPath, { query, body });

    if (!res.ok) {
      console.error(formatOutput(res.data));
      process.exit(1);
    }

    console.log(formatOutput(res.data));
  });
}

export function registerDynamicCommands(program: Command, manifest: CliManifest): void {
  for (const cmdDef of manifest.commands) {
    if (cmdDef.path.length === 0) continue;
    registerCommand(program, cmdDef, 0);
  }
}
