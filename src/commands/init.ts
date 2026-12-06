import type { Command } from "commander";
import { userPath } from "../storage/paths.js";
import { ensureWalletExists } from "../utils/wallet.js";

export function registerInitCommand(program: Command) {
  program
    .command("init")
    .description("Initialize the encrypted wallet file")
    .option("-f, --file <path>", "Custom path for the wallet file", "default")
    .action(async (options) => {
      try {
        await ensureWalletExists(userPath(options.file));
      } catch (err: any) {
        process.stderr.write(`error: ${err.message}\n`);
        process.exit(1);
      }
    });
}
