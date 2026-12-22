import { useEffect, useLayoutEffect, useRef } from 'react';
import { DraftService } from '../../../services/DraftService';
import { getLocalTodayISODate } from '../utils/formUtils';

export const blankMedicine = { type: 'Tab', name: '', quantity: '', frequency: '1-0-1', instructions: 'After Meal' };

export default function usePrescriptionDraft({
    doctorId, editId, existingPrescription, draftReady, setDraftReady, didHydrateRef,
    patient, vitals, findings, diagnosis, notes, medicines, editor,
    setPatient, setVitals, setFindings, setDiagnosis, setNotes, setMedicines,
    restoreEditor, normalizeMedicineItem
}) {
    const investigations = useRef(undefined);
    const owner = useRef(null);
    const restore = (data = {}) => {
        setPatient({ name: '', address: '', age: '', gender: 'Male', patientId: null, date: getLocalTodayISODate(), ...data.patient });
        setVitals({ bp: '', hr: '', pr: '', rr: '', temp: '', weight: '', ...data.vitals });
        setFindings(data.findings || []);
        setDiagnosis(data.diagnosis || []);
        setNotes(data.notes || '');
        setMedicines((data.medicines || []).map(normalizeMedicineItem));
        investigations.current = data.investigations;
        restoreEditor(data.editor || {});
    };
    useLayoutEffect(() => {
        let mounted = true;
        owner.current = null;
        if (editId) { setDraftReady(true); return; }
        setDraftReady(false);
        restore({});
        if (!doctorId) return;
        DraftService.loadDraft(doctorId).then(data => {
            if (!mounted) return;
            restore(data || {});
            owner.current = doctorId;
            didHydrateRef.current = true;
            setDraftReady(true);
        });
        return () => { mounted = false; };
    }, [editId, doctorId]);

    const snapshot = { userId: doctorId, patient, vitals, findings, diagnosis, notes, medicines, editor,
        ...(investigations.current !== undefined ? { investigations: investigations.current } : {}) };
    const hasContent = Boolean(patient.name.trim() || patient.address?.trim() || patient.age || patient.patientId ||
        medicines.length || findings.length || diagnosis.length || notes.trim() ||
        Object.values(vitals).some(Boolean) || editor.findingInput || editor.diagnosisInput ||
        Object.keys(blankMedicine).some(key => editor.currentMed[key] !== blankMedicine[key]));
    useEffect(() => {
        if (!draftReady || !doctorId || owner.current !== doctorId || editId || existingPrescription) return;
        if (hasContent) DraftService.saveDraft(doctorId, snapshot);
        else DraftService.clearDraft(doctorId);
    }, [draftReady, doctorId, editId, existingPrescription, patient, vitals, findings, diagnosis, notes, medicines, editor]);

    return { clearDraft: () => DraftService.clearDraft(doctorId), snapshot, restore, hasContent };
}
