import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const PREFIX = ".wallet-test-";
let createdRoot: string | undefined;

function sweepStaleRoots(): void {
  let names: string[] = [];
  try {
    names = readdirSync(homedir());
  } catch {
    return;
  }
  for (const name of names) {
    if (name.startsWith(PREFIX)) {
      try {
        rmSync(join(homedir(), name), { recursive: true, force: true });
      } catch {}
    }
  }
}

export function isolatedHome(): string {
  if (!createdRoot) {
    sweepStaleRoots();
    createdRoot = mkdtempSync(join(homedir(), PREFIX));
    process.on("exit", cleanupIsolation);
  }
  return createdRoot;
}

export function isolatedWalletPath(name = "wallet.enc"): string {
  return join(isolatedHome(), name);
}

export function assertIsolated(target: string): void {
  if (!createdRoot) {
    throw new Error("isolation not initialized");
  }
  const root = resolve(createdRoot);
  const real = resolve(target);
  if (real === root || real.startsWith(`${root}/`)) return;
  throw new Error(
    `refusing to operate on non-isolated path: ${target} (tests must not touch the real wallet)`,
  );
}

export function cleanupIsolation(): void {
  if (createdRoot) {
    try {
      rmSync(createdRoot, { recursive: true, force: true });
    } catch {}
  }
  createdRoot = undefined;
}
