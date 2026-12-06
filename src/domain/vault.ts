import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { BadPasswordOrTamperedError, open, seal } from "../crypto/cipher.js";
import {
  CIPHER_AES_256_GCM,
  CURRENT_KDF,
  FORMAT_VERSION,
  type Header,
  IV_LENGTH,
  KDF_SCRYPT,
  type KdfParams,
  LEGACY_KDF,
  parseHeader,
  SALT_LENGTH,
  serializeHeader,
} from "../crypto/header.js";
import { deriveKey } from "../crypto/kdf.js";
import { decryptLegacy, isLegacyWallet } from "../crypto/legacy.js";
import { parseWallet, serializeWallet, type Wallet } from "../domain/wallet.js";

export interface UnlockedWallet {
  wallet: Wallet;
  formatVersion: number;
  kdf: KdfParams;
}

export function needsRehash(kdf: KdfParams): boolean {
  return (
    kdf.N !== CURRENT_KDF.N ||
    kdf.r !== CURRENT_KDF.r ||
    kdf.p !== CURRENT_KDF.p
  );
}

export function encryptWallet(wallet: Wallet, password: Buffer): Buffer {
  const header: Header = {
    formatVersion: FORMAT_VERSION,
    kdfId: KDF_SCRYPT,
    cipherId: CIPHER_AES_256_GCM,
    kdf: CURRENT_KDF,
    salt: randomBytes(SALT_LENGTH),
    iv: randomBytes(IV_LENGTH),
  };

  const aad = serializeHeader(header);
  const key = deriveKey(password, header.salt, header.kdf);
  try {
    const sealed = seal(key, header.iv, serializeWallet(wallet), aad);
    return Buffer.concat([aad, sealed]);
  } finally {
    key.fill(0);
  }
}

export function decryptWallet(data: Buffer, password: Buffer): UnlockedWallet {
  if (isLegacyWallet(data)) {
    const plaintext = decryptLegacy(data, password, LEGACY_KDF);
    return {
      wallet: parseWallet(plaintext),
      formatVersion: 1,
      kdf: LEGACY_KDF,
    };
  }

  const { header, length } = parseHeader(data);
  const aad = data.subarray(0, length);
  const sealed = data.subarray(length);

  const key = deriveKey(password, header.salt, header.kdf);
  try {
    const plaintext = open(key, header.iv, sealed, aad);
    return {
      wallet: parseWallet(plaintext),
      formatVersion: header.formatVersion,
      kdf: header.kdf,
    };
  } finally {
    key.fill(0);
  }
}

export { BadPasswordOrTamperedError };
