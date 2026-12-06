import {
  mkdirSync,
  readFileSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

const LOCK_MAX_AGE_MS = 60_000;

export interface Lock {
  release: () => void;
}

export class LockedError extends Error {
  constructor() {
    super("locked");
    this.name = "LockedError";
  }
}

function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err: any) {
    return err?.code === "EPERM";
  }
}

function lockDir(walletPath: string): string {
  return join(dirname(walletPath), ".wallet.lock");
}

function isStale(dir: string): boolean {
  let pid = 0;
  try {
    pid = Number.parseInt(readFileSync(join(dir, "pid"), "utf-8"), 10);
  } catch {
    return true;
  }
  if (Number.isNaN(pid)) {
    return true;
  }
  if (!isProcessRunning(pid)) {
    return true;
  }
  try {
    return Date.now() - statSync(dir).mtimeMs > LOCK_MAX_AGE_MS;
  } catch {
    return true;
  }
}

function clearStale(dir: string): void {
  try {
    rmSync(join(dir, "pid"));
  } catch {}
  try {
    rmdirSync(dir);
  } catch {}
}

export function acquireLock(walletPath: string): Lock {
  const dir = lockDir(walletPath);
  mkdirSync(dirname(dir), { recursive: true });

  try {
    mkdirSync(dir);
  } catch (err: any) {
    if (err?.code !== "EEXIST") {
      throw err;
    }
    if (isStale(dir)) {
      clearStale(dir);
      try {
        mkdirSync(dir);
      } catch {
        throw new LockedError();
      }
    } else {
      throw new LockedError();
    }
  }

  try {
    writeFileSync(join(dir, "pid"), String(process.pid), { mode: 0o600 });
  } catch {
    try {
      rmdirSync(dir);
    } catch {}
    throw new LockedError();
  }

  return {
    release: () => {
      clearStale(dir);
    },
  };
}
