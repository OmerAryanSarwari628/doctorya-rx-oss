export const buildPrescriptionData = ({
    patient,
    vitals,
    medicines,
    findings,
    diagnosis,
    notes,
    doctorName,
    clinicName
}) => ({
    patient,
    patientId: patient.patientId ?? null,
    vitals,
    medicines,
    findings,
    diagnosis,
    notes,
    doctor: {
        name: doctorName,
        clinic: clinicName
    }
});

export const withPrescriptionCreatedAt = (prescriptionData, createdAt) => ({
    ...prescriptionData,
    createdAt
});

export const serializePrescriptionComparisonSnapshot = ({
    patient,
    vitals,
    medicines,
    findings,
    diagnosis,
    notes
}) => JSON.stringify({
    patient,
    vitals,
    medicines,
    findings,
    diagnosis,
    notes
});
