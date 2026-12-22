import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

globalThis.crypto ||= webcrypto;
globalThis.btoa ||= (value) => Buffer.from(value, 'binary').toString('base64');
globalThis.atob ||= (value) => Buffer.from(value, 'base64').toString('binary');
await import('fake-indexeddb/auto');

const vite = await createServer({
    root: new URL('..', import.meta.url).pathname,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false }
});

const [{ db }, { StarterSeedService }, { STARTER_SEED_DEFINITIONS }, { normalizeText }] = await Promise.all([
    vite.ssrLoadModule('/src/db/dexie.js'),
    vite.ssrLoadModule('/src/services/StarterSeedService.js'),
    vite.ssrLoadModule('/src/seed/starterSeed.js'),
    vite.ssrLoadModule('/src/utils/normalizeText.js')
]);
const starterSeed = JSON.parse(await readFile(new URL('../src/seed/starterSeed.json', import.meta.url), 'utf8'));
const expectedSeedCount = (dataKey) => new Set(starterSeed[dataKey].map((name) => normalizeText(name))).size;
const clone = (value) => JSON.parse(JSON.stringify(value));

try {
    await db.delete();
    await db.open();

    const freshReport = await StarterSeedService.init();
    for (const definition of STARTER_SEED_DEFINITIONS) {
        const expectedCount = expectedSeedCount(definition.dataKey);
        assert.equal(await db[definition.tableName].count(), expectedCount, `${definition.tableName} missing on fresh install`);
        assert.equal(freshReport[definition.tableName].imported, expectedCount);
        assert.equal((await db.meta.get(definition.versionKey))?.value, definition.version);
    }

    const freshSnapshot = {};
    for (const definition of STARTER_SEED_DEFINITIONS) {
        freshSnapshot[definition.tableName] = clone(await db[definition.tableName].orderBy('id').toArray());
    }
    const repeatReport = await StarterSeedService.init();
    for (const definition of STARTER_SEED_DEFINITIONS) {
        assert.equal(repeatReport[definition.tableName].current, true);
        assert.deepEqual(await db[definition.tableName].orderBy('id').toArray(), freshSnapshot[definition.tableName]);
    }

    await db.delete();
    await db.open();
    const createdAt = '2026-01-01T00:00:00.000Z';
    const preservedRows = {};
    for (const definition of STARTER_SEED_DEFINITIONS) {
        const starterName = starterSeed[definition.dataKey][0];
        const collidingRecord = {
            id: `synthetic-preserved-${definition.tableName}`,
            name: starterName,
            nameKey: normalizeText(starterName),
            createdAt,
            source: 'synthetic-user-record'
        };
        const customRecord = {
            id: `synthetic-custom-${definition.tableName}`,
            name: `Synthetic Custom ${definition.tableName}`,
            nameKey: normalizeText(`Synthetic Custom ${definition.tableName}`),
            createdAt,
            source: 'synthetic-user-record'
        };
        preservedRows[definition.tableName] = { collidingRecord, customRecord };
        await db[definition.tableName].bulkAdd([collidingRecord, customRecord]);
    }

    await StarterSeedService.init();
    for (const definition of STARTER_SEED_DEFINITIONS) {
        const { collidingRecord, customRecord } = preservedRows[definition.tableName];
        assert.deepEqual(await db[definition.tableName].get(collidingRecord.id), collidingRecord);
        assert.deepEqual(await db[definition.tableName].get(customRecord.id), customRecord);
        assert.equal(await db[definition.tableName].where('nameKey').equals(collidingRecord.nameKey).count(), 1);
        assert.equal(await db[definition.tableName].count(), expectedSeedCount(definition.dataKey) + 1);
    }

    console.log(`Starter seed verification passed: ${starterSeed.medicines.length} medicines, ${starterSeed.findings.length} findings, and ${starterSeed.diagnoses.length} diagnoses available without overwriting synthetic user rows.`);
} finally {
    db.close();
    await db.delete();
    await vite.close();
}
