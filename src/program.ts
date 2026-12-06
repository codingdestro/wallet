import { readFileSync } from "node:fs";
import { Command } from "commander";
import { registerAddCommand } from "./commands/add.js";
import { registerCopyCommand } from "./commands/copy.js";
import { registerDeleteCommand } from "./commands/delete.js";
import { registerInitCommand } from "./commands/init.js";
import { registerListCommand } from "./commands/list.js";
import { registerMigrateCommand } from "./commands/migrate.js";
import { registerPasswdCommand } from "./commands/passwd.js";
import { registerRecoverCommand } from "./commands/recover.js";
import { setLogLevel } from "./utils/logger.js";
import { usePasswordFromStdin } from "./utils/prompts.js";

function packageVersion(): string {
  try {
    const pkg = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf-8"),
    );
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export function createProgram() {
  const program = new Command();

  program
    .name("wallet")
    .description("An encrypted secret manager.")
    .version(packageVersion())
    .enablePositionalOptions()
    .option("-v, --verbose", "Enable verbose logging")
    .option("-q, --quiet", "Silence all output except errors")
    .option("--password-stdin", "Read the master password from stdin")
    .hook("preAction", (thisCommand, actionCommand) => {
      const opts = { ...thisCommand.opts(), ...actionCommand.opts() };
      if (opts.quiet) setLogLevel("silent");
      else if (opts.verbose) setLogLevel("verbose");
      if (opts.passwordStdin) usePasswordFromStdin();
    });

  registerInitCommand(program);
  registerAddCommand(program);
  registerListCommand(program);
  registerCopyCommand(program);
  registerDeleteCommand(program);
  registerPasswdCommand(program);
  registerMigrateCommand(program);
  registerRecoverCommand(program);

  return program;
}
