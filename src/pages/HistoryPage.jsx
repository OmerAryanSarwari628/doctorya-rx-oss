import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, EyeOff, List, X } from 'lucide-react';
import { PrescriptionService } from '../services/PrescriptionService';
import { PatientService } from '../services/PatientService';
import { LicenseService } from '../services/LicenseService';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { checkAndUpdateTimeGuard } from '../utils/timeGuard';
import TimeGuardBanner from '../components/TimeGuardBanner';
import { formatPatientNumber, getPrescriptionPatientId } from '../features/patients/utils/patientIdentity';
import { PATIENT_ADDRESS_MAX_LENGTH, clampPatientAddressInput } from '../features/patients/utils/patientAddress';
import { parsePatientNumberSearch } from '../features/patients/utils/patientNumber';
import { normalizeBaseText } from '../utils/normalizeText';
import HistoryToolbar from '../features/history/components/HistoryToolbar';
import HistoryGrid from '../features/history/components/HistoryGrid';
import HistoryList from '../features/history/components/HistoryList';
import { getLocalDayBounds, isSameLocalDay } from '../utils/localDate';

const HISTORY_LOCALES = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' };
const FILTER_DEBOUNCE_MS = 200;
const normalize = (value) => value?.trim().toLowerCase().replace(/\s+/g, ' ') || '';
const getDiagnosisValues = (prescription) => (
    Array.isArray(prescription?.diagnosis)
        ? prescription.diagnosis
            .filter((value) => typeof value === 'string')
            .map((value) => value.trim().replace(/\s+/g, ' '))
            .filter(Boolean)
        : []
);

