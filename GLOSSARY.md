# wallet

A CLI secret manager that stores named secrets in a single encrypted file on the user's machine.

## Language

**Wallet**:
The encrypted file holding every entry, unlocked by the master password.
_Avoid_: Vault file, store, database

**Entry**:
One named secret inside a wallet: a validated key mapped to a secret value.
_Avoid_: Record, item, credential

**Key**:
The name an entry is looked up by; constrained to `[a-zA-Z0-9._-]+` and never a reserved object property.
_Avoid_: Name, label, id

**Secret**:
The sensitive value of an entry. Decrypted only in memory and never written to disk in plaintext.
_Avoid_: Value, password (when the value is not a password), payload

**Master password**:
The single password that unlocks the wallet; never stored, only derived from.
_Avoid_: Passphrase, unlock key, login

**Header**:
The cleartext, authenticated prefix of a wallet recording format version, KDF id and parameters, salt, and cipher id.
_Avoid_: Metadata, preamble

**Authenticated header**:
A header cryptographically bound to the payload by being passed as AES-GCM additional authenticated data, so tampering with KDF cost fails decryption.
_Avoid_: Signed header, checksum

**Throttle**:
The advisory, file-backed record of recent failed unlocks used to slow scripted guessing.
_Avoid_: Lockout, brute-force protection, rate limit

**Lock**:
The fixed-name lock directory held for the duration of a write, preventing concurrent writers from losing updates.
_Avoid_: Mutex, file lock, semaphore

**Backup**:
The single `.bak` copy of the previous wallet retained beside it, used only by explicit recovery.
_Avoid_: Snapshot, version history

**Recovery**:
The explicit `recover` action that restores from the backup; reads never silently fall back to it.
_Avoid_: Auto-restore, self-heal

**Migrate**:
The explicit action that re-encrypts an older-format wallet into the current format.
_Avoid_: Auto-upgrade, convert

**Format version**:
The integer identifying the wallet's byte layout; older versions remain readable, and writes always target the current version.
_Avoid_: Schema version, revision
