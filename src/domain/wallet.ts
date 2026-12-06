export interface Wallet {
  entries: Record<string, string>;
}

export function createWallet(): Wallet {
  return { entries: Object.create(null) as Record<string, string> };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseWallet(plaintext: Buffer): Wallet {
  let raw: unknown;
  try {
    raw = JSON.parse(plaintext.toString("utf-8"));
  } catch {
    throw new Error("corrupted wallet");
  }

  if (!isRecord(raw) || !isRecord(raw.entries)) {
    throw new Error("corrupted wallet");
  }

  const entries = Object.create(null) as Record<string, string>;
  for (const [key, secret] of Object.entries(raw.entries)) {
    if (typeof secret !== "string") {
      throw new Error("corrupted wallet");
    }
    entries[key] = secret;
  }

  return { entries };
}

export function serializeWallet(wallet: Wallet): Buffer {
  return Buffer.from(JSON.stringify({ entries: wallet.entries }), "utf-8");
}

export function hasEntry(wallet: Wallet, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(wallet.entries, key);
}

export function getEntry(wallet: Wallet, key: string): string | undefined {
  return wallet.entries[key];
}

export function setEntry(wallet: Wallet, key: string, secret: string): void {
  wallet.entries[key] = secret;
}

export function removeEntry(wallet: Wallet, key: string): void {
  delete wallet.entries[key];
}
