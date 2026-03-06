import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { DEFAULT_BASE_URL } from "../config.js";
import { saveCredentials } from "./token-store.js";

function createReadline() {
  return createInterface({ input: stdin, output: stdout });
}

export async function interactiveLogin(baseUrl?: string): Promise<void> {
  const url = baseUrl || DEFAULT_BASE_URL;
  const rl = createReadline();

  try {
    const email = await rl.question("Email: ");
    if (!email.trim()) {
      console.error("Email is required.");
      process.exit(1);
    }

    // Send code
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

    // Verify code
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

    const result = (await verifyRes.json()) as {
      accessToken: string;
      refreshToken: string;
      user: { email: string };
    };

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
