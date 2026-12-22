import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import fs from 'node:fs';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
globalThis.window = globalThis;
const packageMetadata = JSON.parse(
    fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')
);
globalThis.__DOCTORYA_APP_VERSION__ = packageMetadata.version;

const {
    BACKUP_CONTAINER_VERSION,
    BACKUP_FORMAT,
    buildBackupPayload,
    decodeBackupFile,
    getBackupFilename,
    normalizeBackupForRestore,
    restoreValidatedBackupAtomically,
    saveBackupFile
} = await import('../src/services/BackupService.js');
const { encryptJson } = await import('../src/utils/crypto.js');
const { APP_VERSION } = await import('../src/version.js');

const clone = (value) => JSON.parse(JSON.stringify(value));
const primaryKeyFor = (name) => ['drafts', 'meta', 'session'].includes(name) ? 'key' : 'id';
const HISTORICAL_TABLE_START = {
    doctors: 1,
    session: 1,
    drafts: 2,
    prescriptions: 3,
    medicines: 4,
    findings: 4,
    investigations: 4,
    trialUsage: 5,
    licenses: 5,
    printJobs: 5,
    patients: 6,
    meta: 7,
    diagnoses: 9
};

class MockTable {
    constructor(database, name, rows = []) {
        this.database = database;
        this.name = name;
        this.primaryKey = primaryKeyFor(name);
        this.rows = clone(rows);
    }

    async get(key) {
        return clone(this.rows.find((row) => row[this.primaryKey] === key) || undefined);
    }

    async bulkGet(keys) {
        return keys.map((key) => {
            const row = this.rows.find((item) => item[this.primaryKey] === key);
            return row && clone(row);
        });
    }

    async put(row) {
        const key = row[this.primaryKey];
        const index = this.rows.findIndex((current) => current[this.primaryKey] === key);
        if (index >= 0) this.rows[index] = clone(row);
        else this.rows.push(clone(row));
        return key;
    }

    async bulkPut(rows) {
        if (this.database.failBulkPutTable === this.name) {
            throw new Error('Synthetic write failure');
        }
        for (const row of rows) await this.put(row);
    }

    async clear() {
        this.rows = [];
    }

    async toArray() {
        return clone(this.rows);
    }

    where(field) {
        return {
            equals: (value) => ({
                toArray: async () => clone(this.rows.filter((row) => row[field] === value)),
                delete: async () => {
                    this.rows = this.rows.filter((row) => row[field] !== value);
                }
            })
        };
    }
}

class MockDatabase {
    constructor(seed = {}) {
        this.verno = 9;
        this.failBulkPutTable = null;
        this.transactionCompleted = false;
        this.tablesByName = new Map();
        Object.entries(seed).forEach(([name, rows]) => {
            this.tablesByName.set(name, new MockTable(this, name, rows));
        });
        this.doctors = this.table('doctors');
    }

    table(name) {
        if (!this.tablesByName.has(name)) {
            this.tablesByName.set(name, new MockTable(this, name));
        }
        return this.tablesByName.get(name);
    }

    snapshot() {
        return Object.fromEntries(
            [...this.tablesByName.entries()].map(([name, table]) => [name, clone(table.rows)])
        );
    }

    async transaction(_mode, _tables, callback) {
        const before = this.snapshot();
        this.transactionCompleted = false;
        try {
            const result = await callback();
            this.transactionCompleted = true;
            return result;
        } catch (error) {
            Object.entries(before).forEach(([name, rows]) => {
                this.table(name).rows = clone(rows);
            });
            throw error;
        }
    }
}

const makeApplicationTables = (doctorId, suffix = 'a') => ({
    patients: [{ id: `patient-${suffix}`, doctorId, patientNumber: 1, name: `Synthetic Patient ${suffix.toUpperCase()}` }],
    prescriptions: [{ id: `prescription-${suffix}`, doctorId, data: { patientId: `patient-${suffix}` } }],
    drafts: [{ key: `current:${doctorId}`, doctorId, data: { patient: { patientId: `patient-${suffix}` } } }],
    medicines: [{ id: `medicine-${suffix}`, name: `Synthetic Medicine ${suffix.toUpperCase()}`, nameKey: `synthetic medicine ${suffix}` }],
    findings: [{ id: `finding-${suffix}`, name: `Synthetic Finding ${suffix.toUpperCase()}`, nameKey: `synthetic finding ${suffix}` }],
    investigations: [{ id: `investigation-${suffix}`, name: `Synthetic Investigation ${suffix.toUpperCase()}`, nameKey: `synthetic investigation ${suffix}` }],
    diagnoses: [{ id: `diagnosis-${suffix}`, name: `Synthetic Diagnosis ${suffix.toUpperCase()}`, nameKey: `synthetic diagnosis ${suffix}` }],
    meta: [{ key: 'diagnosis_seed_version', value: 1 }]
});

