import { useEffect, useState } from 'react';
import {
    DEFAULT_PREPRINTED_LAYOUT_CONFIG,
    DEFAULT_PREPRINTED_PATIENT_ROW_FIELDS,
    normalizeLayoutConfig
} from '../../../components/PrePrintedPrintTemplate';
import {
    CURRENT_SUPPORTED_PAPER_SIZE,
    DESIGN_THEME_KEY,
    PREPRINTED_PRINT_SETTINGS_KEY
} from '../constants';
import {
    getCurrentPrintProfile,
    normalizeDesignTheme,
    normalizeCurrentPaperSize,
    normalizePageSize
} from '../utils/formUtils';

const getPrePrintedStorageKey = (doctorId) => (
    doctorId ? `${PREPRINTED_PRINT_SETTINGS_KEY}:${doctorId}` : null
);
const buildDefaultLayoutConfig = (pageSize) => normalizeLayoutConfig({
    ...DEFAULT_PREPRINTED_LAYOUT_CONFIG,
    pageSize: normalizePageSize(pageSize)
});
const buildDefaultProfile = (pageSize) => ({
    enabled: false,
    printPatientRow: false,
    topMm: 0,
    leftMm: 0,
    patientRowFields: DEFAULT_PREPRINTED_PATIENT_ROW_FIELDS,
    layoutConfig: buildDefaultLayoutConfig(pageSize),
    calibrationOverlayImage: null,
    calibrationOverlayOpacity: 0.5,
    calibrationOverlayScale: 1,
    calibrationOverlayX: 0,
    calibrationOverlayY: 0
});
const normalizeProfile = (rawProfile, fallbackSize) => {
    const normalizedLayout = normalizeLayoutConfig(rawProfile?.layoutConfig);
    const pageSize = normalizePageSize(normalizedLayout?.pageSize || fallbackSize);
    const layoutConfig = normalizeLayoutConfig({
        ...normalizedLayout,
        pageSize
    });
    const savedFields = rawProfile?.patientRowFields || {};
    const topMm = Number(rawProfile?.topMm);
    const leftMm = Number(rawProfile?.leftMm);
    const savedOverlayOpacity = Number(rawProfile?.calibrationOverlayOpacity);
    const savedOverlayScale = Number(rawProfile?.calibrationOverlayScale);
    const savedOverlayX = Number(rawProfile?.calibrationOverlayX);
    const savedOverlayY = Number(rawProfile?.calibrationOverlayY);
    return {
        enabled: !!rawProfile?.enabled,
        printPatientRow: !!rawProfile?.printPatientRow,
        topMm: Number.isFinite(topMm) ? Math.max(0, Math.min(200, topMm)) : 0,
        leftMm: Number.isFinite(leftMm) ? Math.max(0, Math.min(150, leftMm)) : 0,
        patientRowFields: {
            name: savedFields?.name !== false,
            age: savedFields?.age !== false,
            gender: savedFields?.gender !== false,
            date: savedFields?.date !== false
        },
        layoutConfig: layoutConfig || buildDefaultLayoutConfig(pageSize),
        calibrationOverlayImage: typeof rawProfile?.calibrationOverlayImage === 'string' ? rawProfile.calibrationOverlayImage : null,
        calibrationOverlayOpacity: Number.isFinite(savedOverlayOpacity) ? Math.max(0, Math.min(1, savedOverlayOpacity)) : 0.5,
        calibrationOverlayScale: Number.isFinite(savedOverlayScale) ? Math.max(0.1, Math.min(3, savedOverlayScale)) : 1,
        calibrationOverlayX: Number.isFinite(savedOverlayX) ? Math.max(-100, Math.min(100, savedOverlayX)) : 0,
        calibrationOverlayY: Number.isFinite(savedOverlayY) ? Math.max(-100, Math.min(100, savedOverlayY)) : 0
    };
};
const readPrePrintedProfiles = (storageKey) => {
    if (!storageKey) {
        return { selectedPageSize: 'A4', profiles: {} };
    }
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
        return { selectedPageSize: 'A4', profiles: {} };
    }
    try {
        const parsed = JSON.parse(raw);
        if (parsed?.profiles && typeof parsed.profiles === 'object') {
            const selectedPageSize = normalizePageSize(parsed?.selectedPageSize || parsed?.activePageSize || parsed?.layoutConfig?.pageSize);
            const profiles = {};
            ['A4', 'A5'].forEach((size) => {
                if (parsed.profiles?.[size]) {
                    profiles[size] = normalizeProfile(parsed.profiles[size], size);
                }
            });
            return { selectedPageSize, profiles };
        }
        const legacySize = normalizePageSize(parsed?.layoutConfig?.pageSize);
        return {
            selectedPageSize: legacySize,
            profiles: {
                [legacySize]: normalizeProfile(parsed, legacySize)
            }
        };
    } catch {
        return { selectedPageSize: 'A4', profiles: {} };
    }
};

