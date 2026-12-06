import type { Command } from "commander";
import { userPath } from "../storage/paths.js";
import { copyWalletValue, printWalletValue } from "../utils/wallet.js";

export function registerCopyCommand(program: Command) {
  program
    .command("copy")
    .alias("c")
    .argument("<key>", "The key whose value to copy")
    .option("-f, --file <path>", "Custom path for the wallet file", "default")
    .option(
      "-p, --print",
      "Print the secret to stdout instead of the clipboard",
    )
    .description("Copy the value of a key to the clipboard")
    .action(async (key, options) => {
      try {
        const path = userPath(options.file);
        if (options.print) {
          await printWalletValue(key, path);
        } else {
          await copyWalletValue(key, path);
        }
      } catch (err: any) {
        process.stderr.write(`error: ${err.message}\n`);
        process.exit(1);
      }
    });
}
