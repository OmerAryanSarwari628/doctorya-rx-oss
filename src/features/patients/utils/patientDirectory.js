import { createPatientIdentityResolver } from './patientIdentity.js';
import { parsePatientNumberSearch } from './patientNumber.js';
import { isSameLocalDay } from '../../../utils/localDate.js';

const timestamp = (value) => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
};

export const createPatientDirectoryBuilder = (patients = []) => {
    const resolver = createPatientIdentityResolver(patients);
    const rows = new Map();

    patients.forEach((patient) => {
        const identity = patient?.id ? `patient:${patient.id}` : null;
        if (!identity) return;
        rows.set(identity, {
            identity,
            patientId: patient.id,
            patientNumber: patient.patientNumber,
            name: patient.name || '',
            searchName: String(patient.name || '').toLowerCase(),
            age: patient.age ?? '',
            gender: patient.gender || '',
            isHidden: !!patient.isHidden,
            isLegacyOnly: false,
            prescriptionIds: [],
            hadVisitToday: false,
            prescriptionCount: 0,
            lastVisit: null
        });
    });

    const addPrescription = (prescription) => {
        const identity = resolver.resolvePrescription(prescription);
        if (!identity) return;
        let row = rows.get(identity);
        if (!row) {
            const snapshot = prescription?.patient || {};
            if (!String(snapshot.name || '').trim()) return;
            row = {
                identity,
                patientId: null,
                patientNumber: null,
                name: snapshot.name,
                searchName: String(snapshot.name || '').toLowerCase(),
                age: snapshot.age ?? '',
                gender: snapshot.gender || '',
                isHidden: false,
                isLegacyOnly: true,
                prescriptionIds: [],
                hadVisitToday: false,
                prescriptionCount: 0,
                lastVisit: null
            };
            rows.set(identity, row);
        }
        row.prescriptionCount += 1;
        if (row.isLegacyOnly && prescription?.id) row.prescriptionIds.push(prescription.id);
        if (!row.hadVisitToday && isSameLocalDay(prescription?.createdAt)) row.hadVisitToday = true;
        if (timestamp(prescription?.createdAt) > timestamp(row.lastVisit)) {
            row.lastVisit = prescription.createdAt;
            if (row.isLegacyOnly) {
                row.name = prescription?.patient?.name || row.name;
                row.searchName = String(row.name || '').toLowerCase();
                row.age = prescription?.patient?.age ?? row.age;
                row.gender = prescription?.patient?.gender || row.gender;
            }
        }
    };

    const finish = () => Array.from(rows.values())
        .filter((row) => !row.isHidden && String(row.name || '').trim())
        .sort((a, b) =>
            timestamp(b.lastVisit) - timestamp(a.lastVisit) ||
            a.name.localeCompare(b.name) ||
            (a.patientNumber || Number.MAX_SAFE_INTEGER) - (b.patientNumber || Number.MAX_SAFE_INTEGER)
        );

    return { addPrescription, finish };
};

export const buildPatientDirectory = (patients = [], prescriptions = []) => {
    const builder = createPatientDirectoryBuilder(patients);
    prescriptions.forEach(builder.addPrescription);
    return builder.finish();
};

export const filterPatientDirectory = (rows, query) => {
    const term = String(query || '').trim().toLowerCase();
    if (!term) return rows;
    const numeric = parsePatientNumberSearch(query);
    return rows.filter((row) =>
        row.searchName.includes(term) ||
        (numeric !== null && row.patientNumber === numeric)
    );
};
