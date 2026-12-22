# V1-to-V2 Migration Compatibility

All verification fixtures are clearly fictional and run against `fake-indexeddb`; no clinic database, browser export, or operational backup is read.

Run the database matrix with:

```sh
npm run verify:migration
```

## IndexedDB upgrade matrix

| Source schema | Historical capability present | Upgrade target | Verified result |
|---:|---|---:|---|
| 1 | Doctor accounts and session | 9 | PASS — account opens; legacy password remains usable and is safely rehashed; trial state is initialized |
| 2 | Schema 1 plus drafts | 9 | PASS — draft remains unchanged |
| 3 | Schema 2 plus prescriptions/history | 9 | PASS — prescriptions remain unchanged |
| 4 | Schema 3 plus medicine, finding, and investigation dictionaries | 9 | PASS — user dictionary records remain unchanged |
| 5 | Schema 4 plus trial usage, licenses, and print jobs | 9 | PASS — security and usage state remain unchanged |
| 6 | Schema 5 plus patients | 9 | PASS — patient records and numbers remain unchanged |
| 7 | Schema 6 plus metadata | 9 | PASS — user metadata remains unchanged |
| 8 | Schema 7 plus medicine creation-time index | 9 | PASS — V2 diagnosis seed adds only missing rows; colliding user diagnosis and custom medicine remain unchanged |

Every row also verifies that local print settings survive the IndexedDB upgrade. A deliberately failing synthetic 8→9 upgrade is rolled back; reopening schema 8 recovers the original doctor, patient, prescription, and draft records.

## Backup compatibility matrix

| Backup source | Result |
|---|---|
| Legacy encrypted schemas 1–8 | PASS — decrypts with the correct synthetic password, supplies only tables that existed in that schema, remaps account ownership, and preserves current target security state |
| Legacy schema 8 without diagnoses | PASS — missing pre-schema-9 diagnoses are treated as an empty table |
| Current plain container | PASS — validates and restores atomically without importing passwords, sessions, licenses, trial usage, or print jobs |
| Corrupted/truncated JSON | REJECTED before mutation |
| Structurally tampered or mixed-owner backup | REJECTED before mutation |
| Tampered AES-GCM ciphertext | REJECTED before mutation |
| Future schema or future container version | REJECTED before mutation |
| Forced restore write failure | ROLLED BACK; original data remains unchanged |

The current plain JSON backup validates structure, ownership, schema, and record constraints, but it is not cryptographically signed or authenticated. Therefore, a carefully edited JSON file that still satisfies every validation rule cannot be proven authentic. Adding cryptographic authenticity requires a separately reviewed signing/MAC and key-management design; this matrix does not claim that protection.

## Release requirement

Before a real V1-to-V2 update, export one fresh backup per local doctor account and confirm each file was saved. Store backups privately outside the repository, do not transmit them through unsecured channels, and do not clear browser/site data until the migrated account and clinical history have been manually reviewed.
