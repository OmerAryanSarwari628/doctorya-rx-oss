# Security Policy

Report suspected vulnerabilities through GitHub private vulnerability reporting if enabled, or request a private reporting channel from the maintainer without disclosing the vulnerability details publicly. Do not open a public issue containing exploit details or sensitive material.

Never publicly disclose patient or prescription information, credentials, tokens, private keys, signing or license-generation secrets, recovery material, database exports, backups, or production configuration. If a report may contain sensitive data, stop and coordinate a secure transfer method with the owner before sending it.

Security-sensitive changes—including authentication, cryptography, recovery, licensing, backup/import/export, and healthcare-data handling—require focused review and tests before release.

## Local authentication model

- New and changed account passwords are stored as salted PBKDF2-HMAC-SHA-256 hashes with a 600,000-iteration work factor.
- Legacy unsalted SHA-256 password hashes remain readable only for compatibility and are replaced automatically after the next successful authentication.
- New passwords must contain 8–128 characters. Existing legacy passwords are not rejected during migration.
- A verified recovery key issues a five-minute, single-use in-memory grant. Password reset requires and consumes that grant, then revokes the active local database session.
- Run `npm run verify:auth` after authentication, password, profile, recovery, database, or cryptography changes.

This is a client-only, offline authentication gate—not a server-enforced security boundary. It does not encrypt the clinical IndexedDB database. Anyone with access to the unlocked operating-system/browser profile or browser developer tools may be able to read or alter local application data. Full at-rest protection requires a separately reviewed data-encryption and key-management design.