const makeDatabaseSeed = (doctorId, suffix = 'current') => ({
    doctors: [{
        id: doctorId,
        username: 'synthetic-doctor',
        passwordHash: 'synthetic-hash-not-a-real-secret',
        doctorNameEn: `Synthetic Doctor ${suffix}`,
        createdAt: '2026-01-01T00:00:00.000Z'
    }],
    ...makeApplicationTables(doctorId, suffix),
    session: [{ key: 'current', doctorId }],
    licenses: [{ id: `license-${suffix}`, doctorId, status: 'synthetic' }],
    trialUsage: [{ id: `trial-${suffix}`, doctorId, remainingPrints: 5 }],
    printJobs: [{ id: `job-${suffix}`, doctorId, status: 'synthetic' }]
});

const asFile = (payload) => ({ text: async () => typeof payload === 'string' ? payload : JSON.stringify(payload) });
const makePlainPayload = (sourceDoctorId, suffix = 'a') => ({
    format: BACKUP_FORMAT,
    version: BACKUP_CONTAINER_VERSION,
    createdAt: '2026-01-02T03:04:00.000Z',
    appVersion: 'synthetic-test',
    schemaVersion: 9,
    scope: { type: 'doctor', sourceDoctorId },
    doctorProfile: { doctorNameEn: `Synthetic Restored Doctor ${suffix.toUpperCase()}` },
    appSettings: { printSettings: {} },
    data: makeApplicationTables(sourceDoctorId, suffix)
});

const makeLegacyPayload = (sourceDoctorId, suffix = 'legacy') => ({
    metadata: {
        appVersion: 'synthetic-legacy-test',
        exportDate: '2026-01-02T03:04:00.000Z',
        schemaVersion: 9
    },
    appSettings: { printSettings: {} },
    tables: {
        doctors: [{ id: sourceDoctorId, username: 'synthetic-doctor', passwordHash: 'legacy-synthetic-hash', doctorNameEn: 'Synthetic Legacy Doctor' }],
        session: [{ key: 'current', doctorId: sourceDoctorId }],
        trialUsage: [{ id: 'legacy-trial', doctorId: sourceDoctorId }],
        licenses: [{ id: 'legacy-license', doctorId: sourceDoctorId }],
        printJobs: [{ id: 'legacy-job', doctorId: sourceDoctorId }],
        ...makeApplicationTables(sourceDoctorId, suffix)
    }
});

const makeHistoricalLegacyPayload = (sourceDoctorId, schemaVersion) => {
    const payload = makeLegacyPayload(sourceDoctorId, `schema-${schemaVersion}`);
    payload.metadata.schemaVersion = schemaVersion;
    payload.metadata.appVersion = `synthetic-v${schemaVersion}-backup`;
    payload.appSettings.printSettings = {
        doctorya_instruction_lang: 'en',
        [`doctorya.print.preprinted.v1:${sourceDoctorId}`]: JSON.stringify({ syntheticSchema: schemaVersion })
    };
    Object.entries(HISTORICAL_TABLE_START).forEach(([tableName, introducedAt]) => {
        if (schemaVersion < introducedAt) delete payload.tables[tableName];
    });
    return payload;
};

const results = [];
const check = async (name, callback) => {
    await callback();
    results.push(name);
};

