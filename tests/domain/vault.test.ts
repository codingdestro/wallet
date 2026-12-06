import { describe, expect, test } from "bun:test";
import { BadPasswordOrTamperedError } from "../../src/crypto/cipher.js";
import { encryptLegacy } from "../../src/crypto/legacy.js";
import { decryptWallet, encryptWallet } from "../../src/domain/vault.js";
import { createWallet, setEntry } from "../../src/domain/wallet.js";

const PASSWORD = "correct horse battery";

function walletWith(entries: Record<string, string>) {
  const wallet = createWallet();
  for (const [key, secret] of Object.entries(entries))
    setEntry(wallet, key, secret);
  return wallet;
}

describe("vault", () => {
  test("a wallet round-trips through encryption", () => {
    const blob = encryptWallet(
      walletWith({ api: "s3cret" }),
      Buffer.from(PASSWORD),
    );

    const { wallet, formatVersion } = decryptWallet(
      blob,
      Buffer.from(PASSWORD),
    );

    expect(formatVersion).toBe(2);
    expect(wallet.entries.api).toBe("s3cret");
  });

  test("a wrong password is rejected and does not yield plaintext", () => {
    const blob = encryptWallet(
      walletWith({ api: "s3cret" }),
      Buffer.from(PASSWORD),
    );

    expect(() => decryptWallet(blob, Buffer.from("wrong password"))).toThrow(
      BadPasswordOrTamperedError,
    );
  });

  test("tampering with the header downgrade fails", () => {
    const blob = encryptWallet(
      walletWith({ api: "s3cret" }),
      Buffer.from(PASSWORD),
    );
    const tampered = Buffer.from(blob);
    tampered.writeUInt32BE(8192, 7);

    expect(() => decryptWallet(tampered, Buffer.from(PASSWORD))).toThrow();
  });

  test("a legacy v1 wallet is readable", () => {
    const plaintext = Buffer.from(
      JSON.stringify({ version: "1.0.0", entries: { old: "legacy-value" } }),
    );
    const blob = encryptLegacy(plaintext, Buffer.from(PASSWORD));

    const { wallet, formatVersion } = decryptWallet(
      blob,
      Buffer.from(PASSWORD),
    );

    expect(formatVersion).toBe(1);
    expect(wallet.entries.old).toBe("legacy-value");
  });
});
