import { Buffer } from "node:buffer";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";
import type { KdfParams } from "./header.js";

const LEGACY_ALGORITHM = "aes-256-gcm";
const LEGACY_SALT_OFFSET = 0;
const LEGACY_IV_OFFSET = 16;
const LEGACY_TAG_OFFSET = 28;
const LEGACY_CIPHERTEXT_OFFSET = 44;

export function isLegacyWallet(data: Buffer): boolean {
  return !data.subarray(0, 4).equals(Buffer.from("WLT2", "ascii"));
}

export function decryptLegacy(
  data: Buffer,
  password: Buffer,
  kdf: KdfParams,
): Buffer {
  if (data.length < LEGACY_CIPHERTEXT_OFFSET) {
    throw new Error("corrupted wallet");
  }

  const salt = data.subarray(LEGACY_SALT_OFFSET, LEGACY_SALT_OFFSET + 16);
  const iv = data.subarray(LEGACY_IV_OFFSET, LEGACY_IV_OFFSET + 12);
  const authTag = data.subarray(LEGACY_TAG_OFFSET, LEGACY_TAG_OFFSET + 16);
  const ciphertext = data.subarray(LEGACY_CIPHERTEXT_OFFSET);

  const key = scryptSync(password, salt, 32, {
    N: kdf.N,
    r: kdf.r,
    p: kdf.p,
    maxmem: 256 * 1024 * 1024,
  });

  try {
    const decipher = createDecipheriv(LEGACY_ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } finally {
    key.fill(0);
  }
}

export function encryptLegacy(plaintext: Buffer, password: Buffer): Buffer {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = scryptSync(password, salt, 32, { N: 1 << 14, r: 8, p: 1 });
  const cipher = createCipheriv(LEGACY_ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  key.fill(0);
  return Buffer.concat([salt, iv, authTag, ciphertext]);
}
