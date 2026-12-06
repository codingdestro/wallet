import { afterAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { createThrottle } from "../../src/storage/throttle.js";
import { cleanupIsolation, isolatedWalletPath } from "../utils/isolate.js";

describe("storage/throttle", () => {
  afterAll(() => cleanupIsolation());

  test("a failure persists for the next process", async () => {
    const path = isolatedWalletPath("throttle.enc");
    await createThrottle(path).recordFailure();
    expect(existsSync(`${path}.throttle`)).toBe(true);
  });

  test("wallets in the same directory do not share a throttle", async () => {
    const a = isolatedWalletPath("shared-a.enc");
    const b = isolatedWalletPath("shared-b.enc");

    await createThrottle(a).recordFailure();

    expect(existsSync(`${a}.throttle`)).toBe(true);
    expect(existsSync(`${b}.throttle`)).toBe(false);
  });

  test("success clears the record", async () => {
    const path = isolatedWalletPath("throttle-reset.enc");
    const throttle = createThrottle(path);
    await throttle.recordFailure();
    expect(existsSync(`${path}.throttle`)).toBe(true);

    throttle.reset();

    expect(existsSync(`${path}.throttle`)).toBe(false);
  });
});
