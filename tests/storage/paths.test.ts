import { describe, expect, test } from "bun:test";
import { homedir } from "node:os";
import { join } from "node:path";
import { defaultWalletPath, userPath } from "../../src/storage/paths.js";

describe("userPath", () => {
  test("default resolves to the wallet under home", () => {
    expect(userPath("default")).toBe(join(homedir(), ".config/wallet.enc"));
    expect(userPath("default")).toBe(defaultWalletPath());
  });

  test("a path under home is accepted and resolved", () => {
    const target = join(homedir(), "custom", "wallet.enc");
    expect(userPath(target)).toBe(target);
  });

  test("a sibling directory sharing the home prefix is rejected", () => {
    const sneaky = `${homedir()}-evil/wallet.enc`;
    expect(() => userPath(sneaky)).toThrow(/unsafe path/);
  });

  test("parent traversal outside home is rejected", () => {
    expect(() => userPath(join(homedir(), "..", "etc", "passwd"))).toThrow(
      /unsafe path/,
    );
  });

  test("the filesystem root is rejected", () => {
    expect(() => userPath("/")).toThrow(/unsafe path/);
  });
});
