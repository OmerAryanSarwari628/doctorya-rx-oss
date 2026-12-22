import { db } from '../db/dexie';
import { uuid } from '../utils/authCrypto';
import { LicenseService } from './LicenseService';
import { buildPatientNumberPlan } from '../features/patients/utils/patientNumber.js';
import { hasUnchangedPatientAddress, normalizePatientAddress } from '../features/patients/utils/patientAddress.js';

const normalizePatientAge = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const age = Number(value);
    return Number.isFinite(age) ? age : null;
};

const mapPrescriptionRecord = (record) => ({
    ...record.data,
    id: record.id,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
});

const mapPrescriptionSummaryRecord = (record) => ({
    id: record.id,
    createdAt: record.createdAt,
    patientId: record.data?.patientId ?? record.data?.patient?.patientId ?? null,
    patient: record.data?.patient || null,
    medicineCount: Array.isArray(record.data?.medicines) ? record.data.medicines.length : 0
});

const resolvePatientForPersistence = async (doctorId, patientSnapshot = {}, { updateAddress = true } = {}) => {
    if (!String(patientSnapshot.name || '').trim()) {
        return { success: false, message: 'Patient name is required' };
    }

    if (typeof patientSnapshot.patientId === 'string' && patientSnapshot.patientId) {
        const existingPatient = await db.patients.get(patientSnapshot.patientId);
        if (!existingPatient || existingPatient.doctorId !== doctorId || existingPatient.isHidden) {
            return { success: false, message: 'Selected patient is not available' };
        }
        const updatedPatient = {
            ...existingPatient,
            age: normalizePatientAge(patientSnapshot.age),
            gender: patientSnapshot.gender || null,
            address: updateAddress ? normalizePatientAddress(patientSnapshot.address) : existingPatient.address,
            updatedAt: new Date().toISOString()
        };
        await db.patients.put(updatedPatient);
        return { success: true, patient: updatedPatient, created: false };
    }

    const patients = await db.patients.where('doctorId').equals(doctorId).toArray();
    const plan = buildPatientNumberPlan(patients);
    if (plan.duplicatePatientNumbers.length > 0) {
        return { success: false, message: 'Duplicate patient numbers require review' };
    }

    let nextNumber = plan.nextNumber;
    for (const legacyPatient of plan.missingPatients) {
        await db.patients.put({ ...legacyPatient, patientNumber: nextNumber });
        nextNumber += 1;
    }

    const now = new Date().toISOString();
    const patient = {
        id: uuid(),
        doctorId,
        patientNumber: nextNumber,
        name: String(patientSnapshot.name).trim(),
        age: normalizePatientAge(patientSnapshot.age),
        gender: patientSnapshot.gender || null,
        address: normalizePatientAddress(patientSnapshot.address),
        createdAt: now,
        updatedAt: now
    };
    await db.patients.add(patient);
    return { success: true, patient, created: true };
};

