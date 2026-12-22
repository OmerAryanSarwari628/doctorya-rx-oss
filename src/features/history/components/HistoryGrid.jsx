import React from 'react';
import PrescriptionHistoryCard from './PrescriptionHistoryCard';

const HistoryGrid = ({ prescriptions, getPatientName, getPatientNumber, ...cardProps }) => (
    <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
        {prescriptions.map((prescription) => <PrescriptionHistoryCard key={prescription.id} prescription={prescription} patientName={getPatientName(prescription)} patientNumber={getPatientNumber(prescription)} {...cardProps} />)}
    </div>
);

export default HistoryGrid;
