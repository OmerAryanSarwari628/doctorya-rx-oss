import { shouldOpenNextPatient, openPrintDialog } from '../features/prescription/utils/afterPrint';
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Printer, Plus, LogOut, MapPin, Phone, RotateCcw } from 'lucide-react';
import { useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import { MedicineService } from '../services/MedicineService';
import { DiagnosisService, FindingsService } from '../services/DataService';
import { PrescriptionService } from '../services/PrescriptionService';
import { LicenseService } from '../services/LicenseService';
import { PatientService } from '../services/PatientService';
import { hasUnchangedPatientAddress, normalizePatientAddress } from '../features/patients/utils/patientAddress';
import { checkAndUpdateTimeGuard } from '../utils/timeGuard';
import TimeGuardBanner from '../components/TimeGuardBanner';
import { toTitleCase } from '../utils/normalizeText';
import { getInstructionLang } from '../utils/textUtils';
import { getDualPrescriptionDateDisplay } from '../utils/prescriptionDate';
import { formatDateTime12Hour } from '../utils/localDate';
import { usageStore } from '../utils/usageStore';
import PrescriptionHeader from '../components/prescription/PrescriptionHeader';
import {
    ALLOWED_INSTRUCTION_LANGUAGE_VALUES,
    CURRENT_SUPPORTED_PAPER_SIZE,
    PATIENT_NAME_MAX_LENGTH,
    PREDEFINED_MEDICINE_TYPES,
    TYPOGRAPHY_COLOR_PRESETS
} from '../features/prescription/constants';
import {
    appendUniqueCaseInsensitive,
    clampRxText,
    getLocalTodayISODate,
    getPatientAgeNumber,
    hasMedicineDuplicate,
    includesCaseInsensitive,
    normalizeCustomOptionValue,
    sanitizePatientAgeInput,
    sanitizePatientNameInput,
    sanitizeQty
} from '../features/prescription/utils/formUtils';
import {
    DeleteMedicineDialog,
    NewPrescriptionDialog,
    PatientIntentDialog,
    PatientInfoRequiredDialog
} from '../features/prescription/components/PrescriptionDialogs';
import PatientInfoSection from '../features/prescription/components/PatientInfoSection';
import MedicineEntrySection from '../features/prescription/components/MedicineEntrySection';
import ClinicalDetailsSection from '../features/prescription/components/ClinicalDetailsSection';
import MedicineListSection from '../features/prescription/components/MedicineListSection';
import MedicineEditDialog from '../features/prescription/components/MedicineEditDialog';
import usePatientSuggestions from '../features/prescription/hooks/usePatientSuggestions';
import WaitingDraftActions from '../features/prescription/components/WaitingDraftActions';
import { DraftService } from '../services/DraftService';
import usePrescriptionDraft, { blankMedicine } from '../features/prescription/hooks/usePrescriptionDraft';
import usePrescriptionPrintSettings from '../features/prescription/hooks/usePrescriptionPrintSettings';
import usePrescriptionTypographyControls from '../features/prescription/hooks/usePrescriptionTypographyControls';
import usePrescriptionTypographyPreferences from '../features/prescription/hooks/usePrescriptionTypographyPreferences';
import {
    getTypographyColorContrastRatio,
    getTypographyTargetClass,
    getTypographyTargetStyle
} from '../features/prescription/utils/typographyPreferences';
import {
    buildPrescriptionData,
    serializePrescriptionComparisonSnapshot
} from '../features/prescription/utils/prescriptionData';
import {
    persistPrintSessionPrescription,
    runWithPrintInFlightGuard
} from '../features/prescription/utils/printSession';
import { formatPatientNumber } from '../features/patients/utils/patientIdentity';

const PrescriptionPrintTemplate = () => import('../components/PrescriptionPrintTemplate');
const ClassicPrintTemplate = () => import('../components/ClassicPrintTemplate');
const ModernPrintTemplate = () => import('../components/ModernPrintTemplate');
const ClinicalPrintTemplate = () => import('../components/ClinicalPrintTemplate');
const SignaturePrintTemplate = () => import('../components/SignaturePrintTemplate');
const PulsePrintTemplate = () => import('../components/PulsePrintTemplate');
const PrePrintedPrintTemplate = () => import('../components/PrePrintedPrintTemplate');

const PRINT_TEMPLATE_LOADERS = {
    standard: PrescriptionPrintTemplate,
    modern: ModernPrintTemplate,
    classic: ClassicPrintTemplate,
    clinical: ClinicalPrintTemplate,
    signature: SignaturePrintTemplate,
    pulse: PulsePrintTemplate
};

const readSavedInstructionLanguage = () => {
    const saved = localStorage.getItem('doctorya_instruction_lang');
    return ALLOWED_INSTRUCTION_LANGUAGE_VALUES.includes(saved) ? saved : 'follow_ui';
};
const PrescriptionPage = ({ embeddedInShell = false }) => {
    const { user } = useAuth();
    const { t, i18n } = useTranslation();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const location = useLocation();
    const editId = searchParams.get('edit');

    // Track last saved state to prevent duplicate saves on print
    const lastSavedStateRef = useRef(null);
    const activePrescriptionRef = useRef({ id: null, createdAt: null, preserveCreatedAt: false });
    const [licenseGateState, setLicenseGateState] = useState('checking');
    const [timeAnomaly, setTimeAnomaly] = useState(false);
    const [timeAnomalyMessage, setTimeAnomalyMessage] = useState('');
    const [instructionLangSetting] = useState(readSavedInstructionLanguage);
    const {
        printTemplateMode,
        selectedDesignTheme,
        printPatientRow,
        prePrintedTopMm,
        prePrintedLeftMm,
        prePrintedPatientRowFields,
        prePrintedLayoutConfig
    } = usePrescriptionPrintSettings({ doctorId: user?.id });
    const effectivePrintLayoutConfig = useMemo(() => ({
        ...prePrintedLayoutConfig,
        pageSize: CURRENT_SUPPORTED_PAPER_SIZE
    }), [prePrintedLayoutConfig]);
    const {
        typographyTargetScales,
        setTypographyTargetScales,
        typographyTargetStyles,
        setTypographyTargetStyles
    } = usePrescriptionTypographyPreferences({ doctorId: user?.id });
    const [activeTypographyTarget, setActiveTypographyTarget] = useState(null);
    const [typographyControlPosition, setTypographyControlPosition] = useState(null);
    const [isAlignmentTestPrint, setIsAlignmentTestPrint] = useState(false);
    const [printDocumentData, setPrintDocumentData] = useState(null);
    const [PrintDocumentComponent, setPrintDocumentComponent] = useState(null);

    // State for Patient Info
    const [patient, setPatient] = useState({
        name: '',
        address: '',
        age: '',
        gender: 'Male',
        patientId: null,
        date: getLocalTodayISODate()
    });
    const [patientNumber, setPatientNumber] = useState(null);
    const [patientIntentConflict, setPatientIntentConflict] = useState(null);
    const [pendingIntentPatient, setPendingIntentPatient] = useState(null);
    const {
        patientSuggestions,
        patientSuggestionsOpen,
        openPatientSuggestions,
        closePatientSuggestions,
        clearPatientSuggestions
    } = usePatientSuggestions({
        doctorId: user?.id,
        patientName: patient.name
    });
    const patientDualDateDisplay = useMemo(() => getDualPrescriptionDateDisplay(patient.date), [patient.date]);
    // State for Vitals
    const [vitals, setVitals] = useState({
        bp: '',
        hr: '',
        pr: '',
        rr: '',
        temp: '',
        weight: ''
    });

    // State for Medicines
    const [medicines, setMedicines] = useState([]);
    const [currentMed, setCurrentMed] = useState(blankMedicine);
    const [customInstructionValues, setCustomInstructionValues] = useState([]);
    const [customMedicineTypeValues, setCustomMedicineTypeValues] = useState([]);
    const [rxFieldErrors, setRxFieldErrors] = useState({ type: false, name: false, quantity: false });
    const [rxDuplicateError, setRxDuplicateError] = useState(false);
    const [showInstructionSaveSuggestion, setShowInstructionSaveSuggestion] = useState(false);
    const [showMedicineTypeSaveSuggestion, setShowMedicineTypeSaveSuggestion] = useState(false);
    const [isCustomInstruction, setIsCustomInstruction] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingItemKey, setEditingItemKey] = useState(null);
    const [editDraft, setEditDraft] = useState(null);
    const [isEditCustomInstruction, setIsEditCustomInstruction] = useState(false);
    const [editDuplicateError, setEditDuplicateError] = useState(false);
    const [pendingMedicineDelete, setPendingMedicineDelete] = useState(null);
    const [isNewPrescriptionConfirmOpen, setIsNewPrescriptionConfirmOpen] = useState(false);
    const [isPatientInfoRequiredDialogOpen, setIsPatientInfoRequiredDialogOpen] = useState(false);

    // Refs for Keyboard Navigation
    const patientNameRef = useRef(null);
    const ageRef = useRef(null);
    const genderRef = useRef(null);
    const dateRef = useRef(null);
    const addressRef = useRef(null);

    // Vitals Refs
    const bpRef = useRef(null);
    const hrRef = useRef(null);
    const prRef = useRef(null);
    const rrRef = useRef(null);
    const tempRef = useRef(null);
    const wtRef = useRef(null);

    // Left Panel Refs
    const findingRef = useRef(null);
    const diagnosisRef = useRef(null);
    const notesRef = useRef(null);

    const typeRef = useRef(null);
    const nameRef = useRef(null);
    const qtyRef = useRef(null);
    const freqRef = useRef(null);
    const instructionRef = useRef(null);
    const addBtnRef = useRef(null);
    const editTypeRef = useRef(null);
    const editQtyRef = useRef(null);
    const newPrescriptionNoBtnRef = useRef(null);
    const newPrescriptionYesBtnRef = useRef(null);
    const deleteMedicineNoBtnRef = useRef(null);
    const deleteMedicineYesBtnRef = useRef(null);

    // State for Clinical Findings & Diagnosis / Assessment
    const [findings, setFindings] = useState([]);
    const [findingInput, setFindingInput] = useState('');
    const [diagnosis, setDiagnosis] = useState([]);
    const [diagnosisInput, setDiagnosisInput] = useState('');
    const [notes, setNotes] = useState('');
    const [existingPrescription, setExistingPrescription] = useState(null);

    const handlePrintRef = useRef(null);
    const printAttemptRef = useRef(false);
    const printInFlightRef = useRef(false);
    const activeEditIdRef = useRef(null);
    const typographyTouchTrackerRef = useRef({});
    
    // Refs to hold latest state for printing (avoids stale closures)
    const patientStateRef = useRef(patient);
    const vitalsStateRef = useRef(vitals);
    const medicinesStateRef = useRef(medicines);
    const findingsStateRef = useRef(findings);
    const diagnosisStateRef = useRef(diagnosis);
    const notesStateRef = useRef(notes);
    const localDateTrackerRef = useRef(getLocalTodayISODate());
    const [draftReady, setDraftReady] = useState(false);
    const didHydrateRef = useRef(false);
    const consumedPatientIntentRef = useRef(null);

    // Update state refs
    useEffect(() => { patientStateRef.current = patient; }, [patient]);
    useEffect(() => { vitalsStateRef.current = vitals; }, [vitals]);
    useEffect(() => { medicinesStateRef.current = medicines; }, [medicines]);
    useEffect(() => { findingsStateRef.current = findings; }, [findings]);
    useEffect(() => { diagnosisStateRef.current = diagnosis; }, [diagnosis]);
    useEffect(() => { notesStateRef.current = notes; }, [notes]);

    // Keep auto date in sync with local day rollover for a truly fresh prescription screen.
    useEffect(() => {
        const isFreshForm = () => {
            const currentPatient = patientStateRef.current || {};
            const currentVitals = vitalsStateRef.current || {};
            const currentFindings = findingsStateRef.current || [];
            const currentDiagnosis = diagnosisStateRef.current || [];
            const currentNotes = notesStateRef.current || '';
            const currentMedicines = medicinesStateRef.current || [];
            return !String(currentPatient.name || '').trim() &&
                !normalizePatientAddress(currentPatient.address) &&
                currentMedicines.length === 0 &&
                currentFindings.length === 0 &&
                currentDiagnosis.length === 0 &&
                !String(currentNotes || '').trim() &&
                !Object.values(currentVitals).some((value) => String(value || '').trim());
        };

        const syncDateWithLocalDay = () => {
            const previousLocalDay = localDateTrackerRef.current;
            const currentLocalDay = getLocalTodayISODate();
            if (currentLocalDay === previousLocalDay) return;
            localDateTrackerRef.current = currentLocalDay;

            if (editId || existingPrescription) return;
            if (!draftReady) return;
            if (!isFreshForm()) return;

            setPatient((prev) => (
                prev?.date === previousLocalDay
                    ? { ...prev, date: currentLocalDay }
                    : prev
            ));
        };

        const intervalId = setInterval(syncDateWithLocalDay, 60 * 1000);
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                syncDateWithLocalDay();
            }
        };

        document.addEventListener('visibilitychange', onVisibilityChange);
        syncDateWithLocalDay();

        return () => {
            clearInterval(intervalId);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [editId, existingPrescription, draftReady]);

    // Custom Styles for Line Clamp & Container Scaling
    const headerStyles = `
        /* Screen-only scaling for Rx Sheet (~110% feel) */
        .rx-sheet {
            max-width: clamp(900px, 92vw, 1100px);
            font-size: 1.08rem;
        }

        @media print {
            /* Ensure Screen Content is Hidden in Print */
            .rx-sheet {
                display: none !important;
            }
        }
    `;

    const timeGuardMessage = 'ساعت سیستم شما عقب‌تر از زمان ثبت‌شده است. لطفاً ساعت را روی Automatic/Auto تنظیم کنید یا زمان را درست کنید و دوباره تلاش کنید. Windows: Settings → Time & language → Date & time → Set time automatically';
    const licenseRequiredMessage = 'A valid license is required. Please activate your license to continue.';

    // Load existing prescription if editing
    useEffect(() => {
        let mounted = true;
        let timer;
        
        // Reset print attempt when editId changes
        printAttemptRef.current = false;
        if (activeEditIdRef.current !== editId) {
            activeEditIdRef.current = editId;
            activePrescriptionRef.current = { id: null, createdAt: null, preserveCreatedAt: false };
            lastSavedStateRef.current = null;
        }

        const initEdit = async () => {
            if (editId) {
                await loadPrescription(editId);
                
                if (!mounted) return;

                // If print=true in URL, trigger print after loading
                if (searchParams.get('print') === 'true' && !printAttemptRef.current) {
                    printAttemptRef.current = true; // Mark as attempted immediately to prevent double-fire
                    
                    // Short delay to ensure state is applied to DOM for printing
                    timer = setTimeout(async () => {
                        if (mounted && handlePrintRef.current) {
                            // Validate data before printing to avoid false positive alerts
                            const currentPatient = patientStateRef.current;
                            if (currentPatient && currentPatient.name) {
                                await handlePrintRef.current();
                            }

                            if (!mounted) return;
                            // Clear the print param so it doesn't print again on refresh
                            const newParams = new URLSearchParams(searchParams);
                            newParams.delete('print');
                            navigate(`?${newParams.toString()}`, { replace: true });
                        }
                    }, 500);
                }
            }
        };
        initEdit();

        return () => {
            mounted = false;
            if (timer) clearTimeout(timer);
        };
    }, [editId, searchParams]);

    useEffect(() => {
        if (!user?.id) return;
        refreshPrintStatus(user.id);
    }, [user?.id]);

    useEffect(() => {
        activePrescriptionRef.current = { id: null, createdAt: null, preserveCreatedAt: false };
        lastSavedStateRef.current = null;
    }, [user?.id]);

    useEffect(() => {
        runTimeGuardCheck();
    }, []);

    const editor = useMemo(() => ({
        currentMed, findingInput, diagnosisInput, isCustomInstruction, patientNumber,
        session: activePrescriptionRef.current, lastSaved: lastSavedStateRef.current
    }), [currentMed, findingInput, diagnosisInput, isCustomInstruction, patientNumber, patient]);
    const restoreEditor = (state = {}) => {
        setCurrentMed(state.currentMed || blankMedicine);
        setFindingInput(state.findingInput || '');
        setDiagnosisInput(state.diagnosisInput || '');
        setIsCustomInstruction(Boolean(state.isCustomInstruction));
        setPatientNumber(state.patientNumber ?? null);
        setRxFieldErrors({ type: false, name: false, quantity: false });
        setRxDuplicateError(false);
        setShowInstructionSaveSuggestion(false);
        setShowMedicineTypeSaveSuggestion(false);
        activePrescriptionRef.current = state.session || { id: null, createdAt: null, preserveCreatedAt: false };
        lastSavedStateRef.current = state.lastSaved ?? null;
    };
    const { clearDraft, snapshot, restore, hasContent } = usePrescriptionDraft({
        editor, restoreEditor,
        doctorId: user?.id,
        editId,
        existingPrescription,
        draftReady,
        setDraftReady,
        didHydrateRef,
        patient,
        vitals,
        findings,
        diagnosis,
        notes,
        medicines,
        setPatient,
        setVitals,
        setFindings,
        setDiagnosis,
        setNotes,
        setMedicines,
        normalizeMedicineItem: (medicine) => normalizeMedicineItem(medicine)
    });

    const handlePatientNameChange = (value) => {
        const sanitizedName = sanitizePatientNameInput(value);
        setPatient(prev => ({ ...prev, name: sanitizedName, patientId: null, address: prev.patientId ? '' : prev.address }));
        setPatientNumber(null);
        openPatientSuggestions();
    };

    const applyPatientNameTitleCase = () => {
        setPatient((currentPatient) => {
            if (currentPatient.patientId) return currentPatient;
            const formatted = sanitizePatientNameInput(toTitleCase(currentPatient.name));
            return formatted === currentPatient.name
                ? currentPatient
                : { ...currentPatient, name: formatted };
        });
    };

    const handleSelectPatient = (record) => {
        if (!record) return;
        setPatient(prev => ({
            ...prev,
            name: sanitizePatientNameInput(toTitleCase(record.name || '')),
            address: record.address || '',
            age: sanitizePatientAgeInput(record.age ?? ''),
            gender: record.gender ?? prev.gender,
            patientId: record.id
        }));
        setPatientNumber(record.patientNumber ?? null);
        clearPatientSuggestions();
        closePatientSuggestions();
        ageRef.current?.focus();
    };

    const handleCreatePatient = async (name, allowDuplicateName = false) => {
        if (!user?.id || !name.trim()) return;
        const formattedName = toTitleCase(name);
        const result = await PatientService.createPatient({
            doctorId: user.id,
            name: formattedName,
            address: patient.address,
            age: getPatientAgeNumber(patient.age),
            gender: patient.gender,
            allowDuplicateName
        });
        if (result.success) {
            setPatient(prev => ({ ...prev, name: formattedName, patientId: result.id }));
            setPatientNumber(result.patientNumber ?? null);
            clearPatientSuggestions();
            closePatientSuggestions();
            ageRef.current?.focus();
        }
    };

    const hasExactPatientMatch = (name, list) => {
        const normalized = name.trim().toLowerCase();
        if (!normalized) return false;
        return list.some(item => (item?.name || '').toLowerCase() === normalized);
    };

    useEffect(() => {
        let active = true;
        const resolvePatientNumber = async () => {
            if (!user?.id || !patient.patientId) {
                if (active) setPatientNumber(null);
                return;
            }
            const ensured = await PatientService.ensurePatientNumbers(user.id);
            if (!ensured.success) {
                if (active) setPatientNumber(null);
                return;
            }
            const record = await PatientService.getPatientById(user.id, patient.patientId);
            if (active) setPatientNumber(record && !record.isHidden ? record.patientNumber ?? null : null);
        };
        resolvePatientNumber();
        return () => { active = false; };
    }, [user?.id, patient.patientId]);

    const applyIntentPatient = (record) => {
        restore({});
        setPatient({
            name: sanitizePatientNameInput(toTitleCase(record.name || '')),
            address: record.address || '',
            age: sanitizePatientAgeInput(record.age ?? ''),
            gender: record.gender || 'Male',
            patientId: record.id,
            date: getLocalTodayISODate()
        });
        setPatientNumber(record.patientNumber ?? null);
        setExistingPrescription(null);
    };

    useEffect(() => {
        const requestedPatientId = location.state?.newPrescriptionPatientId;
        if (!draftReady || !user?.id || typeof requestedPatientId !== 'string' || consumedPatientIntentRef.current === requestedPatientId) return;
        consumedPatientIntentRef.current = requestedPatientId;
        let active = true;
        const handlePatientIntent = async () => {
            const ensured = await PatientService.ensurePatientNumbers(user.id);
            if (!ensured.success) {
                if (active) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
                return;
            }
            const record = await PatientService.getPatientById(user.id, requestedPatientId);
            if (!active) return;
            navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
            if (!record || record.isHidden || !Number.isInteger(record.patientNumber) || record.patientNumber < 1) return;
            setPendingIntentPatient(record);
            if (editId || existingPrescription) {
                setPatientIntentConflict('edit');
            } else if (!hasContent) {
                applyIntentPatient(record);
                setPendingIntentPatient(null);
            } else {
                setPatientIntentConflict(patient.patientId === record.id ? 'same' : 'other');
            }
        };
        handlePatientIntent();
        return () => { active = false; };
    }, [draftReady, user?.id, location.state, location.pathname, location.search, editId, existingPrescription]);

    const continuePatientIntent = () => {
        setPatientIntentConflict(null);
        setPendingIntentPatient(null);
    };
    const cancelPatientIntent = () => {
        setPatientIntentConflict(null);
        setPendingIntentPatient(null);
        navigate('/app/patients');
    };
    const startFreshForIntentPatient = async () => {
        if (!pendingIntentPatient || !user?.id) return;
        await clearDraft();
        applyIntentPatient(pendingIntentPatient);
        setPatientIntentConflict(null);
        setPendingIntentPatient(null);
    };

    const instructionLang = getInstructionLang(i18n.language, instructionLangSetting);
    const BASE_INSTRUCTION_OPTIONS = useMemo(() => ([
        { value: 'After Meal', label: i18n.t('prescription.afterMeal', { lng: instructionLang }) },
        { value: 'Before Meal', label: i18n.t('prescription.beforeMeal', { lng: instructionLang }) },
        { value: 'With Food', label: i18n.t('prescription.withFood', { lng: instructionLang }) },
        { value: 'At Bedtime', label: i18n.t('prescription.atBedtime', { lng: instructionLang }) },
        { value: 'With Water', label: i18n.t('prescription.withWater', { lng: instructionLang }) },
        { value: 'As Needed', label: i18n.t('prescription.asNeeded', { lng: instructionLang }) },
        { value: 'IV - ATD', label: i18n.t('prescription.ivAtd', { lng: instructionLang }) },
        { value: 'IM', label: i18n.t('prescription.im', { lng: instructionLang }) },
        { value: 'Vaginal', label: i18n.t('prescription.vaginal', { lng: instructionLang }) },
        { value: 'Topical', label: i18n.t('prescription.topical', { lng: instructionLang }) },
        { value: 'With Milk', label: i18n.t('prescription.withMilk', { lng: instructionLang }) }
    ]), [i18n, instructionLang]);
    const predefinedMedicineTypeSet = useMemo(() => new Set(PREDEFINED_MEDICINE_TYPES), [PREDEFINED_MEDICINE_TYPES]);
    const baseInstructionValueSet = useMemo(() => new Set(BASE_INSTRUCTION_OPTIONS.map((option) => option.value.toLowerCase())), [BASE_INSTRUCTION_OPTIONS]);

    useEffect(() => {
        if (!user?.id) {
            setCustomInstructionValues([]);
            setCustomMedicineTypeValues([]);
            return;
        }
        const instructionCounts = usageStore.getCounts(user.id, 'instruction');
        const nextInstructionValues = Object.keys(instructionCounts || {})
            .map((value) => normalizeCustomOptionValue(value))
            .filter((value) => value && value.toLowerCase() !== 'other')
            .filter((value) => !baseInstructionValueSet.has(value.toLowerCase()));
        const medicineTypeCounts = usageStore.getCounts(user.id, 'medicineType');
        const nextMedicineTypeValues = Object.keys(medicineTypeCounts || {})
            .map((value) => normalizeCustomOptionValue(value))
            .filter((value) => value && value.toLowerCase() !== 'other')
            .filter((value) => !predefinedMedicineTypeSet.has(value));
        setCustomInstructionValues(nextInstructionValues);
        setCustomMedicineTypeValues(nextMedicineTypeValues);
    }, [user?.id, baseInstructionValueSet, predefinedMedicineTypeSet]);

    // Map old medicine type values to new short forms for backward compatibility
    const normalizeMedicineType = (type) => {
        const typeMap = {
            'Tablet': 'Tab',
            'Capsule': 'Cap',
            'Syrup': 'Syp',
            'Injection': 'Inj',
            'Drops': 'Drop'
        };
        return typeMap[type] || type; // Return mapped value or original if not in map
    };

    const createMedicineId = () => `med-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const normalizeMedicineItem = (med = {}) => ({
        ...med,
        id: med.id ?? createMedicineId(),
        type: normalizeMedicineType(med.type || 'Tab'),
        name: med.name || '',
        quantity: med.quantity || '',
        frequency: med.frequency || '1-0-1',
        instructions: med.instructions || 'After Meal'
    });

    const medicineTypeOptions = useMemo(() => {
        const merged = [...PREDEFINED_MEDICINE_TYPES];
        for (const value of customMedicineTypeValues) {
            if (!includesCaseInsensitive(merged, value)) {
                merged.push(value);
            }
        }
        return [...merged, 'Other'];
    }, [PREDEFINED_MEDICINE_TYPES, customMedicineTypeValues]);
    const medicineTypeSelectableValues = useMemo(
        () => medicineTypeOptions.filter((option) => option !== 'Other'),
        [medicineTypeOptions]
    );
    const instructionOptions = useMemo(() => {
        const merged = [...BASE_INSTRUCTION_OPTIONS];
        for (const value of customInstructionValues) {
            if (!includesCaseInsensitive(merged.map((option) => option.value), value)) {
                merged.push({ value, label: value });
            }
        }
        return [...merged, { value: 'Other', label: i18n.t('prescription.other', { lng: instructionLang }) + '...' }];
    }, [BASE_INSTRUCTION_OPTIONS, customInstructionValues, i18n, instructionLang]);
    const isMedicineTypeOther = currentMed.type === 'Other' || currentMed.type === '' || !medicineTypeSelectableValues.includes(currentMed.type);
    const isEditMedicineTypeOther = editDraft ? (
        editDraft.type === 'Other' || editDraft.type === '' || !medicineTypeSelectableValues.includes(editDraft.type)
    ) : false;
    const customInstructionCandidate = normalizeCustomOptionValue(currentMed.instructions);
    const customMedicineTypeCandidate = normalizeCustomOptionValue(currentMed.type);
    const canSaveCustomInstruction =
        showInstructionSaveSuggestion &&
        isCustomInstruction &&
        customInstructionCandidate &&
        !instructionOptions.some((option) => option.value.toLowerCase() === customInstructionCandidate.toLowerCase());
    const canSaveCustomMedicineType =
        showMedicineTypeSaveSuggestion &&
        isMedicineTypeOther &&
        customMedicineTypeCandidate &&
        customMedicineTypeCandidate.toLowerCase() !== 'other' &&
        !medicineTypeSelectableValues.some((option) => option.toLowerCase() === customMedicineTypeCandidate.toLowerCase());
    const saveToDatabaseLabel = useMemo(() => {
        const lang = String(i18n.resolvedLanguage || i18n.language || 'en').toLowerCase();
        if (lang.startsWith('fa')) return 'در دیتابیس ذخیره شود';
        if (lang.startsWith('ps')) return 'په ډیټابیس کې خوندي شي';
        return 'Save to database';
    }, [i18n.language, i18n.resolvedLanguage]);
    const isPatientInfoRowRtl = useMemo(() => {
        const lang = String(i18n.resolvedLanguage || i18n.language || 'en').toLowerCase();
        return lang.startsWith('fa') || lang.startsWith('ps');
    }, [i18n.language, i18n.resolvedLanguage]);
    const resolveSelectableMedicineType = (value) => {
        const trimmed = normalizeCustomOptionValue(value);
        if (!trimmed) return 'Tab';
        const matched = medicineTypeSelectableValues.find(
            (option) => option.toLowerCase() === trimmed.toLowerCase()
        );
        return matched || 'Tab';
    };
    const resolveInstructionValue = (value) => {
        const trimmed = normalizeCustomOptionValue(value);
        if (!trimmed) return 'After Meal';
        const matched = instructionOptions.find(
            (option) => option.value !== 'Other' && option.value.toLowerCase() === trimmed.toLowerCase()
        );
        return matched?.value || 'After Meal';
    };
    const isCustomMedicineTypeOption = (option) =>
        customMedicineTypeValues.some((value) => value.toLowerCase() === String(option || '').toLowerCase());
    const isCustomInstructionOption = (option) =>
        customInstructionValues.some((value) => value.toLowerCase() === String(option?.value || '').toLowerCase());
    const buildDeleteOptionConfirmMessage = (optionLabel) => (
        `${t('prescription.deleteOptionConfirm')}\n${t('prescription.deleteOptionLabel', { option: optionLabel })}`
    );
    const handleDeleteCustomMedicineType = (option) => {
        if (!isCustomMedicineTypeOption(option)) return;
        const optionLabel = String(option || '');
        if (!window.confirm(buildDeleteOptionConfirmMessage(optionLabel))) return;
        setCustomMedicineTypeValues((prev) =>
            prev.filter((value) => value.toLowerCase() !== optionLabel.toLowerCase())
        );
        if (user?.id) {
            usageStore.remove(user.id, 'medicineType', optionLabel);
        }
        setCurrentMed((prev) => {
            if (prev.type.toLowerCase() !== optionLabel.toLowerCase()) return prev;
            return { ...prev, type: 'Tab' };
        });
        setEditDraft((prev) => {
            if (!prev) return prev;
            if ((prev.type || '').toLowerCase() !== optionLabel.toLowerCase()) return prev;
            return { ...prev, type: 'Tab' };
        });
    };
    const handleDeleteCustomInstruction = (option) => {
        const optionValue = String(option?.value || '');
        if (!isCustomInstructionOption(option)) return;
        if (!window.confirm(buildDeleteOptionConfirmMessage(optionValue))) return;
        setCustomInstructionValues((prev) =>
            prev.filter((value) => value.toLowerCase() !== optionValue.toLowerCase())
        );
        if (user?.id) {
            usageStore.remove(user.id, 'instruction', optionValue);
        }
        setCurrentMed((prev) => {
            if ((prev.instructions || '').toLowerCase() !== optionValue.toLowerCase()) return prev;
            return { ...prev, instructions: 'After Meal' };
        });
        setEditDraft((prev) => {
            if (!prev) return prev;
            if ((prev.instructions || '').toLowerCase() !== optionValue.toLowerCase()) return prev;
            return { ...prev, instructions: 'After Meal' };
        });
        setIsCustomInstruction(false);
        setIsEditCustomInstruction(false);
    };
    const getMedicineTypeOptionLabel = (opt) => {
        if (opt === 'Other') return t('prescription.other');
        if (predefinedMedicineTypeSet.has(opt)) {
            return t(`prescription.${opt.toLowerCase()}`);
        }
        return opt;
    };

    const saveCustomInstructionValue = () => {
        const trimmed = clampRxText(normalizeCustomOptionValue(currentMed.instructions));
        if (!trimmed) return;
        if (instructionOptions.some((option) => option.value.toLowerCase() === trimmed.toLowerCase())) return;
        setCustomInstructionValues((prev) => appendUniqueCaseInsensitive(prev, trimmed));
        if (user?.id) {
            usageStore.bump(user.id, 'instruction', trimmed);
        }
        setCurrentMed((prev) => ({ ...prev, instructions: trimmed }));
        setIsCustomInstruction(false);
        setShowInstructionSaveSuggestion(false);
    };

    const saveCustomMedicineTypeValue = () => {
        const trimmed = clampRxText(normalizeCustomOptionValue(currentMed.type));
        if (!trimmed) return;
        if (trimmed.toLowerCase() === 'other') return;
        if (medicineTypeSelectableValues.some((option) => option.toLowerCase() === trimmed.toLowerCase())) return;
        setCustomMedicineTypeValues((prev) => appendUniqueCaseInsensitive(prev, trimmed));
        if (user?.id) {
            usageStore.bump(user.id, 'medicineType', trimmed);
        }
        setCurrentMed((prev) => ({ ...prev, type: trimmed }));
        setShowMedicineTypeSaveSuggestion(false);
    };

    const loadPrescription = async (id) => {
        try {
            const data = await PrescriptionService.getById(id);
            if (data) {
                const linkedPatientId = data.patient?.patientId ?? data.patientId ?? null;
                const linkedPatient = !Object.prototype.hasOwnProperty.call(data.patient || {}, 'address') && linkedPatientId && user?.id
                    ? await PatientService.getPatientById(user.id, linkedPatientId)
                    : null;
                activePrescriptionRef.current = {
                    id: data.id || id,
                    createdAt: data.createdAt,
                    preserveCreatedAt: true
                };
                setExistingPrescription(data);
                setPatient({
                    name: '',
                    address: linkedPatient?.address || '',
                    age: '',
                    gender: 'Male',
                    date: getLocalTodayISODate(),
                    ...data.patient,
                    patientId: linkedPatientId
                });
                setVitals({ bp: '', hr: '', pr: '', rr: '', temp: '', weight: '', ...(data.vitals || {}) });
                // Normalize medicine types for backward compatibility
                const normalizedMedicines = (data.medicines || []).map(normalizeMedicineItem);
                setMedicines(normalizedMedicines);
                setFindings(data.findings || []);
                setDiagnosis(data.diagnosis || []);
                setNotes(data.notes || '');
            }
        } catch (error) {
            console.error('Error loading prescription:', error);
            alert(t('prescription.loadFailed'));
        }
    };

    const handleAddMedicine = () => {
        const formattedName = clampRxText(toTitleCase(currentMed.name));
        const trimmedType = clampRxText(currentMed.type.trim());
        const sanitizedQuantity = sanitizeQty(currentMed.quantity);
        const nextErrors = {
            type: !trimmedType,
            name: !formattedName,
            quantity: !sanitizedQuantity
        };
        setRxFieldErrors(nextErrors);
        setRxDuplicateError(false);
        if (nextErrors.type || nextErrors.name || nextErrors.quantity) {
            if (nextErrors.type) {
                typeRef.current?.focus();
            } else if (nextErrors.name) {
                nameRef.current?.focus();
            } else if (nextErrors.quantity) {
                qtyRef.current?.focus();
            }
            return;
        }
        if (hasMedicineDuplicate(medicines, formattedName, trimmedType)) {
            setRxDuplicateError(true);
            return;
        }
        if (!sanitizedQuantity) {
            qtyRef.current?.focus();
            return;
        }

        const medicineToAdd = {
            ...currentMed,
            name: formattedName,
            type: trimmedType,
            quantity: sanitizedQuantity,
            instructions: clampRxText(currentMed.instructions || 'After Meal'),
            id: createMedicineId()
        };

        setMedicines([...medicines, medicineToAdd]);

        // Reset fields but keep the type for convenience
        setCurrentMed({
            ...currentMed,
            type: resolveSelectableMedicineType(currentMed.type),
            name: '',
            quantity: '',
            instructions: 'After Meal'
        });
        setIsCustomInstruction(false);
        setShowInstructionSaveSuggestion(false);
        setShowMedicineTypeSaveSuggestion(false);
        setRxFieldErrors({ type: false, name: false, quantity: false });
        setRxDuplicateError(false);

        // Reset focus to Type
        if (typeRef.current) {
            typeRef.current.focus();
        }
    };

    const applyMedicineNameTitleCase = () => {
        const formatted = toTitleCase(currentMed.name);
        if (formatted !== currentMed.name) {
            setCurrentMed(prev => ({ ...prev, name: formatted }));
        }
    };

    const openEdit = (med) => {
        const draft = normalizeMedicineItem(med);
        setEditingItemKey(draft.id);
        setEditDraft({ ...draft });
        setIsEditCustomInstruction(!instructionOptions.some((o) => o.value === draft.instructions));
        setEditDuplicateError(false);
        setIsEditOpen(true);
    };

    const closeEdit = () => {
        setIsEditOpen(false);
        setEditingItemKey(null);
        setEditDraft(null);
        setIsEditCustomInstruction(false);
        setEditDuplicateError(false);
    };

    const openMedicineDeleteConfirm = (med) => {
        setPendingMedicineDelete(med || null);
    };

    const closeMedicineDeleteConfirm = () => {
        setPendingMedicineDelete(null);
    };

    const confirmMedicineDelete = () => {
        if (!pendingMedicineDelete?.id) {
            closeMedicineDeleteConfirm();
            return;
        }
        setMedicines((prev) => prev.filter((m) => m.id !== pendingMedicineDelete.id));
        closeMedicineDeleteConfirm();
    };

    const saveEdit = () => {
        if (!editDraft || editingItemKey === null || editingItemKey === undefined) return;
        const formattedName = clampRxText(toTitleCase(editDraft.name));
        if (!formattedName) return;
        const trimmedType = clampRxText((editDraft.type || '').trim());
        if (!trimmedType) {
            alert(t('prescription.selectType'));
            return;
        }
        const sanitizedQuantity = sanitizeQty(editDraft.quantity);
        if (!sanitizedQuantity) {
            editQtyRef.current?.focus();
            return;
        }
        if (!medicines.some((m) => m.id === editingItemKey)) {
            closeEdit();
            return;
        }
        if (hasMedicineDuplicate(medicines, formattedName, trimmedType, editingItemKey)) {
            setEditDuplicateError(true);
            return;
        }
        setMedicines((prev) => prev.map((m) => (
            m.id === editingItemKey
                ? {
                    ...m,
                    ...editDraft,
                    name: formattedName,
                    type: trimmedType,
                    quantity: sanitizedQuantity,
                    instructions: clampRxText(editDraft.instructions || 'After Meal')
                }
                : m
        )));
        closeEdit();
    };

    useEffect(() => {
        if (!isEditOpen) return;
        document.body.style.overflow = 'hidden';
        const timer = setTimeout(() => {
            editQtyRef.current?.focus();
        }, 0);
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                closeEdit();
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => {
            clearTimeout(timer);
            document.body.style.overflow = 'unset';
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isEditOpen]);

    useEffect(() => {
        if (!isNewPrescriptionConfirmOpen) return;
        const timer = setTimeout(() => {
            newPrescriptionNoBtnRef.current?.focus();
        }, 0);
        return () => clearTimeout(timer);
    }, [isNewPrescriptionConfirmOpen]);

    useEffect(() => {
        if (!pendingMedicineDelete) return;
        const timer = setTimeout(() => {
            deleteMedicineNoBtnRef.current?.focus();
        }, 0);
        return () => clearTimeout(timer);
    }, [pendingMedicineDelete]);

    // Enter-only: move focus to next field. Does not touch Arrow/Tab (native select behavior preserved).
    // Rx Add-Row Navigation Helper
    const handleRxArrowNav = (e, prevRef, nextRef) => {
        if (e.key === 'ArrowLeft') {
            if (prevRef && prevRef.current) {
                // If text input, only move if cursor is at start
                if (e.target.type === 'text' || e.target.type === 'number' || e.target.tagName === 'INPUT') {
                    if (e.target.selectionStart === 0 && e.target.selectionEnd === 0) {
                        e.preventDefault();
                        prevRef.current.focus();
                    }
                } else {
                    // For buttons/dropdown triggers: only move if dropdown is CLOSED (not expanded)
                    const expanded = e.target.getAttribute('aria-expanded');
                    if (expanded !== 'true') {
                        e.preventDefault();
                        prevRef.current.focus();
                    }
                }
            }
        } else if (e.key === 'ArrowRight') {
            if (nextRef && nextRef.current) {
                // If text input, only move if cursor is at end
                if (e.target.type === 'text' || e.target.type === 'number' || e.target.tagName === 'INPUT') {
                    if (e.target.selectionStart === e.target.value.length && e.target.selectionEnd === e.target.value.length) {
                        e.preventDefault();
                        nextRef.current.focus();
                    }
                } else {
                    // For buttons/dropdown triggers: only move if dropdown is CLOSED
                    const expanded = e.target.getAttribute('aria-expanded');
                    if (expanded !== 'true') {
                        e.preventDefault();
                        nextRef.current.focus();
                    }
                }
            }
        }
        // Fallback to existing Enter behavior
        if (e.key === 'Enter') {
            e.preventDefault();
            nextRef?.current?.focus();
        }
    };

    const handleKeyDown = (e, nextRef) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (nextRef?.current) nextRef.current.focus();
    };

    const handleFieldNavKeyDown = (e, prevRef, nextRef) => {
        if (e.key === 'Enter' || e.key === 'ArrowDown') {
            e.preventDefault();
            nextRef?.current?.focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            prevRef?.current?.focus();
        }
    };

    const handleDialogYesNoArrowNav = (e, leftRef, rightRef) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            leftRef?.current?.focus();
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            rightRef?.current?.focus();
        }
    };

    const handleMedicineSelect = (med) => {
        const nextName = clampRxText(toTitleCase(med.name));
        const nextType = clampRxText(med.type || currentMed.type);
        setCurrentMed({
            ...currentMed,
            name: nextName,
            type: nextType,
            frequency: med.defaultFrequency || currentMed.frequency
        });
        setRxFieldErrors((prev) => ({
            ...prev,
            name: !nextName,
            type: !nextType.trim()
        }));
    };

    const handleAddNewMedicine = async (name) => {
        const formattedName = clampRxText(toTitleCase(name));
        await MedicineService.add({
            name: formattedName,
            type: clampRxText(currentMed.type),
            defaultFrequency: currentMed.frequency
        });
        setCurrentMed({ ...currentMed, name: formattedName });
        if (formattedName) {
            setRxFieldErrors((prev) => ({ ...prev, name: false }));
        }
    };

    const handleAddFinding = async (name) => {
        await FindingsService.add({ name });
        if (!findings.includes(name)) {
            setFindings([...findings, name]);
        }
        setFindingInput('');
    };

    const handleAddDiagnosis = async (name) => {
        await DiagnosisService.add({ name });
        if (!diagnosis.some((item) => item.toLowerCase() === name.toLowerCase())) {
            setDiagnosis([...diagnosis, name]);
        }
        setDiagnosisInput('');
    };

    const refreshPrintStatus = async (doctorId) => {
        if (!doctorId) return;
        const licenseStatus = await LicenseService.getStatus(doctorId);
        if (licenseStatus.accessStatus === 'ACTIVE') {
            setLicenseGateState('valid');
        } else if (licenseStatus.accessStatus === 'UNKNOWN' || licenseStatus.accessStatus === 'LOADING') {
            setLicenseGateState('checking');
        } else {
            setLicenseGateState('invalid');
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

    const performNewPrescription = async () => {
        restore({});
        clearPatientSuggestions();
        closePatientSuggestions();
        setExistingPrescription(null);
        activeEditIdRef.current = null;

        if (user?.id) {
            await clearDraft();
        }

        if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
        }
        
        navigate('/app', { replace: true });
    };

    const handleNew = async () => {
        if (isPrintDisabled) return;
        if (hasContent) {
            setIsNewPrescriptionConfirmOpen(true);
            return;
        }
        await performNewPrescription();
    };

    const confirmNewPrescription = async () => {
        setIsNewPrescriptionConfirmOpen(false);
        await performNewPrescription();
    };

    const syncSelectedPatientDemographics = async (doctorId, patientSnapshot) => {
        const patientId = patientSnapshot?.patientId;
        if (typeof patientId !== 'string' || !patientId) return { success: true };

        const ownedPatient = await PatientService.getPatientById(doctorId, patientId);
        if (!ownedPatient || ownedPatient.isHidden) return { success: false };

        const age = getPatientAgeNumber(patientSnapshot.age);
        const gender = patientSnapshot.gender || null;
        const address = normalizePatientAddress(patientSnapshot.address);
        const historicalPatient = existingPrescription?.patient;
        const preserveCurrentAddress = hasUnchangedPatientAddress(
            historicalPatient,
            patientSnapshot,
            historicalPatient?.patientId ?? existingPrescription?.patientId
        );
        const currentFormPatient = patientStateRef.current;

        // Do not let an async lookup commit an identity or demographic snapshot
        // that the doctor changed while the print/save operation was in flight.
        if (
            currentFormPatient?.patientId !== patientId ||
            getPatientAgeNumber(currentFormPatient.age) !== age ||
            (currentFormPatient.gender || null) !== gender ||
            normalizePatientAddress(currentFormPatient.address) !== address
        ) {
            return { success: false };
        }

        if (ownedPatient.age === age && (ownedPatient.gender || null) === gender && (preserveCurrentAddress || normalizePatientAddress(ownedPatient.address) === address)) {
            return { success: true };
        }

        return PatientService.updatePatient(doctorId, patientId, {
            age,
            gender,
            ...(!preserveCurrentAddress ? { address } : {})
        });
    };

    const commitSelectedPatientDemographics = () => {
        if (!user?.id) return;
        void syncSelectedPatientDemographics(user.id, patientStateRef.current);
    };

    const [previousPrint, setPreviousPrint] = useState(null);
    const availablePreviousPrint = useRef(null);
    const [returnFailed, setReturnFailed] = useState(false);
    useLayoutEffect(() => {
        availablePreviousPrint.current = hasContent || editId ? null : previousPrint;
        setReturnFailed(false);
        return () => { availablePreviousPrint.current = null; };
    }, [previousPrint, hasContent, editId, user?.id, location.key]);

    const returnToPreviousPrint = async () => {
        if (!previousPrint || availablePreviousPrint.current !== previousPrint) return;
        const request = {};
        availablePreviousPrint.current = request;
        try {
            await DraftService.keepPrintedWaiting(user.id, previousPrint);
        } catch {
            if (availablePreviousPrint.current === request) {
                availablePreviousPrint.current = previousPrint;
                setReturnFailed(true);
            }
            return;
        }
        if (availablePreviousPrint.current === request) {
            restore(previousPrint);
            setPreviousPrint(null);
        }
    };
    const printView = useRef(null);
    const latestEditor = useRef(editor);
    useEffect(() => { latestEditor.current = editor; }, [editor]);
    useEffect(() => {
        const view = {};
        printView.current = view;
        setPreviousPrint(null);
        return () => { printView.current = null; };
    }, [user?.id, location.key]);

    useEffect(() => { if (hasContent) setPreviousPrint(null); }, [hasContent]);

    const handlePrint = async () => runWithPrintInFlightGuard(printInFlightRef, async () => {
        const viewAtStart = printView.current;
        // Use refs to get latest state
        const currentPatient = patientStateRef.current;
        const currentVitals = vitalsStateRef.current;
        const currentMedicines = medicinesStateRef.current;
        const currentFindings = findingsStateRef.current;
        const currentDiagnosis = diagnosisStateRef.current;
        const currentNotes = notesStateRef.current;

        // Validate patient name and age
        if (!String(currentPatient.name || '').trim() || !String(currentPatient.age || '').trim()) {
            setIsPatientInfoRequiredDialogOpen(true);
            return;
        }

        if (!runTimeGuardCheck()) {
            return;
        }

        if (!user?.id) return;
        const doctorId = user.id;

        let resolvedPatientNumber = null;
        if (currentPatient.patientId) {
            const ensured = await PatientService.ensurePatientNumbers(doctorId);
            if (ensured.success) {
                const ownedPatient = await PatientService.getPatientById(doctorId, currentPatient.patientId);
                if (ownedPatient && !ownedPatient.isHidden) resolvedPatientNumber = ownedPatient.patientNumber ?? null;
            }
        }
        setPatientNumber(resolvedPatientNumber);
        
        const licenseStatus = await LicenseService.getStatus(doctorId);
        const licensed = licenseStatus.licensed === true;
        if (licenseStatus.accessStatus === 'ACTIVE') {
            setLicenseGateState('valid');
        } else if (licenseStatus.accessStatus === 'UNKNOWN' || licenseStatus.accessStatus === 'LOADING') {
            setLicenseGateState('checking');
        } else {
            setLicenseGateState('invalid');
        }

        if (!licensed) {
            alert(t('license.licenseRequiredMessage', { defaultValue: licenseRequiredMessage }));
            navigate('/license', { replace: true });
            return;
        }

        let LoadedPrintComponent;
        try {
            const templateModule = printTemplateMode === 'preprinted'
                ? await PrePrintedPrintTemplate()
                : await (PRINT_TEMPLATE_LOADERS[selectedDesignTheme] || PrescriptionPrintTemplate)();
            LoadedPrintComponent = templateModule.default;
        } catch {
            alert(t('prescription.printPreparationFailed', { defaultValue: 'Unable to prepare print preview.' }));
            return;
        }

        // Check if content has changed since last save
        const currentState = serializePrescriptionComparisonSnapshot({
            patient: currentPatient,
            vitals: currentVitals,
            medicines: currentMedicines,
            findings: currentFindings,
            diagnosis: currentDiagnosis,
            notes: currentNotes
        });

        const needsSave = !resolvedPatientNumber || currentState !== lastSavedStateRef.current;
        let finalPrintPatient = currentPatient;
        let finalPrintPatientNumber = resolvedPatientNumber;

        // Save before printing if content changed
        if (needsSave) {
            const prescriptionData = buildPrescriptionData({
                patient: currentPatient,
                vitals: currentVitals,
                medicines: currentMedicines,
                findings: currentFindings,
                diagnosis: currentDiagnosis,
                notes: currentNotes,
                doctorName: user.doctorName,
                clinicName: user.clinicName
            });

            try {
                const result = await persistPrintSessionPrescription({
                    prescriptionService: PrescriptionService,
                    sessionRef: activePrescriptionRef,
                    prescriptionData,
                    doctorId: user.id
                });
                
                if (!result.success) {
                    if (result.message === 'LICENSE_REQUIRED') {
                        alert(t('license.licenseRequiredMessage', { defaultValue: licenseRequiredMessage }));
                        navigate('/license', { replace: true });
                        return;
                    }
                    alert(t('prescription.saveFailed'));
                    return;
                }
                if (!result.patientId || !Number.isInteger(result.patientNumber) || result.patientNumber < 1) {
                    alert(t('prescription.saveFailed'));
                    return;
                }
                const persistedPatient = { ...currentPatient, patientId: result.patientId };
                setPatient(persistedPatient);
                patientStateRef.current = persistedPatient;
                setPatientNumber(result.patientNumber ?? null);
                finalPrintPatient = persistedPatient;
                finalPrintPatientNumber = result.patientNumber;
                lastSavedStateRef.current = serializePrescriptionComparisonSnapshot({
                    patient: persistedPatient,
                    vitals: currentVitals,
                    medicines: currentMedicines,
                    findings: currentFindings,
                    diagnosis: currentDiagnosis,
                    notes: currentNotes
                });
            } catch (error) {
                if (error?.message === 'LICENSE_REQUIRED') {
                    alert(t('license.licenseRequiredMessage', { defaultValue: licenseRequiredMessage }));
                    navigate('/license', { replace: true });
                    return;
                }
                alert(t('prescription.saveFailed'));
                return;
            }
        }

        setPrintDocumentComponent(() => LoadedPrintComponent);
        setPrintDocumentData({
            patient: finalPrintPatient,
            patientNumber: finalPrintPatientNumber,
            vitals: currentVitals,
            medicines: currentMedicines,
            findings: currentFindings,
            diagnosis: currentDiagnosis,
            notes: currentNotes
        });
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const cleanupPrintDocument = () => {
            setPrintDocumentData(null);
            setPrintDocumentComponent(null);
        };
        const savedSession = activePrescriptionRef.current;
        const openNext = shouldOpenNextPatient(doctorId, editId, savedSession.id) && !existingPrescription;
        openPrintDialog(window, cleanupPrintDocument, () => {
            if (!openNext || !viewAtStart || printView.current !== viewAtStart ||
                activePrescriptionRef.current !== savedSession || patientStateRef.current !== finalPrintPatient ||
                vitalsStateRef.current !== currentVitals || medicinesStateRef.current !== currentMedicines ||
                findingsStateRef.current !== currentFindings || diagnosisStateRef.current !== currentDiagnosis ||
                notesStateRef.current !== currentNotes || latestEditor.current.currentMed !== editor.currentMed ||
                latestEditor.current.findingInput !== editor.findingInput || latestEditor.current.diagnosisInput !== editor.diagnosisInput) return;
            const savedComparison = lastSavedStateRef.current;
            restore({});
            clearPatientSuggestions();
            closePatientSuggestions();
            setPreviousPrint({
                ...snapshot,
                patient: finalPrintPatient,
                editor: { ...snapshot.editor, session: savedSession, patientNumber: finalPrintPatientNumber,
                    lastSaved: savedComparison }
            });
            requestAnimationFrame(() => patientNameRef.current?.focus());
        });
    });

    const handleTestPrintAlignment = async () => {
        if (isPrintDisabled) return;
        if (!runTimeGuardCheck()) return;
        let LoadedPrintComponent;
        try {
            const templateModule = await PrePrintedPrintTemplate();
            LoadedPrintComponent = templateModule.default;
        } catch {
            alert(t('prescription.printPreparationFailed', { defaultValue: 'Unable to prepare print preview.' }));
            return;
        }
        setPrintDocumentComponent(() => LoadedPrintComponent);
        setIsAlignmentTestPrint(true);
        const onAfterPrint = () => {
            window.removeEventListener('afterprint', onAfterPrint);
            setIsAlignmentTestPrint(false);
            setPrintDocumentComponent(null);
        };
        window.addEventListener('afterprint', onAfterPrint);
        setTimeout(() => {
            window.print();
        }, 60);
    };

    // Keep handlePrintRef current
    useEffect(() => {
        handlePrintRef.current = handlePrint;
    }, [handlePrint]);

    useEffect(() => {
        const handlePrintShortcut = (e) => {
            const isPrintShortcut = (e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P');
            if (!isPrintShortcut) return;
            e.preventDefault();
            e.stopPropagation();
            if (handlePrintRef.current && !document.querySelector('dialog[open]')) {
                handlePrintRef.current();
            }
        };

        window.addEventListener('keydown', handlePrintShortcut, true);
        return () => window.removeEventListener('keydown', handlePrintShortcut, true);
    }, []);

    const {
        getTypographyTargetScale,
        getFooterTypographyClass,
        getGlobalActiveClass,
        getGlobalTargetBaseClass,
        activateTypographyTarget,
        handleActivateTypographyTarget,
        handleActivateTypographyTargetTouch,
        adjustTypographyTargetScale,
        resetTypographyTargetScale,
        setTypographyTargetColor,
        toggleTypographyTargetBold,
        resetTypographyTargetFormatting,
        getTypographyTargetDisplayPx
    } = usePrescriptionTypographyControls({
        printTemplateMode,
        user,
        typographyTargetScales,
        setTypographyTargetScales,
        typographyTargetStyles,
        setTypographyTargetStyles,
        activeTypographyTarget,
        setActiveTypographyTarget,
        setTypographyControlPosition,
        typographyTouchTrackerRef
    });

    const licenseActive = licenseGateState === 'valid';
    const isPrintDisabled = !licenseActive;
    const isPrintActionBlocked = isPrintDisabled || timeAnomaly;
    if (!user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <>
        <style>{headerStyles}</style>
        <div className={`screen-only bg-gray-100 dark:bg-gray-900 p-4 print:p-0 print:bg-white transition-colors duration-300 ${embeddedInShell ? 'min-h-full' : 'min-h-screen'}`}>
            {licenseGateState === 'invalid' && (
                <div className="fixed inset-0 z-[60] bg-gray-900/50 backdrop-blur-sm flex items-center justify-center print:hidden">
                    <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-2xl max-w-md w-full text-center border border-gray-200 dark:border-gray-700 mx-4">
                        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                            <LogOut className="w-8 h-8 text-red-600 dark:text-red-400" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                            {t('license.licenseRequired')}
                        </h2>
                        <p className="text-gray-600 dark:text-gray-300 mb-8">
                            {t('license.licenseRequiredMessage', { defaultValue: licenseRequiredMessage })}
                        </p>
                        <button
                            onClick={() => navigate('/license')}
                            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors shadow-lg shadow-blue-600/20"
                        >
                            {t('license.activateTitle')}
                        </button>
                    </div>
                </div>
            )}

            {/* Prescription Paper Layout */}
            <div className="max-w-[850px] mx-auto bg-white dark:bg-white/5 dark:backdrop-blur-xl dark:border dark:border-white/10 shadow-xl min-h-[297mm] p-8 flex flex-col transition-all duration-300" id="prescription-paper">

                <PrescriptionHeader
                    user={user}
                    typographyTargetScales={typographyTargetScales}
                    typographyTargetStyles={typographyTargetStyles}
                    activeTypographyTarget={activeTypographyTarget}
                    setActiveTypographyTarget={setActiveTypographyTarget}
                    onActivateTypographyTarget={activateTypographyTarget}
                />

                <PatientInfoSection
                    t={t}
                    isRtl={isPatientInfoRowRtl}
                    patient={patient}
                    patientNumber={patientNumber}
                    setPatient={setPatient}
                    nameRef={patientNameRef}
                    ageRef={ageRef}
                    genderRef={genderRef}
                    dateRef={dateRef}
                    addressRef={addressRef}
                    typeRef={typeRef}
                    nameMaxLength={PATIENT_NAME_MAX_LENGTH}
                    onNameChange={handlePatientNameChange}
                    onNameFocus={openPatientSuggestions}
                    onNameBlur={() => {
                        setTimeout(closePatientSuggestions, 150);
                        applyPatientNameTitleCase();
                    }}
                    onDemographicsCommit={commitSelectedPatientDemographics}
                    onKeyDown={handleKeyDown}
                    suggestionsOpen={patientSuggestionsOpen}
                    suggestions={patientSuggestions}
                    onSelectPatient={handleSelectPatient}
                    onCloseSuggestions={closePatientSuggestions}
                    hasExactPatientMatch={hasExactPatientMatch}
                    onCreatePatient={handleCreatePatient}
                    dualDateDisplay={patientDualDateDisplay}
                />
                <MedicineEntrySection
                    t={t}
                    isMedicineTypeOther={isMedicineTypeOther}
                    typeRef={typeRef}
                    currentMed={currentMed}
                    setCurrentMed={setCurrentMed}
                    setShowMedicineTypeSaveSuggestion={setShowMedicineTypeSaveSuggestion}
                    setRxDuplicateError={setRxDuplicateError}
                    setRxFieldErrors={setRxFieldErrors}
                    nameRef={nameRef}
                    canSaveCustomMedicineType={canSaveCustomMedicineType}
                    saveCustomMedicineTypeValue={saveCustomMedicineTypeValue}
                    saveToDatabaseLabel={saveToDatabaseLabel}
                    medicineTypeOptions={medicineTypeOptions}
                    medicineTypeSelectableValues={medicineTypeSelectableValues}
                    getMedicineTypeOptionLabel={getMedicineTypeOptionLabel}
                    handleRxArrowNav={handleRxArrowNav}
                    accountId={user?.id}
                    isCustomMedicineTypeOption={isCustomMedicineTypeOption}
                    handleDeleteCustomMedicineType={handleDeleteCustomMedicineType}
                    handleMedicineSelect={handleMedicineSelect}
                    handleAddNewMedicine={handleAddNewMedicine}
                    searchMedicines={(query) => MedicineService.search(query)}
                    applyMedicineNameTitleCase={applyMedicineNameTitleCase}
                    rxFieldErrors={rxFieldErrors}
                    rxDuplicateError={rxDuplicateError}
                    qtyRef={qtyRef}
                    freqRef={freqRef}
                    instructionRef={instructionRef}
                    addBtnRef={addBtnRef}
                    isCustomInstruction={isCustomInstruction}
                    setIsCustomInstruction={setIsCustomInstruction}
                    setShowInstructionSaveSuggestion={setShowInstructionSaveSuggestion}
                    canSaveCustomInstruction={canSaveCustomInstruction}
                    saveCustomInstructionValue={saveCustomInstructionValue}
                    instructionOptions={instructionOptions}
                    isCustomInstructionOption={isCustomInstructionOption}
                    handleDeleteCustomInstruction={handleDeleteCustomInstruction}
                    handleAddMedicine={handleAddMedicine}
                />
                {/* Main Content Grid - z-0 so Rx dropdown (z-50) overlays above */}
                <div className="relative z-0 flex flex-col lg:flex-row gap-6 min-h-[600px] flex-1">

                    <ClinicalDetailsSection
                        t={t}
                        vitals={vitals}
                        setVitals={setVitals}
                        bpRef={bpRef}
                        hrRef={hrRef}
                        prRef={prRef}
                        rrRef={rrRef}
                        tempRef={tempRef}
                        wtRef={wtRef}
                        vitalLayoutItems={prePrintedLayoutConfig.leftColumn?.vitalItems || []}
                        autoAppendVitalUnits={prePrintedLayoutConfig.leftColumn?.autoAppendVitalUnits !== false}
                        dateRef={dateRef}
                        findingRef={findingRef}
                        diagnosisRef={diagnosisRef}
                        notesRef={notesRef}
                        handleFieldNavKeyDown={handleFieldNavKeyDown}
                        findings={findings}
                        setFindings={setFindings}
                        findingInput={findingInput}
                        setFindingInput={setFindingInput}
                        handleAddFinding={handleAddFinding}
                        searchFindings={(query) => FindingsService.search(query)}
                        diagnosis={diagnosis}
                        setDiagnosis={setDiagnosis}
                        diagnosisInput={diagnosisInput}
                        setDiagnosisInput={setDiagnosisInput}
                        handleAddDiagnosis={handleAddDiagnosis}
                        searchDiagnoses={(query) => DiagnosisService.search(query)}
                        notes={notes}
                        setNotes={setNotes}
                        accountId={user?.id}
                        sponsorLogoDataUrl={user?.sponsorLogoDataUrl}
                    />
                    <MedicineListSection
                        t={t}
                        instructionOptions={instructionOptions}
                        medicines={medicines}
                        openEdit={openEdit}
                        openMedicineDeleteConfirm={openMedicineDeleteConfirm}
                    />
                </div >

                {/* Floating Action Buttons (New & Print) */}
                < div className="flex justify-between items-center mt-4" >
                    <div className="flex flex-1 flex-col items-start gap-2 me-4 text-xs">
                        {previousPrint && !hasContent && !editId && (
                            <button type="button" disabled={isPrintDisabled || !draftReady} className="rounded-full border border-sky-300 px-4 py-2 text-sm font-semibold text-sky-800 hover:bg-sky-50 dark:text-sky-200 dark:hover:bg-sky-950" onClick={returnToPreviousPrint}>
                                {t('prescription.returnPrevious')}
                            </button>
                        )}
                        {returnFailed && <span role="alert">{t('prescription.waitFailed')}</span>}
                        <TimeGuardBanner visible={timeAnomaly} onRecheck={runTimeGuardCheck} lang={i18n.language} />
                        {licenseGateState === 'invalid' && (
                            <span className="text-red-600 dark:text-red-400">{t('license.licenseRequiredMessage', { defaultValue: licenseRequiredMessage })}</span>
                        )}
                    </div>
                    <div className="flex flex-wrap justify-end gap-3">
                        {!editId && !existingPrescription && <WaitingDraftActions key={user.id} doctorId={user.id}
                            disabled={isPrintDisabled || !draftReady} canHold={hasContent} currentSessionId={activePrescriptionRef.current.id}
                            dir={i18n.dir()} language={i18n.language} t={t}
                            switchTo={async key => {
                                if (printInFlightRef.current) throw new Error('Print in progress');
                                const incoming = await DraftService.switchDraft(user.id, hasContent ? snapshot : null, key);
                                restore(incoming || {});
                                clearPatientSuggestions();
                                closePatientSuggestions();
                            }} />}
                        <button
                            onClick={handleNew}
                            disabled={isPrintDisabled}
                            className={`flex items-center gap-2 px-4 py-2 md:py-3 lg:py-2 rounded-full shadow-lg transition-all transform ${isPrintDisabled ? 'bg-gray-400 text-white cursor-not-allowed' : 'bg-green-600 text-white hover:bg-green-700 hover:shadow-xl hover:scale-105'}`}
                            title={t('prescription.newPrescription')}
                        >
                            <Plus size={20} />
                            <span className="font-medium">{t('prescription.newPrescription')}</span>
                        </button>
                        <button
                            onClick={handlePrint}
                            disabled={isPrintActionBlocked}
                            className={`flex items-center gap-2 px-4 py-2 md:py-3 lg:py-2 rounded-full shadow-lg transition-all transform ${isPrintActionBlocked ? 'bg-gray-400 text-white cursor-not-allowed' : 'bg-gray-800 text-white hover:bg-gray-900 hover:shadow-xl hover:scale-105'}`}
                            title={t('prescription.print')}
                        >
                            <Printer size={20} />
                            <span className="font-medium">{t('prescription.print')}</span>
                        </button>
                    </div>
                </div >

                {/* Footer */}
                < footer className="mt-12 pt-6 border-t-4 border-blue-600 flex flex-col gap-3 text-[11px] text-gray-600" >
                    {/* Contact Bar - RTL Aligned (Address starts from right) */}
                    <div dir="rtl" className="flex items-center gap-6 flex-wrap">
                        {user?.address && (
                            <div className="flex items-center gap-2">
                                <MapPin size={16} className="text-blue-600 flex-shrink-0" />
                                <span style={getTypographyTargetStyle(typographyTargetStyles, 'footerAddress')} data-typography-target="footerAddress" onDoubleClick={handleActivateTypographyTarget('footerAddress')} onTouchEnd={handleActivateTypographyTargetTouch('footerAddress')} className={`${getFooterTypographyClass('footerAddress', 'contact')} ${getGlobalActiveClass('footerAddress')} ${getGlobalTargetBaseClass()} ${getTypographyTargetClass(typographyTargetStyles, 'footerAddress')} text-gray-700 dark:text-gray-300 font-medium`}>{user?.address}</span>
                            </div>
                        )}
                        {(user?.phone || user?.contactNumber) && (
                            <div className="flex items-center gap-2">
                                <Phone size={16} className="text-blue-600 flex-shrink-0" />
                                <span dir="ltr" style={getTypographyTargetStyle(typographyTargetStyles, 'footerPhone')} data-typography-target="footerPhone" onDoubleClick={handleActivateTypographyTarget('footerPhone')} onTouchEnd={handleActivateTypographyTargetTouch('footerPhone')} className={`${getFooterTypographyClass('footerPhone', 'contact')} ${getGlobalActiveClass('footerPhone')} ${getGlobalTargetBaseClass()} ${getTypographyTargetClass(typographyTargetStyles, 'footerPhone')} text-gray-700 dark:text-gray-300 font-medium`}>{user?.phone || user?.contactNumber}</span>
                            </div>
                        )}
                        {user?.whatsapp && (
                            <div className="flex items-center gap-2">
                                <svg 
                                    xmlns="http://www.w3.org/2000/svg" 
                                    width="16" 
                                    height="16" 
                                    fill="currentColor" 
                                    className="text-green-600 flex-shrink-0" 
                                    viewBox="0 0 16 16"
                                >
                                    <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
                                </svg>
                                <span dir="ltr" style={getTypographyTargetStyle(typographyTargetStyles, 'footerWhatsapp')} data-typography-target="footerWhatsapp" onDoubleClick={handleActivateTypographyTarget('footerWhatsapp')} onTouchEnd={handleActivateTypographyTargetTouch('footerWhatsapp')} className={`${getFooterTypographyClass('footerWhatsapp', 'contact')} ${getGlobalActiveClass('footerWhatsapp')} ${getGlobalTargetBaseClass()} ${getTypographyTargetClass(typographyTargetStyles, 'footerWhatsapp')} text-gray-700 dark:text-gray-300 font-medium`}>{user?.whatsapp}</span>
                            </div>
                        )}
                    </div>
                    {/* Footer Message - Centered */}
                    <div className="text-center space-y-1">
                        <p style={getTypographyTargetStyle(typographyTargetStyles, 'footerMessage')} data-typography-target="footerMessage" onDoubleClick={handleActivateTypographyTarget('footerMessage')} onTouchEnd={handleActivateTypographyTargetTouch('footerMessage')} className={`${getFooterTypographyClass('footerMessage', 'message')} ${getGlobalActiveClass('footerMessage')} ${getGlobalTargetBaseClass()} ${getTypographyTargetClass(typographyTargetStyles, 'footerMessage')} text-gray-500 dark:text-gray-400 italic`}>
                            {user?.footerMessage || 'Generated by Doctorya-RX'}
                        </p>
                        <p style={getTypographyTargetStyle(typographyTargetStyles, 'footerTimestamp')} data-typography-target="footerTimestamp" onDoubleClick={handleActivateTypographyTarget('footerTimestamp')} onTouchEnd={handleActivateTypographyTargetTouch('footerTimestamp')} className={`${getFooterTypographyClass('footerTimestamp', 'timestamp')} ${getGlobalActiveClass('footerTimestamp')} ${getGlobalTargetBaseClass()} ${getTypographyTargetClass(typographyTargetStyles, 'footerTimestamp')} text-gray-400 dark:text-gray-500`}>
                            {formatDateTime12Hour(new Date())}
                        </p>
                    </div>
                </footer >

            </div >

            {activeTypographyTarget && typographyControlPosition && (
                <div
                    data-typography-control="true"
                    className="fixed z-[95] print:hidden rounded-full border border-slate-200 bg-white/95 shadow-xl backdrop-blur px-1.5 py-1 flex items-center gap-1"
                    style={{ top: `${typographyControlPosition.top}px`, left: `${typographyControlPosition.left}px` }}
                >
                    <button
                        type="button"
                        onClick={() => adjustTypographyTargetScale(activeTypographyTarget, -1)}
                        className="h-8 w-8 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 active:bg-slate-100 font-semibold leading-none"
                        aria-label="Decrease font size"
                    >
                        -
                    </button>
                    <button
                        type="button"
                        onClick={() => resetTypographyTargetScale(activeTypographyTarget)}
                        className="min-w-[44px] text-center text-sm font-semibold text-slate-700 px-1"
                        aria-label="Reset font size"
                        title="Reset font size"
                    >
                        {getTypographyTargetDisplayPx(activeTypographyTarget) || getTypographyTargetScale(activeTypographyTarget)}
                    </button>
                    <button
                        type="button"
                        onClick={() => adjustTypographyTargetScale(activeTypographyTarget, 1)}
                        className="h-8 w-8 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 active:bg-slate-100 font-semibold leading-none"
                        aria-label="Increase font size"
                    >
                        +
                    </button>
                    <button
                        type="button"
                        onClick={() => toggleTypographyTargetBold(activeTypographyTarget)}
                        className={`h-8 w-8 rounded-full border font-bold leading-none ${typographyTargetStyles?.[activeTypographyTarget]?.bold ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}
                        aria-label="Toggle bold"
                        aria-pressed={!!typographyTargetStyles?.[activeTypographyTarget]?.bold}
                        title="Bold"
                    >
                        B
                    </button>
                    <label
                        className={`relative h-8 w-8 cursor-pointer rounded-full border-2 shadow-inner ${((getTypographyColorContrastRatio(typographyTargetStyles?.[activeTypographyTarget]?.color) || 21) < 3) ? 'border-amber-500' : 'border-slate-300'}`}
                        style={{ backgroundColor: typographyTargetStyles?.[activeTypographyTarget]?.color || '#000000' }}
                        title={((getTypographyColorContrastRatio(typographyTargetStyles?.[activeTypographyTarget]?.color) || 21) < 3) ? 'Low contrast on white paper' : 'Font color'}
                    >
                        <input
                            type="color"
                            value={typographyTargetStyles?.[activeTypographyTarget]?.color || '#000000'}
                            onChange={(event) => setTypographyTargetColor(activeTypographyTarget, event.target.value)}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            aria-label="Choose font color"
                            list="prescription-typography-colors"
                        />
                    </label>
                    <datalist id="prescription-typography-colors">
                        {TYPOGRAPHY_COLOR_PRESETS.map((color) => <option key={color} value={color} />)}
                    </datalist>
                    <button
                        type="button"
                        onClick={() => resetTypographyTargetFormatting(activeTypographyTarget)}
                        className="h-8 w-8 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 active:bg-slate-100 flex items-center justify-center"
                        aria-label="Reset font formatting"
                        title="Reset size, color and bold"
                    >
                        <RotateCcw size={15} />
                    </button>
                </div>
            )}

            <PatientInfoRequiredDialog
                isOpen={isPatientInfoRequiredDialogOpen}
                onClose={() => setIsPatientInfoRequiredDialogOpen(false)}
                t={t}
            />
            <NewPrescriptionDialog
                isOpen={isNewPrescriptionConfirmOpen}
                onClose={() => setIsNewPrescriptionConfirmOpen(false)}
                onConfirm={confirmNewPrescription}
                noButtonRef={newPrescriptionNoBtnRef}
                yesButtonRef={newPrescriptionYesBtnRef}
                onArrowNav={handleDialogYesNoArrowNav}
                t={t}
            />
            <DeleteMedicineDialog
                medicine={pendingMedicineDelete}
                onClose={closeMedicineDeleteConfirm}
                onConfirm={confirmMedicineDelete}
                noButtonRef={deleteMedicineNoBtnRef}
                yesButtonRef={deleteMedicineYesBtnRef}
                onArrowNav={handleDialogYesNoArrowNav}
                t={t}
            />
            <PatientIntentDialog
                conflict={patientIntentConflict}
                onContinue={continuePatientIntent}
                onStartFresh={startFreshForIntentPatient}
                onCancel={cancelPatientIntent}
                t={t}
            />

            <MedicineEditDialog
                isEditOpen={isEditOpen}
                editDraft={editDraft}
                setEditDraft={setEditDraft}
                closeEdit={closeEdit}
                saveEdit={saveEdit}
                t={t}
                isEditMedicineTypeOther={isEditMedicineTypeOther}
                editTypeRef={editTypeRef}
                setEditDuplicateError={setEditDuplicateError}
                medicineTypeOptions={medicineTypeOptions}
                medicineTypeSelectableValues={medicineTypeSelectableValues}
                getMedicineTypeOptionLabel={getMedicineTypeOptionLabel}
                accountId={user?.id}
                isCustomMedicineTypeOption={isCustomMedicineTypeOption}
                handleDeleteCustomMedicineType={handleDeleteCustomMedicineType}
                editDuplicateError={editDuplicateError}
                editQtyRef={editQtyRef}
                isEditCustomInstruction={isEditCustomInstruction}
                setIsEditCustomInstruction={setIsEditCustomInstruction}
                instructionOptions={instructionOptions}
                isCustomInstructionOption={isCustomInstructionOption}
                handleDeleteCustomInstruction={handleDeleteCustomInstruction}
                searchMedicines={(query) => MedicineService.search(query)}
                onAddNewMedicine={async (name) => {
                    const formattedName = clampRxText(toTitleCase(name));
                    await MedicineService.add({
                        name: formattedName,
                        type: clampRxText(editDraft.type),
                        defaultFrequency: editDraft.frequency
                    });
                    setEditDraft((prev) => ({ ...prev, name: formattedName }));
                    setEditDuplicateError(false);
                }}
            />
        </div>

        {PrintDocumentComponent && (printDocumentData || isAlignmentTestPrint) && (
            (printTemplateMode === 'preprinted' || isAlignmentTestPrint) ? (
                <PrintDocumentComponent
                    user={user}
                    patient={printDocumentData?.patient || patient}
                    patientNumberDisplay={formatPatientNumber(printDocumentData?.patientNumber ?? patientNumber)}
                    vitals={printDocumentData?.vitals || vitals}
                    medicines={printDocumentData?.medicines || medicines}
                    findings={printDocumentData?.findings || findings}
                    diagnosis={printDocumentData?.diagnosis || diagnosis}
                    notes={printDocumentData?.notes ?? notes}
                    instructionLangSetting={instructionLangSetting}
                    printPatientRow={printPatientRow}
                    topMm={prePrintedTopMm}
                    leftMm={prePrintedLeftMm}
                    patientRowFields={prePrintedPatientRowFields}
                    layoutConfig={effectivePrintLayoutConfig}
                    testMode={isAlignmentTestPrint}
                />
            ) : (
                <PrintDocumentComponent
                    user={user}
                    patient={printDocumentData.patient}
                    patientNumberDisplay={formatPatientNumber(printDocumentData.patientNumber)}
                    vitals={printDocumentData.vitals}
                    medicines={printDocumentData.medicines}
                    findings={printDocumentData.findings}
                    diagnosis={printDocumentData.diagnosis}
                    notes={printDocumentData.notes}
                    instructionLangSetting={instructionLangSetting}
                    headerTypographyTargetScales={typographyTargetScales}
                    typographyTargetStyles={typographyTargetStyles}
                    vitalLayoutItems={prePrintedLayoutConfig.leftColumn?.vitalItems || []}
                    pageSize={CURRENT_SUPPORTED_PAPER_SIZE}
                />
            )
        )}
        </>
    );
};

export default PrescriptionPage;
