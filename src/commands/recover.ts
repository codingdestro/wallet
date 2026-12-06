import type { Command } from "commander";
import { userPath } from "../storage/paths.js";
import { recoverWallet } from "../utils/wallet.js";

export function registerRecoverCommand(program: Command) {
  program
    .command("recover")
    .description("Restore the wallet from its backup")
    .option("-f, --file <path>", "Custom path for the wallet file", "default")
    .action(async (options) => {
      try {
        await recoverWallet(userPath(options.file));
      } catch (err: any) {
        process.stderr.write(`error: ${err.message}\n`);
        process.exit(1);
      }
    });
}
