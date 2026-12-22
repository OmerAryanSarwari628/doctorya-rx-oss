import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createServer } from 'vite';

globalThis.crypto ||= webcrypto;
await import('fake-indexeddb/auto');

const vite = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });

try {
    const { db } = await vite.ssrLoadModule('/src/db/dexie.js');
    const { PatientService } = await vite.ssrLoadModule('/src/services/PatientService.js');
    const { PrescriptionService } = await vite.ssrLoadModule('/src/services/PrescriptionService.js');
    const { LicenseService } = await vite.ssrLoadModule('/src/services/LicenseService.js');
    const { hasUnchangedPatientAddress } = await vite.ssrLoadModule('/src/features/patients/utils/patientAddress.js');
    assert.equal(hasUnchangedPatientAddress({ patientId: 'patient-1', address: '  Old Fictional Road ' }, { patientId: 'patient-1', address: 'Old Fictional Road' }), true);
    assert.equal(hasUnchangedPatientAddress({ patientId: 'patient-1', address: 'Old Fictional Road' }, { patientId: 'patient-1', address: 'New Fictional Road' }), false);
    const originalGetStatus = LicenseService.getStatus;
    LicenseService.getStatus = async () => ({ licensed: true });
    await db.delete();
    await db.open();
    try {
        const created = await PatientService.createPatient({
            doctorId: 'fictional-doctor',
            name: 'Fictional Patient',
            address: '  12 Fictional Lane  '
        });
        assert.equal(created.success, true);
        assert.equal((await PatientService.getPatientById('fictional-doctor', created.id)).address, '12 Fictional Lane');
        assert.equal(await PatientService.getPatientById('another-fictional-doctor', created.id), null);

        const updated = await PatientService.updatePatient('fictional-doctor', created.id, { address: '  Sample District  ' });
        assert.equal(updated.success, true);
        assert.equal((await PatientService.getPatientById('fictional-doctor', created.id)).address, 'Sample District');

        await PatientService.updatePatient('fictional-doctor', created.id, { age: 42 });
        assert.equal((await PatientService.getPatientById('fictional-doctor', created.id)).address, 'Sample District');

        const historicalPatient = { patientId: created.id, name: 'Fictional Patient', age: 42, gender: 'Male', address: 'Sample District' };
        const saved = await PrescriptionService.persistWithPatient({
            doctorId: 'fictional-doctor',
            prescriptionData: { patient: historicalPatient, medicines: [] }
        });
        assert.equal(saved.success, true);
        await PatientService.updatePatient('fictional-doctor', created.id, { address: 'New Fictional Avenue' });
        const savedAgain = await PrescriptionService.persistWithPatient({
            id: saved.id,
            doctorId: 'fictional-doctor',
            prescriptionData: { patient: historicalPatient, medicines: [] }
        });
        assert.equal(savedAgain.success, true);
        assert.equal((await PatientService.getPatientById('fictional-doctor', created.id)).address, 'New Fictional Avenue');
        assert.equal((await PrescriptionService.getById(saved.id)).patient.address, 'Sample District');

        const edited = await PrescriptionService.persistWithPatient({
            id: saved.id,
            doctorId: 'fictional-doctor',
            prescriptionData: { patient: { ...historicalPatient, address: 'Edited Fictional Road' }, medicines: [] }
        });
        assert.equal(edited.success, true);
        assert.equal((await PatientService.getPatientById('fictional-doctor', created.id)).address, 'Edited Fictional Road');
    } finally {
        LicenseService.getStatus = originalGetStatus;
        await db.delete();
        db.close();
    }
} finally {
    await vite.close();
}

console.log('Patient address verification passed: synthetic create, update, doctor isolation, and historical prescription edits.');
