# Versioned header authenticated as AES-GCM AAD

Wallets begin with a cleartext header — magic, format version, KDF id, KDF parameters, salt, cipher id, nonce — and that header is passed as **additional authenticated data** to AES-256-GCM, so altering any header byte (including lowering the KDF cost to make guessing cheap) fails authentication.

This breaks the current fixed layout `[16B salt][12B iv][16B tag][ciphertext]`, which stored neither parameters nor a version and therefore could never raise its cost. A cleartext header alone would invite a downgrade attack; binding it as AAD is what makes the parameter record trustworthy.

Existing wallets are read through a permanent v1 code path and converted only by an explicit `migrate` action, never automatically on read.

## Consequences

- New `migrate` and `recover` actions exist.
- Future scheme changes are a version bump plus a reader, not a breaking release.
