import { db } from '../db/dexie.js';
import { decryptJson } from '../utils/crypto.js';
import { buildPatientNumberPlan } from '../features/patients/utils/patientNumber.js';
import { APP_VERSION } from '../version.js';

export const BACKUP_FORMAT = 'doctorya-rx-backup';
export const BACKUP_CONTAINER_VERSION = 2;

const DOCTOR_SCOPED_TABLES = ['patients', 'prescriptions', 'drafts'];
const SHARED_APPLICATION_TABLES = ['medicines', 'findings', 'investigations', 'diagnoses', 'meta'];
const APPLICATION_TABLES = [...DOCTOR_SCOPED_TABLES, ...SHARED_APPLICATION_TABLES];
const LEGACY_TABLES = [
    'doctors',
    'session',
    'drafts',
    'prescriptions',
    'medicines',
    'findings',
    'investigations',
    'diagnoses',
    'trialUsage',
    'licenses',
    'printJobs',
    'patients',
    'meta'
];
const DICTIONARY_TABLES = ['medicines', 'findings', 'investigations', 'diagnoses'];
const TABLE_INTRODUCTION_SCHEMA = {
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
const DOCTOR_PROFILE_FIELDS = [
    'clinicNameEn',
    'clinicNameLocal',
    'doctorNameEn',
    'doctorNameLocal',
    'specialtyEn',
    'specialtyLocal',
    'additionalInfoEn',
    'additionalInfoLocal',
    'address',
    'phone',
    'whatsapp',
    'footerMessage',
    'clinicLogoDataUrl',
    'sponsorLogoDataUrl',
    'clinicName',
    'doctorName',
    'specialty',
    'contactNumber'
];
const PREPRINTED_PRINT_SETTINGS_KEY = 'doctorya.print.preprinted.v1';
const INSTRUCTION_LANGUAGE_KEY = 'doctorya_instruction_lang';

const createBackupError = (code, message, cause) => {
    const error = new Error(message);
    error.code = code;
    if (cause) error.cause = cause;
    return error;
};

const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;
const isValidIsoDate = (value) => typeof value === 'string' && !Number.isNaN(Date.parse(value));

const assertValidSchemaVersion = (value, maxSchemaVersion = db.verno) => {
    const schemaVersion = Number(value);
    if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
        throw createBackupError('INVALID_BACKUP', 'Invalid backup schema version');
    }
    if (schemaVersion > maxSchemaVersion) {
        throw createBackupError('UNSUPPORTED_BACKUP_VERSION', 'Unsupported future backup schema');
    }
    return schemaVersion;
};

const assertUniqueKey = (rows, tableName, keyName) => {
    const keys = new Set();
    rows.forEach((row) => {
        const key = row?.[keyName];
        if (!isNonEmptyString(key) || keys.has(key)) {
            throw createBackupError('INVALID_BACKUP', `Invalid or duplicate ${tableName}.${keyName}`);
        }
        keys.add(key);
    });
};

const validateRecordRows = (tableName, rows) => {
    if (!Array.isArray(rows) || rows.some((row) => !isPlainObject(row))) {
        throw createBackupError('INVALID_BACKUP', `Invalid table data: ${tableName}`);
    }

    if (tableName === 'meta' || tableName === 'drafts') {
        assertUniqueKey(rows, tableName, 'key');
    } else {
        assertUniqueKey(rows, tableName, 'id');
    }

    if (DICTIONARY_TABLES.includes(tableName)) {
        const nameKeys = new Set();
        rows.forEach((row) => {
            if (!isNonEmptyString(row.name) || !isNonEmptyString(row.nameKey) || nameKeys.has(row.nameKey)) {
                throw createBackupError('INVALID_BACKUP', `Malformed ${tableName} record`);
            }
            nameKeys.add(row.nameKey);
        });
    }

    if (tableName === 'patients') {
        rows.forEach((row) => {
            if (!isNonEmptyString(row.doctorId) || !isNonEmptyString(row.name)) {
                throw createBackupError('INVALID_BACKUP', 'Malformed patient record');
            }
        });
    }

    if (tableName === 'prescriptions') {
        rows.forEach((row) => {
            if (!isNonEmptyString(row.doctorId) || !isPlainObject(row.data)) {
                throw createBackupError('INVALID_BACKUP', 'Malformed prescription record');
            }
        });
    }

    if (tableName === 'drafts') {
        rows.forEach((row) => {
            if (!isNonEmptyString(row.doctorId) || !isPlainObject(row.data)) {
                throw createBackupError('INVALID_BACKUP', 'Malformed draft record');
            }
        });
    }
};

