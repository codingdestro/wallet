import { afterAll, describe, expect, mock, test } from "bun:test";
import { existsSync } from "node:fs";
import { cleanupIsolation, isolatedWalletPath } from "./isolate.js";

let password: string | null = "supersecret12";
let confirm: string | null = "supersecret12";
let newPassword: string | null = "newpassword456";
let secretValue: string | null = "my-secret-value";

mock.module("../../src/utils/prompts.js", () => ({
  promptMasterPassword: async () => password,
  promptMasterPasswordConfirm: async () => confirm,
  promptNewPassword: async () => newPassword,
  promptSecretValue: async () => secretValue,
  usePasswordFromStdin: () => {},
  clearStdinPassword: () => {},
}));

let clipboard = "";
mock.module("../../src/utils/clipboard.js", () => ({
  copyToClipboard: async (value: string) => {
    clipboard = value;
  },
}));

const {
  addWalletKey,
  changeWalletPassword,
  copyWalletValue,
  deleteWalletKey,
  ensureWalletExists,
  listWalletKeys,
  migrateWallet,
  printWalletValue,
  recoverWallet,
} = await import("../../src/utils/wallet.js");
const { writeFileSync } = await import("node:fs");
const { decryptWallet } = await import("../../src/domain/vault.js");
const { encryptLegacy } = await import("../../src/crypto/legacy.js");
const { readWalletFile } = await import("../../src/storage/file.js");

const PASSWORD = "supersecret12";

function reset() {
  password = PASSWORD;
  confirm = PASSWORD;
  newPassword = "newpassword456";
  secretValue = "my-secret-value";
}

async function freshWallet(name: string): Promise<string> {
  const path = isolatedWalletPath(name);
  reset();
  await ensureWalletExists(path);
  return path;
}

describe("wallet operations", () => {
  afterAll(() => cleanupIsolation());

  test("init creates a wallet", async () => {
    const path = isolatedWalletPath("init.enc");
    reset();
    expect(await ensureWalletExists(path)).toBe(true);
    expect(existsSync(path)).toBe(true);
  });

  test("init is a no-op when the wallet already exists", async () => {
    const path = await freshWallet("exists.enc");
    password = null; // a prompt now would fail the test
    expect(await ensureWalletExists(path)).toBe(true);
  });

  test("init cancels cleanly on Ctrl-C", async () => {
    const path = isolatedWalletPath("cancel.enc");
    password = null;
    expect(await ensureWalletExists(path)).toBe(false);
    expect(existsSync(path)).toBe(false);
  });

  test("a secret added can be listed back", async () => {
    const path = await freshWallet("add-list.enc");
    reset();
    expect(await addWalletKey("api", path)).toBe(true);
    expect(await listWalletKeys(path)).toBe(true);
  });

  test("a deleted secret is no longer retrievable", async () => {
    const path = await freshWallet("delete.enc");
    reset();
    await addWalletKey("api", path);
    expect(await deleteWalletKey("api", path)).toBe(true);
    // Verified through the interface: printing a gone key fails.
    expect(await printWalletValue("api", path)).toBe(false);
  });

  test("copy hands the secret to the clipboard", async () => {
    const path = await freshWallet("copy.enc");
    reset();
    await addWalletKey("api", path);
    clipboard = "";
    expect(await copyWalletValue("api", path)).toBe(true);
    expect(clipboard).toBe("my-secret-value");
  });

  test("print writes the secret to stdout", async () => {
    const path = await freshWallet("print.enc");
    reset();
    await addWalletKey("api", path);
    expect(await printWalletValue("api", path)).toBe(true);
  });

  test("an invalid key is refused", async () => {
    const path = await freshWallet("key.enc");
    reset();
    expect(await addWalletKey("__proto__", path)).toBe(false);
    expect(await addWalletKey("bad key!", path)).toBe(false);
    expect(await copyWalletValue("bad/key", path)).toBe(false);
    expect(await deleteWalletKey("__proto__", path)).toBe(false);
  });

  test("a wrong password yields nothing and leaves the wallet intact", async () => {
    const path = await freshWallet("wrongpw.enc");
    reset();
    await addWalletKey("api", path);
    const before = readWalletFile(path);

    password = "wrongpassword999";
    expect(await listWalletKeys(path)).toBe(false);
    expect(readWalletFile(path).equals(before)).toBe(true);
  });

  test("changing the password re-keys the wallet", async () => {
    const path = await freshWallet("passwd.enc");
    reset();
    await addWalletKey("api", path);

    password = PASSWORD;
    newPassword = "newpassword456";
    confirm = "newpassword456";
    expect(await changeWalletPassword(path)).toBe(true);

    const blob = readWalletFile(path);
    expect(() => decryptWallet(blob, Buffer.from(PASSWORD))).toThrow();
    expect(
      decryptWallet(blob, Buffer.from("newpassword456")).wallet.entries.api,
    ).toBe("my-secret-value");
  });

  test("a legacy wallet is read without being rewritten", async () => {
    const path = isolatedWalletPath("legacy.enc");
    const legacy = encryptLegacy(
      Buffer.from(JSON.stringify({ version: "1.0.0", entries: { old: "v" } })),
      Buffer.from(PASSWORD),
    );
    writeFileSync(path, legacy);
    reset();

    expect(await listWalletKeys(path)).toBe(true);
    expect(readWalletFile(path).equals(legacy)).toBe(true);
  });

  test("migrating a legacy wallet upgrades it and keeps a v1 backup", async () => {
    const path = isolatedWalletPath("migrate.enc");
    const legacy = encryptLegacy(
      Buffer.from(JSON.stringify({ version: "1.0.0", entries: { old: "v" } })),
      Buffer.from(PASSWORD),
    );
    writeFileSync(path, legacy);
    reset();

    expect(await migrateWallet(path)).toBe(true);
    expect(existsSync(`${path}.v1.bak`)).toBe(true);
    expect(
      decryptWallet(readWalletFile(path), Buffer.from(PASSWORD)).formatVersion,
    ).toBe(2);
  });

  test("recover restores a corrupted wallet from its backup", async () => {
    const path = await freshWallet("recover.enc");
    reset();
    await addWalletKey("first", path);
    await addWalletKey("second", path);

    writeFileSync(path, "corrupt");
    expect(await recoverWallet(path)).toBe(true);
    expect(await listWalletKeys(path)).toBe(true);
  });

  test("recover reports nothing to recover when no backup exists", async () => {
    const path = isolatedWalletPath("nobackup.enc");
    expect(await recoverWallet(path)).toBe(false);
  });
});
