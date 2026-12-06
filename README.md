# wallet — Encrypted Secret Manager

A CLI tool for managing passwords, API keys, and secrets in an **AES-256-GCM** encrypted file. Secrets are decrypted in memory only — plaintext never touches disk.

## Install

```bash
# From npm
npm install -g @codingdestro/wallet

# Or run directly
npx @codingdestro/wallet <command>
```

## Quick Start

```bash
# Create a new encrypted wallet (you'll be prompted for a password)
wallet init

# Add a secret
wallet add my-api-key

# List stored keys
wallet list

# Copy a secret to clipboard (auto-clears after 30s)
wallet copy my-api-key

# Print a secret to stdout (for scripts / headless use)
wallet copy my-api-key --print

# Delete a secret
wallet delete my-api-key

# Change the master password
wallet passwd
```

## Commands

| Command               | Alias | Description                        |
| --------------------- | ----- | ---------------------------------- |
| `wallet init`         |       | Create a new encrypted wallet file |
| `wallet add <key>`    | `a`   | Add or update a secret             |
| `wallet list`         | `l`   | List all stored key names          |
| `wallet copy <key>`   | `c`   | Copy a secret to clipboard         |
| `wallet delete <key>` | `d`   | Remove a secret                    |
| `wallet passwd`       |       | Change the master password         |
| `wallet migrate`      |       | Convert an older-format wallet     |
| `wallet recover`      |       | Restore the wallet from its backup |

All commands accept `-f, --file <path>` to specify a custom wallet file (default: `~/.config/wallet.enc`).

### Non-interactive use

Pass `--password-stdin` to read the master password from a pipe instead of a TTY
prompt. This is the only supported way to run without a terminal — there is
deliberately no password environment variable, since env vars leak through
`/proc/<pid>/environ` and shell history.

```bash
printf '%s\n' "$PASSWORD" | wallet --password-stdin list
```

For `add`, subsequent stdin lines are consumed as the secret value.

## How It Works

1. **`wallet init`** prompts for a master password, then creates the wallet — an encrypted, versioned binary file.
2. Subsequent commands prompt for the same password to decrypt, read, or modify secrets.
3. Secrets are encrypted with **AES-256-GCM**. The key is derived from the master password with **scrypt** (N=2^17, r=8, p=1, ~128 MiB) using a random salt.
4. The file begins with a versioned, cleartext header recording the format, KDF parameters, salt, nonce, and cipher. That header is passed to GCM as **additional authenticated data**, so any tampering — including lowering the KDF cost — fails decryption.
5. Writes are **atomic** (temp file → fsync → rename) and keep one `.bak` copy of the previous state.

### File format (`v2`)

```
magic "WLT2" | version | kdf_id | cipher_id | N | r | p | salt_len | iv_len | salt | iv | tag | ciphertext
```

Wallets created by older versions (`v1`, layout `[16B salt][12B iv][16B tag][ciphertext]`) remain
readable. Convert one in place with `wallet migrate`, which writes a `*.v1.bak` first.

### Recovery

`wallet recover` restores the wallet from its `.bak`. Because only one rolling
backup is kept, recovery returns the wallet to its state as of the **previous
successful write** — at most the most recent operation is lost, never the whole
vault.

## Build from Source

```bash
git clone <repo-url>
cd wallet
npm install
npm run build     # produces dist/index.js
```

Requires Node.js 20+. Tests use [Bun](https://bun.sh) — run with `bun test`.
Tests run entirely against an isolated temp directory and never touch your real wallet.

## Security

- **AES-256-GCM** authenticated encryption, with the header bound as AAD (tamper-evident)
- **scrypt** key derivation at N=2^17, r=8, p=1, with parameters stored in the header (upgradeable)
- Random 16-byte salt and 12-byte nonce per encryption
- Secrets decrypted in memory only; zero plaintext written to disk
- Wallet file written with `0600` permissions
- Atomic writes with a rolling backup; explicit `recover` (no silent fallback)
- Clipboard auto-clears 30 seconds after `copy`

See [SECURITY.md](./SECURITY.md) for the threat model and known limitations.