const validateApplicationTables = (tables, schemaVersion) => {
    if (!isPlainObject(tables)) {
        throw createBackupError('INVALID_BACKUP', 'Invalid backup data');
    }
    const names = Object.keys(tables);
    names.forEach((name) => {
        if (!APPLICATION_TABLES.includes(name)) {
            throw createBackupError('INVALID_BACKUP', `Unknown table: ${name}`);
        }
    });
    APPLICATION_TABLES.forEach((name) => {
        if (!(name in tables)) {
            if (schemaVersion < TABLE_INTRODUCTION_SCHEMA[name]) return;
            throw createBackupError('INVALID_BACKUP', `Missing table: ${name}`);
        }
        validateRecordRows(name, tables[name]);
    });
};

const validateLegacyTables = (tables, schemaVersion) => {
    if (!isPlainObject(tables)) {
        throw createBackupError('INVALID_BACKUP', 'Invalid legacy backup tables');
    }
    const names = Object.keys(tables);
    names.forEach((name) => {
        if (!LEGACY_TABLES.includes(name)) {
            throw createBackupError('INVALID_BACKUP', `Unknown table: ${name}`);
        }
    });
    LEGACY_TABLES.forEach((name) => {
        if (!(name in tables)) {
            if (schemaVersion < TABLE_INTRODUCTION_SCHEMA[name]) return;
            throw createBackupError('INVALID_BACKUP', `Missing table: ${name}`);
        }
        if (!Array.isArray(tables[name])) {
            throw createBackupError('INVALID_BACKUP', `Invalid table data: ${name}`);
        }
    });
};

const sanitizeDoctorProfile = (record) => {
    const profile = {};
    DOCTOR_PROFILE_FIELDS.forEach((field) => {
        if (typeof record?.[field] === 'string') profile[field] = record[field];
    });
    return profile;
};

const normalizePatientNumbers = (rows) => {
    const patients = rows.map((row) => ({ ...row }));
    const plan = buildPatientNumberPlan(patients);
    if (plan.duplicatePatientNumbers.length > 0) {
        throw createBackupError('INVALID_BACKUP', 'Duplicate patient numbers in backup');
    }
    let nextNumber = plan.nextNumber;
    plan.missingPatients.forEach((patient) => {
        patient.patientNumber = nextNumber;
        nextNumber += 1;
    });
    return patients;
};

const readPrintSettingsSnapshot = (doctorId, storage = localStorage) => {
    const doctorKey = `${PREPRINTED_PRINT_SETTINGS_KEY}:${doctorId}`;
    return {
        [INSTRUCTION_LANGUAGE_KEY]: storage.getItem(INSTRUCTION_LANGUAGE_KEY),
        [PREPRINTED_PRINT_SETTINGS_KEY]: storage.getItem(PREPRINTED_PRINT_SETTINGS_KEY),
        [doctorKey]: storage.getItem(doctorKey)
    };
};

const normalizePrintSettingsSnapshot = (snapshot, sourceDoctorId, targetDoctorId) => {
    const sourceKey = `${PREPRINTED_PRINT_SETTINGS_KEY}:${sourceDoctorId}`;
    const targetKey = `${PREPRINTED_PRINT_SETTINGS_KEY}:${targetDoctorId}`;
    return {
        [INSTRUCTION_LANGUAGE_KEY]: typeof snapshot?.[INSTRUCTION_LANGUAGE_KEY] === 'string'
            ? snapshot[INSTRUCTION_LANGUAGE_KEY]
            : null,
        [PREPRINTED_PRINT_SETTINGS_KEY]: typeof snapshot?.[PREPRINTED_PRINT_SETTINGS_KEY] === 'string'
            ? snapshot[PREPRINTED_PRINT_SETTINGS_KEY]
            : null,
        [targetKey]: typeof snapshot?.[sourceKey] === 'string'
            ? snapshot[sourceKey]
            : typeof snapshot?.[targetKey] === 'string'
                ? snapshot[targetKey]
                : null
    };
};

const restorePrintSettingsSnapshot = (snapshot) => {
    Object.entries(snapshot || {}).forEach(([key, value]) => {
        if (typeof value === 'string') localStorage.setItem(key, value);
        else localStorage.removeItem(key);
    });
};

