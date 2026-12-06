import { randomBytes } from "node:crypto";
import {
  chmodSync,
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs";

import { dirname } from "node:path";

const FILE_MODE = 0o600;
const DIR_MODE = 0o700;

export function backupPath(walletPath: string): string {
  return `${walletPath}.bak`;
}

function ensureParent(walletPath: string): void {
  const dir = dirname(walletPath);
  mkdirSync(dir, { recursive: true, mode: DIR_MODE });
}

function fsyncDir(dir: string): void {
  let fd: number | undefined;
  try {
    fd = openSync(dir, "r");
    fsyncSync(fd);
  } catch {
    // Directory fsync is best-effort on platforms that disallow it.
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

export function readWalletFile(walletPath: string): Buffer {
  return readFileSync(walletPath);
}

export function writeWalletFileAtomic(walletPath: string, data: Buffer): void {
  ensureParent(walletPath);

  const tempPath = `${walletPath}.tmp.${process.pid}.${randomBytes(4).toString("hex")}`;
  const fd = openSync(tempPath, "wx", FILE_MODE);
  try {
    writeSync(fd, data);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  chmodSync(tempPath, FILE_MODE);

  if (existsSync(walletPath)) {
    renameSync(walletPath, backupPath(walletPath));
  }
  renameSync(tempPath, walletPath);
  fsyncDir(dirname(walletPath));
}

export function restoreBackup(walletPath: string): boolean {
  const backup = backupPath(walletPath);
  if (!existsSync(backup)) {
    return false;
  }
  renameSync(backup, walletPath);
  fsyncDir(dirname(walletPath));
  return true;
}

export function removeTempFiles(walletPath: string): void {
  const prefix = `${walletPath}.tmp.`;
  const dir = dirname(walletPath);
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of names) {
    if (name.startsWith(prefix)) {
      try {
        rmSync(`${dir}/${name}`);
      } catch {}
    }
  }
}
