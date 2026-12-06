# One rolling backup, restoring the previous write

Every mutation renames the current wallet to `<wallet>.bak` before the new file
is renamed into place, so exactly one previous state is retained. `wallet recover`
restores it; reads never silently fall back to it.

The guarantee is deliberately "at most the most recent operation is lost, never
the whole vault." A before-write copy means a crash, disk-full, or corruption
during write leaves a complete, decryptable predecessor on disk instead of a
truncated file.

## Consequences

- Recovery returns the wallet to its state as of the previous successful write.
- Silent fallback is avoided on purpose: auto-restoring a stale backup could
  resurrect a deleted secret and surprise the user.
- Keeping history (one backup per write) is not done — it multiplies copies of
  secrets on disk and needs its own retention policy.
