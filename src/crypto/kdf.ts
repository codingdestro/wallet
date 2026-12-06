import type { Buffer } from "node:buffer";
import { scryptSync } from "node:crypto";
import type { KdfParams } from "./header.js";

const KEY_LENGTH = 32;

export function deriveKey(
  password: Buffer,
  salt: Buffer,
  kdf: KdfParams,
): Buffer {
  return scryptSync(password, salt, KEY_LENGTH, {
    N: kdf.N,
    r: kdf.r,
    p: kdf.p,
    maxmem: 256 * 1024 * 1024,
  });
}
