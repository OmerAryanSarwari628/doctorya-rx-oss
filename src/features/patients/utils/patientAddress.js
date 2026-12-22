export const PATIENT_ADDRESS_MAX_LENGTH = 160;

export const clampPatientAddressInput = (value) =>
    Array.from(String(value ?? '')).slice(0, PATIENT_ADDRESS_MAX_LENGTH).join('');

export const normalizePatientAddress = (value) => clampPatientAddressInput(value).trim();

export const hasUnchangedPatientAddress = (previousPatient, currentPatient, previousPatientId = previousPatient?.patientId) =>
    Boolean(previousPatient &&
        typeof previousPatientId === 'string' &&
        previousPatientId === currentPatient?.patientId &&
        normalizePatientAddress(previousPatient.address) === normalizePatientAddress(currentPatient.address));
