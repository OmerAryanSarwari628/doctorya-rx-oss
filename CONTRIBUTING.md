# Contributing to Doctorya RX

Contributions that improve offline reliability, accessibility, localization,
print layouts, privacy, test coverage and developer documentation are welcome.

1. Open an issue describing the problem or proposed change. Provide reproduction
   steps, expected behavior and actual behavior, with synthetic examples only.
2. Fork the repository and work on a focused branch.
3. Install locked dependencies with `npm ci` and run `npm test`.
4. For a release-affecting change, also run `npm run build`,
   `npm run verify:release-built` and `npm run verify:pwa-browser`.
5. Submit a pull request explaining the change, tests and risks. Contributions
   to the project are submitted under the MIT license.

Never include patient or doctor records, screenshots with personal data,
prescriptions, exports, databases, backups, credentials, private signing
material, or production configuration. Security issues must be reported
privately (see SECURITY.md), not through public issues or pull requests.

Medical workflow, authentication, cryptography, recovery, licensing, backup,
privacy and migration changes require focused tests and maintainer review.
Do not weaken safeguards to make a test pass. Keep changes small, documented
and reproducible.
