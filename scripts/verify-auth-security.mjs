import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

globalThis.crypto ||= webcrypto;
globalThis.btoa ||= (value) => Buffer.from(value, 'binary').toString('base64');
globalThis.atob ||= (value) => Buffer.from(value, 'base64').toString('binary');
await import('fake-indexeddb/auto');

const localValues = new Map();
globalThis.localStorage = {
    getItem: (key) => localValues.has(key) ? localValues.get(key) : null,
    setItem: (key, value) => localValues.set(String(key), String(value)),
    removeItem: (key) => localValues.delete(String(key)),
    clear: () => localValues.clear()
};
globalThis.CustomEvent ||= class CustomEvent extends Event {
    constructor(type, options = {}) {
        super(type);
        this.detail = options.detail;
    }
};
const dispatchedEvents = [];
globalThis.window = {
    dispatchEvent: (event) => {
        dispatchedEvents.push(event);
        return true;
    }
};

const {
    PASSWORD_HASH_ITERATIONS,
    hashPassword,
    isLegacyPasswordHash,
    verifyPasswordHash
} = await import('../src/utils/authCrypto.js');
const {
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    validateNewPassword
} = await import('../src/utils/passwordPolicy.js');
const {
    consumeRecoveryGrant,
    issueRecoveryGrant
} = await import('../src/utils/recoveryGrant.js');
const {
    generateRecoveryKey,
    hashRecoveryKey,
    verifyRecoveryKey
} = await import('../src/utils/recoveryKey.js');

const syntheticPassword = 'Synthetic-Password-42';
const firstHash = await hashPassword(syntheticPassword);
const secondHash = await hashPassword(syntheticPassword);

assert.match(firstHash, new RegExp(`^pbkdf2-sha256\\$${PASSWORD_HASH_ITERATIONS}\\$`));
assert.notEqual(firstHash, secondHash, 'unique salts must produce different hashes for the same password');
assert.deepEqual(await verifyPasswordHash(syntheticPassword, firstHash), { valid: true, needsRehash: false });
assert.deepEqual(await verifyPasswordHash('Wrong-Synthetic-Password', firstHash), { valid: false, needsRehash: false });
assert.deepEqual(await verifyPasswordHash(syntheticPassword, 'malformed-hash'), { valid: false, needsRehash: false });

const legacyHash = createHash('sha256').update(syntheticPassword).digest('hex');
assert.equal(isLegacyPasswordHash(legacyHash), true);
assert.deepEqual(await verifyPasswordHash(syntheticPassword, legacyHash), { valid: true, needsRehash: true });
assert.deepEqual(await verifyPasswordHash('Wrong-Synthetic-Password', legacyHash), { valid: false, needsRehash: false });

const olderWorkFactorHash = await hashPassword(syntheticPassword, { iterations: 1_000 });
assert.deepEqual(await verifyPasswordHash(syntheticPassword, olderWorkFactorHash), { valid: true, needsRehash: true });

assert.equal(validateNewPassword('x'.repeat(PASSWORD_MIN_LENGTH - 1)).code, 'PASSWORD_TOO_SHORT');
assert.equal(validateNewPassword('x'.repeat(PASSWORD_MIN_LENGTH)).valid, true);
assert.equal(validateNewPassword('x'.repeat(PASSWORD_MAX_LENGTH + 1)).code, 'PASSWORD_TOO_LONG');

const recoveryKey = generateRecoveryKey();
const recoveryHash = await hashRecoveryKey(recoveryKey);
assert.equal(await verifyRecoveryKey(recoveryKey.toLowerCase(), recoveryHash), true);
assert.equal(await verifyRecoveryKey('AAAA-BBBB-CCCC-DDDD', recoveryHash), false);

const recoveryToken = issueRecoveryGrant('synthetic-doctor', 1_000);
assert.equal(consumeRecoveryGrant('synthetic-doctor', recoveryToken, 1_001), true);
assert.equal(consumeRecoveryGrant('synthetic-doctor', recoveryToken, 1_002), false, 'recovery grant must be one-time');
const expiredToken = issueRecoveryGrant('synthetic-doctor', 1_000);
assert.equal(consumeRecoveryGrant('synthetic-doctor', expiredToken, 1_000 + (5 * 60 * 1000) + 1), false);