await check('new plain export excludes security state and encryption envelope', async () => {
    const sourceId = 'doctor-source';
    const database = new MockDatabase(makeDatabaseSeed(sourceId, 'export'));
    const storage = { getItem: () => null };
    const payload = await buildBackupPayload(sourceId, database, storage);
    const serialized = JSON.stringify(payload);
    assert.equal(payload.format, BACKUP_FORMAT);
    assert.equal(payload.version, BACKUP_CONTAINER_VERSION);
    assert.equal(payload.appVersion, APP_VERSION);
    assert.deepEqual(Object.keys(payload.data).sort(), ['diagnoses', 'drafts', 'findings', 'investigations', 'medicines', 'meta', 'patients', 'prescriptions']);
    assert.equal(serialized.includes('passwordHash'), false);
    assert.equal(serialized.includes('ciphertext'), false);
    assert.equal(serialized.includes('PBKDF2'), false);
    assert.equal(serialized.includes('licenses'), false);
    assert.equal(serialized.includes('session'), false);
    assert.equal(serialized.includes('trialUsage'), false);
    assert.equal(serialized.includes('printJobs'), false);
});

await check('plain backup decodes, validates, remaps ownership, and restores as replacement', async () => {
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    const securityBefore = clone({
        session: database.table('session').rows,
        licenses: database.table('licenses').rows,
        trialUsage: database.table('trialUsage').rows,
        printJobs: database.table('printJobs').rows
    });
    const decoded = await decodeBackupFile(asFile(makePlainPayload('doctor-source', 'a')));
    const normalized = await normalizeBackupForRestore(decoded, targetId, database);
    await restoreValidatedBackupAtomically(normalized, database);
    assert.equal(database.transactionCompleted, true);
    assert.deepEqual(database.table('patients').rows.map((row) => row.id), ['patient-a']);
    assert.equal(database.table('patients').rows[0].doctorId, targetId);
    assert.deepEqual(database.table('prescriptions').rows.map((row) => row.id), ['prescription-a']);
    assert.deepEqual(database.table('session').rows, securityBefore.session);
    assert.deepEqual(database.table('licenses').rows, securityBefore.licenses);
    assert.deepEqual(database.table('trialUsage').rows, securityBefore.trialUsage);
    assert.deepEqual(database.table('printJobs').rows, securityBefore.printJobs);
    assert.equal(database.doctors.rows[0].passwordHash, 'synthetic-hash-not-a-real-secret');
});

await check('restore A then B replaces rather than merges', async () => {
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    for (const suffix of ['a', 'b']) {
        const decoded = await decodeBackupFile(asFile(makePlainPayload('doctor-source', suffix)));
        const normalized = await normalizeBackupForRestore(decoded, targetId, database);
        await restoreValidatedBackupAtomically(normalized, database);
    }
    assert.deepEqual(database.table('patients').rows.map((row) => row.id), ['patient-b']);
    assert.deepEqual(database.table('prescriptions').rows.map((row) => row.id), ['prescription-b']);
    assert.deepEqual(database.table('medicines').rows.map((row) => row.id), ['medicine-b']);
});

await check('restore preserves the active draft and multiple waiting visits under the destination account', async () => {
    const payload = makePlainPayload('doctor-source', 'waiting');
    const database = new MockDatabase(makeDatabaseSeed('doctor-target', 'before'));
    for (const visit of ['first', 'second']) {
        payload.data.drafts.push({
            key: 'waiting:doctor-source:' + visit, doctorId: 'doctor-source',
            updatedAt: '2026-01-01T09:00:00Z', data: { notes: visit }
        });
    }
    const normalized = await normalizeBackupForRestore({ kind: 'plain', payload }, 'doctor-target', database);
    await restoreValidatedBackupAtomically(normalized, database);
    const rows = database.table('drafts').rows.filter(row => row.doctorId === 'doctor-target');
    assert.deepEqual(rows.map(row => row.key).sort(), ['current:doctor-target', 'waiting:doctor-target:first', 'waiting:doctor-target:second']);
    assert.equal(rows.find(row => row.key.endsWith(':second')).data.notes, 'second');
});

await check('restoring a backup while its original account still holds its records preserves both accounts', async () => {
    const sourceDoctor = 'doctor-source';
    const targetDoctor = 'doctor-target';
    const source = makeDatabaseSeed(sourceDoctor, 'source');
    const target = makeDatabaseSeed(targetDoctor, 'target');
    const database = new MockDatabase({
        ...target,
        doctors: [...target.doctors, ...source.doctors],
        patients: [...target.patients, ...source.patients],
        prescriptions: [...target.prescriptions, ...source.prescriptions],
        drafts: [...target.drafts, ...source.drafts]
    });
    const backup = await buildBackupPayload(sourceDoctor, database, { getItem: () => null });
    const normalized = await normalizeBackupForRestore({ kind: 'plain', payload: backup }, targetDoctor, database);
    const before = database.snapshot();
    await assert.rejects(restoreValidatedBackupAtomically(normalized, database), { code: 'RESTORE_WRITE_FAILED' });
    assert.deepEqual(database.snapshot(), before);
});

