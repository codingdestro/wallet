import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { acquireLock, LockedError } from "../../src/storage/lock.js";
import { cleanupIsolation, isolatedWalletPath } from "../utils/isolate.js";

describe("storage/lock", () => {
  afterAll(() => cleanupIsolation());

  test("a held lock blocks a second acquirer", () => {
    const wallet = isolatedWalletPath("lock1.enc");
    const lock = acquireLock(wallet);

    expect(() => acquireLock(wallet)).toThrow(LockedError);
    lock.release();
  });

  test("releasing lets the next acquirer through", () => {
    const wallet = isolatedWalletPath("lock2.enc");
    const first = acquireLock(wallet);
    first.release();

    const second = acquireLock(wallet);
    second.release();
  });

  test("a lock left by a dead process is reclaimed", () => {
    const wallet = isolatedWalletPath("lock3.enc");
    const dir = join(isolatedWalletPath("."), ".wallet.lock");
    mkdirSync(dir, { recursive: true });
    // PID 2^22 is above any realistic live PID on Linux; kill(pid,0) fails.
    require("node:fs").writeFileSync(join(dir, "pid"), "4194304");

    const lock = acquireLock(wallet);
    lock.release();
    expect(readdirSync(join(wallet, "..")).includes(".wallet.lock")).toBe(
      false,
    );
  });

  test("the lock is not per-process-named", () => {
    const wallet = isolatedWalletPath("lock4.enc");
    const a = acquireLock(wallet);
    // Same process, second acquire must still be refused: one lock per wallet.
    expect(() => acquireLock(wallet)).toThrow(LockedError);
    a.release();
    rmSync(join(wallet, ".."), { recursive: true, force: true });
  });
});
