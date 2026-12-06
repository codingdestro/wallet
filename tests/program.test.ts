import { afterAll, describe, expect, mock, test } from "bun:test";
import { existsSync } from "node:fs";
import { cleanupIsolation, isolatedWalletPath } from "./utils/isolate.js";

let password: string | null = "supersecret12";
let confirm: string | null = "supersecret12";
let secretValue: string | null = "my-secret-value";

let stdinRequested = false;
mock.module("../src/utils/prompts.js", () => ({
  promptMasterPassword: async () => password,
  promptMasterPasswordConfirm: async () => confirm,
  promptNewPassword: async () => password,
  promptSecretValue: async () => secretValue,
  usePasswordFromStdin: () => {
    stdinRequested = true;
  },
  clearStdinPassword: () => {},
}));

let clipboard = "";
mock.module("../src/utils/clipboard.js", () => ({
  copyToClipboard: async (value: string) => {
    clipboard = value;
  },
}));

const { createProgram } = await import("../src/program.js");

function run(args: string[]) {
  return createProgram().parseAsync(["node", "wallet", ...args]);
}

async function walletWithSecret(name: string, value: string): Promise<string> {
  const wallet = isolatedWalletPath(name);
  password = "supersecret12";
  confirm = "supersecret12";
  secretValue = value;
  await run(["init", "-f", wallet]);
  await run(["add", "api", "-f", wallet]);
  return wallet;
}

describe("CLI wiring", () => {
  afterAll(() => cleanupIsolation());

  test("init creates the wallet file", async () => {
    const wallet = isolatedWalletPath("cli-init.enc");
    password = "supersecret12";
    confirm = "supersecret12";
    await run(["init", "-f", wallet]);
    expect(existsSync(wallet)).toBe(true);
  });

  test("--print keeps the secret out of the clipboard", async () => {
    const wallet = await walletWithSecret("cli-print.enc", "printed-secret");
    clipboard = "";
    await run(["copy", "api", "--print", "-f", wallet]);
    expect(clipboard).toBe("");
  });

  test("without --print the secret goes to the clipboard", async () => {
    const wallet = await walletWithSecret("cli-clip.enc", "clipboard-secret");
    clipboard = "";
    await run(["copy", "api", "-f", wallet]);
    expect(clipboard).toBe("clipboard-secret");
  });

  test("--password-stdin engages stdin password mode", async () => {
    stdinRequested = false;
    const wallet = await walletWithSecret("cli-stdin.enc", "v");
    await run(["--password-stdin", "list", "-f", wallet]);
    expect(stdinRequested).toBe(true);
  });

  test("global flags are accepted before the subcommand", async () => {
    const wallet = isolatedWalletPath("cli-quiet.enc");
    password = "supersecret12";
    confirm = "supersecret12";
    await run(["--quiet", "init", "-f", wallet]);
    expect(existsSync(wallet)).toBe(true);
  });
});
