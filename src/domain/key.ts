const RESERVED_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "toString",
  "valueOf",
  "hasOwnProperty",
  "isPrototypeOf",
  "propertyIsEnumerable",
  "toLocaleString",
]);

const VALID_KEY_REGEX = /^[a-zA-Z0-9._-]+$/;
const MAX_KEY_LENGTH = 128;

export function validateKey(key: string): void {
  if (!key) {
    throw new Error("empty key");
  }
  if (key.length > MAX_KEY_LENGTH) {
    throw new Error(`invalid key: max ${MAX_KEY_LENGTH} chars`);
  }
  if (RESERVED_KEYS.has(key)) {
    throw new Error(`reserved key: ${key}`);
  }
  if (!VALID_KEY_REGEX.test(key)) {
    throw new Error(`invalid key: ${key}`);
  }
}
