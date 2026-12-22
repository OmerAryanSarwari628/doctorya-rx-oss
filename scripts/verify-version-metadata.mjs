import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { createServer } from 'vite';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, '..');
const packageMetadata = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
globalThis.__DOCTORYA_APP_VERSION__ = packageMetadata.version;
globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {}
};
globalThis.document = { documentElement: { lang: 'en' } };
const { APP_VERSION } = await import('../src/version.js');

assert.equal(packageMetadata.version, '2.0.0', 'package.json must declare the approved V2 release version');
assert.equal(APP_VERSION, packageMetadata.version, 'runtime version must match package.json');

const relevantFiles = [
    'src/version.js',
    'src/pages/AboutPage.jsx',
    'src/services/BackupService.js',
    'src/components/ErrorBoundary.jsx',
    '.env.example',
    'README.md',
    'docs/deployment.md'
];
const relevantSource = relevantFiles
    .map((file) => fs.readFileSync(path.join(projectRoot, file), 'utf8'))
    .join('\n');

assert.doesNotMatch(relevantSource, /VITE_APP_VERSION\s*[=:]/, 'VITE_APP_VERSION must not be configured');
assert.match(
    fs.readFileSync(path.join(projectRoot, 'src/pages/AboutPage.jsx'), 'utf8'),
    /\{APP_VERSION\}/,
    'About page must render APP_VERSION'
);
assert.match(
    fs.readFileSync(path.join(projectRoot, 'src/services/BackupService.js'), 'utf8'),
    /appVersion:\s*APP_VERSION/,
    'Backup metadata must use APP_VERSION'
);
assert.match(
    fs.readFileSync(path.join(projectRoot, 'src/components/ErrorBoundary.jsx'), 'utf8'),
    /version:\s*APP_VERSION/,
    'Error reports must use APP_VERSION'
);

const vite = await createServer({
    root: projectRoot,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false }
});
try {
    const [{ default: AboutPage }, { default: ErrorBoundary }] = await Promise.all([
        vite.ssrLoadModule('/src/pages/AboutPage.jsx'),
        vite.ssrLoadModule('/src/components/ErrorBoundary.jsx')
    ]);
    const aboutMarkup = renderToStaticMarkup(
        React.createElement(StaticRouter, { location: '/app/about' }, React.createElement(AboutPage))
    );
    assert.ok(aboutMarkup.includes(`>${APP_VERSION}<`), 'rendered About page must display APP_VERSION');

    const boundary = new ErrorBoundary({});
    const report = boundary.buildReport(
        new Error('Synthetic version metadata check'),
        { componentStack: 'SyntheticComponent' }
    );
    assert.equal(report.app.version, APP_VERSION, 'generated error report must contain APP_VERSION');
} finally {
    await vite.close();
}

const distDirectory = path.join(projectRoot, 'dist');
assert.ok(fs.existsSync(distDirectory), 'production build output is required before version verification');

const collectFiles = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(entryPath) : [entryPath];
});
const builtText = collectFiles(distDirectory)
    .filter((file) => /\.(?:html|js)$/.test(file))
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');

assert.ok(builtText.includes(APP_VERSION), 'production bundle must contain the approved release version');
[
    '@vitejs/plugin-react',
    'vite-plugin-pwa',
    'postcss-import'
].forEach((packageName) => {
    assert.ok(!builtText.includes(packageName), `production bundle must not embed package metadata: ${packageName}`);
});
assert.equal(
    collectFiles(distDirectory).filter((file) => file.endsWith('.map')).length,
    0,
    'production source maps must remain disabled'
);

console.log(`Version metadata verification passed: ${APP_VERSION} is consistent across package, UI, backups, error reports, and production build.`);