const usePrescriptionPrintSettings = ({ doctorId }) => {
    const [printTemplateMode, setPrintTemplateMode] = useState('standard');
    const [selectedDesignTheme] = useState(() => normalizeDesignTheme(localStorage.getItem(DESIGN_THEME_KEY)));
    const [printPatientRow, setPrintPatientRow] = useState(false);
    const [prePrintedTopMm, setPrePrintedTopMm] = useState(0);
    const [prePrintedLeftMm, setPrePrintedLeftMm] = useState(0);
    const [prePrintedPatientRowFields, setPrePrintedPatientRowFields] = useState(DEFAULT_PREPRINTED_PATIENT_ROW_FIELDS);
    const [prePrintedLayoutConfig, setPrePrintedLayoutConfig] = useState(DEFAULT_PREPRINTED_LAYOUT_CONFIG);
    const [calibrationOverlayImage, setCalibrationOverlayImage] = useState(null);
    const [calibrationOverlayOpacity, setCalibrationOverlayOpacity] = useState(0.5);
    const [calibrationOverlayScale, setCalibrationOverlayScale] = useState(1);
    const [calibrationOverlayX, setCalibrationOverlayX] = useState(0);
    const [calibrationOverlayY, setCalibrationOverlayY] = useState(0);
    const prePrintedStorageKey = getPrePrintedStorageKey(doctorId);
    const [hasLoadedPrintSettings, setHasLoadedPrintSettings] = useState(false);

    useEffect(() => {
        setHasLoadedPrintSettings(false);
        if (!prePrintedStorageKey) {
            const fallbackProfile = buildDefaultProfile(CURRENT_SUPPORTED_PAPER_SIZE);
            setPrintTemplateMode('standard');
            setPrintPatientRow(false);
            setPrePrintedTopMm(fallbackProfile.topMm);
            setPrePrintedLeftMm(fallbackProfile.leftMm);
            setPrePrintedPatientRowFields(fallbackProfile.patientRowFields);
            setPrePrintedLayoutConfig(fallbackProfile.layoutConfig);
            setCalibrationOverlayImage(null);
            setCalibrationOverlayOpacity(0.5);
            setCalibrationOverlayScale(1);
            setCalibrationOverlayX(0);
            setCalibrationOverlayY(0);
            return;
        }
        try {
            const { selectedPageSize, profiles } = readPrePrintedProfiles(prePrintedStorageKey);
            const storedPageSize = normalizePageSize(selectedPageSize);
            const storedProfile = getCurrentPrintProfile(profiles, storedPageSize);
            const activeProfile = storedProfile || buildDefaultProfile(CURRENT_SUPPORTED_PAPER_SIZE);
            const normalizedProfile = normalizeProfile({
                ...activeProfile,
                layoutConfig: {
                    ...activeProfile.layoutConfig,
                    pageSize: normalizeCurrentPaperSize()
                }
            }, CURRENT_SUPPORTED_PAPER_SIZE);
            setPrintTemplateMode(normalizedProfile.enabled ? 'preprinted' : 'standard');
            setPrintPatientRow(normalizedProfile.printPatientRow);
            setPrePrintedTopMm(normalizedProfile.topMm);
            setPrePrintedLeftMm(normalizedProfile.leftMm);
            setPrePrintedPatientRowFields(normalizedProfile.patientRowFields);
            setPrePrintedLayoutConfig(normalizedProfile.layoutConfig);
            setCalibrationOverlayImage(normalizedProfile.calibrationOverlayImage);
            setCalibrationOverlayOpacity(normalizedProfile.calibrationOverlayOpacity);
            setCalibrationOverlayScale(normalizedProfile.calibrationOverlayScale);
            setCalibrationOverlayX(normalizedProfile.calibrationOverlayX);
            setCalibrationOverlayY(normalizedProfile.calibrationOverlayY);
        } catch {
            const fallbackProfile = buildDefaultProfile(CURRENT_SUPPORTED_PAPER_SIZE);
            setPrintTemplateMode('standard');
            setPrintPatientRow(false);
            setPrePrintedTopMm(fallbackProfile.topMm);
            setPrePrintedLeftMm(fallbackProfile.leftMm);
            setPrePrintedPatientRowFields(fallbackProfile.patientRowFields);
            setPrePrintedLayoutConfig(fallbackProfile.layoutConfig);
            setCalibrationOverlayImage(null);
            setCalibrationOverlayOpacity(0.5);
            setCalibrationOverlayScale(1);
            setCalibrationOverlayX(0);
            setCalibrationOverlayY(0);
        } finally {
            setHasLoadedPrintSettings(true);
        }
    }, [prePrintedStorageKey]);

    useEffect(() => {
        if (!hasLoadedPrintSettings || !prePrintedStorageKey) return;
        const currentPageSize = normalizeCurrentPaperSize();
        const currentProfile = {
            enabled: printTemplateMode === 'preprinted',
            printPatientRow,
            topMm: prePrintedTopMm,
            leftMm: prePrintedLeftMm,
            patientRowFields: prePrintedPatientRowFields,
            layoutConfig: normalizeLayoutConfig({
                ...prePrintedLayoutConfig,
                pageSize: currentPageSize
            }),
            calibrationOverlayImage,
            calibrationOverlayOpacity,
            calibrationOverlayScale,
            calibrationOverlayX,
            calibrationOverlayY
        };
        const { profiles } = readPrePrintedProfiles(prePrintedStorageKey);
        const payload = {
            version: 3,
            selectedPageSize: currentPageSize,
            profiles: {
                ...profiles,
                [currentPageSize]: currentProfile
            }
        };
        localStorage.setItem(prePrintedStorageKey, JSON.stringify(payload));
    }, [hasLoadedPrintSettings, prePrintedStorageKey, printTemplateMode, printPatientRow, prePrintedTopMm, prePrintedLeftMm, prePrintedPatientRowFields, prePrintedLayoutConfig, calibrationOverlayImage, calibrationOverlayOpacity, calibrationOverlayScale, calibrationOverlayX, calibrationOverlayY]);

    return {
        printTemplateMode,
        selectedDesignTheme,
        printPatientRow,
        prePrintedTopMm,
        prePrintedLeftMm,
        prePrintedPatientRowFields,
        prePrintedLayoutConfig
    };
};

export default usePrescriptionPrintSettings;