await check('forced write failure rolls back all destructive changes', async () => {
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    const before = database.snapshot();
    const decoded = await decodeBackupFile(asFile(makePlainPayload('doctor-source', 'failure')));
    const normalized = await normalizeBackupForRestore(decoded, targetId, database);
    database.failBulkPutTable = 'prescriptions';
    await assert.rejects(() => restoreValidatedBackupAtomically(normalized, database), { code: 'RESTORE_WRITE_FAILED' });
    assert.deepEqual(database.snapshot(), before);
});

await check('malformed and truncated JSON fail before mutation', async () => {
    await assert.rejects(() => decodeBackupFile(asFile('{invalid')), { code: 'INVALID_BACKUP' });
    await assert.rejects(() => decodeBackupFile(asFile('{"format":"doctorya-rx-backup"')), { code: 'INVALID_BACKUP' });
});

await check('missing table and malformed diagnoses fail before mutation', async () => {
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    const before = database.snapshot();
    const missing = makePlainPayload('doctor-source', 'missing');
    delete missing.data.patients;
    await assert.rejects(
        () => normalizeBackupForRestore({ kind: 'plain', payload: missing }, targetId, database),
        { code: 'INVALID_BACKUP' }
    );
    const malformed = makePlainPayload('doctor-source', 'malformed');
    malformed.data.diagnoses = [{ id: 'bad-diagnosis', name: 'Synthetic malformed diagnosis' }];
    await assert.rejects(
        () => normalizeBackupForRestore({ kind: 'plain', payload: malformed }, targetId, database),
        { code: 'INVALID_BACKUP' }
    );
    assert.deepEqual(database.snapshot(), before);
});

await check('future schema rejects and pre-v9 missing diagnoses remains compatible', async () => {
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    const future = makePlainPayload('doctor-source', 'future');
    future.schemaVersion = 10;
    await assert.rejects(
        () => normalizeBackupForRestore({ kind: 'plain', payload: future }, targetId, database),
        { code: 'UNSUPPORTED_BACKUP_VERSION' }
    );
    const preV9 = makePlainPayload('doctor-source', 'old');
    preV9.schemaVersion = 8;
    delete preV9.data.diagnoses;
    const normalized = await normalizeBackupForRestore({ kind: 'plain', payload: preV9 }, targetId, database);
    assert.deepEqual(normalized.tables.diagnoses, []);
});

await check('mixed doctor ownership and duplicate patient numbers reject', async () => {
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    const mixed = makePlainPayload('doctor-source', 'mixed');
    mixed.data.prescriptions[0].doctorId = 'another-doctor';
    await assert.rejects(
        () => normalizeBackupForRestore({ kind: 'plain', payload: mixed }, targetId, database),
        { code: 'INVALID_BACKUP' }
    );
    const duplicate = makePlainPayload('doctor-source', 'duplicate');
    duplicate.data.patients.push({ id: 'patient-duplicate-2', doctorId: 'doctor-source', patientNumber: 1, name: 'Synthetic Duplicate Number' });
    await assert.rejects(
        () => normalizeBackupForRestore({ kind: 'plain', payload: duplicate }, targetId, database),
        { code: 'INVALID_BACKUP' }
    );

    const multipleDrafts = makePlainPayload('doctor-source', 'drafts');
    multipleDrafts.data.drafts.push({
        key: 'legacy-extra-draft',
        doctorId: 'doctor-source',
        data: { patient: { patientId: 'patient-drafts' } }
    });
    await assert.rejects(
        () => normalizeBackupForRestore({ kind: 'plain', payload: multipleDrafts }, targetId, database),
        { code: 'INVALID_BACKUP' }
    );
});

