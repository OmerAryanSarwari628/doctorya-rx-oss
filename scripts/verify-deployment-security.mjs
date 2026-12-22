import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(projectRoot, file), 'utf8');
const vercelConfig = JSON.parse(read('vercel.json'));

assert.deepEqual(vercelConfig.rewrites, [
    { source: '/(.*)', destination: '/index.html' }
], 'Vercel must retain the SPA fallback');

const headerRule = (source) => vercelConfig.headers.find((rule) => rule.source === source);
const headersFor = (source) => Object.fromEntries(
    (headerRule(source)?.headers || []).map(({ key, value }) => [key.toLowerCase(), value])
);

const securityHeaders = headersFor('/(.*)');
assert.equal(securityHeaders['x-content-type-options'], 'nosniff');
assert.equal(securityHeaders['x-frame-options'], 'DENY');
assert.equal(securityHeaders['referrer-policy'], 'no-referrer');
assert.match(securityHeaders['permissions-policy'], /camera=\(\)/);
assert.match(securityHeaders['permissions-policy'], /microphone=\(\)/);
assert.match(securityHeaders['permissions-policy'], /geolocation=\(\)/);

const csp = securityHeaders['content-security-policy'];
const requiredCspDirectives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'none'"
];
for (const directive of requiredCspDirectives) {
    assert.ok(csp.split(';').map((value) => value.trim()).includes(directive), `CSP is missing: ${directive}`);
}
assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/, 'inline scripts must not be allowed');
assert.doesNotMatch(csp, /https?:|\*/, 'CSP must not allow third-party network origins or wildcards');

assert.equal(
    headersFor('/index.html')['cache-control'],
    'no-cache, no-store, must-revalidate',
    'index.html must always revalidate'
);
assert.equal(
    headersFor('/sw.js')['cache-control'],
    'no-cache, no-store, must-revalidate',
    'the service worker must always revalidate'
);
assert.equal(headersFor('/sw.js')['service-worker-allowed'], '/');
assert.equal(headersFor('/manifest.webmanifest')['cache-control'], 'public, max-age=0, must-revalidate');
assert.equal(headersFor('/assets/(.*)')['cache-control'], 'public, max-age=31536000, immutable');
assert.equal(headersFor('/workbox-(.*).js')['cache-control'], 'public, max-age=31536000, immutable');

const viteSource = read('vite.config.js');
const mainSource = read('src/main.jsx');
assert.match(viteSource, /sourcemap:\s*false/, 'production source maps must remain disabled');
assert.match(viteSource, /registerType:\s*'prompt'/, 'PWA updates must remain user-controlled');
assert.match(viteSource, /cleanupOutdatedCaches:\s*true/, 'stale Workbox caches must be cleaned');
assert.match(viteSource, /clientsClaim:\s*true/);
assert.match(viteSource, /skipWaiting:\s*false/, 'updates must wait for explicit refresh activation');
assert.match(viteSource, /navigateFallback:\s*'\/index\.html'/, 'offline navigations need the app shell');
assert.match(mainSource, /getLatestWaitingWorker\(currentRegistration\)/, 'refresh action must check for the latest queued worker');
assert.match(mainSource, /latestWaitingWorker\.postMessage\(\{ type: 'SKIP_WAITING' \}\)/, 'refresh action must activate the latest waiting worker');
assert.match(mainSource, /onNeedReload\(\)/, 'the application must own a single controlled update reload');

const distDirectory = path.join(projectRoot, 'dist');
assert.ok(fs.existsSync(distDirectory), 'run the production build before deployment verification');
const collectFiles = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(entryPath) : [entryPath];
});
const builtFiles = collectFiles(distDirectory);
assert.equal(builtFiles.filter((file) => file.endsWith('.map')).length, 0, 'dist must not contain source maps');

const serviceWorker = read('dist/sw.js');
assert.match(serviceWorker, /cleanupOutdatedCaches\(\)/, 'generated worker must clean obsolete caches');
assert.match(serviceWorker, /clientsClaim\(\)/, 'generated worker must claim clients after approved activation');
assert.match(serviceWorker, /SKIP_WAITING/, 'generated worker must support the explicit refresh action');
assert.match(serviceWorker, /createHandlerBoundToURL\("\/index\.html"\)/, 'generated worker must support offline SPA navigation');

const manifest = JSON.parse(read('dist/manifest.webmanifest'));
assert.equal(manifest.id, '/');
assert.equal(manifest.start_url, '/');
assert.equal(manifest.scope, '/');
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.prefer_related_applications, false);
assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'any'));
assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'));
assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'));

const sourceFiles = collectFiles(path.join(projectRoot, 'src'))
    .filter((file) => /\.(?:js|jsx|ts|tsx)$/.test(file));
const applicationSource = sourceFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
assert.doesNotMatch(applicationSource, /\b(?:fetch|sendBeacon|XMLHttpRequest|WebSocket|EventSource)\s*\(/, 'application source must not add network transmission');
assert.doesNotMatch(applicationSource, /\b(?:google-analytics|gtag|segment|mixpanel|posthog|amplitude)\b/i, 'analytics must not be added');

console.log('Deployment security verification passed: SPA routing, app-specific CSP, cache policy, PWA output, source-map policy, and no analytics/network clients.');
