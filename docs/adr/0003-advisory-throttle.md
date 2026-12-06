# Failed-unlock throttling is advisory, not a lockout

Failed unlocks are recorded in a persistent file beside the wallet and incur exponential delay, which slows scripted guessing within a session and across invocations. The docs describe this as advisory: anyone who can copy the wallet can also delete or edit the throttle file, so it is not a security boundary.

The real defense against an offline attacker is the KDF cost from ADR-0001. The previous in-process counter was reset on every success and per process, so it never accumulated at all; persisting it fixes the honest-but-weak case without pretending to be a lockout.

## Consequences

- No claim of brute-force immunity in README or `SECURITY.md`.
- Keychain/hardware-backed key storage is the tracked path to a real boundary, not a bigger counter.
