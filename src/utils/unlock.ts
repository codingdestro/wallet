import { Buffer } from "node:buffer";
import { BadPasswordOrTamperedError } from "../crypto/cipher.js";
import {
  decryptWallet,
  encryptWallet,
  needsRehash,
  type UnlockedWallet,
} from "../domain/vault.js";
import { readWalletFile, writeWalletFileAtomic } from "../storage/file.js";
import { createThrottle } from "../storage/throttle.js";
import { logger } from "./logger.js";
import { promptMasterPassword } from "./prompts.js";

export async function passwordBuffer(): Promise<Buffer | null> {
  const password = await promptMasterPassword();
  if (password === null) {
    logger.warn("cancelled");
    return null;
  }
  if (!password) {
    logger.error("empty");
    return null;
  }
  return Buffer.from(password, "utf-8");
}

export async function unlock(
  walletPath: string,
): Promise<{ unlocked: UnlockedWallet; password: Buffer } | null> {
  const password = await passwordBuffer();
  if (!password) return null;

  const throttle = createThrottle(walletPath);
  try {
    const unlocked = decryptWallet(readWalletFile(walletPath), password);
    throttle.reset();

    if (unlocked.formatVersion === 2 && needsRehash(unlocked.kdf)) {
      writeWalletFileAtomic(
        walletPath,
        encryptWallet(unlocked.wallet, password),
      );
      logger.status("upgraded key derivation");
    }

    return { unlocked, password };
  } catch (err) {
    if (err instanceof BadPasswordOrTamperedError) {
      await throttle.recordFailure();
      logger.error("bad password or corrupted wallet");
    } else {
      logger.error((err as Error).message);
    }
    return null;
  }
}
