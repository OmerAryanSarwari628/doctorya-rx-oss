import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

globalThis.window = { atob, btoa };

const { importPublicKey, verifyLicense } = await import('../src/utils/crypto.js');
const { PUBLIC_KEY } = await import('../src/config/keys.js');

assert.match(PUBLIC_KEY, /BEGIN PUBLIC KEY/, 'the browser may contain only the distributable verification key');
assert.doesNotMatch(PUBLIC_KEY, /PRIVATE KEY/, 'private signing material must never be embedded');

const source = [read('src/config/keys.js'), read('src/services/LicenseService.js'), read('src/utils/crypto.js')].join('\n');
assert.doesNotMatch(source, /BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/, 'client licensing code must not contain a private key');
assert.doesNotMatch(source, /subtle\.sign\s*\(/, 'the client must verify licenses, never sign them');
assert.match(source, /subtle\.verify\s*\(/, 'license verification must use Web Crypto');
assert.match(source, /name:\s*["']RSA-PSS["']/, 'license verification must retain RSA-PSS');
assert.match(source, /saltLength:\s*32/, 'license verification must retain the reviewed salt length');

const pair = await webcrypto.subtle.generateKey(
    { name: 'RSA-PSS', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify']
);
const spki = Buffer.from(await webcrypto.subtle.exportKey('spki', pair.publicKey)).toString('base64');
const pem = `-----BEGIN PUBLIC KEY-----\n${spki.match(/.{1,64}/g).join('\n')}\n-----END PUBLIC KEY-----`;
const data = JSON.stringify({ fingerprint: 'synthetic-device', expiryDate: '2099-01-01T00:00:00.000Z' });
const signature = await webcrypto.subtle.sign({ name: 'RSA-PSS', saltLength: 32 }, pair.privateKey, new TextEncoder().encode(data));
const signatureHex = Buffer.from(signature).toString('hex');
const importedPublicKey = await importPublicKey(pem);

assert.equal(await verifyLicense(importedPublicKey, signatureHex, data), true, 'a valid synthetic signature must verify');
assert.equal(await verifyLicense(importedPublicKey, signatureHex, `${data}tampered`), false, 'tampered license data must fail');
assert.equal(await verifyLicense(importedPublicKey, 'not-hex', data), false, 'malformed signatures must fail closed');

console.log('License security verification passed: public-key-only client, RSA-PSS verification, and fail-closed tamper checks.');
