export const isValidPatientNumber = (value) => Number.isInteger(value) && value > 0;

const normalizeLocalizedDigits = (value) => String(value)
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06F0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));

export const parsePatientNumberSearch = (query) => {
    const normalized = normalizeLocalizedDigits(String(query ?? '').trim());
    if (!/^\d+$/.test(normalized)) return null;
    const patientNumber = Number(normalized);
    return Number.isSafeInteger(patientNumber) && patientNumber > 0 ? patientNumber : null;
};

const compareLegacyPatients = (a, b) => {
    const aTime = Date.parse(a?.createdAt);
    const bTime = Date.parse(b?.createdAt);
    const aValid = Number.isFinite(aTime);
    const bValid = Number.isFinite(bTime);
    if (aValid && bValid && aTime !== bTime) return aTime - bTime;
    if (aValid !== bValid) return aValid ? -1 : 1;
    return String(a?.id || '').localeCompare(String(b?.id || ''));
};

export const buildPatientNumberPlan = (patients = []) => {
    const ownersByNumber = new Map();
    let max = 0;
    patients.forEach((patient) => {
        if (!isValidPatientNumber(patient?.patientNumber)) return;
        max = Math.max(max, patient.patientNumber);
        ownersByNumber.set(patient.patientNumber, (ownersByNumber.get(patient.patientNumber) || 0) + 1);
    });
    const duplicatePatientNumbers = Array.from(ownersByNumber.entries())
        .filter(([, count]) => count > 1)
        .map(([patientNumber]) => patientNumber);
    return {
        max,
        nextNumber: max + 1,
        duplicatePatientNumbers,
        missingPatients: patients.filter((patient) => !isValidPatientNumber(patient?.patientNumber)).sort(compareLegacyPatients)
    };
};
