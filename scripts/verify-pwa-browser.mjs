import assert from 'node:assert/strict';
import { verifyPreprintedPatientRow } from './verify-preprinted-patient-row.mjs';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDirectory = path.join(projectRoot, 'dist');
const chromeExecutable = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
].find((candidate) => candidate && fs.existsSync(candidate));
const vercelConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, 'vercel.json'), 'utf8'));

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const removeTemporaryProfile = async (profilePath) => {
    const retryableCodes = new Set(['EBUSY', 'ENOTEMPTY', 'EPERM']);
    const maximumAttempts = 10;

    for (let attempt = 1; attempt <= maximumAttempts; attempt += 1) {
        try {
            fs.rmSync(profilePath, { recursive: true, force: true });
            return;
        } catch (error) {
            if (!retryableCodes.has(error?.code) || attempt === maximumAttempts) throw error;
            await sleep(attempt * 200);
        }
    }
};

const reservePort = async () => {
    const probe = http.createServer();
    await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
    const { port } = probe.address();
    await new Promise((resolve) => probe.close(resolve));
    return port;
};

const build = (buildId) => {
    const environment = { ...process.env };
    if (buildId) environment.VITE_PWA_TEST_BUILD_ID = buildId;
    else delete environment.VITE_PWA_TEST_BUILD_ID;
    const result = spawnSync('npm', ['run', 'build'], {
        cwd: projectRoot,
        env: environment,
        encoding: 'utf8'
    });
    if (result.status !== 0) {
        throw new Error(`Production build failed.\n${result.stdout}\n${result.stderr}`);
    }
};

const contentTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.ico': 'image/x-icon',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json; charset=utf-8'
};

const matchesHeaderSource = (source, requestPath) => {
    if (source === '/(.*)') return true;
    if (source === '/assets/(.*)') return requestPath.startsWith('/assets/');
    if (source === '/workbox-(.*).js') return /^\/workbox-.*\.js$/.test(requestPath);
    return source === requestPath;
};

const responseHeaders = (requestPath, servingIndexFallback) => {
    const headers = {};
    for (const rule of vercelConfig.headers) {
        if (!matchesHeaderSource(rule.source, requestPath)) continue;
        for (const { key, value } of rule.headers) headers[key] = value;
    }
    if (servingIndexFallback && !headers['Cache-Control']) {
        headers['Cache-Control'] = 'public, max-age=0, must-revalidate';
    }
    return headers;
};

const createPreviewServer = () => http.createServer((request, response) => {
    const requestPath = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    const requestedFile = requestPath === '/' ? '/index.html' : requestPath;
    let filePath = path.resolve(distDirectory, `.${requestedFile}`);
    const insideDist = filePath === distDirectory || filePath.startsWith(`${distDirectory}${path.sep}`);
    if (!insideDist) {
        response.writeHead(400).end();
        return;
    }

    let servingIndexFallback = false;
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        if (requestPath.startsWith('/api/') || path.extname(requestPath)) {
            response.writeHead(404).end();
            return;
        }
        filePath = path.join(distDirectory, 'index.html');
        servingIndexFallback = true;
    }

    response.writeHead(200, {
        'Content-Type': contentTypes[path.extname(filePath)] || 'application/octet-stream',
        ...responseHeaders(requestPath === '/' ? '/index.html' : requestPath, servingIndexFallback)
    });
    fs.createReadStream(filePath).pipe(response);
});

class CdpConnection {
    constructor(socket) {
        this.socket = socket;
        this.nextId = 1;
        this.pending = new Map();
        this.listeners = new Set();
        socket.addEventListener('message', (event) => {
            const message = JSON.parse(event.data);
            if (message.id && this.pending.has(message.id)) {
                const { resolve, reject } = this.pending.get(message.id);
                this.pending.delete(message.id);
                if (message.error) reject(new Error(message.error.message));
                else resolve(message.result);
                return;
            }
            for (const listener of this.listeners) listener(message);
        });
    }

    call(method, params = {}, sessionId) {
        const id = this.nextId++;
        const message = { id, method, params };
        if (sessionId) message.sessionId = sessionId;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.socket.send(JSON.stringify(message));
        });
    }

    waitFor(method, sessionId, timeoutMs = 15000) {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                this.listeners.delete(listener);
                reject(new Error(`Timed out waiting for ${method}`));
            }, timeoutMs);
            const listener = (message) => {
                if (message.method !== method || (sessionId && message.sessionId !== sessionId)) return;
                clearTimeout(timeout);
                this.listeners.delete(listener);
                resolve(message.params);
            };
            this.listeners.add(listener);
        });
    }
}

const waitForJsonEndpoint = async (url, timeoutMs = 15000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        try {
            const response = await fetch(url);
            if (response.ok) return response.json();
        } catch {
            // Chrome is still starting.
        }
        await sleep(100);
    }
    throw new Error('Chrome DevTools endpoint did not become ready');
};