const HistoryPage = () => {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();

    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';
    const timeGuardMessage = 'ساعت سیستم شما عقب‌تر از زمان ثبت‌شده است. لطفاً ساعت را روی Automatic/Auto تنظیم کنید یا زمان را درست کنید و دوباره تلاش کنید. Windows: Settings → Time & language → Date & time → Set time automatically';
    const licenseRequiredMessage = 'A valid license is required. Please activate your license to continue.';

    const [prescriptions, setPrescriptions] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [patientsMap, setPatientsMap] = useState({});
    const [patientFilter, setPatientFilter] = useState(() => location.state?.patientFilter || null);

    // Filter states
    const [showFilters, setShowFilters] = useState(false);
    const [dateMode, setDateMode] = useState(() => searchParams.get('view') === 'all' ? 'range' : 'today');
    const [specificDate, setSpecificDate] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [medicineFilter, setMedicineFilter] = useState('');
    const [debouncedMedicineFilter, setDebouncedMedicineFilter] = useState('');
    const [genderFilter, setGenderFilter] = useState('');
    const [diagnosisFilter, setDiagnosisFilter] = useState('');
    const [sortBy, setSortBy] = useState('date-desc');
    const [timeAnomaly, setTimeAnomaly] = useState(false);
    const [timeAnomalyMessage, setTimeAnomalyMessage] = useState('');
    const isAllView = searchParams.get('view') === 'all';
    const setView = (all) => setSearchParams(all ? { view: 'all' } : {}, { replace: true });
    const handleDateModeChange = (mode) => {
        setDateMode(mode);
        setView(mode !== 'today');
    };
    const handleSearchTermChange = (value) => {
        setSearchTerm(value);
        if (value.trim() && !isAllView) {
            setDateMode('range');
            setView(true);
        }
    };

    // Patient Manage Modal State
    const [isPatientModalOpen, setIsPatientModalOpen] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [patientForm, setPatientForm] = useState({ name: '', address: '', age: '', gender: 'Male' });
    const [patientModalLoading, setPatientModalLoading] = useState(false);

    useEffect(() => {
        if (user?.id) {
            loadHistory();
        }
    }, [user?.id]);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => setDebouncedSearchTerm(searchTerm), FILTER_DEBOUNCE_MS);
        return () => window.clearTimeout(timeoutId);
    }, [searchTerm]);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => setDebouncedMedicineFilter(medicineFilter), FILTER_DEBOUNCE_MS);
        return () => window.clearTimeout(timeoutId);
    }, [medicineFilter]);

    const loadHistory = async () => {
        setLoading(true);
        setLoadError(false);
        try {
            const patientLoad = (async () => {
                const ensured = await PatientService.ensurePatientNumbers(user.id);
                if (!ensured.success) throw new Error('Patient numbers require review');
                return ensured.patients;
            })();
            const [prescriptionsData, patientsData] = await Promise.all([
                PrescriptionService.getAllUnsortedByDoctor(user.id),
                patientLoad
            ]);
            
            // Create map for fast lookup: id -> patient
            const map = {};
            patientsData.forEach(p => {
                map[p.id] = p;
            });
            setPatientsMap(map);
            setPrescriptions(prescriptionsData);
        } catch (error) {
            console.error('Failed to load history', error);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    };

    const runTimeGuardCheck = () => {
        const result = checkAndUpdateTimeGuard();
        if (!result.ok) {
            setTimeAnomaly(true);
            setTimeAnomalyMessage(timeGuardMessage);
            return false;
        }
        setTimeAnomaly(false);
        setTimeAnomalyMessage('');
        return true;
    };

    useEffect(() => {
        runTimeGuardCheck();
    }, []);

    const handlePatientClick = async (e, prescription) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (!user?.id) return;

        setPatientModalLoading(true);
        setIsPatientModalOpen(true);
        setSelectedPatient(null);

        // Try to find patient by ID first
        let patient = null;
        if (prescription.patientId) {
            patient = await PatientService.getPatientById(user.id, prescription.patientId);
        }

        // Fallback: Try to find by name
        if (!patient && prescription.patient?.name) {
            patient = await PatientService.findPatientByName(user.id, prescription.patient.name);
        }

        if (patient) {
            setSelectedPatient(patient);
            setPatientForm({
                name: patient.name || '',
                address: patient.address || '',
                age: patient.age || '',
                gender: patient.gender || 'Male'
            });
        } else {
            // Show read-only/fallback state or create option
            // For now, we pre-fill form with prescription data but no ID (so it acts like "create new" or "just view")
            // But requirements say "Show read-only fallback... provide Create patient".
            // To keep it simple as requested: just show the form with data. If they save, we can create it.
            // However, to avoid complexity, let's just show what we have.
            setSelectedPatient({ isFallback: true }); // Marker for non-database patient
            setPatientForm({
                name: prescription.patient?.name || '',
                address: prescription.patient?.address || '',
                age: prescription.patient?.age || '',
                gender: prescription.patient?.gender || 'Male'
            });
        }
        setPatientModalLoading(false);
    };

    const handlePatientSave = async () => {
        if (!user?.id || !patientForm.name.trim()) return;

        setPatientModalLoading(true);
        try {
            if (selectedPatient?.id) {
                // Update existing
                const result = await PatientService.updatePatient(user.id, selectedPatient.id, {
                    name: patientForm.name,
                    address: patientForm.address,
                    age: patientForm.age ? Number(patientForm.age) : null,
                    gender: patientForm.gender
                });
                if (result.success) {
                    setIsPatientModalOpen(false);
                    loadHistory(); // Reload to reflect changes if needed (though usually prescription snapshots don't change, but we want to ensure consistency)
                } else {
                    alert(result.message || 'Failed to update patient');
                }
            } else {
                // Create new from fallback
                // Check if user wants to create? The requirements said "provide Create patient from this name (optional)".
                // Let's implicitly create/update if it's a fallback.
                const result = await PatientService.createPatient({
                    doctorId: user.id,
                    name: patientForm.name,
                    address: patientForm.address,
                    age: patientForm.age ? Number(patientForm.age) : null,
                    gender: patientForm.gender
                });
                if (result.success) {
                    setIsPatientModalOpen(false);
                    // We don't update old prescription snapshots, but new ones will use this patient.
                    alert(t('history.patientCreated'));
                } else {
                    alert(result.message || t('history.patientCreateFailed'));
                }
            }
        } catch (error) {
            console.error(error);
            alert(t('common.errorOccurred'));
        } finally {
            setPatientModalLoading(false);
        }
    };

    const handlePatientHide = async () => {
        if (!user?.id || !selectedPatient?.id) return;
        if (!window.confirm(t('history.hidePatientConfirm'))) return;

        setPatientModalLoading(true);
        try {
            const result = await PatientService.hidePatient(user.id, selectedPatient.id);
            if (result.success) {
                setIsPatientModalOpen(false);
            } else {
                alert(result.message || t('history.hidePatientFailed'));
            }
        } finally {
            setPatientModalLoading(false);
        }
    };

    const handleDelete = async (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (window.confirm(t('history.deleteConfirm'))) {
            const result = await PrescriptionService.delete(id, user.id);
            if (result.success) {
                loadHistory();
            } else {
                alert(t('history.deleteFailed'));
            }
        }
    };

    const handlePrint = async (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (!runTimeGuardCheck()) {
            return;
        }

        if (!user?.id) return;
        const doctorId = user.id;

        const licenseStatus = await LicenseService.getStatus(doctorId);
        if (!licenseStatus.licensed) {
            alert(t('license.licenseRequiredMessage', { defaultValue: licenseRequiredMessage }));
            navigate('/license', { replace: true });
            return;
        }

        navigate(`/app?edit=${id}&print=true`);
    };

    const clearFilters = () => {
        setSearchTerm('');
        setDebouncedSearchTerm('');
        setDateMode('today');
        setSpecificDate('');
        setDateFrom('');
        setDateTo('');
        setMedicineFilter('');
        setDebouncedMedicineFilter('');
        setGenderFilter('');
        setDiagnosisFilter('');
        setSortBy('date-desc');
        setPatientFilter(null);
        navigate('/app/history', { replace: true, state: null });
    };

    const getActiveFilterCount = () => {
        let count = 0;
        if (searchTerm) count++;
        if ((dateMode === 'specific' && specificDate) || (dateMode === 'range' && (dateFrom || dateTo))) count++;
        if (medicineFilter) count++;
        if (genderFilter) count++;
        if (diagnosisFilter) count++;
        if (patientFilter) count++;
        return count;
    };

    const getPatientName = useCallback((p) => {
        if (p.patientId && patientsMap[p.patientId]) {
            return patientsMap[p.patientId].name;
        }
        return p.patient?.name || '';
    }, [patientsMap]);

    const getPatientNumber = useCallback((prescription) => {
        const patientId = getPrescriptionPatientId(prescription);
        return patientId && patientsMap[patientId]
            ? formatPatientNumber(patientsMap[patientId].patientNumber)
            : '—';
    }, [patientsMap]);

    const patientFilterIds = useMemo(() => new Set(
        Array.isArray(patientFilter?.prescriptionIds)
            ? patientFilter.prescriptionIds.filter((value) => typeof value === 'string')
            : []
    ), [patientFilter]);

    const diagnosisOptions = useMemo(() => Array.from(prescriptions.reduce((options, prescription) => {
        getDiagnosisValues(prescription).forEach((value) => {
            const key = normalizeBaseText(value);
            if (key && !options.has(key)) options.set(key, value);
        });
        return options;
    }, new Map()).values()).sort((a, b) => a.localeCompare(b, HISTORY_LOCALES[i18n.language] || HISTORY_LOCALES.en)), [prescriptions, i18n.language]);

    const filteredPrescriptions = useMemo(() => {
        const normalizedSearchTerm = normalize(debouncedSearchTerm);
        const searchedPatientNumber = parsePatientNumberSearch(debouncedSearchTerm);
        const normalizedMedicineFilter = normalize(debouncedMedicineFilter);
        const normalizedDiagnosisFilter = normalizeBaseText(diagnosisFilter);
        const specificDateBounds = dateMode === 'specific' ? getLocalDayBounds(specificDate) : null;
        const dateFromBoundary = dateMode === 'range' ? getLocalDayBounds(dateFrom)?.start || null : null;
        const dateToBoundary = dateMode === 'range' ? getLocalDayBounds(dateTo)?.endExclusive || null : null;
        return prescriptions
        .filter(p => {
            const matchesPatient = !patientFilter || (
                typeof patientFilter.patientId === 'string'
                    ? getPrescriptionPatientId(p) === patientFilter.patientId && !!patientsMap[patientFilter.patientId]
                    : patientFilterIds.has(p.id)
            );
            const patientName = getPatientName(p);
            const patientId = getPrescriptionPatientId(p);
            const resolvedPatientNumber = patientId && patientsMap[patientId]?.patientNumber;
            const diagnosisValues = getDiagnosisValues(p);
            const normalizedDiagnoses = diagnosisValues.map(normalizeBaseText);
            const medicineNames = Array.isArray(p.medicines)
                ? p.medicines
                    .map((medicine) => typeof medicine?.name === 'string' ? normalize(medicine.name) : '')
                    .filter(Boolean)
                : [];
            
            // Search by patient name or ID
            const matchesSearch = !normalizedSearchTerm ||
                normalize(patientName).includes(normalizedSearchTerm) ||
                medicineNames.some((name) => name.includes(normalizedSearchTerm)) ||
                normalizedDiagnoses.some((value) => value.includes(normalizedSearchTerm)) ||
                (searchedPatientNumber !== null && resolvedPatientNumber === searchedPatientNumber);

            const matchesDiagnosis = !normalizedDiagnosisFilter ||
                normalizedDiagnoses.some((value) => value === normalizedDiagnosisFilter);

            // Filter by the selected local-calendar date mode.
            const prescriptionDate = new Date(p.createdAt);
            const matchesDate = dateMode === 'today'
                ? isSameLocalDay(prescriptionDate)
                : !specificDateBounds
                    ? (!dateFromBoundary || prescriptionDate >= dateFromBoundary)
                        && (!dateToBoundary || prescriptionDate < dateToBoundary)
                    : prescriptionDate >= specificDateBounds.start
                        && prescriptionDate < specificDateBounds.endExclusive;

            // Filter by medicine
            const matchesMedicine = !normalizedMedicineFilter ||
                medicineNames.some((name) => name.includes(normalizedMedicineFilter));

            // Filter by gender
            // Use resolved patient gender if available? The requirement only specified name.
            // But consistency suggests we should use resolved gender too if possible.
            // However, the stored gender in prescription is a snapshot.
            // Requirement says: "Improve Prescription History search/filter to use patientId first..."
            // Let's stick to name for search/display as explicitly requested.
            // For gender filter, we can stick to snapshot or use resolved.
            // Given "Old prescriptions may only have a typed patientName", let's use snapshot for filters to be safe unless we want to resolve everything.
            // But wait, if I updated the patient gender in the modal, I expect the filter to work on the new gender?
            // "Editing saves to Patients table and updates future autocomplete suggestions."
            // It doesn't explicitly say "updates history filters".
            // Let's stick to snapshot for gender filter to avoid confusion with old records that might not have patientId.
            const matchesGender = !genderFilter || p.patient?.gender === genderFilter;

            return matchesPatient && matchesSearch && matchesDiagnosis && matchesDate && matchesMedicine && matchesGender;
        })
        .sort((a, b) => {
            const nameA = getPatientName(a);
            const nameB = getPatientName(b);
            
            switch (sortBy) {
                case 'date-desc':
                    return new Date(b.createdAt) - new Date(a.createdAt);
                case 'date-asc':
                    return new Date(a.createdAt) - new Date(b.createdAt);
                case 'name-asc':
                    return nameA.localeCompare(nameB);
                case 'name-desc':
                    return nameB.localeCompare(nameA);
                default:
                    return 0;
            }
        });
    }, [prescriptions, patientsMap, patientFilter, patientFilterIds, debouncedSearchTerm, debouncedMedicineFilter, diagnosisFilter, dateMode, specificDate, dateFrom, dateTo, genderFilter, sortBy, getPatientName]);

    const todayPrescriptions = useMemo(() => dateMode === 'today' ? filteredPrescriptions : filteredPrescriptions.filter((prescription) => isSameLocalDay(prescription.createdAt)), [dateMode, filteredPrescriptions]);
    const visiblePrescriptions = isAllView ? filteredPrescriptions : todayPrescriptions;
    const todayLabel = useMemo(() => new Intl.DateTimeFormat(HISTORY_LOCALES[i18n.language] || HISTORY_LOCALES.en, { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' }).format(new Date()), [i18n.language]);

    const handleBack = () => {
        navigate('/app', { replace: true });
    };

    return (
        <div className="min-h-screen min-w-0">
            <div className="mx-auto max-w-[1600px] min-w-0">

                {/* Header */}
                <div className={`mb-5 flex items-center gap-3 ${rtlClass}`}>
                    <button type="button" onClick={handleBack} aria-label={t('history.backToPrescription')} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10">
                        <ArrowLeft size={20} className={isRtl ? 'rotate-180' : ''} />
                    </button>
                    <h1 className={`text-2xl font-extrabold text-slate-900 dark:text-white ${rtlClass}`}>{t('history.title')}</h1>
                </div>

                <TimeGuardBanner visible={timeAnomaly} onRecheck={runTimeGuardCheck} lang={i18n.language} />

                {patientFilter && (
                    <div className={`mb-4 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200 ${rtlClass}`}>
                        <span>{t('history.patientFilterActive')}</span>
                        <button type="button" onClick={() => { setPatientFilter(null); navigate(`/app/history${location.search}`, { replace: true, state: null }); }} className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/40"><X size={15} />{t('history.clearPatientFilter')}</button>
                    </div>
                )}

                <HistoryToolbar t={t} searchTerm={searchTerm} setSearchTerm={handleSearchTermChange} showFilters={showFilters} setShowFilters={setShowFilters} activeFilterCount={getActiveFilterCount()} dateMode={dateMode} setDateMode={handleDateModeChange} specificDate={specificDate} setSpecificDate={setSpecificDate} dateFrom={dateFrom} setDateFrom={setDateFrom} dateTo={dateTo} setDateTo={setDateTo} medicineFilter={medicineFilter} setMedicineFilter={setMedicineFilter} genderFilter={genderFilter} setGenderFilter={setGenderFilter} diagnosisFilter={diagnosisFilter} setDiagnosisFilter={setDiagnosisFilter} diagnosisOptions={diagnosisOptions} sortBy={sortBy} setSortBy={setSortBy} clearFilters={clearFilters} />

                <div className={`mb-4 flex flex-wrap items-center justify-between gap-3 ${rtlClass}`}><div className="flex items-center gap-2"><CalendarDays size={19} className="text-[#0077B6]" /><div><h2 className="font-bold text-slate-900 dark:text-white">{isAllView ? t('history.allRecords') : todayLabel}</h2><p className="text-sm text-slate-500" aria-live="polite">{isAllView ? t('history.allRecordsCount', { count: filteredPrescriptions.length }) : t('history.todayRecordsCount', { count: todayPrescriptions.length })}</p></div></div><button type="button" aria-pressed={isAllView} onClick={() => handleDateModeChange(isAllView ? 'today' : 'range')} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#00B4D8]/40 px-4 py-2 text-sm font-bold text-[#0077B6] hover:bg-[#CAF0F8]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] dark:text-[#00B4D8]"><List size={17} />{isAllView ? t('history.backToToday') : t('history.viewAllRecords')}</button></div>

                {loading ? <div className={`rounded-2xl border border-slate-200 bg-white py-16 text-center text-slate-500 dark:border-white/10 dark:bg-white/5 ${rtlClass}`}>{t('history.loading')}</div> : loadError ? <div className={`rounded-2xl border border-red-200 bg-red-50 py-12 text-center text-red-700 dark:border-red-900 dark:bg-red-950/20 dark:text-red-300 ${rtlClass}`} role="alert"><p>{t('history.loadError')}</p><button type="button" onClick={loadHistory} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{t('history.retry')}</button></div> : visiblePrescriptions.length === 0 ? <div className={`doctorya-card py-16 text-center text-slate-500 ${rtlClass}`}><p>{prescriptions.length === 0 ? t('history.noResults') : filteredPrescriptions.length === 0 ? t('history.noFilterResults') : t('history.noRecordsToday')}</p>{!isAllView && <button type="button" onClick={() => handleDateModeChange('range')} className="mt-4 font-bold text-[#0077B6] hover:underline dark:text-[#00B4D8]">{t('history.viewAllRecords')}</button>}</div> : isAllView ? <HistoryList prescriptions={visiblePrescriptions} getPatientName={getPatientName} getPatientNumber={getPatientNumber} t={t} locale={HISTORY_LOCALES[i18n.language] || HISTORY_LOCALES.en} timeAnomaly={timeAnomaly} onPatientClick={handlePatientClick} onPrint={handlePrint} onDelete={handleDelete} /> : <HistoryGrid prescriptions={visiblePrescriptions} getPatientName={getPatientName} getPatientNumber={getPatientNumber} t={t} locale={HISTORY_LOCALES[i18n.language] || HISTORY_LOCALES.en} isRtl={isRtl} timeAnomaly={timeAnomaly} onPatientClick={handlePatientClick} onPrint={handlePrint} onDelete={handleDelete} />}

                {/* Patient Manage Modal */}
                {isPatientModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                            {/* Header */}
                            <div className="flex justify-between items-center p-4 border-b border-gray-100 dark:border-white/10">
                                <h3 className="text-lg font-bold text-gray-800 dark:text-white">
                                    {selectedPatient?.isFallback ? t('history.createPatient') : t('history.editPatient')}
                                </h3>
                                <button 
                                    onClick={() => setIsPatientModalOpen(false)}
                                    aria-label={t('history.closeDialog')}
                                    className="p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors"
                                >
                                    <X size={20} className="text-gray-500" />
                                </button>
                            </div>
                            
                            {/* Body */}
                            <div className="p-6 space-y-4">
                                {patientModalLoading && (
                                    <div className="absolute inset-0 bg-white/50 dark:bg-gray-800/50 flex items-center justify-center z-10">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                                    </div>
                                )}
                                
                                <div>
                                    <label className={`block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 ${rtlClass}`}>
                                        {t('prescription.patientName')}
                                    </label>
                                    <input
                                        type="text"
                                        value={patientForm.name}
                                        onChange={(e) => setPatientForm({...patientForm, name: e.target.value})}
                                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none dark:bg-white/5 dark:border-gray-600 dark:text-white ${rtlClass}`}
                                        placeholder={t('prescription.namePlaceholder')}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="history-patient-address" className={`block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 ${rtlClass}`}>
                                        {t('prescription.patientAddress')}
                                    </label>
                                    <input
                                        id="history-patient-address"
                                        type="text"
                                        dir="auto"
                                        autoComplete="off"
                                        value={patientForm.address || ''}
                                        maxLength={PATIENT_ADDRESS_MAX_LENGTH}
                                        onChange={(event) => setPatientForm({ ...patientForm, address: clampPatientAddressInput(event.target.value) })}
                                        className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none dark:bg-white/5 dark:border-gray-600 dark:text-white ${rtlClass}`}
                                    />
                                </div>
                                
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={`block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 ${rtlClass}`}>
                                            {t('prescription.age')}
                                        </label>
                                        <input
                                            type="number"
                                            value={patientForm.age}
                                            onChange={(e) => setPatientForm({...patientForm, age: e.target.value})}
                                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none dark:bg-white/5 dark:border-gray-600 dark:text-white ${rtlClass}`}
                                            placeholder={t('prescription.agePlaceholder')}
                                        />
                                    </div>
                                    <div>
                                        <label className={`block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 ${rtlClass}`}>
                                            {t('prescription.gender')}
                                        </label>
                                        <select
                                            value={patientForm.gender}
                                            onChange={(e) => setPatientForm({...patientForm, gender: e.target.value})}
                                            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none dark:bg-white/5 dark:border-gray-600 dark:text-white ${rtlClass}`}
                                        >
                                            <option value="Male">{t('prescription.male')}</option>
                                            <option value="Female">{t('prescription.female')}</option>
                                            <option value="Child">{t('prescription.child')}</option>
                                        </select>
                                    </div>
                                </div>

                                {selectedPatient?.isFallback && (
                                    <div className={`bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg text-sm text-blue-700 dark:text-blue-300 ${rtlClass}`}>
                                        {t('history.patientNotSaved')}
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="flex items-center justify-between p-4 border-t border-gray-100 dark:border-white/10 bg-gray-50 dark:bg-white/5">
                                <div>
                                    {!selectedPatient?.isFallback && (
                                        <button
                                            onClick={handlePatientHide}
                                            className="flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg text-sm font-medium transition-colors"
                                            title={t('history.hide')}
                                        >
                                            <EyeOff size={16} />
                                            {t('history.hide')}
                                        </button>
                                    )}
                                </div>
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={() => setIsPatientModalOpen(false)}
                                        className="px-4 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 rounded-lg font-medium transition-colors"
                                    >
                                        {t('btn.cancel')}
                                    </button>
                                    <button
                                        onClick={handlePatientSave}
                                        disabled={!patientForm.name.trim()}
                                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {selectedPatient?.isFallback ? t('history.create') : t('btn.saveChanges')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
};

export default HistoryPage;