await check('legacy encrypted backup detects, decrypts, and preserves wrong-password safety', async () => {
    const sourceId = 'doctor-source';
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    const before = database.snapshot();
    const encrypted = { version: 1, ...(await encryptJson(makeLegacyPayload(sourceId), 'synthetic-backup-password')) };
    assert.equal((await decodeBackupFile(asFile(encrypted), 'synthetic-backup-password')).kind, 'legacyEncrypted');
    await assert.rejects(() => decodeBackupFile(asFile(encrypted), 'wrong-synthetic-password'), { code: 'LEGACY_DECRYPT_FAILED' });
    await assert.rejects(() => decodeBackupFile(asFile(encrypted)), { code: 'LEGACY_PASSWORD_REQUIRED' });
    assert.deepEqual(database.snapshot(), before);
    const decoded = await decodeBackupFile(asFile(encrypted), 'synthetic-backup-password');
    const normalized = await normalizeBackupForRestore(decoded, targetId, database);
    await restoreValidatedBackupAtomically(normalized, database);
    assert.deepEqual(database.table('patients').rows.map((row) => row.id), ['patient-legacy']);
    assert.deepEqual(database.table('licenses').rows, before.licenses);
});

await check('legacy pre-v9 backup without diagnoses remains compatible', async () => {
    const sourceId = 'doctor-source';
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'before'));
    const legacy = makeLegacyPayload(sourceId, 'legacy-old');
    legacy.metadata.schemaVersion = 8;
    delete legacy.tables.diagnoses;
    const encrypted = { version: 1, ...(await encryptJson(legacy, 'synthetic-old-backup-password')) };
    const decoded = await decodeBackupFile(asFile(encrypted), 'synthetic-old-backup-password');
    const normalized = await normalizeBackupForRestore(decoded, targetId, database);
    assert.deepEqual(normalized.tables.diagnoses, []);
});

await check('legacy encrypted backups from schemas 1 through 8 remain import-compatible', async () => {
    const sourceId = 'doctor-source';
    const targetId = 'doctor-target';
    for (let schemaVersion = 1; schemaVersion <= 8; schemaVersion += 1) {
        const database = new MockDatabase(makeDatabaseSeed(targetId, `historical-target-${schemaVersion}`));
        const securityBefore = clone({
            session: database.table('session').rows,
            licenses: database.table('licenses').rows,
            trialUsage: database.table('trialUsage').rows,
            printJobs: database.table('printJobs').rows
        });
        const payload = makeHistoricalLegacyPayload(sourceId, schemaVersion);
        const encrypted = { version: 1, ...(await encryptJson(payload, `synthetic-schema-${schemaVersion}-password`)) };
        const decoded = await decodeBackupFile(asFile(encrypted), `synthetic-schema-${schemaVersion}-password`);
        const normalized = await normalizeBackupForRestore(decoded, targetId, database);
        assert.equal(normalized.sourceKind, 'legacyEncrypted');
        assert.equal(normalized.targetDoctorId, targetId);
        assert.equal(normalized.tables.drafts.length, schemaVersion >= 2 ? 1 : 0);
        assert.equal(normalized.tables.prescriptions.length, schemaVersion >= 3 ? 1 : 0);
        assert.equal(normalized.tables.medicines.length, schemaVersion >= 4 ? 1 : 0);
        assert.equal(normalized.tables.patients.length, schemaVersion >= 6 ? 1 : 0);
        assert.equal(normalized.tables.meta.length, schemaVersion >= 7 ? 1 : 0);
        assert.equal(normalized.tables.diagnoses.length, 0);
        assert.equal(normalized.printSettings.doctorya_instruction_lang, 'en');
        assert.equal(
            normalized.printSettings[`doctorya.print.preprinted.v1:${targetId}`],
            JSON.stringify({ syntheticSchema: schemaVersion })
        );
        await restoreValidatedBackupAtomically(normalized, database);
        assert.equal(database.transactionCompleted, true);
        assert.equal(database.table('drafts').rows.length, schemaVersion >= 2 ? 1 : 0);
        assert.equal(database.table('prescriptions').rows.length, schemaVersion >= 3 ? 1 : 0);
        assert.equal(database.table('patients').rows.length, schemaVersion >= 6 ? 1 : 0);
        assert.deepEqual(database.table('session').rows, securityBefore.session);
        assert.deepEqual(database.table('licenses').rows, securityBefore.licenses);
        assert.deepEqual(database.table('trialUsage').rows, securityBefore.trialUsage);
        assert.deepEqual(database.table('printJobs').rows, securityBefore.printJobs);
    }
});

