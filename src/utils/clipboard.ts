import { spawn } from "node:child_process";

const CLEAR_DELAY_MS = 30_000;

interface ClipboardBackend {
  write: (text: string) => Promise<void>;
  read: () => Promise<string | null>;
  clear: () => Promise<void>;
}

function run(command: string, args: string[], input?: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["pipe", "ignore", "ignore"] });
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
    if (input !== undefined) child.stdin.write(input);
    child.stdin.end();
  });
}

function read(command: string, args: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: ["ignore", "pipe", "ignore"],
    });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", () => resolve(null));
    child.on("close", (code) => resolve(code === 0 ? out : null));
  });
}

async function firstWorking(
  candidates: Array<{ cmd: string; args: string[] }>,
): Promise<{ cmd: string; args: string[] } | null> {
  for (const candidate of candidates) {
    try {
      const code = await run(candidate.cmd, [...candidate.args, ""]);
      if (code === 0) return candidate;
    } catch {}
  }
  return null;
}

async function resolveBackend(): Promise<ClipboardBackend> {
  if (process.platform === "darwin") {
    return {
      write: async (text) => {
        await run("pbcopy", [], text);
      },
      read: () => read("pbpaste", []),
      clear: async () => {
        await run("pbcopy", [], "");
      },
    };
  }

  if (process.platform === "win32") {
    return {
      write: async (text) => {
        await run("clip", [], text);
      },
      read: async () => null,
      clear: async () => {
        await run("cmd", ["/c", "echo off | clip"], "");
      },
    };
  }

  const backend = await firstWorking([
    { cmd: "xclip", args: ["-selection", "clipboard"] },
    { cmd: "xsel", args: ["--clipboard", "--input"] },
  ]);

  if (!backend) {
    throw new Error("no clipboard tool (install xclip or xsel)");
  }

  const isXclip = backend.cmd === "xclip";
  return {
    write: async (text) => {
      await run(backend.cmd, backend.args, text);
    },
    read: () =>
      read(
        backend.cmd,
        isXclip
          ? ["-selection", "clipboard", "-o"]
          : ["--clipboard", "--output"],
      ),
    clear: async () => {
      await run(backend.cmd, backend.args, "");
    },
  };
}

let clearTimer: NodeJS.Timeout | undefined;
let lastValue: string | undefined;

export async function copyToClipboard(text: string): Promise<void> {
  const backend = await resolveBackend();
  await backend.write(text);
  lastValue = text;

  if (clearTimer) clearTimeout(clearTimer);
  clearTimer = setTimeout(async () => {
    try {
      const current = await backend.read();
      if (current === null || current === lastValue) {
        await backend.clear();
      }
    } catch {}
    lastValue = undefined;
    clearTimer = undefined;
  }, CLEAR_DELAY_MS);
  clearTimer.unref();
}
