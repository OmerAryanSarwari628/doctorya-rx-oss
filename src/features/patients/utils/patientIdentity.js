const normalizeIdentityPart = (value) =>
    String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

export const formatPatientNumber = (value, fallback = '—') =>
    Number.isInteger(value) && value > 0 ? String(value).padStart(6, '0') : fallback;

export const getLegacyPatientIdentity = (patient) => {
    const name = normalizeIdentityPart(patient?.name);
    if (name.split(' ').filter(Boolean).length < 2) return null;
    return `legacy:${name}|${normalizeIdentityPart(patient?.age)}|${normalizeIdentityPart(patient?.gender)}`;
};

export const createPatientIdentityResolver = (patients = []) => {
    const tableIdentityById = new Map();
    const tableIdentitiesByLegacyKey = new Map();
    const tableIdentities = new Set();
    const patientsByIdentity = new Map();

    patients.forEach((patient, index) => {
        const legacyKey = getLegacyPatientIdentity(patient);
        const identity = patient?.id ? `patient:${patient.id}` : legacyKey || `table:${index}`;
        tableIdentities.add(identity);
        patientsByIdentity.set(identity, patient);
        if (patient?.id) tableIdentityById.set(patient.id, identity);
        if (legacyKey) {
            const matches = tableIdentitiesByLegacyKey.get(legacyKey) || new Set();
            matches.add(identity);
            tableIdentitiesByLegacyKey.set(legacyKey, matches);
        }
    });

    const resolvePrescription = (prescription) => {
        const patientId = prescription?.patientId ?? prescription?.patient?.patientId;
        if (patientId) return tableIdentityById.get(patientId) || `patient:${patientId}`;
        const legacyKey = getLegacyPatientIdentity(prescription?.patient);
        if (legacyKey) {
            const matches = tableIdentitiesByLegacyKey.get(legacyKey);
            if (matches?.size === 1) return matches.values().next().value;
            return legacyKey;
        }
        const name = normalizeIdentityPart(prescription?.patient?.name);
        if (!name) return null;
        return `prescription:${prescription?.id || prescription?.createdAt || name}`;
    };

    return { tableIdentities, patientsByIdentity, resolvePrescription };
};

export const getPrescriptionPatientId = (prescription) =>
    prescription?.patientId ?? prescription?.patient?.patientId ?? null;
