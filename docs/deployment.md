# Deployment

The source repository is intended for community development. Deployment to a real clinical environment requires separate approval, a privacy and security assessment, and environment review.

1. Use a supported Node.js LTS release.
2. Before a V1-to-V2 rollout, instruct every user to export and privately retain a fresh backup for every local doctor account. Confirm the file exists before updating; never collect those clinical backups in the source repository.
3. Run `npm ci` from a clean checkout.
4. Run `npm test` for authentication, migration, backup, licensing, seed, print, and repository-safety verification.
5. Run `npm audit --omit=dev --audit-level=high`; high or critical production dependency findings block release.
6. Run `npm run build` without production data or credentials.
7. Review generated assets and source maps before release.
8. Configure hosting through protected platform settings, not committed files.

Release metadata is sourced from the `version` field in `package.json` and is embedded automatically in every build. Do not add `VITE_APP_VERSION` to local or Vercel environment settings.

Do not place secrets in `VITE_*` variables: Vite exposes them to the browser. Private signing and license-generation operations must run outside the frontend. Do not deploy from a workstation directory containing healthcare exports, backups, or runtime data.

## Vercel PWA release checks

- `vercel.json` keeps the SPA rewrite to `/index.html`, applies the release CSP and browser security headers, forces `index.html` and `sw.js` to revalidate, and permits long-lived caching only for content-hashed assets.
- Run `npm run build`, `npm run verify:deployment`, and `npm run verify:pwa-browser` before release. The browser check uses a temporary synthetic Chrome profile and verifies service-worker installation, the update prompt, refresh activation, stale-precache cleanup, direct navigation, and offline startup.
- Installation uses the browser's own PWA controls. Browser-owned address-bar or menu install controls cannot be forced by application code and vary by browser and platform.
- No analytics, external storage, or background data transmission is part of this deployment configuration.

## Independent deployments

Use a new, isolated preview or development project for community builds. Do not
connect a fork to any existing production domain, deployment project, environment
variables, or private service credentials. The CI workflow verifies code only
and does not deploy it.

An owner-managed production release requires separate approval, a reviewed
release candidate, a verified rollback target and private pre-upgrade backups
for each account. Never publish clinical data or backups in source control.
