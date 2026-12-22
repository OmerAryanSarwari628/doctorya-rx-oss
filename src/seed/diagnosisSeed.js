import { buildMissingStarterRecords } from './starterSeed.js';

export const DIAGNOSIS_SEED_VERSION_KEY = 'diagnosis_starter_seed_version';
export const DIAGNOSIS_SEED_VERSION = 2;

export const buildMissingDiagnosisRecords = (
    starterNames,
    existingRecords,
    { createId, createdAt }
) => buildMissingStarterRecords(starterNames, existingRecords, { createId, createdAt });
