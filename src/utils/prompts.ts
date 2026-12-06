import { readFileSync } from "node:fs";
import readline from "node:readline";
import pc from "picocolors";
import { StdinSource } from "./stdin.js";

const stdin = new StdinSource();

export function usePasswordFromStdin(input?: string): void {
  stdin.load(input ?? readFileSync(0, "utf-8"));
}

export function clearStdinPassword(): void {
  stdin.clear();
}

function readMasked(query: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      process.stderr.write(
        "non-interactive: pipe a password with --password-stdin\n",
      );
      resolve(null);
      return;
    }

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdout.write(query);

    let value = "";

    const cleanup = () => {
      try {
        process.stdin.setRawMode(false);
        process.stdin.pause();
      } catch {}
    };

    const onKeypress = (str: string, key: any) => {
      if (key?.ctrl && key.name === "c") {
        process.stdout.write("\n");
        process.stdin.removeListener("keypress", onKeypress);
        cleanup();
        resolve(null);
        return;
      }

      if (key?.name === "return" || key?.name === "enter") {
        process.stdout.write("\n");
        process.stdin.removeListener("keypress", onKeypress);
        cleanup();
        resolve(value);
        return;
      }

      if (key?.name === "backspace") {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write("\b \b");
        }
        return;
      }

      if (str?.length === 1) {
        const code = str.charCodeAt(0);
        if (code >= 32 && code <= 126) {
          value += str;
          process.stdout.write("*");
        }
      }
    };

    process.stdin.on("keypress", onKeypress);
  });
}

function echoMasked(query: string, value: string): string {
  process.stdout.write(`${query}********\n`);
  return value;
}

export async function promptMasterPassword(): Promise<string | null> {
  const query = pc.cyan("password: ");
  if (stdin.active) {
    return echoMasked(query, stdin.takePassword());
  }
  return readMasked(query);
}

export async function promptMasterPasswordConfirm(): Promise<string | null> {
  const query = pc.cyan("confirm: ");
  if (stdin.active) {
    return echoMasked(query, stdin.takePassword());
  }
  return readMasked(query);
}

export async function promptNewPassword(): Promise<string | null> {
  const query = pc.cyan("new password: ");
  if (stdin.active) {
    return echoMasked(query, stdin.takePassword());
  }
  return readMasked(query);
}

export async function promptSecretValue(key: string): Promise<string | null> {
  const query = pc.cyan(`value for "${key}": `);
  if (stdin.active) {
    const next = stdin.takeValue();
    if (next === undefined) {
      process.stderr.write("non-interactive: no value provided on stdin\n");
      return null;
    }
    return echoMasked(query, next);
  }
  return readMasked(query);
}
