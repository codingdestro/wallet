import { Buffer } from "node:buffer";

export const MAGIC = Buffer.from("WLT2", "ascii");
export const FORMAT_VERSION = 2;

export const KDF_SCRYPT = 1;
export const CIPHER_AES_256_GCM = 1;

export const SALT_LENGTH = 16;
export const IV_LENGTH = 12;
export const TAG_LENGTH = 16;

export interface KdfParams {
  N: number;
  r: number;
  p: number;
}

export const CURRENT_KDF: KdfParams = { N: 1 << 17, r: 8, p: 1 };
export const LEGACY_KDF: KdfParams = { N: 1 << 14, r: 8, p: 1 };

const MIN_N = 1 << 13;
const MAX_N = 1 << 18;
const MAX_R = 32;
const MAX_P = 16;

const FIXED_HEADER_LENGTH = 21;

export interface Header {
  formatVersion: number;
  kdfId: number;
  cipherId: number;
  kdf: KdfParams;
  salt: Buffer;
  iv: Buffer;
}

export class UnsupportedWalletError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsupportedWalletError";
  }
}

function isPowerOfTwo(value: number): boolean {
  return value > 0 && (value & (value - 1)) === 0;
}

export function serializeHeader(header: Header): Buffer {
  const fixed = Buffer.alloc(FIXED_HEADER_LENGTH);
  MAGIC.copy(fixed, 0);
  fixed.writeUInt8(header.formatVersion, 4);
  fixed.writeUInt8(header.kdfId, 5);
  fixed.writeUInt8(header.cipherId, 6);
  fixed.writeUInt32BE(header.kdf.N, 7);
  fixed.writeUInt32BE(header.kdf.r, 11);
  fixed.writeUInt32BE(header.kdf.p, 15);
  fixed.writeUInt8(header.salt.length, 19);
  fixed.writeUInt8(header.iv.length, 20);

  return Buffer.concat([fixed, header.salt, header.iv]);
}

export function parseHeader(data: Buffer): { header: Header; length: number } {
  if (data.length < FIXED_HEADER_LENGTH || !data.subarray(0, 4).equals(MAGIC)) {
    throw new UnsupportedWalletError("not a wallet file");
  }

  const formatVersion = data.readUInt8(4);
  const kdfId = data.readUInt8(5);
  const cipherId = data.readUInt8(6);
  const N = data.readUInt32BE(7);
  const r = data.readUInt32BE(11);
  const p = data.readUInt32BE(15);
  const saltLength = data.readUInt8(19);
  const ivLength = data.readUInt8(20);

  if (formatVersion !== FORMAT_VERSION) {
    throw new UnsupportedWalletError(
      `unsupported wallet format: ${formatVersion}`,
    );
  }
  if (kdfId !== KDF_SCRYPT) {
    throw new UnsupportedWalletError(`unsupported kdf: ${kdfId}`);
  }
  if (cipherId !== CIPHER_AES_256_GCM) {
    throw new UnsupportedWalletError(`unsupported cipher: ${cipherId}`);
  }
  if (!isPowerOfTwo(N) || N < MIN_N || N > MAX_N) {
    throw new UnsupportedWalletError("invalid kdf cost: N");
  }
  if (r < 1 || r > MAX_R) {
    throw new UnsupportedWalletError("invalid kdf cost: r");
  }
  if (p < 1 || p > MAX_P) {
    throw new UnsupportedWalletError("invalid kdf cost: p");
  }
  if (saltLength !== SALT_LENGTH) {
    throw new UnsupportedWalletError("invalid salt length");
  }
  if (ivLength !== IV_LENGTH) {
    throw new UnsupportedWalletError("invalid iv length");
  }

  const length = FIXED_HEADER_LENGTH + saltLength + ivLength;
  if (data.length < length) {
    throw new UnsupportedWalletError("truncated header");
  }

  const salt = data.subarray(
    FIXED_HEADER_LENGTH,
    FIXED_HEADER_LENGTH + saltLength,
  );
  const iv = data.subarray(FIXED_HEADER_LENGTH + saltLength, length);

  return {
    header: { formatVersion, kdfId, cipherId, kdf: { N, r, p }, salt, iv },
    length,
  };
}
