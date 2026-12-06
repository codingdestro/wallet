import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const MAX_DELAY_MS = 30_000;
const BASE_DELAY_MS = 500;
const RESET_AFTER_MS = 15 * 60_000;

interface ThrottleState {
  failures: number;
  lastFailureAt: number;
}

export interface Throttle {
  recordFailure: () => Promise<void>;
  reset: () => void;
}

function throttlePath(walletPath: string): string {
  return `${walletPath}.throttle`;
}

function readState(walletPath: string): ThrottleState {
  const file = throttlePath(walletPath);
  if (!existsSync(file)) {
    return { failures: 0, lastFailureAt: 0 };
  }
  try {
    const parsed = JSON.parse(readFileSync(file, "utf-8"));
    if (
      typeof parsed?.failures === "number" &&
      typeof parsed?.lastFailureAt === "number"
    ) {
      return parsed;
    }
  } catch {}
  return { failures: 0, lastFailureAt: 0 };
}

function writeState(walletPath: string, state: ThrottleState): void {
  try {
    writeFileSync(throttlePath(walletPath), JSON.stringify(state), {
      mode: 0o600,
    });
  } catch {}
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createThrottle(walletPath: string): Throttle {
  return {
    recordFailure: async () => {
      const now = Date.now();
      const state = readState(walletPath);
      const failures =
        now - state.lastFailureAt > RESET_AFTER_MS ? 1 : state.failures + 1;
      writeState(walletPath, { failures, lastFailureAt: now });

      const delay = Math.min(BASE_DELAY_MS * 2 ** failures, MAX_DELAY_MS);
      await sleep(delay);
    },
    reset: () => {
      try {
        rmSync(throttlePath(walletPath));
      } catch {}
    },
  };
}
