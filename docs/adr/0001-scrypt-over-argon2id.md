# Derive keys with scrypt, not argon2id

The master password is stretched with Node's built-in **scrypt** at N=2^17, r=8, p=1 (~128 MiB), with parameters stored in the wallet header and re-derived upward on the next successful unlock if a wallet carries weaker parameters.

argon2id is the stronger memory-hard default, but it requires a native build or a prebuilt binary per platform. This is a published npm CLI that must install cleanly on Node 20/22 across Linux, macOS, and Windows; a native dependency is a real install-fragility and supply-chain cost for a marginal gain over scrypt at these parameters. Cost-per-guess is our actual defense against an offline attacker, and scrypt at 128 MiB is adequate for that.

## Considered Options

- **argon2id** — stronger, but native dependency per platform.
- **scrypt via `crypto`** — built-in, zero extra deps, cross-platform.

## Consequences

Raising cost later is possible without breaking existing wallets because the parameters live in the authenticated header.
