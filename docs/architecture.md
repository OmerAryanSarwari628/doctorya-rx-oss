# Architecture

Doctorya RX is a React single-page progressive web application built by Vite. Routing is handled in the client. Styling uses Tailwind CSS and PostCSS, and localization uses i18next.

Application records are stored locally in the browser with IndexedDB through Dexie/idb. The repository contains schema and service code, but it must never contain a browser database, export, backup, or real healthcare record.

Licensing follows a public-key verification model: the browser may contain the intentionally distributable public verification key, while private signing and license-generation material must remain in a separate offline administrative tool or protected backend.

Vercel-compatible routing configuration is present, but deployment is not part of the migration process.