const detectParsedBackup = (parsed) => {
    if (parsed?.format === BACKUP_FORMAT) {
        if (parsed.version !== BACKUP_CONTAINER_VERSION) {
            throw createBackupError('UNSUPPORTED_BACKUP_VERSION', 'Unsupported backup container version');
        }
        return 'plain';
    }
    if (
        parsed?.version === 1 &&
        parsed?.kdf === 'PBKDF2' &&
        parsed?.algorithm === 'AES-GCM' &&
        Number.isInteger(parsed?.iterations) &&
        parsed.iterations >= 1000 &&
        parsed.iterations <= 5000000 &&
        isNonEmptyString(parsed?.salt) &&
        isNonEmptyString(parsed?.iv) &&
        isNonEmptyString(parsed?.ciphertext)
    ) {
        return 'legacyEncrypted';
    }
    throw createBackupError('INVALID_BACKUP', 'Invalid backup file');
};

const parseBackupFile = async (file) => {
    if (!file || typeof file.text !== 'function') {
        throw createBackupError('BACKUP_FILE_REQUIRED', 'Backup file required');
    }
    let parsed;
    try {
        parsed = JSON.parse(await file.text());
    } catch (error) {
        throw createBackupError('INVALID_BACKUP', 'Invalid backup file', error);
    }
    return { kind: detectParsedBackup(parsed), parsed };
};

export const decodeBackupFile = async (file, password = '') => {
    const detected = await parseBackupFile(file);
    if (detected.kind === 'plain') return { kind: detected.kind, payload: detected.parsed };
    if (!password) {
        throw createBackupError('LEGACY_PASSWORD_REQUIRED', 'Legacy backup password required');
    }
    try {
        return {
            kind: detected.kind,
            payload: await decryptJson(detected.parsed, password)
        };
    } catch (error) {
        throw createBackupError('LEGACY_DECRYPT_FAILED', 'Wrong password or invalid legacy backup', error);
    }
};

const chooseLegacySourceDoctor = (legacyDoctors, currentDoctor) => {
    if (!Array.isArray(legacyDoctors) || legacyDoctors.some((row) => !isPlainObject(row))) {
        throw createBackupError('INVALID_BACKUP', 'Invalid legacy doctor records');
    }
    const byId = legacyDoctors.find((doctor) => doctor.id === currentDoctor.id);
    if (byId) return byId;
    const byUsername = legacyDoctors.find((doctor) => doctor.username === currentDoctor.username);
    if (byUsername) return byUsername;
    if (legacyDoctors.length === 1) return legacyDoctors[0];
    throw createBackupError('BACKUP_OWNER_AMBIGUOUS', 'Legacy backup account is ambiguous');
};

const remapApplicationTables = (tables, sourceDoctorId, targetDoctorId, { legacy = false } = {}) => {
    const remapped = {};
    DOCTOR_SCOPED_TABLES.forEach((name) => {
        const sourceRows = tables[name] || [];
        const selectedRows = legacy
            ? sourceRows.filter((row) => row.doctorId === sourceDoctorId)
            : sourceRows;
        if (!legacy && selectedRows.some((row) => row.doctorId !== sourceDoctorId)) {
            throw createBackupError('INVALID_BACKUP', `Mixed doctor ownership in ${name}`);
        }
        const keys = new Set();
        remapped[name] = selectedRows.map(row => {
            const owned = { ...row, doctorId: targetDoctorId };
            if (name !== 'drafts') return owned;
            const prefix = 'waiting:' + sourceDoctorId + ':';
            const suffix = String(row.key).startsWith(prefix) ? row.key.slice(prefix.length) : '';
            if (row.key === 'current:' + sourceDoctorId) owned.key = 'current:' + targetDoctorId;
            else if (/^[\w-]{1,80}$/.test(suffix)) owned.key = 'waiting:' + targetDoctorId + ':' + suffix;
            else throw createBackupError('INVALID_BACKUP', 'Invalid draft key');
            if (keys.has(owned.key)) throw createBackupError('INVALID_BACKUP', 'Duplicate draft key');
            keys.add(owned.key);
            owned.data = { ...row.data, userId: targetDoctorId };
            return owned;
        });
    });
    SHARED_APPLICATION_TABLES.forEach((name) => {
        remapped[name] = (tables[name] || []).map((row) => ({ ...row }));
    });
    remapped.patients = normalizePatientNumbers(remapped.patients);
    return remapped;
};

