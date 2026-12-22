import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

globalThis.crypto ||= webcrypto;
globalThis.btoa ||= (value) => Buffer.from(value, 'binary').toString('base64');
globalThis.atob ||= (value) => Buffer.from(value, 'base64').toString('binary');
await import('fake-indexeddb/auto');
const { default: Dexie } = await import('dexie');

const storageValues = new Map();
globalThis.localStorage = {
    getItem: (key) => storageValues.has(key) ? storageValues.get(key) : null,
    setItem: (key, value) => storageValues.set(String(key), String(value)),
    removeItem: (key) => storageValues.delete(String(key)),
    clear: () => storageValues.clear()
};
globalThis.sessionStorage = globalThis.localStorage;
globalThis.CustomEvent ||= class CustomEvent extends Event {
    constructor(type, options = {}) {
        super(type);
        this.detail = options.detail;
    }
};
globalThis.window = { dispatchEvent: () => true };

const DATABASE_NAME = 'doctorya-rx-db';
const FAILURE_DATABASE_NAME = 'doctorya-rx-synthetic-failed-upgrade';
const CURRENT_SCHEMA = 9;
const SCHEMAS = {
    1: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt' },
    2: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt' },
    3: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt', prescriptions: 'id, doctorId, createdAt' },
    4: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt', prescriptions: 'id, doctorId, createdAt', medicines: 'id, &nameKey, name', findings: 'id, &nameKey, name', investigations: 'id, &nameKey, name' },
    5: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt', prescriptions: 'id, doctorId, createdAt', medicines: 'id, &nameKey, name', findings: 'id, &nameKey, name', investigations: 'id, &nameKey, name', trialUsage: 'id, doctorId, updatedAt', licenses: 'id, doctorId, status, updatedAt', printJobs: 'id, doctorId, jobId, status, updatedAt' },
    6: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt', prescriptions: 'id, doctorId, createdAt', medicines: 'id, &nameKey, name', findings: 'id, &nameKey, name', investigations: 'id, &nameKey, name', trialUsage: 'id, doctorId, updatedAt', licenses: 'id, doctorId, status, updatedAt', printJobs: 'id, doctorId, jobId, status, updatedAt', patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt' },
    7: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt', prescriptions: 'id, doctorId, createdAt', medicines: 'id, &nameKey, name', findings: 'id, &nameKey, name', investigations: 'id, &nameKey, name', trialUsage: 'id, doctorId, updatedAt', licenses: 'id, doctorId, status, updatedAt', printJobs: 'id, doctorId, jobId, status, updatedAt', patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt', meta: 'key, value' },
    8: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt', prescriptions: 'id, doctorId, createdAt', medicines: 'id, &nameKey, name, createdAt', findings: 'id, &nameKey, name', investigations: 'id, &nameKey, name', trialUsage: 'id, doctorId, updatedAt', licenses: 'id, doctorId, status, updatedAt', printJobs: 'id, doctorId, jobId, status, updatedAt', patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt', meta: 'key, value' },
    9: { doctors: 'id, &username, createdAt, updatedAt', session: 'key, doctorId, createdAt', drafts: 'key, doctorId, updatedAt', prescriptions: 'id, doctorId, createdAt', medicines: 'id, &nameKey, name, createdAt', findings: 'id, &nameKey, name', investigations: 'id, &nameKey, name', diagnoses: 'id, &nameKey, name', trialUsage: 'id, doctorId, updatedAt', licenses: 'id, doctorId, status, updatedAt', printJobs: 'id, doctorId, jobId, status, updatedAt', patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt', meta: 'key, value' }
};
const TABLE_START = { doctors: 1, session: 1, drafts: 2, prescriptions: 3, medicines: 4, findings: 4, investigations: 4, trialUsage: 5, licenses: 5, printJobs: 5, patients: 6, meta: 7 };
const clone = (value) => JSON.parse(JSON.stringify(value));
const legacyPassword = 'synth';
const legacyPasswordHash = createHash('sha256').update(legacyPassword).digest('hex');

