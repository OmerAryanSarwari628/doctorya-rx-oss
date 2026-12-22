export function nextPatientSettingKey(doctorId) {
    return 'doctorya_next_patient_after_print:' + doctorId;
}

export function nextPatientEnabled(doctorId, storage = localStorage) {
    return storage.getItem(nextPatientSettingKey(doctorId)) !== 'false';
}

export function shouldOpenNextPatient(doctorId, editId, savedId, storage = localStorage) {
    return Boolean(doctorId && !editId && savedId && nextPatientEnabled(doctorId, storage));
}

// The browser signals preview closure for both Print and Cancel.
export function openPrintDialog(target, cleanup, onClose) {
    function closed() {
        cleanup();
        onClose();
    }
    target.addEventListener('afterprint', closed, { once: true });
    try {
        target.print();
    } catch (error) {
        target.removeEventListener('afterprint', closed);
        cleanup();
        throw error;
    }
}