const evaluate = async (connection, sessionId, expression) => {
    const result = await connection.call('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true
    }, sessionId);
    if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result.value;
};

const waitForEvaluation = async (connection, sessionId, expression, timeoutMs = 20000) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (await evaluate(connection, sessionId, expression)) return true;
        await sleep(150);
    }
    throw new Error(`Timed out waiting for browser condition: ${expression}`);
};

const navigate = async (connection, sessionId, url) => {
    const loaded = connection.waitFor('Page.loadEventFired', sessionId);
    await connection.call('Page.navigate', { url }, sessionId);
    await loaded;
};

assert.ok(chromeExecutable, 'Google Chrome/Chromium is required; set CHROME_PATH when it is installed in a custom location');

let previewServer;
let chrome;
let socket;
let temporaryProfile;
let completed = false;

try {
    build('synthetic-baseline');

    const previewPort = await reservePort();
    const debugPort = await reservePort();
    const origin = `http://127.0.0.1:${previewPort}`;
    previewServer = createPreviewServer();
    await new Promise((resolve) => previewServer.listen(previewPort, '127.0.0.1', resolve));

    temporaryProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'doctorya-pwa-browser-'));
    chrome = spawn(chromeExecutable, [
        '--headless=new',
        `--remote-debugging-port=${debugPort}`,
        `--user-data-dir=${temporaryProfile}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-networking',
        '--disable-component-update',
        '--disable-default-apps',
        '--disable-extensions',
        '--disable-sync',
        'about:blank'
    ], { stdio: ['ignore', 'ignore', 'pipe'] });

    const version = await waitForJsonEndpoint(`http://127.0.0.1:${debugPort}/json/version`);
    socket = new WebSocket(version.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true });
        socket.addEventListener('error', reject, { once: true });
    });

    const connection = new CdpConnection(socket);
    const { targetId } = await connection.call('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await connection.call('Target.attachToTarget', { targetId, flatten: true });
    await connection.call('Page.enable', {}, sessionId);
    await connection.call('Runtime.enable', {}, sessionId);

    await navigate(connection, sessionId, `${origin}/welcome`);
    await waitForEvaluation(connection, sessionId, `navigator.serviceWorker && navigator.serviceWorker.ready.then(() => true)`);
    await navigate(connection, sessionId, `${origin}/welcome`);
    await waitForEvaluation(connection, sessionId, `Boolean(navigator.serviceWorker.controller)`);
    await waitForEvaluation(connection, sessionId, `document.documentElement.dataset.pwaTestBuild === "synthetic-baseline"`);

    const baseline = await evaluate(connection, sessionId, `(async () => {
        const script = document.querySelector('script[type="module"][src*="/assets/"]');
        const registration = await navigator.serviceWorker.ready;
        return {
            title: document.title,
            controller: Boolean(navigator.serviceWorker.controller),
            activeState: registration.active?.state,
            manifest: await fetch(document.querySelector('link[rel="manifest"]').href).then((response) => response.json()),
            oldMainUrl: script?.src,
            oldMainCached: script ? Boolean(await caches.match(script.src)) : false,
            cacheCount: (await caches.keys()).length
        };
    })()`);
    assert.equal(baseline.title, 'Doctorya-RX');
    assert.equal(baseline.controller, true, 'service worker must control the app after installation');
    assert.equal(baseline.activeState, 'activated');
    assert.equal(baseline.manifest.display, 'standalone');
    assert.ok(baseline.manifest.icons.some((icon) => icon.sizes === '192x192'));
    assert.ok(baseline.manifest.icons.some((icon) => icon.sizes === '512x512'));
    assert.ok(baseline.oldMainUrl?.startsWith(`${origin}/assets/`));
    assert.equal(baseline.oldMainCached, true, 'the current application shell must be precached');
    assert.ok(baseline.cacheCount > 0);

    // Queue an intermediate release, then publish a newer release before the user clicks Refresh.
    // One click must activate the latest available worker rather than stepping through both builds.
    build('synthetic-intermediate');
    await evaluate(connection, sessionId, `(async () => {
        const registration = await navigator.serviceWorker.getRegistration('/');
        await registration.update();
        return true;
    })()`);
    await waitForEvaluation(connection, sessionId, `(async () => {
        const registration = await navigator.serviceWorker.getRegistration('/');
        return registration?.waiting?.state === 'installed';
    })()`);
    await waitForEvaluation(connection, sessionId, `document.getElementById('doctorya-pwa-update')?.innerText.includes('Update available') === true`);

    build('synthetic-updated');

    await evaluate(connection, sessionId, `(() => {
        document.querySelector('#doctorya-pwa-update button')?.click();
        return true;
    })()`);
    await waitForEvaluation(connection, sessionId, `document.documentElement.dataset.pwaTestBuild === "synthetic-updated"`, 30000);
    await waitForEvaluation(connection, sessionId, `document.getElementById('doctorya-pwa-update') === null`);
    await waitForEvaluation(connection, sessionId, `(async () => !(await caches.match(${JSON.stringify(baseline.oldMainUrl)})))()`, 20000);

    const updated = await evaluate(connection, sessionId, `(async () => ({
        controller: Boolean(navigator.serviceWorker.controller),
        activeState: (await navigator.serviceWorker.ready).active?.state,
        oldMainCached: Boolean(await caches.match(${JSON.stringify(baseline.oldMainUrl)})),
        cacheCount: (await caches.keys()).length,
        updateNoticePresent: Boolean(document.getElementById('doctorya-pwa-update'))
    }))()`);
    assert.equal(updated.controller, true);
    assert.equal(updated.activeState, 'activated');
    assert.equal(updated.oldMainCached, false, 'activation must remove the obsolete precache asset');
    assert.ok(updated.cacheCount > 0);
    assert.equal(updated.updateNoticePresent, false);

    await sleep(1800);
    const settledUpdate = await evaluate(connection, sessionId, `(async () => ({
        waiting: Boolean((await navigator.serviceWorker.getRegistration('/'))?.waiting),
        updateNoticePresent: Boolean(document.getElementById('doctorya-pwa-update'))
    }))()`);
    assert.equal(settledUpdate.waiting, false, 'approved update must not leave the same worker waiting');
    assert.equal(settledUpdate.updateNoticePresent, false, 'update prompt must not reappear after activation');

    await evaluate(connection, sessionId, `(() => {
        const fixture = document.createElement('div');
        fixture.id = 'standard-prescription-print-template';
        fixture.innerHTML = '<span id="typography-print-fixture" class="text-gray-500 font-bold rx-typography-color rx-typography-bold" style="--rx-typography-color:#11d45c">Synthetic typography fixture</span>';
        document.body.appendChild(fixture);
        return true;
    })()`);
    await connection.call('Emulation.setEmulatedMedia', { media: 'print' }, sessionId);
    await verifyPreprintedPatientRow(expression => evaluate(connection, sessionId, expression));
    const typographyPrintStyle = await evaluate(connection, sessionId, `(() => {
        const style = getComputedStyle(document.getElementById('typography-print-fixture'));
        return { color: style.color, fontWeight: style.fontWeight };
    })()`);
    assert.equal(typographyPrintStyle.color, 'rgb(17, 212, 92)', 'Doctor-selected color must override legacy print contrast hardening.');
    assert.equal(typographyPrintStyle.fontWeight, '800', 'Doctor-selected bold must remain visibly stronger in print.');
    await connection.call('Emulation.setEmulatedMedia', { media: 'screen' }, sessionId);

    // This is a new browser navigation, not client-side React routing, so it exercises the SPA fallback.
    await navigate(connection, sessionId, `${origin}/welcome`);
    assert.equal(await evaluate(connection, sessionId, `document.title`), 'Doctorya-RX');
    assert.equal(await evaluate(connection, sessionId, `document.querySelector('[data-testid="pwa-install-button"]')`), null);

    await new Promise((resolve) => previewServer.close(resolve));
    previewServer = null;
    const offlineLoaded = connection.waitFor('Page.loadEventFired', sessionId, 20000);
    await connection.call('Page.reload', { ignoreCache: false }, sessionId);
    await offlineLoaded;
    await waitForEvaluation(
        connection,
        sessionId,
        `document.querySelector('#root')?.innerText.trim().length > 50`,
        20000
    );
    assert.equal(await evaluate(connection, sessionId, `document.title`), 'Doctorya-RX');
    assert.equal(
        await evaluate(connection, sessionId, `document.body.innerText.trim().length > 50`),
        true,
        'the cached app shell must start while the server is offline'
    );

    completed = true;
    console.log(JSON.stringify({
        serviceWorkerInstalled: true,
        browserInstallMetadataValid: true,
        updatePromptObserved: true,
        refreshActivatedUpdate: true,
        obsoletePrecacheAssetRemoved: true,
        typographyPrintOverridesValid: true,
        preprintedPatientRowValid: true,
        directNavigationFallback: true,
        offlineStartup: true
    }));
} finally {
    if (previewServer?.listening) await new Promise((resolve) => previewServer.close(resolve));
    socket?.close();
    if (chrome && chrome.exitCode === null) {
        const chromeExited = new Promise((resolve) => chrome.once('exit', resolve));
        chrome.kill('SIGTERM');
        await Promise.race([chromeExited, sleep(3000)]);
        if (chrome.exitCode === null) {
            chrome.kill('SIGKILL');
            await chromeExited;
        }
    }
    if (temporaryProfile && temporaryProfile.startsWith(os.tmpdir())) {
        await removeTemporaryProfile(temporaryProfile);
    }
    // Leave dist as a normal production build without the synthetic browser-test marker.
    build();
}

assert.equal(completed, true);
