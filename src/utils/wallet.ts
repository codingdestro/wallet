import { Buffer } from "node:buffer";
import { existsSync } from "node:fs";
import pc from "picocolors";
import { validateKey } from "../domain/key.js";
import { decryptWallet, encryptWallet } from "../domain/vault.js";
import {
  createWallet,
  getEntry,
  hasEntry,
  removeEntry,
  setEntry,
} from "../domain/wallet.js";
import {
  backupPath,
  readWalletFile,
  restoreBackup,
  writeWalletFileAtomic,
} from "../storage/file.js";
import { acquireLock, type Lock, LockedError } from "../storage/lock.js";
import { copyToClipboard } from "./clipboard.js";
import { logger } from "./logger.js";
import {
  promptMasterPassword,
  promptMasterPasswordConfirm,
  promptNewPassword,
  promptSecretValue,
} from "./prompts.js";
import { passwordBuffer, unlock } from "./unlock.js";

const MIN_PASSWORD_LENGTH = 12;

function lockOrFail(walletPath: string): Lock | null {
  try {
    return acquireLock(walletPath);
  } catch (err) {
    if (err instanceof LockedError) {
      logger.error("locked");
      return null;
    }
    throw err;
  }
}

function clear(buf: Buffer): void {
  buf.fill(0);
}

async function readNewPassword(
  prompt: () => Promise<string | null>,
): Promise<Buffer | null> {
  while (true) {
    const password = await prompt();
    if (password === null) {
      logger.warn("cancelled");
      return null;
    }
    if (!password) {
      logger.error("empty");
      continue;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      logger.error(`min ${MIN_PASSWORD_LENGTH} chars`);
      continue;
    }
    const confirm = await promptMasterPasswordConfirm();
    if (confirm === null) {
      logger.warn("cancelled");
      return null;
    }
    if (password !== confirm) {
      logger.error("mismatch\n");
      continue;
    }
    return Buffer.from(password, "utf-8");
  }
}

export async function ensureWalletExists(walletPath: string): Promise<boolean> {
  if (existsSync(walletPath)) {
    return true;
  }

  logger.header("Wallet Initialized");

  const password = await readNewPassword(promptMasterPassword);
  if (!password) return false;

  try {
    writeWalletFileAtomic(walletPath, encryptWallet(createWallet(), password));
    logger.success("initialized");
    return true;
  } catch (err) {
    logger.error(`init failed: ${(err as Error).message}`);
    return false;
  } finally {
    clear(password);
  }
}

export async function addWalletKey(
  key: string,
  walletPath: string,
): Promise<boolean> {
  try {
    validateKey(key);
  } catch (err) {
    logger.error((err as Error).message);
    return false;
  }

  if (!(await ensureWalletExists(walletPath))) {
    return false;
  }

  const unlocked = await unlock(walletPath);
  if (!unlocked) return false;

  const secret = await promptSecretValue(key);
  if (secret === null) {
    clear(unlocked.password);
    logger.warn("cancelled");
    return false;
  }
  if (!secret) {
    clear(unlocked.password);
    logger.error("empty value");
    return false;
  }

  const lock = lockOrFail(walletPath);
  if (!lock) {
    clear(unlocked.password);
    return false;
  }

  try {
    setEntry(unlocked.unlocked.wallet, key, secret);
    logger.status("saving");
    writeWalletFileAtomic(
      walletPath,
      encryptWallet(unlocked.unlocked.wallet, unlocked.password),
    );
    logger.success("saved");
    return true;
  } finally {
    clear(unlocked.password);
    lock.release();
  }
}

export async function listWalletKeys(walletPath: string): Promise<boolean> {
  if (!existsSync(walletPath)) {
    logger.error("not found");
    return false;
  }

  const unlocked = await unlock(walletPath);
  if (!unlocked) return false;

  try {
    const keys = Object.keys(unlocked.unlocked.wallet.entries);
    if (keys.length === 0) {
      logger.warn("empty");
    } else {
      for (const key of keys) logger.item(key);
    }
    return true;
  } finally {
    clear(unlocked.password);
  }
}