await check('tampered encrypted payload and future container reject before mutation', async () => {
    const sourceId = 'doctor-source';
    const targetId = 'doctor-target';
    const database = new MockDatabase(makeDatabaseSeed(targetId, 'tamper-target'));
    const before = database.snapshot();
    const encrypted = { version: 1, ...(await encryptJson(makeHistoricalLegacyPayload(sourceId, 8), 'synthetic-tamper-password')) };
    const firstCharacter = encrypted.ciphertext[0];
    encrypted.ciphertext = `${firstCharacter === 'A' ? 'B' : 'A'}${encrypted.ciphertext.slice(1)}`;
    await assert.rejects(
        () => decodeBackupFile(asFile(encrypted), 'synthetic-tamper-password'),
        { code: 'LEGACY_DECRYPT_FAILED' }
    );
    await assert.rejects(
        () => decodeBackupFile(asFile({ format: BACKUP_FORMAT, version: BACKUP_CONTAINER_VERSION + 1 })),
        { code: 'UNSUPPORTED_BACKUP_VERSION' }
    );
    assert.deepEqual(database.snapshot(), before);
});

await check('repeated and larger plain backup generation remains structurally valid', async () => {
    const sourceId = 'doctor-source';
    const seed = makeDatabaseSeed(sourceId, 'large');
    seed.medicines = Array.from({ length: 1500 }, (_, index) => ({
        id: `synthetic-medicine-${index}`,
        name: `Synthetic Medicine ${index}`,
        nameKey: `synthetic medicine ${index}`
    }));
    const database = new MockDatabase(seed);
    const storage = { getItem: () => null };
    const first = await buildBackupPayload(sourceId, database, storage);
    const second = await buildBackupPayload(sourceId, database, storage);
    assert.equal(first.data.medicines.length, 1500);
    assert.equal(second.data.medicines.length, 1500);
    assert.equal(JSON.stringify(first).includes('ciphertext'), false);
    assert.equal(JSON.stringify(second).includes('ciphertext'), false);
});

await check('save picker, cancel, denied fallback, and download fallback behave correctly', async () => {
    const blob = new Blob(['synthetic backup'], { type: 'application/json' });
    const writes = [];
    const pickerRuntime = {
        showSaveFilePicker: async () => ({
            createWritable: async () => ({
                write: async (value) => writes.push(value),
                close: async () => undefined
            })
        })
    };
    const picked = await saveBackupFile(blob, 'synthetic.json', pickerRuntime);
    assert.equal(picked.method, 'picker');
    assert.equal(writes.length, 1);

    const cancelRuntime = {
        showSaveFilePicker: async () => {
            const error = new Error('Synthetic cancel');
            error.name = 'AbortError';
            throw error;
        }
    };
    assert.equal((await saveBackupFile(blob, 'synthetic.json', cancelRuntime)).cancelled, true);

    const makeDownloadRuntime = (withDeniedPicker = false) => {
        const state = { clicks: 0 };
        const runtime = {
            URL: { createObjectURL: () => 'blob:synthetic', revokeObjectURL: () => undefined },
            document: { createElement: () => ({ click: () => { state.clicks += 1; } }) },
            setTimeout: (callback) => callback()
        };
        if (withDeniedPicker) {
            runtime.showSaveFilePicker = async () => {
                const error = new Error('Synthetic denial');
                error.name = 'NotAllowedError';
                throw error;
            };
        }
        return { runtime, state };
    };
    for (const withDeniedPicker of [false, true]) {
        const { runtime, state } = makeDownloadRuntime(withDeniedPicker);
        const result = await saveBackupFile(blob, 'synthetic.json', runtime);
        assert.equal(result.method, 'download');
        assert.equal(state.clicks, 1);
    }
});

await check('filename is predictable and contains no identity data', async () => {
    assert.equal(getBackupFilename(new Date(2026, 0, 2, 3, 4)), 'doctorya-rx-backup-2026-01-02-0304.json');
});

process.stdout.write(`Backup safety verification passed: ${results.length} synthetic scenarios.\n`);
