# Security Policy

## Threat model

`wallet` protects secrets against an **offline attacker** who has obtained the
wallet file but not the master password, and against **casual misuse** (weak
passwords, tampered files, accidental corruption).

It does **not** defend against an attacker who already controls your user
account or machine. Anything with your privileges can read the decrypted
secrets from memory, the clipboard, stdin, or the wallet file itself. That is
out of scope by design.

## What the tool guarantees

- **Authenticated encryption.** AES-256-GCM; the versioned header (including the
  KDF cost) is bound as additional authenticated data, so tampering with the
  file fails decryption rather than silently weakening it.
- **Key stretching.** scrypt with N=2^17, r=8, p=1 (~128 MiB). Cost per guess is
  the primary defense against offline brute force.
- **Fail-closed writes.** Writes are atomic (temp file, fsync, rename) with a
  single `.bak` retained. Reads never silently fall back to the backup; recovery
  is explicit via `wallet recover`.
- **No plaintext on disk.** Secrets are decrypted only in memory and zeroed on a
  best-effort basis.

## Known limitations

- **Failed-attempt throttling is advisory.** It slows scripted guessing but is a
  file beside the wallet and can be removed by anyone who can read the wallet.
  It is not a security boundary.
- **Clipboard and memory are not protected** from same-user processes.
- **Passwords are JS strings** and cannot be reliably zeroed from memory.

## Reporting a vulnerability

Please report suspected vulnerabilities privately to the maintainer rather than
in a public issue. Include reproduction steps and the affected version. You can
expect an acknowledgement and a coordinated fix.
