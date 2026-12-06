import { Buffer } from "node:buffer";
import { createCipheriv, createDecipheriv } from "node:crypto";
import { TAG_LENGTH } from "./header.js";

const ALGORITHM = "aes-256-gcm";

export function seal(
  key: Buffer,
  iv: Buffer,
  plaintext: Buffer,
  aad: Buffer,
): Buffer {
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([tag, ciphertext]);
}

export function open(
  key: Buffer,
  iv: Buffer,
  sealed: Buffer,
  aad: Buffer,
): Buffer {
  if (sealed.length < TAG_LENGTH) {
    throw new Error("corrupted wallet");
  }
  const tag = sealed.subarray(0, TAG_LENGTH);
  const ciphertext = sealed.subarray(TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);

  try {
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new BadPasswordOrTamperedError();
  }
}

export class BadPasswordOrTamperedError extends Error {
  constructor() {
    super("bad password or corrupted wallet");
    this.name = "BadPasswordOrTamperedError";
  }
}