export const PrescriptionService = {
    async persistWithPatient({ id = null, preserveCreatedAt = false, createdAt = null, prescriptionData, doctorId }) {
        if (!doctorId) return { success: false, message: 'Doctor ID is required' };
        try {
            const licenseStatus = await LicenseService.getStatus(doctorId);
            if (!licenseStatus.licensed) return { success: false, message: 'LICENSE_REQUIRED' };

            return await db.transaction('rw', db.patients, db.prescriptions, async () => {
                let existingPrescription = null;
                if (id) {
                    existingPrescription = await db.prescriptions.get(id);
                    if (!existingPrescription) return { success: false, message: 'Prescription not found' };
                    if (existingPrescription.doctorId !== doctorId) return { success: false, message: 'Unauthorized' };
                }
                const incomingPatient = prescriptionData?.patient || {};
                const previousPatient = existingPrescription?.data?.patient;
                const previousPatientId = previousPatient?.patientId ?? existingPrescription?.data?.patientId;
                const addressUnchanged = hasUnchangedPatientAddress(previousPatient, incomingPatient, previousPatientId);
                const resolved = await resolvePatientForPersistence(doctorId, incomingPatient, { updateAddress: !addressUnchanged });
                if (!resolved.success) return resolved;

                const persistedPatient = resolved.patient;
                const patientSnapshot = {
                    ...prescriptionData.patient,
                    address: addressUnchanged ? normalizePatientAddress(incomingPatient.address) : persistedPatient.address,
                    patientId: persistedPatient.id
                };
                const resolvedData = {
                    ...prescriptionData,
                    patient: patientSnapshot,
                    patientId: persistedPatient.id
                };

                if (id) {
                    const updatedRecord = {
                        ...existingPrescription,
                        updatedAt: new Date().toISOString(),
                        data: {
                            ...resolvedData,
                            ...(Object.prototype.hasOwnProperty.call(existingPrescription.data || {}, 'investigations')
                                ? { investigations: existingPrescription.data.investigations }
                                : {}),
                            createdAt: preserveCreatedAt ? createdAt : existingPrescription.data?.createdAt
                        }
                    };
                    await db.prescriptions.put(updatedRecord);
                    return { success: true, id, patientId: persistedPatient.id, patientNumber: persistedPatient.patientNumber };
                }

                const prescriptionId = uuid();
                const now = new Date().toISOString();
                await db.prescriptions.add({
                    id: prescriptionId,
                    doctorId,
                    createdAt: now,
                    updatedAt: now,
                    data: resolvedData
                });
                return { success: true, id: prescriptionId, patientId: persistedPatient.id, patientNumber: persistedPatient.patientNumber };
            });
        } catch (error) {
            console.error('PrescriptionService: Failed to persist prescription with patient');
            return { success: false, message: error.message };
        }
    },
    /**
     * Save a new prescription
     * @param {object} prescriptionData 
     * @param {string} doctorId 
     */
    async save(prescriptionData, doctorId) {
        if (!doctorId) return { success: false, message: 'Doctor ID is required' };
        
        try {
            const licenseStatus = await LicenseService.getStatus(doctorId);
            if (!licenseStatus.licensed) {
                throw new Error('LICENSE_REQUIRED');
            }

            const id = uuid();
            const now = new Date().toISOString();
            
            const record = {
                id,
                doctorId,
                createdAt: now,
                updatedAt: now,
                data: {
                    ...prescriptionData,
                    patientId: prescriptionData?.patientId ?? null
                }
            };

            await db.prescriptions.add(record);
            return { success: true, id };
        } catch (error) {
            console.error('PrescriptionService: Failed to save', error);
            return { success: false, message: error.message };
        }
    },

    /**
     * Update an existing prescription
     * @param {string} id 
     * @param {object} prescriptionData 
     * @param {string} doctorId 
     */
    async update(id, prescriptionData, doctorId) {
        if (!id) return { success: false, message: 'Prescription ID is required' };
        if (!doctorId) return { success: false, message: 'Doctor ID is required' };

        try {
            const existing = await db.prescriptions.get(id);
            if (!existing) return { success: false, message: 'Prescription not found' };
            if (existing.doctorId !== doctorId) return { success: false, message: 'Unauthorized' };

            const now = new Date().toISOString();
            const updatedRecord = {
                ...existing,
                updatedAt: now,
                data: {
                    ...prescriptionData,
                    ...(Object.prototype.hasOwnProperty.call(existing.data || {}, 'investigations')
                        ? { investigations: existing.data.investigations }
                        : {}),
                    patientId: prescriptionData?.patientId ?? existing.data?.patientId ?? null,
                    createdAt: existing.data?.createdAt // preserve inner data createdAt if it exists
                }
            };

            await db.prescriptions.put(updatedRecord);
            return { success: true };
        } catch (error) {
            console.error('PrescriptionService: Failed to update', error);
            return { success: false, message: error.message };
        }
    },

    /**
     * Delete all prescriptions for a specific doctor
     * @param {string} doctorId 
     */
    async deleteAllByDoctor(doctorId) {
        if (!doctorId) return { success: false, message: 'Doctor ID is required' };
        
        try {
            await db.prescriptions.where('doctorId').equals(doctorId).delete();
            return { success: true };
        } catch (error) {
            console.error('PrescriptionService: Failed to delete all', error);
            return { success: false, message: error.message };
        }
    },

    /**
     * Get all prescriptions for a specific doctor
     * @param {string} doctorId 
     */
    async getAllByDoctor(doctorId) {
        if (!doctorId) return [];
        
        try {
            const records = await db.prescriptions
                .where('doctorId')
                .equals(doctorId)
                .reverse()
                .sortBy('createdAt');
                
            return records.map(mapPrescriptionRecord);
        } catch (error) {
            console.error('PrescriptionService: Failed to get all', error);
            return [];
        }
    },

    async getAllUnsortedByDoctor(doctorId) {
        if (!doctorId) return [];
        try {
            const records = await db.prescriptions
                .where('doctorId')
                .equals(doctorId)
                .toArray();
            return records.map(mapPrescriptionRecord);
        } catch (error) {
            console.error('PrescriptionService: Failed to get all unsorted', error);
            return [];
        }
    },

    async countByDoctor(doctorId) {
        if (!doctorId) return 0;
        return db.prescriptions.where('doctorId').equals(doctorId).count();
    },

    async getRecentSummariesByDoctor(doctorId, limit = 5) {
        if (!doctorId || limit <= 0) return [];
        const records = await db.prescriptions
            .orderBy('createdAt')
            .reverse()
            .filter((record) => record.doctorId === doctorId)
            .limit(limit)
            .toArray();
        return records.map(mapPrescriptionSummaryRecord);
    },

    async getSummariesByDoctorForDateRange(doctorId, start, end) {
        if (!doctorId || !(start instanceof Date) || !(end instanceof Date)) return [];
        const records = await db.prescriptions
            .where('createdAt')
            .between(start.toISOString(), end.toISOString(), true, false)
            .filter((record) => record.doctorId === doctorId)
            .toArray();
        return records.map(mapPrescriptionSummaryRecord);
    },

    async scanPatientRelationshipsByDoctor(doctorId, onPrescription) {
        if (!doctorId || typeof onPrescription !== 'function') return;
        await db.prescriptions
            .where('doctorId')
            .equals(doctorId)
            .each((record) => onPrescription(mapPrescriptionSummaryRecord(record)));
    },

    /**
     * Get a prescription by ID
     * @param {string} id 
     */
    async getById(id) {
        if (!id) return null;
        
        try {
            const record = await db.prescriptions.get(id);
            if (!record) return null;
            
            return {
                ...record.data,
                id: record.id,
                createdAt: record.createdAt,
                updatedAt: record.updatedAt
            };
        } catch (error) {
            console.error('PrescriptionService: Failed to get by id', error);
            return null;
        }
    },

    /**
     * Delete a prescription
     * @param {string} id 
     * @param {string} doctorId 
     */
    async delete(id, doctorId) {
        if (!id) return { success: false, message: 'Prescription ID is required' };
        if (!doctorId) return { success: false, message: 'Doctor ID is required' };

        try {
            const existing = await db.prescriptions.get(id);
            if (!existing) return { success: false, message: 'Prescription not found' };
            if (existing.doctorId !== doctorId) return { success: false, message: 'Unauthorized' };

            await db.prescriptions.delete(id);
            return { success: true };
        } catch (error) {
            console.error('PrescriptionService: Failed to delete', error);
            return { success: false, message: error.message };
        }
    }
};
