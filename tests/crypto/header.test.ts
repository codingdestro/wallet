import { describe, expect, test } from "bun:test";
import {
  CURRENT_KDF,
  FORMAT_VERSION,
  type Header,
  parseHeader,
  serializeHeader,
  UnsupportedWalletError,
} from "../../src/crypto/header.js";

function validHeader(): Header {
  return {
    formatVersion: FORMAT_VERSION,
    kdfId: 1,
    cipherId: 1,
    kdf: { ...CURRENT_KDF },
    salt: Buffer.alloc(16, 7),
    iv: Buffer.alloc(12, 9),
  };
}

describe("parseHeader", () => {
  test("round-trips a valid header", () => {
    const bytes = serializeHeader(validHeader());
    const { header, length } = parseHeader(bytes);

    expect(length).toBe(bytes.length);
    expect(header.formatVersion).toBe(2);
    expect(header.kdf.N).toBe(CURRENT_KDF.N);
    expect(header.salt.equals(Buffer.alloc(16, 7))).toBe(true);
    expect(header.iv.equals(Buffer.alloc(12, 9))).toBe(true);
  });

  test("rejects data that is not a wallet", () => {
    expect(() =>
      parseHeader(Buffer.from("hello world, not a wallet file")),
    ).toThrow(UnsupportedWalletError);
  });

  test("rejects an unsupported format version", () => {
    const bytes = serializeHeader(validHeader());
    bytes.writeUInt8(99, 4);
    expect(() => parseHeader(bytes)).toThrow(UnsupportedWalletError);
  });

  test("rejects a downgraded KDF cost", () => {
    const bytes = serializeHeader(validHeader());
    bytes.writeUInt32BE(2, 7);
    expect(() => parseHeader(bytes)).toThrow(/kdf cost/);
  });

  test("rejects a truncated file", () => {
    const bytes = serializeHeader(validHeader());
    expect(() => parseHeader(bytes.subarray(0, 24))).toThrow(
      UnsupportedWalletError,
    );
  });
});
