import { withPrescriptionCreatedAt } from './prescriptionData.js';

export const runWithPrintInFlightGuard = async (inFlightRef, operation) => {
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    try {
        await operation();
        return true;
    } finally {
        inFlightRef.current = false;
    }
};

export const persistPrintSessionPrescription = async ({
    prescriptionService,
    sessionRef,
    prescriptionData,
    doctorId
}) => {
    const activePrescription = sessionRef.current;
    if (typeof prescriptionService.persistWithPatient === 'function') {
        const result = await prescriptionService.persistWithPatient({
            id: activePrescription.id,
            preserveCreatedAt: activePrescription.preserveCreatedAt,
            createdAt: activePrescription.createdAt,
            prescriptionData,
            doctorId
        });
        if (result.success && !result.id) return { success: false, message: 'Saved prescription ID is required' };
        if (result.success) {
            sessionRef.current = { id: result.id, createdAt: null, preserveCreatedAt: false };
        }
        return result;
    }
    if (activePrescription.id) {
        const updateData = activePrescription.preserveCreatedAt
            ? withPrescriptionCreatedAt(prescriptionData, activePrescription.createdAt)
            : prescriptionData;
        return prescriptionService.update(activePrescription.id, updateData, doctorId);
    }

    const result = await prescriptionService.save(prescriptionData, doctorId);
    if (result.success && !result.id) {
        return { success: false, message: 'Saved prescription ID is required' };
    }
    if (result.success && result.id) {
        sessionRef.current = {
            id: result.id,
            createdAt: null,
            preserveCreatedAt: false
        };
    }
    return result;
};
