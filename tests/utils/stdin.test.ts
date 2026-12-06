import { describe, expect, test } from "bun:test";
import { parseStdin, StdinSource } from "../../src/utils/stdin.js";

describe("parseStdin", () => {
  test("the first line is the password, the rest are values", () => {
    expect(parseStdin("hunter2hunter2\nvalue-a\nvalue-b")).toEqual({
      password: "hunter2hunter2",
      values: ["value-a", "value-b"],
    });
  });

  test("blank lines are ignored", () => {
    expect(parseStdin("pw\n\nva\n\nvb\n").values).toEqual(["va", "vb"]);
  });

  test("handles CRLF line endings", () => {
    expect(parseStdin("pw\r\nva\r\n")).toEqual({
      password: "pw",
      values: ["va"],
    });
  });
});

describe("StdinSource", () => {
  test("serves the password once and values in order", () => {
    const source = new StdinSource();
    source.load("pw\nfirst\nsecond");

    expect(source.takePassword()).toBe("pw");
    expect(source.takeValue()).toBe("first");
    expect(source.takeValue()).toBe("second");
    expect(source.takeValue()).toBeUndefined();
  });

  test("is inactive until loaded and inactive after clear", () => {
    const source = new StdinSource();
    expect(source.active).toBe(false);
    source.load("pw");
    expect(source.active).toBe(true);
    source.clear();
    expect(source.active).toBe(false);
  });
});