const makeRows = (sourceSchema) => {
    const suffix = `v${sourceSchema}`;
    const doctorId = `synthetic-doctor-${suffix}`;
    return {
        doctors: [{ id: doctorId, username: `synthetic-${suffix}`, passwordHash: legacyPasswordHash, doctorNameEn: `Synthetic Doctor ${suffix}`, createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z' }],
        session: [{ key: 'current', doctorId, createdAt: '2025-01-02T00:00:00.000Z' }],
        drafts: [{ key: `current:${doctorId}`, doctorId, data: { patient: { name: `Synthetic Draft Patient ${suffix}` } }, updatedAt: '2025-01-03T00:00:00.000Z' }],
        prescriptions: [{ id: `synthetic-prescription-${suffix}`, doctorId, data: { patient: { name: `Synthetic History Patient ${suffix}` }, medicines: [{ name: `Synthetic Prescribed Medicine ${suffix}` }] }, createdAt: '2025-01-04T00:00:00.000Z' }],
        medicines: [{ id: `synthetic-medicine-${suffix}`, name: `Synthetic Custom Medicine ${suffix}`, nameKey: `synthetic custom medicine ${suffix}`, createdAt: '2025-01-05T00:00:00.000Z' }],
        findings: [{ id: `synthetic-finding-${suffix}`, name: `Synthetic Finding ${suffix}`, nameKey: `synthetic finding ${suffix}` }],
        investigations: [{ id: `synthetic-investigation-${suffix}`, name: `Synthetic Investigation ${suffix}`, nameKey: `synthetic investigation ${suffix}` }],
        trialUsage: [{ id: `trial:${doctorId}`, doctorId, remainingPrints: 4, createdAt: '2025-01-06T00:00:00.000Z', updatedAt: '2025-01-06T00:00:00.000Z' }],
        licenses: [{ id: `synthetic-license-${suffix}`, doctorId, status: 'ACTIVE', updatedAt: '2025-01-07T00:00:00.000Z' }],
        printJobs: [{ id: `synthetic-print-job-${suffix}`, doctorId, jobId: `synthetic-job-${suffix}`, status: 'COMPLETED', updatedAt: '2025-01-08T00:00:00.000Z' }],
        patients: [{ id: `synthetic-patient-${suffix}`, doctorId, patientNumber: 7, name: `Synthetic Patient ${suffix}`, createdAt: '2025-01-09T00:00:00.000Z', updatedAt: '2025-01-09T00:00:00.000Z' }],
        meta: [{ key: `synthetic-user-meta-${suffix}`, value: { retained: true } }]
    };
};

const createHistoricalDatabase = async (name, sourceSchema) => {
    await Dexie.delete(name);
    const historical = new Dexie(name);
    historical.version(sourceSchema).stores(SCHEMAS[sourceSchema]);
    await historical.open();
    const rows = makeRows(sourceSchema);
    for (const [tableName, introducedAt] of Object.entries(TABLE_START)) {
        if (sourceSchema >= introducedAt) await historical.table(tableName).bulkAdd(clone(rows[tableName]));
    }
    historical.close();
    return rows;
};

const vite = await createServer({
    root: new URL('..', import.meta.url).pathname,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false }
});
const [{ db }, { AuthService }, { StarterSeedService }, { normalizeText }] = await Promise.all([
    vite.ssrLoadModule('/src/db/dexie.js'),
    vite.ssrLoadModule('/src/services/AuthService.js'),
    vite.ssrLoadModule('/src/services/StarterSeedService.js'),
    vite.ssrLoadModule('/src/utils/normalizeText.js')
]);
const starterSeed = JSON.parse(await readFile(new URL('../src/seed/starterSeed.json', import.meta.url), 'utf8'));
const matrix = [];

try {
    for (let sourceSchema = 1; sourceSchema < CURRENT_SCHEMA; sourceSchema += 1) {
        db.close();
        const originalRows = await createHistoricalDatabase(DATABASE_NAME, sourceSchema);
        const doctor = originalRows.doctors[0];
        const printSettingsKey = `doctorya.print.preprinted.v1:${doctor.id}`;
        const printSettingsValue = JSON.stringify({ mode: 'preprinted', syntheticOffset: sourceSchema });
        localStorage.clear();
        localStorage.setItem(printSettingsKey, printSettingsValue);
        localStorage.setItem('doctorya_instruction_lang', 'en');

        await db.open();
        assert.equal(db.verno, CURRENT_SCHEMA);
        for (const [tableName, introducedAt] of Object.entries(TABLE_START)) {
            if (sourceSchema >= introducedAt) {
                assert.deepEqual(await db.table(tableName).toArray(), originalRows[tableName], `${tableName} changed during v${sourceSchema} upgrade`);
            }
        }
        if (sourceSchema < 5) {
            const initializedTrial = await db.trialUsage.get(`trial:${doctor.id}`);
            assert.equal(initializedTrial.remainingPrints, 10);
        } else {
            assert.deepEqual(await db.trialUsage.toArray(), originalRows.trialUsage);
            assert.deepEqual(await db.licenses.toArray(), originalRows.licenses);
            assert.deepEqual(await db.printJobs.toArray(), originalRows.printJobs);
        }
        assert.equal(localStorage.getItem(printSettingsKey), printSettingsValue);
        assert.equal(localStorage.getItem('doctorya_instruction_lang'), 'en');

        const loginResult = await AuthService.login(doctor.username, legacyPassword);
        assert.equal(loginResult.success, true, `v${sourceSchema} doctor account was not usable`);
        const migratedDoctor = await db.doctors.get(doctor.id);
        assert.match(migratedDoctor.passwordHash, /^pbkdf2-sha256\$600000\$/);
        assert.equal(migratedDoctor.doctorNameEn, doctor.doctorNameEn);

        if (sourceSchema === 8) {
            const medicineBeforeSeed = clone(await db.medicines.toArray());
            const findingsBeforeSeed = clone(await db.findings.toArray());
            const existingDiagnosisName = starterSeed.diagnoses[0];
            const existingDiagnosis = {
                id: 'synthetic-user-diagnosis',
                name: existingDiagnosisName,
                nameKey: normalizeText(existingDiagnosisName),
                createdAt: '2025-01-10T00:00:00.000Z',
                source: 'synthetic-user-record'
            };
            await db.diagnoses.add(existingDiagnosis);
            await StarterSeedService.init();
            assert.deepEqual(await db.diagnoses.get(existingDiagnosis.id), existingDiagnosis);
            assert.equal(await db.diagnoses.where('nameKey').equals(existingDiagnosis.nameKey).count(), 1);
            assert.deepEqual(await db.medicines.get(medicineBeforeSeed[0].id), medicineBeforeSeed[0]);
            assert.deepEqual(await db.findings.get(findingsBeforeSeed[0].id), findingsBeforeSeed[0]);
            assert.ok((await db.medicines.count()) > medicineBeforeSeed.length);
            assert.ok((await db.findings.count()) > findingsBeforeSeed.length);
            assert.deepEqual(await db.meta.get(originalRows.meta[0].key), originalRows.meta[0]);
        }

        matrix.push({ source: sourceSchema, target: CURRENT_SCHEMA, account: 'PASS', clinicalData: 'PASS', securityState: 'PASS', printSettings: 'PASS', seeds: sourceSchema === 8 ? 'PASS' : 'N/A' });
        db.close();
        await Dexie.delete(DATABASE_NAME);
    }

    const failureRows = await createHistoricalDatabase(FAILURE_DATABASE_NAME, 8);
    const failingUpgrade = new Dexie(FAILURE_DATABASE_NAME);
    failingUpgrade.version(8).stores(SCHEMAS[8]);
    failingUpgrade.version(9).stores(SCHEMAS[9]).upgrade(() => {
        throw new Error('Synthetic migration failure');
    });
    await assert.rejects(() => failingUpgrade.open(), /Synthetic migration failure/);
    failingUpgrade.close();

    const recovered = new Dexie(FAILURE_DATABASE_NAME);
    recovered.version(8).stores(SCHEMAS[8]);
    await recovered.open();
    assert.equal(recovered.verno, 8);
    assert.deepEqual(await recovered.doctors.toArray(), failureRows.doctors);
    assert.deepEqual(await recovered.prescriptions.toArray(), failureRows.prescriptions);
    assert.deepEqual(await recovered.patients.toArray(), failureRows.patients);
    assert.deepEqual(await recovered.drafts.toArray(), failureRows.drafts);
    recovered.close();
    await Dexie.delete(FAILURE_DATABASE_NAME);
} finally {
    db.close();
    await Dexie.delete(DATABASE_NAME);
    await Dexie.delete(FAILURE_DATABASE_NAME);
    await vite.close();
}

console.log('| Source schema | Target | Account/hash | Clinical data | License/trial/print | Print settings | Seed collision |');
console.log('|---:|---:|---|---|---|---|---|');
for (const row of matrix) {
    console.log(`| ${row.source} | ${row.target} | ${row.account} | ${row.clinicalData} | ${row.securityState} | ${row.printSettings} | ${row.seeds} |`);
}
console.log('Migration compatibility verification passed: schemas 1–8 upgrade to schema 9; simulated failure preserves recoverable source data.');
