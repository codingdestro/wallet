import os from "node:os";
import path from "node:path";

const DEFAULT_CONFIG = ".config/wallet.enc";
const RESERVED_ROOTS = new Set(["/", "\\"]);

function isWithin(base: string, target: string): boolean {
  const relative = path.relative(base, target);
  return (
    relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative))
  );
}

export function defaultWalletPath(): string {
  return path.join(os.homedir(), DEFAULT_CONFIG);
}

export function userPath(filepath: string): string {
  if (!filepath || filepath === "default") {
    return defaultWalletPath();
  }

  const resolved = path.resolve(filepath);
  const home = path.resolve(os.homedir());

  if (RESERVED_ROOTS.has(resolved) || resolved === path.parse(resolved).root) {
    throw new Error(`unsafe path: ${filepath}`);
  }
  if (!isWithin(home, resolved)) {
    throw new Error(`unsafe path: ${filepath}`);
  }

  return resolved;
}