const [authServiceSource, loginPageSource] = await Promise.all([
    readFile(new URL('../src/services/AuthService.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/LoginPage.jsx', import.meta.url), 'utf8')
]);
assert.equal((authServiceSource.match(/async verifyRecoveryKey\(/g) || []).length, 1, 'recovery verifier must not be duplicated');
assert.equal((authServiceSource.match(/async resetPassword\(/g) || []).length, 1, 'password reset must not be duplicated');
assert.match(authServiceSource, /consumeRecoveryGrant\(trimmedUsername, recoveryToken\)/);
assert.match(loginPageSource, /resetPassword\(formData\.username, formData\.newPassword, recoveryToken\)/);

const vite = await createServer({
    root: new URL('..', import.meta.url).pathname,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false }
});
const [{ db }, { AuthService }, { DraftService }] = await Promise.all([
    vite.ssrLoadModule('/src/db/dexie.js'),
    vite.ssrLoadModule('/src/services/AuthService.js'),
    vite.ssrLoadModule('/src/services/DraftService.js')
]);

try {
    await db.delete();
    await db.open();

const registration = await AuthService.register({
    username: 'synthetic-current-doctor',
    password: syntheticPassword,
    doctorNameEn: 'Synthetic Current Doctor'
});
assert.equal(registration.success, true);
const registeredDoctor = await db.doctors.where('username').equals('synthetic-current-doctor').first();
assert.match(registeredDoctor.passwordHash, /^pbkdf2-sha256\$600000\$/);
assert.equal((await AuthService.login('synthetic-current-doctor', 'Wrong-Synthetic-Password')).success, false);
assert.equal((await AuthService.login('synthetic-current-doctor', syntheticPassword)).success, true);

const hashBeforeProfileUpdate = (await db.doctors.get(registeredDoctor.id)).passwordHash;
const profileUpdate = await AuthService.updateProfile({
    doctorNameEn: 'Synthetic Updated Doctor',
    id: 'synthetic-attacker-controlled-id',
    passwordHash: 'synthetic-attacker-controlled-hash'
});
assert.equal(profileUpdate.success, true);
const doctorAfterProfileUpdate = await db.doctors.get(registeredDoctor.id);
assert.equal(doctorAfterProfileUpdate.id, registeredDoctor.id);
assert.equal(doctorAfterProfileUpdate.passwordHash, hashBeforeProfileUpdate);

const legacyPassword = 'old5';
const legacyDoctorId = 'synthetic-legacy-doctor-id';
await db.doctors.add({
    id: legacyDoctorId,
    username: 'synthetic-legacy-doctor',
    passwordHash: createHash('sha256').update(legacyPassword).digest('hex'),
    doctorNameEn: 'Synthetic Legacy Doctor',
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString()
});
assert.equal((await AuthService.login('synthetic-legacy-doctor', legacyPassword)).success, true);
assert.match((await db.doctors.get(legacyDoctorId)).passwordHash, /^pbkdf2-sha256\$600000\$/, 'legacy login must upgrade its hash');

const serviceRecoveryKey = generateRecoveryKey();
assert.equal(await AuthService.storeRecoveryHash('synthetic-legacy-doctor', await hashRecoveryKey(serviceRecoveryKey)), true);
const hashBeforeUnauthorizedReset = (await db.doctors.get(legacyDoctorId)).passwordHash;
const unauthorizedReset = await AuthService.resetPassword('synthetic-legacy-doctor', 'New-Synthetic-Password-84', 'missing-token');
assert.equal(unauthorizedReset.success, false);
assert.equal((await db.doctors.get(legacyDoctorId)).passwordHash, hashBeforeUnauthorizedReset);

const recoveryVerification = await AuthService.verifyRecoveryKey('synthetic-legacy-doctor', serviceRecoveryKey);
assert.equal(recoveryVerification.success, true);
assert.equal(typeof recoveryVerification.recoveryToken, 'string');
assert.equal(
    (await AuthService.resetPassword('synthetic-legacy-doctor', 'New-Synthetic-Password-84', recoveryVerification.recoveryToken)).success,
    true
);
assert.equal(await db.session.get('current'), undefined, 'password recovery must revoke the active database session');
assert.equal(
    (await AuthService.resetPassword('synthetic-legacy-doctor', 'Another-Synthetic-Password-96', recoveryVerification.recoveryToken)).success,
    false,
    'recovery token must not be reusable'
);
assert.equal((await AuthService.login('synthetic-legacy-doctor', 'New-Synthetic-Password-84')).success, true);
assert.equal((await AuthService.login('synthetic-legacy-doctor', legacyPassword)).success, false);
assert.ok(dispatchedEvents.length > 0);

const deletedDoctorId = registeredDoctor.id;
const queuedDraft = {
    userId: deletedDoctorId,
    patient: { name: 'Fictional Patient' },
    editor: { session: { id: 'synthetic-printed-prescription' } }
};
await DraftService.keepPrintedWaiting(deletedDoctorId, queuedDraft);
await DraftService.saveDraft(deletedDoctorId, queuedDraft);
assert.equal((await AuthService.deleteAccountWithPassword(deletedDoctorId, syntheticPassword)).success, true);
assert.equal(await db.doctors.get(deletedDoctorId), undefined);
assert.equal(await db.drafts.where('doctorId').equals(deletedDoctorId).count(), 0);
await new Promise(resolve => setTimeout(resolve, 850));
assert.equal(await db.drafts.where('doctorId').equals(deletedDoctorId).count(), 0, 'queued autosave must not recreate a deleted account’s draft');
await assert.rejects(DraftService.keepPrintedWaiting(deletedDoctorId, queuedDraft), /Draft account unavailable/);
await assert.rejects(DraftService.switchDraft(deletedDoctorId, queuedDraft), /Draft account unavailable/);

    await db.delete();
} finally {
    db.close();
    await vite.close();
}

console.log('Authentication security verification passed: crypto, IndexedDB login, legacy migration, profile allowlist, password policy, and one-time recovery.');
