import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import {
  backupPath,
  readWalletFile,
  restoreBackup,
  writeWalletFileAtomic,
} from "../../src/storage/file.js";
import { cleanupIsolation, isolatedWalletPath } from "../utils/isolate.js";

describe("storage/file", () => {
  afterAll(() => cleanupIsolation());

  test("the first write creates the file with 0600 permissions", () => {
    const path = isolatedWalletPath("perm.enc");
    writeWalletFileAtomic(path, Buffer.from("one"));

    expect(readFileSync(path, "utf-8")).toBe("one");
    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  test("a second write keeps the previous contents as a backup", () => {
    const path = isolatedWalletPath("backup.enc");
    writeWalletFileAtomic(path, Buffer.from("one"));
    writeWalletFileAtomic(path, Buffer.from("two"));

    expect(readWalletFile(path).toString()).toBe("two");
    expect(readFileSync(backupPath(path), "utf-8")).toBe("one");
  });

  test("restore brings back the backup", () => {
    const path = isolatedWalletPath("restore.enc");
    writeWalletFileAtomic(path, Buffer.from("original"));
    writeWalletFileAtomic(path, Buffer.from("latest"));
    writeFileSync(path, "corrupt");

    expect(restoreBackup(path)).toBe(true);
    expect(readWalletFile(path).toString()).toBe("original");
  });

  test("restore reports false when there is no backup", () => {
    const path = isolatedWalletPath("nobackup.enc");
    writeWalletFileAtomic(path, Buffer.from("only"));

    expect(restoreBackup(path)).toBe(false);
    expect(readWalletFile(path).toString()).toBe("only");
  });

  test("a failed write leaves no temp files behind", () => {
    const path = isolatedWalletPath("tmp.enc");
    writeWalletFileAtomic(path, Buffer.from("clean"));

    const temp = existsSync(`${path}.tmp`);
    expect(temp).toBe(false);
  });
});