export async function copyWalletValue(
  key: string,
  walletPath: string,
): Promise<boolean> {
  try {
    validateKey(key);
  } catch (err) {
    logger.error((err as Error).message);
    return false;
  }

  if (!existsSync(walletPath)) {
    logger.error("not found");
    return false;
  }

  const unlocked = await unlock(walletPath);
  if (!unlocked) return false;

  try {
    const secret = getEntry(unlocked.unlocked.wallet, key);
    if (secret === undefined) {
      logger.error(`key not found: ${key}`);
      return false;
    }
    await copyToClipboard(secret);
    logger.success(`copied: ${key} (clears in 30s)`);
    return true;
  } catch (err) {
    logger.error(`clipboard: ${(err as Error).message}`);
    return false;
  } finally {
    clear(unlocked.password);
  }
}

export async function printWalletValue(
  key: string,
  walletPath: string,
): Promise<boolean> {
  try {
    validateKey(key);
  } catch (err) {
    logger.error((err as Error).message);
    return false;
  }

  const unlocked = await unlock(walletPath);
  if (!unlocked) return false;

  try {
    const secret = getEntry(unlocked.unlocked.wallet, key);
    if (secret === undefined) {
      logger.error(`key not found: ${key}`);
      return false;
    }
    process.stdout.write(`${secret}\n`);
    return true;
  } finally {
    clear(unlocked.password);
  }
}

export async function deleteWalletKey(
  key: string,
  walletPath: string,
): Promise<boolean> {
  try {
    validateKey(key);
  } catch (err) {
    logger.error((err as Error).message);
    return false;
  }

  if (!existsSync(walletPath)) {
    logger.error("not found");
    return false;
  }

  const unlocked = await unlock(walletPath);
  if (!unlocked) return false;

  const lock = lockOrFail(walletPath);
  if (!lock) {
    clear(unlocked.password);
    return false;
  }

  try {
    if (!hasEntry(unlocked.unlocked.wallet, key)) {
      logger.error(`key not found: ${key}`);
      return false;
    }
    removeEntry(unlocked.unlocked.wallet, key);
    logger.status("saving");
    writeWalletFileAtomic(
      walletPath,
      encryptWallet(unlocked.unlocked.wallet, unlocked.password),
    );
    logger.success("deleted");
    return true;
  } finally {
    clear(unlocked.password);
    lock.release();
  }
}

export async function changeWalletPassword(
  walletPath: string,
): Promise<boolean> {
  if (!existsSync(walletPath)) {
    logger.error("not found");
    return false;
  }

  const unlocked = await unlock(walletPath);
  if (!unlocked) return false;

  const lock = lockOrFail(walletPath);
  if (!lock) {
    clear(unlocked.password);
    return false;
  }

  let newPassword: Buffer | null = null;
  try {
    newPassword = await readNewPassword(promptNewPassword);
    if (!newPassword) return false;

    logger.status("saving");
    writeWalletFileAtomic(
      walletPath,
      encryptWallet(unlocked.unlocked.wallet, newPassword),
    );
    logger.success("password changed");
    return true;
  } finally {
    if (newPassword) clear(newPassword);
    clear(unlocked.password);
    lock.release();
  }
}

export async function recoverWallet(walletPath: string): Promise<boolean> {
  if (!existsSync(backupPath(walletPath))) {
    logger.error("no backup");
    return false;
  }
  if (!restoreBackup(walletPath)) {
    logger.error("recover failed");
    return false;
  }
  logger.success("recovered");
  return true;
}

export async function migrateWallet(walletPath: string): Promise<boolean> {
  if (!existsSync(walletPath)) {
    logger.error("not found");
    return false;
  }

  const password = await passwordBuffer();
  if (!password) return false;

  try {
    const unlocked = decryptWallet(readWalletFile(walletPath), password);
    if (unlocked.formatVersion !== 1) {
      logger.warn("already current");
      return true;
    }

    const v1Backup = `${walletPath}.v1.bak`;
    writeWalletFileAtomic(v1Backup, readWalletFile(walletPath));
    writeWalletFileAtomic(walletPath, encryptWallet(unlocked.wallet, password));
    logger.success("migrated");
    return true;
  } catch (err) {
    logger.error((err as Error).message);
    return false;
  } finally {
    clear(password);
  }
}
