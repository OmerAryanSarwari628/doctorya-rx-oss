# Repository Agent Rules

- Work only on the authorized checkout; never modify an external production or
  authoritative project directory.
- Never commit PHI/PII, prescriptions, databases, IndexedDB exports, backups,
  credentials, secrets, private keys, recovery material, license-generation
  material, logs, uploads, or runtime files.
- Use clearly fictional synthetic data for development and tests.
- Medical, financial, authentication, cryptography, licensing, recovery, and
  backup changes require focused tests and human review.
- Inspect the complete Git diff and run secret/privacy checks before every commit.
- Never expose sensitive values in logs, tool output, review comments, reports,
  or screenshots.
- Preserve the separation between distributable public verification keys and
  private signing material. Private signing material must remain outside the
  client repository and browser bundle.
- Do not weaken authentication, encryption, licensing, backup protection, or
  recovery behavior merely to make a build or test pass.
- Never deploy to production or change repository visibility without explicit
  maintainer approval.
