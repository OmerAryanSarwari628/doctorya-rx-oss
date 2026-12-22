import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PatientService } from '../../../services/PatientService';
import { PrescriptionService } from '../../../services/PrescriptionService';
import { createPatientDirectoryBuilder, filterPatientDirectory } from '../utils/patientDirectory';

const usePatientsDirectory = (doctorId) => {
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const requestRef = useRef(0);

    const load = useCallback(async () => {
        const requestId = ++requestRef.current;
        if (!doctorId) {
            setRows([]);
            setError(new Error('Missing doctor context'));
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const ensured = await PatientService.ensurePatientNumbers(doctorId);
            if (!ensured.success) {
                const patientError = new Error(ensured.message || 'Patient numbers require review');
                patientError.code = ensured.duplicatePatientNumbers?.length ? 'DUPLICATE_PATIENT_NUMBERS' : 'PATIENT_LOAD_FAILED';
                throw patientError;
            }
            const builder = createPatientDirectoryBuilder(ensured.patients);
            await PrescriptionService.scanPatientRelationshipsByDoctor(doctorId, builder.addPrescription);
            if (requestId !== requestRef.current) return;
            setRows(builder.finish());
        } catch (loadError) {
            if (requestId !== requestRef.current) return;
            setRows([]);
            setError(loadError);
        } finally {
            if (requestId === requestRef.current) setLoading(false);
        }
    }, [doctorId]);

    useEffect(() => {
        load();
        return () => { requestRef.current += 1; };
    }, [load]);

    const filteredRows = useMemo(() => filterPatientDirectory(rows, query), [rows, query]);
    return { rows, filteredRows, query, setQuery, loading, error, retry: load };
};

export default usePatientsDirectory;
