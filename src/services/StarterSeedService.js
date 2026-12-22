import { db } from '../db/dexie';
import starterSeedData from '../seed/starterSeed.json';
import { uuid } from '../utils/authCrypto';
import { buildMissingStarterRecords, STARTER_SEED_DEFINITIONS } from '../seed/starterSeed';

// In-memory mutex to prevent concurrent runs in the same session (e.g. React StrictMode)
let initPromise = null;

export const StarterSeedService = {
    /**
     * Ensure every bundled starter dictionary is available on a fresh install or seed upgrade.
     * Existing and user-created rows are preserved by normalized nameKey.
     */
    async init() {
        // Prevent concurrent execution in memory
        if (initPromise) return initPromise;

        const currentInit = (async () => {
            try {
                const report = {};
                await db.transaction('rw', db.meta, db.medicines, db.findings, db.diagnoses, async () => {
                    const now = new Date().toISOString();
                    for (const definition of STARTER_SEED_DEFINITIONS) {
                        const versionRecord = await db.meta.get(definition.versionKey);
                        if (Number(versionRecord?.value) >= definition.version) {
                            report[definition.tableName] = { imported: 0, current: true };
                            continue;
                        }

                        const table = db[definition.tableName];
                        const existingRecords = await table.toArray();
                        const missingRecords = buildMissingStarterRecords(
                            starterSeedData[definition.dataKey],
                            existingRecords,
                            { createId: uuid, createdAt: now }
                        );

                        if (missingRecords.length > 0) await table.bulkAdd(missingRecords);
                        await db.meta.put({ key: definition.versionKey, value: definition.version });
                        report[definition.tableName] = { imported: missingRecords.length, current: false };
                    }
                });
                return report;
            } catch (error) {
                console.error('StarterSeedService: Initialization failed', error);
                throw error;
            }
        })();

        const sharedInit = currentInit.finally(() => {
            if (initPromise === sharedInit) initPromise = null;
        });
        initPromise = sharedInit;
        return initPromise;
    }
};
