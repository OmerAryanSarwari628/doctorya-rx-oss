import { normalizeText } from '../utils/normalizeText.js';

export const STARTER_SEED_DEFINITIONS = Object.freeze([
    Object.freeze({ tableName: 'medicines', dataKey: 'medicines', versionKey: 'medicine_starter_seed_version', version: 1 }),
    Object.freeze({ tableName: 'findings', dataKey: 'findings', versionKey: 'finding_starter_seed_version', version: 1 }),
    Object.freeze({ tableName: 'diagnoses', dataKey: 'diagnoses', versionKey: 'diagnosis_starter_seed_version', version: 2 })
]);

export const buildMissingStarterRecords = (
    starterNames,
    existingRecords,
    { createId, createdAt }
) => {
    const existingNameKeys = new Set(
        (existingRecords || []).map((record) => record?.nameKey || normalizeText(record?.name || ''))
    );
    const missingRecords = [];

    for (const value of starterNames || []) {
        const name = String(value || '').trim();
        const nameKey = normalizeText(name);
        if (!name || !nameKey || existingNameKeys.has(nameKey)) continue;
        existingNameKeys.add(nameKey);
        missingRecords.push({ id: createId(), name, nameKey, createdAt });
    }

    return missingRecords;
};