export const normalizeBackupForRestore = async (decoded, targetDoctorId, database = db) => {
    if (!isNonEmptyString(targetDoctorId)) {
        throw createBackupError('DOCTOR_REQUIRED', 'Doctor is required');
    }
    const currentDoctor = await database.doctors.get(targetDoctorId);
    if (!currentDoctor) {
        throw createBackupError('DOCTOR_REQUIRED', 'Current doctor account was not found');
    }

    if (decoded.kind === 'plain') {
        const payload = decoded.payload;
        if (
            payload?.format !== BACKUP_FORMAT ||
            payload?.version !== BACKUP_CONTAINER_VERSION ||
            !isValidIsoDate(payload?.createdAt) ||
            !isNonEmptyString(payload?.appVersion) ||
            !isPlainObject(payload?.scope) ||
            payload.scope.type !== 'doctor' ||
            !isNonEmptyString(payload.scope.sourceDoctorId) ||
            !isPlainObject(payload.doctorProfile) ||
            !isPlainObject(payload.appSettings) ||
            !isPlainObject(payload.appSettings.printSettings)
        ) {
            throw createBackupError('INVALID_BACKUP', 'Invalid plain backup metadata');
        }
        const schemaVersion = assertValidSchemaVersion(payload.schemaVersion, database.verno);
        validateApplicationTables(payload.data, schemaVersion);
        const compatibleTables = Object.fromEntries(
            APPLICATION_TABLES.map((name) => [name, payload.data[name] || []])
        );
        return {
            sourceKind: decoded.kind,
            targetDoctorId,
            doctorProfile: sanitizeDoctorProfile(payload.doctorProfile),
            tables: remapApplicationTables(
                compatibleTables,
                payload.scope.sourceDoctorId,
                targetDoctorId
            ),
            printSettings: normalizePrintSettingsSnapshot(
                payload?.appSettings?.printSettings,
                payload.scope.sourceDoctorId,
                targetDoctorId
            )
        };
    }

    const payload = decoded.payload;
    if (!isPlainObject(payload?.metadata) || !isPlainObject(payload?.tables)) {
        throw createBackupError('INVALID_BACKUP', 'Invalid legacy backup payload');
    }
    const schemaVersion = assertValidSchemaVersion(payload.metadata.schemaVersion, database.verno);
    if (!isValidIsoDate(payload.metadata.exportDate) || !isNonEmptyString(payload.metadata.appVersion)) {
        throw createBackupError('INVALID_BACKUP', 'Invalid legacy backup metadata');
    }
    validateLegacyTables(payload.tables, schemaVersion);
    const sourceDoctor = chooseLegacySourceDoctor(payload.tables.doctors, currentDoctor);
    if (!isNonEmptyString(sourceDoctor.id)) {
        throw createBackupError('INVALID_BACKUP', 'Invalid legacy backup owner');
    }
    const applicationTables = Object.fromEntries(
        APPLICATION_TABLES.map((name) => [name, payload.tables[name] || []])
    );
    validateApplicationTables(applicationTables, schemaVersion);
    return {
        sourceKind: decoded.kind,
        targetDoctorId,
        doctorProfile: sanitizeDoctorProfile(sourceDoctor),
        tables: remapApplicationTables(applicationTables, sourceDoctor.id, targetDoctorId, { legacy: true }),
        printSettings: normalizePrintSettingsSnapshot(
            payload?.appSettings?.printSettings,
            sourceDoctor.id,
            targetDoctorId
        )
    };
};

export const restoreValidatedBackupAtomically = async (normalized, database = db) => {
    const transactionTables = [
        database.doctors,
        ...DOCTOR_SCOPED_TABLES.map((name) => database.table(name)),
        ...SHARED_APPLICATION_TABLES.map((name) => database.table(name))
    ];

    try {
        await database.transaction('rw', transactionTables, async () => {
            const currentDoctor = await database.doctors.get(normalized.targetDoctorId);
            if (!currentDoctor) throw new Error('Current doctor account was not found');

            for (const name of DOCTOR_SCOPED_TABLES) {
                const keyField = name === 'drafts' ? 'key' : 'id';
                const keys = normalized.tables[name].map((row) => row[keyField]);
                if (keys.length === 0) continue;
                const existing = await database.table(name).bulkGet(keys);
                if (existing.some((row) => row && row.doctorId !== normalized.targetDoctorId)) {
                    throw new Error('Backup records belong to another account on this device');
                }
            }

            await database.doctors.put({
                ...currentDoctor,
                ...normalized.doctorProfile,
                id: currentDoctor.id,
                username: currentDoctor.username,
                passwordHash: currentDoctor.passwordHash,
                createdAt: currentDoctor.createdAt,
                updatedAt: new Date().toISOString()
            });

            for (const name of DOCTOR_SCOPED_TABLES) {
                await database.table(name).where('doctorId').equals(normalized.targetDoctorId).delete();
            }
            for (const name of SHARED_APPLICATION_TABLES) {
                await database.table(name).clear();
            }
            for (const name of APPLICATION_TABLES) {
                const rows = normalized.tables[name];
                if (rows.length > 0) await database.table(name).bulkPut(rows);
            }
        });
    } catch (error) {
        throw createBackupError('RESTORE_WRITE_FAILED', 'Restore transaction failed', error);
    }
};

