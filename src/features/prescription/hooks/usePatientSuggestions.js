import { useEffect, useState } from 'react';
import { PatientService } from '../../../services/PatientService';

const usePatientSuggestions = ({ doctorId, patientName }) => {
    const [patientSuggestions, setPatientSuggestions] = useState([]);
    const [patientSuggestionsOpen, setPatientSuggestionsOpen] = useState(false);

    useEffect(() => {
        if (!doctorId) return;
        const term = patientName.trim();
        if (!term) {
            setPatientSuggestions([]);
            setPatientSuggestionsOpen(false);
            return;
        }
        const timer = setTimeout(async () => {
            const results = await PatientService.findPatientsByNamePrefix(doctorId, term, 5);
            const nq = (term || '').trim().toLowerCase();
            const norm = (value) => String(value || '').toLowerCase();
            if (!nq) {
                setPatientSuggestions(results);
                return;
            }
            const starts = results.filter((item) => norm(item.name).startsWith(nq));
            const contains = results.filter((item) => !norm(item.name).startsWith(nq) && norm(item.name).includes(nq));
            const otherMatches = results.filter((item) => !starts.includes(item) && !contains.includes(item));
            setPatientSuggestions(starts.concat(contains, otherMatches));
        }, 200);
        return () => clearTimeout(timer);
    }, [patientName, doctorId]);

    const openPatientSuggestions = () => setPatientSuggestionsOpen(true);
    const closePatientSuggestions = () => setPatientSuggestionsOpen(false);
    const clearPatientSuggestions = () => setPatientSuggestions([]);

    return {
        patientSuggestions,
        patientSuggestionsOpen,
        openPatientSuggestions,
        closePatientSuggestions,
        clearPatientSuggestions
    };
};

export default usePatientSuggestions;
