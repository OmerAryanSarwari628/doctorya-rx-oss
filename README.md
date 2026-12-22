# Doctorya RX

Doctorya RX is an offline-capable, open-source prescription workflow application
for healthcare software developers and clinicians exploring local-first tools.
It aims to support multilingual, low-connectivity environments, including
Afghanistan, without requiring a continuous internet connection for core local
workflows.

The project is maintained by Omer Aryan Sarwari. Community contributions,
responsible security reports, accessibility improvements, translations, and
feedback on reliable offline workflows are welcome.

**Development and evaluation software:** use fictional data only. The existing
client-side authentication gate does not encrypt the clinical IndexedDB database
and is not a server-enforced security boundary. Do not use this release with real
patient records until the deployment, privacy, clinical, and security
requirements have been independently assessed. The starter dictionaries are
not a validated medical reference or a substitute for clinical judgment.

## Features

- Local doctor-account, patient, prescription, draft and history workflows.
- Customizable prescription print layouts and calibration.
- Browser-local storage with IndexedDB (Dexie).
- Progressive web app with offline startup after installation and caching.
- English, Dari, and Pashto interface, backup and restore, and automated verification.

Built with React, Vite, Tailwind CSS, i18next, and Dexie. The application retains
its existing trial/activation workflow; the MIT source-code license does not
provide commercial activation credentials, hosted-service access, or support.

## Getting started

Use Node.js 22 LTS and npm. Work with synthetic data in a separate browser profile.

```sh
npm ci
npm run dev
```

Open the local URL shown by Vite (normally port 5174). No production credentials
are required. See `.env.example` for the optional environment boundary; values
prefixed with `VITE_` are public in the browser bundle.

```sh
npm test
npm run build
npm run verify:release-built
npm run verify:pwa-browser
```

The browser check uses an isolated synthetic profile and requires a supported
Chrome/Chromium environment. The version declared in `package.json` is used by
both the app and build.

## Documentation

- [Architecture](docs/architecture.md)
- [Privacy and data handling](docs/privacy.md)
- [Security policy](SECURITY.md)
- [Migration compatibility](docs/migration-compatibility.md)
- [Deployment and release checks](docs/deployment.md)
- [Contribution guide](CONTRIBUTING.md)

Before any V1-to-V2 upgrade, retain independently verified backups for every
local account in a secure private location and review the migration plan. Do not
upload clinical backups to GitHub or send them to maintainers.

## Contributing

Open an issue for a reproducible bug or proposed improvement, using only
fictional data. See [CONTRIBUTING.md](CONTRIBUTING.md) for test and review
expectations. Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

The original source and documentation in this release are offered under the
[MIT License](LICENSE). Third-party dependencies and materials remain subject
to their applicable licenses; see [NOTICE.md](NOTICE.md).
