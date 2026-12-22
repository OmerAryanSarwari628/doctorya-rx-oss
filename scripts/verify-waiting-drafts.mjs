import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { createServer } from 'vite';

const vite = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
    const { db } = await vite.ssrLoadModule('/src/db/dexie.js');
    const { DraftService: drafts } = await vite.ssrLoadModule('/src/services/DraftService.js');
    const visit = number => ({
        patient: { name: 'Synthetic Patient', patientId: 'synthetic-' + number },
        vitals: { hr: String(60 + number) }, notes: 'Synthetic note ' + number,
        editor: { patientNumber: number, diagnosisInput: 'Unfinished ' + number, currentMed: { name: 'Synthetic medicine ' + number } }
    });
    const doctor = 'synthetic-doctor';
    const otherDoctor = 'synthetic-other-doctor';
    await db.doctors.bulkAdd([
        { id: doctor, username: doctor },
        { id: otherDoctor, username: otherDoctor }
    ]);
    const first = visit(1), second = visit(2);
    await drafts.saveDraft(doctor, { ...first, notes: '' });
    await drafts.switchDraft(doctor, first);
    const [held] = await drafts.listWaiting(doctor);
    assert.deepEqual(held.data, first);
    assert.deepEqual(await drafts.listWaiting(otherDoctor), []);
    await assert.rejects(drafts.switchDraft(otherDoctor, second, held.key), /Waiting draft unavailable/);
    assert.deepEqual(await drafts.switchDraft(doctor, second, held.key), first);
    await assert.rejects(drafts.switchDraft(doctor, second, held.key));
    await new Promise(resolve => setTimeout(resolve, 850));
    db.close();
    await db.open();
    assert.deepEqual(await drafts.loadDraft(doctor), first);
    const editedFirst = { ...first, notes: 'Synthetic edit queued before a failed switch' };
    await drafts.saveDraft(doctor, editedFirst);
    await assert.rejects(drafts.switchDraft(doctor, editedFirst, held.key), /Waiting draft unavailable/);
    await new Promise(resolve => setTimeout(resolve, 850));
    db.close();
    await db.open();
    assert.deepEqual(await drafts.loadDraft(doctor), editedFirst, 'rejected switch must preserve the queued edit');
    const waiting = await drafts.listWaiting(doctor);
    assert.equal(waiting.length, 1);
    assert.deepEqual(await drafts.switchDraft(doctor, null, waiting[0].key), second);
    assert.deepEqual(await drafts.listWaiting(doctor), []);
    const printed = {
        ...first, userId: doctor,
        editor: { ...first.editor, session: { id: 'synthetic-prescription' }, lastSaved: 'synthetic-comparison' }
    };
    await assert.rejects(drafts.keepPrintedWaiting('another-doctor', printed));
    await Promise.all([drafts.keepPrintedWaiting(doctor, printed), drafts.keepPrintedWaiting(doctor, printed)]);
    const [returned] = await drafts.listWaiting(doctor);
    assert.deepEqual(returned.data, printed);
    const revised = { ...printed, notes: 'Synthetic revised note' };
    await drafts.saveDraft(doctor, revised);
    await new Promise(resolve => setTimeout(resolve, 850));
    assert.deepEqual(await drafts.loadDraft(doctor), revised);
    assert.deepEqual((await drafts.listWaiting(doctor))[0].data, revised);
    const finalEdit = { ...revised, notes: 'Synthetic edit just before the next form' };
    await drafts.saveDraft(doctor, finalEdit);
    await drafts.clearDraft(doctor);
    assert.equal(await drafts.loadDraft(doctor), null);
    assert.deepEqual((await drafts.listWaiting(doctor))[0].data, finalEdit);
    await drafts.switchDraft(doctor, finalEdit);
    db.close();
    await db.open();
    const heldAfterPrint = await drafts.listWaiting(doctor);
    assert.equal(heldAfterPrint.length, 1);
    assert.equal(heldAfterPrint[0].key, returned.key);
    assert.deepEqual(await drafts.switchDraft(doctor, second, returned.key), finalEdit);
    assert.deepEqual((await drafts.listWaiting(doctor)).map(row => row.data), [second]);
    assert.equal(await db.prescriptions.count(), 0);
    await db.delete();
} finally {
    await vite.close();
}
console.log('Waiting draft switching, isolation and persistence passed with synthetic visits.');