export const buildBackupPayload = async (doctorId, database = db, storage = localStorage) => {
    if (!isNonEmptyString(doctorId)) throw createBackupError('DOCTOR_REQUIRED', 'Doctor is required');
    const printSettings = readPrintSettingsSnapshot(doctorId, storage);
    const readTables = [
        database.doctors,
        ...APPLICATION_TABLES.map((name) => database.table(name))
    ];
    const { doctor, data } = await database.transaction('r', readTables, async () => {
        const currentDoctor = await database.doctors.get(doctorId);
        if (!currentDoctor) throw createBackupError('DOCTOR_REQUIRED', 'Current doctor account was not found');
        const currentData = {};
        for (const name of DOCTOR_SCOPED_TABLES) {
            currentData[name] = await database.table(name).where('doctorId').equals(doctorId).toArray();
        }
        for (const name of SHARED_APPLICATION_TABLES) {
            currentData[name] = await database.table(name).toArray();
        }
        currentData.patients = normalizePatientNumbers(currentData.patients);
        return { doctor: currentDoctor, data: currentData };
    });

    return {
        format: BACKUP_FORMAT,
        version: BACKUP_CONTAINER_VERSION,
        createdAt: new Date().toISOString(),
        appVersion: APP_VERSION,
        schemaVersion: database.verno,
        scope: {
            type: 'doctor',
            sourceDoctorId: doctorId
        },
        doctorProfile: sanitizeDoctorProfile(doctor),
        appSettings: {
            printSettings
        },
        data
    };
};

export const getBackupFilename = (date = new Date()) => {
    const pad = (value) => String(value).padStart(2, '0');
    return `doctorya-rx-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.json`;
};

const downloadFile = (blob, filename, runtime = window) => {
    const url = runtime.URL.createObjectURL(blob);
    const link = runtime.document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    runtime.setTimeout(() => runtime.URL.revokeObjectURL(url), 0);
};

export const saveBackupFile = async (blob, filename, runtime = window) => {
    if (typeof runtime.showSaveFilePicker === 'function') {
        try {
            const handle = await runtime.showSaveFilePicker({
                suggestedName: filename,
                types: [{
                    description: 'Doctorya RX backup',
                    accept: { 'application/json': ['.json'] }
                }]
            });
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            return { success: true, method: 'picker', filename };
        } catch (error) {
            if (error?.name === 'AbortError') return { success: false, cancelled: true };
            if (!['SecurityError', 'NotAllowedError', 'TypeError'].includes(error?.name)) {
                throw createBackupError('BACKUP_SAVE_FAILED', 'Backup file could not be saved', error);
            }
        }
    }
    downloadFile(blob, filename, runtime);
    return { success: true, method: 'download', filename };
};

export const BackupService = {
    async inspectBackupFile(file) {
        const detected = await parseBackupFile(file);
        return { kind: detected.kind };
    },

    async exportData({ doctorId, runtime = window } = {}) {
        const payload = await buildBackupPayload(doctorId);
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        return saveBackupFile(blob, getBackupFilename(), runtime);
    },

    async importData(file, { doctorId, password = '' } = {}) {
        const decoded = await decodeBackupFile(file, password);
        const normalized = await normalizeBackupForRestore(decoded, doctorId);
        await restoreValidatedBackupAtomically(normalized);
        try {
            restorePrintSettingsSnapshot(normalized.printSettings);
        } catch {
            return { success: true, sourceKind: decoded.kind, settingsRestored: false };
        }
        return { success: true, sourceKind: decoded.kind, settingsRestored: true };
    }
};
