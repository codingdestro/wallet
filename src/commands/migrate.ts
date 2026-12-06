import type { Command } from "commander";
import { userPath } from "../storage/paths.js";
import { migrateWallet } from "../utils/wallet.js";

export function registerMigrateCommand(program: Command) {
  program
    .command("migrate")
    .description("Convert an older-format wallet to the current format")
    .option("-f, --file <path>", "Custom path for the wallet file", "default")
    .action(async (options) => {
      try {
        await migrateWallet(userPath(options.file));
      } catch (err: any) {
        process.stderr.write(`error: ${err.message}\n`);
        process.exit(1);
      }
    });
}
