import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { DEFAULT_BASE_URL } from "../config.js";
import { saveCredentials } from "./token-store.js";

type TokenResult = {
  accessToken: string;
  refreshToken: string;
  user: { email: string };
};

function generateState(): string {
  return randomBytes(32).toString("base64url");
}

async function openBrowser(url: string): Promise<void> {
  const { platform } = process;
  const { exec } = await import("node:child_process");
  const cmd = platform === "darwin" ? "open" : platform === "win32" ? "start" : "xdg-open";
  exec(`${cmd} "${url}"`);
}

function findPortAndStartServer(
  state: string,
  baseUrl: string
): Promise<{ port: number; tokenPromise: Promise<TokenResult> }> {
  return new Promise((resolvePort) => {
    let resolveToken: (value: TokenResult) => void;
    let rejectToken: (reason: Error) => void;
    const tokenPromise = new Promise<TokenResult>((res, rej) => {
      resolveToken = res;
      rejectToken = rej;
    });

    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", `http://127.0.0.1`);

      if (url.pathname !== "/callback") {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      const code = url.searchParams.get("code");
      const returnedState = url.searchParams.get("state");

      if (returnedState !== state) {
        res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<html><body><h2>State mismatch</h2><p>Authorization failed. Please try again.</p></body></html>");
        rejectToken(new Error("State mismatch"));
        server.close();
        return;
      }

      if (!code) {
        res.writeHead(400, { "Content-Type": "text/html; charset=utf-8" });
        res.end("<html><body><h2>Missing code</h2><p>Authorization failed. Please try again.</p></body></html>");
        rejectToken(new Error("Missing authorization code"));
        server.close();
        return;
      }

      // Exchange code for tokens
      try {
        const tokenRes = await fetch(`${baseUrl}/api/auth/cli/token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code })
        });

        if (!tokenRes.ok) {
          const err = (await tokenRes.json().catch(() => ({}))) as { message?: string };
          throw new Error(err.message || `Token exchange failed (${tokenRes.status})`);
        }

        const result = (await tokenRes.json()) as TokenResult;

        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(`<html><body style="font-family:system-ui;display:flex;justify-content:center;align-items:center;min-height:80vh;color:#2d312d"><div style="text-align:center"><h2>Authorization successful</h2><p>You can close this page now.</p></div></body></html>`);

        resolveToken(result);
      } catch (err) {
        res.writeHead(500, { "Content-Type": "text/html; charset=utf-8" });
        res.end(`<html><body><h2>Authorization failed</h2><p>${err instanceof Error ? err.message : "Unknown error"}</p></body></html>`);
        rejectToken(err instanceof Error ? err : new Error("Token exchange failed"));
      }

      server.close();
    });

    // Listen on a random available port
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;

      // Timeout after 3 minutes
      setTimeout(() => {
        rejectToken(new Error("Authorization timed out. Please try again."));
        server.close();
      }, 3 * 60 * 1000);

      resolvePort({ port, tokenPromise });
    });
  });
}

export async function browserLogin(baseUrl?: string): Promise<void> {
  const url = baseUrl || DEFAULT_BASE_URL;
  const state = generateState();

  const { port, tokenPromise } = await findPortAndStartServer(state, url);

  const authUrl = `${url}/cli-auth?state=${encodeURIComponent(state)}&port=${port}`;

  console.log("Opening browser for authorization...");
  console.log(`If it doesn't open, visit: ${authUrl}`);

  await openBrowser(authUrl);

  try {
    const result = await tokenPromise;

    saveCredentials({
      baseUrl: url,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken
    });

    console.log(`Logged in as ${result.user.email}`);
  } catch (err) {
    console.error(err instanceof Error ? err.message : "Login failed");
    process.exit(1);
  }
}

export async function emailLogin(baseUrl?: string): Promise<void> {
  const url = baseUrl || DEFAULT_BASE_URL;
  const rl = createInterface({ input: stdin, output: stdout });

  try {
    const email = await rl.question("Email: ");
    if (!email.trim()) {
      console.error("Email is required.");
      process.exit(1);
    }

    const sendRes = await fetch(`${url}/api/auth/send-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() })
    });

    if (!sendRes.ok) {
      const err = (await sendRes.json().catch(() => ({}))) as { message?: string };
      console.error(`Failed to send code: ${err.message || sendRes.statusText}`);
      process.exit(1);
    }

    const sendData = (await sendRes.json()) as { requestId: string; debugCode?: string };
    if (sendData.debugCode) {
      console.log(`[dev] Debug code: ${sendData.debugCode}`);
    }

    console.log("Verification code sent to your email.");
    const code = await rl.question("Code: ");
    if (!code.trim()) {
      console.error("Code is required.");
      process.exit(1);
    }

    const verifyRes = await fetch(`${url}/api/auth/verify-code`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), code: code.trim() })
    });

    if (!verifyRes.ok) {
      const err = (await verifyRes.json().catch(() => ({}))) as { message?: string };
      console.error(`Login failed: ${err.message || verifyRes.statusText}`);
      process.exit(1);
    }

    const result = (await verifyRes.json()) as TokenResult;

    saveCredentials({
      baseUrl: url,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken
    });

    console.log(`Logged in as ${result.user.email}`);
  } finally {
    rl.close();
  }
}
