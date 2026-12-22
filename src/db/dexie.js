import Dexie from 'dexie';

export const db = new Dexie('doctorya-rx-db');

db.version(1).stores({
    doctors: 'id, &username, createdAt, updatedAt',
    session: 'key, doctorId, createdAt'
});

db.version(2).stores({
    drafts: 'key, doctorId, updatedAt'
}).upgrade(tx => {
    // Dexie will automatically create the 'drafts' table 
    // based on the stores definition above.
});

db.version(3).stores({
    prescriptions: 'id, doctorId, createdAt'
}).upgrade(tx => {
    // prescriptions table added
});

db.version(4).stores({
    medicines: 'id, &nameKey, name',
    findings: 'id, &nameKey, name',
    investigations: 'id, &nameKey, name'
}).upgrade(tx => {
    // dictionary tables added for shared offline usage
});

db.version(5).stores({
    doctors: 'id, &username, createdAt, updatedAt',
    session: 'key, doctorId, createdAt',
    drafts: 'key, doctorId, updatedAt',
    prescriptions: 'id, doctorId, createdAt',
    medicines: 'id, &nameKey, name',
    findings: 'id, &nameKey, name',
    investigations: 'id, &nameKey, name',
    trialUsage: 'id, doctorId, updatedAt',
    licenses: 'id, doctorId, status, updatedAt',
    printJobs: 'id, doctorId, jobId, status, updatedAt'
}).upgrade(async (tx) => {
    const doctors = await tx.table('doctors').toArray();
    const now = new Date().toISOString();
    await Promise.all(
        doctors.map((doctor) =>
            tx.table('trialUsage').put({
                id: `trial:${doctor.id}`,
                doctorId: doctor.id,
                remainingPrints: 10,
                createdAt: now,
                updatedAt: now
            })
        )
    );
});

db.version(6).stores({
    doctors: 'id, &username, createdAt, updatedAt',
    session: 'key, doctorId, createdAt',
    drafts: 'key, doctorId, updatedAt',
    prescriptions: 'id, doctorId, createdAt',
    medicines: 'id, &nameKey, name',
    findings: 'id, &nameKey, name',
    investigations: 'id, &nameKey, name',
    trialUsage: 'id, doctorId, updatedAt',
    licenses: 'id, doctorId, status, updatedAt',
    printJobs: 'id, doctorId, jobId, status, updatedAt',
    patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt'
}).upgrade(() => {
});

db.version(7).stores({
    doctors: 'id, &username, createdAt, updatedAt',
    session: 'key, doctorId, createdAt',
    drafts: 'key, doctorId, updatedAt',
    prescriptions: 'id, doctorId, createdAt',
    medicines: 'id, &nameKey, name',
    findings: 'id, &nameKey, name',
    investigations: 'id, &nameKey, name',
    trialUsage: 'id, doctorId, updatedAt',
    licenses: 'id, doctorId, status, updatedAt',
    printJobs: 'id, doctorId, jobId, status, updatedAt',
    patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt',
    meta: 'key, value'
});

db.version(8).stores({
    doctors: 'id, &username, createdAt, updatedAt',
    session: 'key, doctorId, createdAt',
    drafts: 'key, doctorId, updatedAt',
    prescriptions: 'id, doctorId, createdAt',
    medicines: 'id, &nameKey, name, createdAt',
    findings: 'id, &nameKey, name',
    investigations: 'id, &nameKey, name',
    trialUsage: 'id, doctorId, updatedAt',
    licenses: 'id, doctorId, status, updatedAt',
    printJobs: 'id, doctorId, jobId, status, updatedAt',
    patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt',
    meta: 'key, value'
});

db.version(9).stores({
    doctors: 'id, &username, createdAt, updatedAt',
    session: 'key, doctorId, createdAt',
    drafts: 'key, doctorId, updatedAt',
    prescriptions: 'id, doctorId, createdAt',
    medicines: 'id, &nameKey, name, createdAt',
    findings: 'id, &nameKey, name',
    investigations: 'id, &nameKey, name',
    diagnoses: 'id, &nameKey, name',
    trialUsage: 'id, doctorId, updatedAt',
    licenses: 'id, doctorId, status, updatedAt',
    printJobs: 'id, doctorId, jobId, status, updatedAt',
    patients: 'id, doctorId, [doctorId+name], name, createdAt, updatedAt',
    meta: 'key, value'
});

export async function clearDatabase() {
    await db.delete();
}
