import { db } from '../db/dexie';
import { uuid } from '../utils/authCrypto';
import { buildPatientNumberPlan, isValidPatientNumber } from '../features/patients/utils/patientNumber.js';
import { normalizePatientAddress } from '../features/patients/utils/patientAddress.js';

export const PatientService = {
    async ensurePatientNumbers(doctorId) {
        if (!doctorId) return { success: false, patients: [], duplicatePatientNumbers: [] };
        try {
            return await db.transaction('rw', db.patients, async () => {
                const patients = await db.patients.where('doctorId').equals(doctorId).toArray();
                const plan = buildPatientNumberPlan(patients);
                if (plan.duplicatePatientNumbers.length > 0) {
                    return { success: false, patients, duplicatePatientNumbers: plan.duplicatePatientNumbers };
                }

                let nextNumber = plan.nextNumber;
                const missing = plan.missingPatients;
                for (const patient of missing) {
                    patient.patientNumber = nextNumber;
                    nextNumber += 1;
                    await db.patients.put(patient);
                }
                return {
                    success: true,
                    patients,
                    backfilled: missing.length,
                    duplicatePatientNumbers: []
                };
            });
        } catch (error) {
            console.error('PatientService: Failed to ensure patient numbers');
            return { success: false, patients: [], duplicatePatientNumbers: [], message: error.message };
        }
    },

    async findPatientsByNamePrefix(doctorId, query, limit = 5) {
        if (!doctorId) return [];
        const term = query?.trim().toLowerCase() || '';
        if (!term) return [];
        try {
            const numericTerm = /^\d+$/.test(term) ? Number(term) : null;
            const matches = [];
            const resultIds = new Set();
            const collect = async (predicate) => {
                const remaining = limit - matches.length;
                if (remaining <= 0) return;
                const rows = await db.patients
                    .where('doctorId')
                    .equals(doctorId)
                    .filter((patient) => !patient.isHidden && !resultIds.has(patient.id) && predicate(patient))
                    .limit(remaining)
                    .toArray();
                rows.forEach((patient) => {
                    resultIds.add(patient.id);
                    matches.push(patient);
                });
            };

            await collect((patient) => String(patient.name || '').toLowerCase() === term);
            await collect((patient) => String(patient.name || '').toLowerCase().startsWith(term));
            await collect((patient) => {
                const name = String(patient.name || '').toLowerCase();
                return name.includes(term) || (numericTerm !== null && patient.patientNumber === numericTerm);
            });

            return matches.sort((a, b) => {
                const aName = String(a.name || '').toLowerCase();
                const bName = String(b.name || '').toLowerCase();
                const rank = (name) => name === term ? 0 : name.startsWith(term) ? 1 : 2;
                return rank(aName) - rank(bName) || aName.localeCompare(bName) || (a.patientNumber || 0) - (b.patientNumber || 0);
            });
        } catch (error) {
            console.error('PatientService: Failed to search', error);
            return [];
        }
    },

    async createPatient({ doctorId, name, age = null, gender = null, address = '', allowDuplicateName = false }) {
        if (!doctorId) return { success: false, message: 'Doctor ID is required' };
        if (!name || !name.trim()) return { success: false, message: 'Patient name is required' };
        
        const normalizedName = name.trim();
        const searchName = normalizedName.toLowerCase();

        try {
            return await db.transaction('rw', db.patients, async () => {
                const patients = await db.patients.where('doctorId').equals(doctorId).toArray();
                const plan = buildPatientNumberPlan(patients);
                if (plan.duplicatePatientNumbers.length > 0) {
                    return { success: false, message: 'Duplicate patient numbers require review' };
                }
                let nextNumber = plan.nextNumber;
                const missing = plan.missingPatients;
                for (const patient of missing) {
                    patient.patientNumber = nextNumber;
                    nextNumber += 1;
                    await db.patients.put(patient);
                }
                const existing = patients.find((patient) =>
                    String(patient.name || '').toLowerCase() === searchName
                );
                if (existing && !allowDuplicateName) {
                    return { success: true, id: existing.id, isExisting: true };
                }

                const id = uuid();
                const now = new Date().toISOString();
                const record = {
                    id,
                    doctorId,
                    patientNumber: nextNumber,
                    name: normalizedName,
                    age: typeof age === 'number' ? age : age === null ? null : Number(age),
                    gender: gender ?? null,
                    address: normalizePatientAddress(address),
                    createdAt: now,
                    updatedAt: now
                };
                await db.patients.add(record);
                return { success: true, id, patientNumber: record.patientNumber };
            });
        } catch (error) {
            console.error('PatientService: Failed to create', error);
            return { success: false, message: error.message };
        }
    },

    async getPatientById(doctorId, patientId) {
        if (!doctorId || !patientId) return null;
        try {
            const record = await db.patients.get(patientId);
            if (!record || record.doctorId !== doctorId) return null;
            return record;
        } catch (error) {
            console.error('PatientService: Failed to get by id', error);
            return null;
        }
    },

    async updatePatient(doctorId, patientId, updates) {
        if (!doctorId || !patientId) return { success: false, message: 'Invalid ID' };
        try {
            const patient = await this.getPatientById(doctorId, patientId);
            if (!patient) return { success: false, message: 'Patient not found' };

            const { patientNumber: ignoredPatientNumber, id: ignoredId, doctorId: ignoredDoctorId, ...safeUpdates } = updates || {};
            if (Object.prototype.hasOwnProperty.call(safeUpdates, 'address')) {
                safeUpdates.address = normalizePatientAddress(safeUpdates.address);
            }
            const updatedRecord = {
                ...patient,
                ...safeUpdates,
                updatedAt: new Date().toISOString()
            };
            
            // If name is being updated, check for duplicates (excluding self)
            if (safeUpdates.name) {
                const searchName = safeUpdates.name.trim().toLowerCase();
                const existing = await db.patients
                    .where('doctorId')
                    .equals(doctorId)
                    .filter(p => p.id !== patientId && p.name.toLowerCase() === searchName)
                    .first();
                
                if (existing) {
                    return { success: false, message: 'Patient with this name already exists' };
                }
                updatedRecord.name = safeUpdates.name.trim();
            }

            await db.patients.put(updatedRecord);
            return { success: true };
        } catch (error) {
            console.error('PatientService: Failed to update', error);
            return { success: false, message: error.message };
        }
    },

    async hidePatient(doctorId, patientId) {
        return this.updatePatient(doctorId, patientId, { isHidden: true });
    },

    async findPatientByName(doctorId, name) {
        if (!doctorId || !name) return null;
        const searchName = name.trim().toLowerCase();
        try {
            return await db.patients
                .where('doctorId')
                .equals(doctorId)
                .filter(p => p.name.toLowerCase() === searchName)
                .first();
        } catch (error) {
            console.error('PatientService: Failed to find by name', error);
            return null;
        }
    },

    async getAllPatients(doctorId) {
        if (!doctorId) return [];
        try {
            return await db.patients
                .where('doctorId')
                .equals(doctorId)
                .toArray();
        } catch (error) {
            console.error('PatientService: Failed to get all', error);
            return [];
        }
    }
};
