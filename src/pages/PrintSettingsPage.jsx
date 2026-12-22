import { nextPatientEnabled, nextPatientSettingKey } from '../features/prescription/utils/afterPrint';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Check, ChevronDown, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import PrePrintedPrintTemplate, {
    CALIBRATION_SAMPLE_NAMES,
    DEFAULT_PREPRINTED_LAYOUT_CONFIG,
    DEFAULT_PREPRINTED_PATIENT_ROW_FIELDS,
    PREPRINTED_CORE_VITAL_KEYS,
    PREPRINTED_PAGE_SIZES,
    PREPRINTED_PATIENT_ROW_X_MIN_MM,
    PREPRINTED_PATIENT_ROW_START_X_MIN_MM,
    PREPRINTED_PATIENT_ROW_Y_MIN_MM,
    PREPRINTED_VITALS_GAP_MAX_MM,
    PREPRINTED_VITALS_GAP_MIN_MM,
    PREPRINTED_VITALS_OFFSET_X_MAX_MM,
    PREPRINTED_VITALS_OFFSET_X_MIN_MM,
    PREPRINTED_VITAL_CATALOG,
    PATIENT_FIELD_KEYS,
    clampMm,
    getPatientRowFieldXMaxMm,
    getPatientRowYMaxMm,
    getPatientRowStartXMaxMm,
    normalizeLayoutConfig
} from '../components/PrePrintedPrintTemplate';
import { LicenseService } from '../services/LicenseService';
import { checkAndUpdateTimeGuard } from '../utils/timeGuard';
import TimeGuardBanner from '../components/TimeGuardBanner';
import {
    isCalibrationNumberDraft,
    parseCalibrationNumberDraft
} from '../utils/calibrationNumber';
import {
    CURRENT_SUPPORTED_PAPER_SIZE,
    DESIGN_THEME_KEY,
    PREPRINTED_PRINT_SETTINGS_KEY,
    VISIBLE_DESIGN_THEMES
} from '../features/prescription/constants';
import {
    getCurrentPrintProfile,
    normalizeCurrentPaperSize,
    normalizeDesignTheme
} from '../features/prescription/utils/formUtils';

const TIME_GUARD_MESSAGE = 'ساعت سیستم شما عقب‌تر از زمان ثبت‌شده است. لطفاً ساعت را روی Automatic/Auto تنظیم کنید یا زمان را درست کنید و دوباره تلاش کنید. Windows: Settings → Time & language → Date & time → Set time automatically';
const LICENSE_REQUIRED_MESSAGE = 'Test print requires an active license. Please activate a temporary or full license first.';
const DESIGN_TEMPLATE_LABEL_KEYS = {
    standard: 'settings.printSettings.standardDesign',
    classic: 'settings.printSettings.classicDesign',
    modern: 'settings.printSettings.modernDesign',
    clinical: 'settings.printSettings.clinicalDesign',
    signature: 'settings.printSettings.signatureDesign',
    pulse: 'settings.printSettings.pulseDesign'
};
const DESIGN_TEMPLATES = VISIBLE_DESIGN_THEMES.map((id) => ({
    id,
    labelKey: DESIGN_TEMPLATE_LABEL_KEYS[id]
}));

const DesignTemplatePreview = ({ variant }) => {
    if (variant === 'clinical') {
        return (
            <div className="flex aspect-[210/297] w-full flex-col overflow-hidden border border-blue-100 bg-white p-2 shadow-sm">
                <div className="grid grid-cols-[12px_1fr_12px] items-center gap-1 border-b-2 border-blue-700 pb-1.5">
                    <div className="h-3 w-3 border border-blue-300" />
                    <div><div className="mx-auto mb-1 h-1.5 w-3/5 bg-slate-800" /><div className="mx-auto h-1 w-2/5 bg-blue-300" /></div>
                    <div className="text-[7px] font-black italic text-blue-700">Rx</div>
                </div>
                <div className="mt-1.5 h-4 border-y border-blue-100 bg-blue-50" />
                <div className="mt-2 grid grid-cols-2 gap-1"><div className="h-7 border-b border-blue-100" /><div className="h-7 border-b border-blue-100" /></div>
                <div className="mt-2 space-y-1.5"><div className="h-2 border-b border-slate-200" /><div className="h-2 border-b border-slate-200" /><div className="h-2 border-b border-slate-200" /><div className="h-2 border-b border-slate-200" /></div>
                <div className="mt-auto h-3 border-t-2 border-blue-700" />
            </div>
        );
    }

    if (variant === 'signature') {
        return (
            <div className="flex aspect-[210/297] w-full flex-col overflow-hidden border border-[#d8c9a9] bg-white p-2 shadow-sm">
                <div className="grid grid-cols-[1fr_18px] gap-2 border-b border-[#b79b61] pb-2">
                    <div className="border-l-2 border-[#123f4b] pl-1"><div className="h-1.5 w-3/5 bg-[#123f4b]" /><div className="mt-1 h-1 w-2/5 bg-[#b79b61]" /></div>
                    <div className="h-[18px] border border-[#b79b61]" />
                </div>
                <div className="mt-2 grid grid-cols-[8px_1fr] border-y border-[#d8c9a9]"><div className="bg-[#123f4b]" /><div className="h-4" /></div>
                <div className="mt-2 grid grid-cols-[25%_1fr] gap-2"><div className="space-y-1 border-y border-[#d8c9a9] py-1"><div className="h-0.5 bg-[#d8c9a9]" /><div className="h-0.5 bg-[#d8c9a9]" /><div className="h-0.5 bg-[#d8c9a9]" /></div><div className="space-y-1"><div className="h-1 bg-[#123f4b]" /><div className="h-0.5 bg-[#e5dcc8]" /><div className="h-0.5 bg-[#e5dcc8]" /></div></div>
                <div className="mt-2 space-y-1.5"><div className="h-2 border-b border-[#e5dcc8]" /><div className="h-2 border-b border-[#e5dcc8]" /><div className="h-2 border-b border-[#e5dcc8]" /></div>
                <div className="mt-auto h-3 border-t-2 border-[#123f4b]" />
            </div>
        );
    }

    if (variant === 'pulse') {
        return (
            <div className="relative flex aspect-[210/297] w-full flex-col overflow-hidden border border-cyan-100 bg-white py-2 pe-2 ps-4 shadow-sm">
                <div className="absolute inset-y-0 left-0 w-2 bg-[#0b5d6b]" />
                <div className="grid grid-cols-[1fr_18px] gap-2"><div><div className="h-1.5 w-3/5 bg-[#0b5d6b]" /><div className="mt-1 h-1 w-2/5 bg-[#ef8354]" /></div><div className="h-[18px] border-2 border-[#0b5d6b]" /></div>
                <svg viewBox="0 0 100 12" className="mt-1 h-3 w-full text-[#ef8354]" fill="none"><path d="M0 7h18l4-5 5 9 5-10 6 11 5-5h57" stroke="currentColor" strokeWidth="1.2" /></svg>
                <div className="mt-1 h-4 border-l-2 border-[#ef8354] bg-cyan-50" />
                <div className="mt-2 space-y-2"><div className="grid grid-cols-[8px_1fr] gap-1"><div className="h-2 border border-[#0b5d6b]" /><div className="h-2 border-b border-cyan-100" /></div><div className="grid grid-cols-[8px_1fr] gap-1"><div className="h-2 border border-[#0b5d6b]" /><div className="h-2 border-b border-cyan-100" /></div><div className="grid grid-cols-[8px_1fr] gap-1"><div className="h-2 border border-[#0b5d6b]" /><div className="h-2 border-b border-cyan-100" /></div></div>
                <div className="mt-auto h-3 border-t border-[#9fc8ce]" />
            </div>
        );
    }

    if (variant === 'modern') {
        return (
            <div className="w-full aspect-[210/297] bg-white border border-sky-100 shadow-sm overflow-hidden rounded-md">
                <div className="h-1.5 bg-sky-700"></div>
                <div className="relative h-[22%] border-b border-sky-100 bg-white overflow-hidden">
                    <div
                        className="absolute inset-x-0 top-0 h-[58%]"
                        style={{ background: 'linear-gradient(135deg, #0e7490 0%, #0f766e 100%)' }}
                    ></div>
                    <div className="absolute -right-3 top-2 h-12 w-16 rounded-bl-[24px] bg-cyan-100/90"></div>
                    <div className="absolute -left-2 top-5 h-7 w-10 rounded-br-[18px] bg-teal-400/15"></div>
                    <div className="absolute inset-x-2 top-8 rounded-md border border-sky-100 bg-white/95 px-2 py-1">
                        <div className="h-1.5 w-1/2 rounded-full bg-sky-800 mb-1"></div>
                        <div className="h-1 w-1/3 rounded-full bg-sky-400"></div>
                    </div>
                </div>
                <div className="px-2 pt-1.5">
                    <div className="h-3 rounded-sm border border-sky-100 bg-sky-50"></div>
                </div>
                <div className="flex gap-1.5 px-2 pt-1.5 h-[53%]">
                    <div className="w-[24%] border-r border-sky-100 pr-1 space-y-1">
                        <div className="h-1 w-4/5 rounded-full bg-teal-700"></div>
                        <div className="h-0.5 w-full rounded-full bg-sky-100"></div>
                        <div className="h-0.5 w-5/6 rounded-full bg-sky-100"></div>
                        <div className="h-1 w-3/4 rounded-full bg-teal-700 mt-1.5"></div>
                        <div className="h-0.5 w-full rounded-full bg-sky-100"></div>
                    </div>
                    <div className="flex-1 space-y-1">
                        <div className="h-0.5 w-full rounded-full bg-sky-100"></div>
                        <div className="h-0.5 w-[92%] rounded-full bg-sky-100"></div>
                        <div className="h-0.5 w-[88%] rounded-full bg-sky-100"></div>
                        <div className="h-0.5 w-full rounded-full bg-sky-100"></div>
                        <div className="h-0.5 w-[90%] rounded-full bg-sky-100"></div>
                        <div className="h-0.5 w-[94%] rounded-full bg-sky-100"></div>
                    </div>
                </div>
                <div className="mt-auto px-2 pb-2">
                    <div className="h-3 rounded-sm border-t-2 border-teal-600 bg-sky-50/70"></div>
                </div>
            </div>
        );
    }

    if (variant === 'classic') {
        return (
            <div className="w-full aspect-[210/297] bg-white border border-[#b7e1d5] shadow-sm overflow-hidden rounded-md">
                <div className="h-1 bg-[#0f766e]"></div>
                <div className="px-2 pt-1.5">
                    <div className="relative overflow-hidden rounded-md border border-[#b7e1d5] bg-white pb-1 pt-5">
                        <div className="absolute inset-x-0 top-0 h-4 bg-[#138f7a]"></div>
                        <div className="absolute right-0 top-0 h-7 w-12 rounded-bl-[18px] bg-[#dff5ef]"></div>
                        <div className="absolute left-6 right-6 top-4 h-px bg-[#b7e1d5]"></div>
                        <div className="px-2">
                            <div className="h-1.5 w-3/5 rounded-full bg-[#0b6b61] mb-1"></div>
                            <div className="h-1 w-2/5 rounded-full bg-[#138f7a]"></div>
                        </div>
                    </div>
                </div>
                <div className="px-2 pt-1.5">
                    <div className="h-3 rounded-sm border border-[#b7e1d5] bg-[#f3fbf8]"></div>
                </div>
                <div className="px-2 pt-1.5 h-[53%] flex gap-1.5">
                    <div className="w-[24%] border-r border-[#b7e1d5] pr-1 space-y-1">
                        <div className="h-1 w-4/5 rounded-full bg-[#0f766e]"></div>
                        <div className="h-0.5 w-full rounded-full bg-[#dff5ef]"></div>
                        <div className="h-0.5 w-5/6 rounded-full bg-[#dff5ef]"></div>
                        <div className="h-1 w-3/4 rounded-full bg-[#0f766e] mt-1.5"></div>
                        <div className="h-0.5 w-full rounded-full bg-[#dff5ef]"></div>
                    </div>
                    <div className="flex-1">
                        <div className="h-4 flex items-center mb-1">
                            <div className="text-[8px] font-serif font-bold italic text-[#0f766e]">Rx</div>
                        </div>
                        <div className="space-y-1">
                            <div className="h-0.5 w-full rounded-full bg-[#dff5ef]"></div>
                            <div className="h-0.5 w-[90%] rounded-full bg-[#dff5ef]"></div>
                            <div className="h-0.5 w-[94%] rounded-full bg-[#dff5ef]"></div>
                            <div className="h-0.5 w-full rounded-full bg-[#dff5ef]"></div>
                            <div className="h-0.5 w-[88%] rounded-full bg-[#dff5ef]"></div>
                            <div className="h-0.5 w-[93%] rounded-full bg-[#dff5ef]"></div>
                        </div>
                    </div>
                </div>
                <div className="mt-auto px-2 pb-2">
                    <div className="h-3 rounded-sm border-t-2 border-[#138f7a] bg-[#f3fbf8]"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full aspect-[210/297] bg-white border border-gray-200 shadow-sm overflow-hidden rounded-sm p-2">
            <div className="border border-gray-200 bg-white h-full flex flex-col">
                <div className="px-2 pt-2 pb-1 border-b border-gray-200">
                    <div className="h-1.5 w-1/2 rounded-full bg-gray-800 mx-auto mb-1"></div>
                    <div className="h-1 w-1/3 rounded-full bg-gray-400 mx-auto"></div>
                </div>
                <div className="px-2 pt-1.5">
                    <div className="h-3 rounded-sm border border-gray-200 bg-gray-50"></div>
                </div>
                <div className="px-2 pt-1.5 flex gap-1.5 h-[54%]">
                    <div className="w-[24%] border-r border-gray-200 pr-1 space-y-1">
                        <div className="h-1 w-4/5 rounded-full bg-gray-700"></div>
                        <div className="h-0.5 w-full rounded-full bg-gray-200"></div>
                        <div className="h-0.5 w-5/6 rounded-full bg-gray-200"></div>
                    </div>
                    <div className="flex-1 space-y-1">
                        <div className="h-0.5 w-full rounded-full bg-gray-200"></div>
                        <div className="h-0.5 w-[90%] rounded-full bg-gray-200"></div>
                        <div className="h-0.5 w-[94%] rounded-full bg-gray-200"></div>
                        <div className="h-0.5 w-full rounded-full bg-gray-200"></div>
                        <div className="h-0.5 w-[88%] rounded-full bg-gray-200"></div>
                        <div className="h-0.5 w-[92%] rounded-full bg-gray-200"></div>
                    </div>
                </div>
                <div className="mt-auto px-2 pb-2">
                    <div className="h-3 rounded-sm border-t border-gray-300 bg-gray-50"></div>
                </div>
            </div>
        </div>
    );
};

const getStepPrecision = (step) => {
    const stepText = String(step);
    const dotIndex = stepText.indexOf('.');
    return dotIndex >= 0 ? stepText.length - dotIndex - 1 : 0;
};

const stepWithinBounds = (current, delta, min, max, step) => {
    const precision = getStepPrecision(step);
    const next = Number((current + delta).toFixed(precision));
    return clampMm(next, min, max, current);
};

const CalibrationNumberInput = ({ value, min, max, step = 0.1, onValueChange, className, ...props }) => {
    const [draft, setDraft] = useState(String(value));
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        if (!isEditing) setDraft(String(value));
    }, [isEditing, value]);

    const commit = (candidate = draft) => {
        const parsed = parseCalibrationNumberDraft(candidate);
        const next = clampMm(parsed ?? value, min, max, value);
        onValueChange(next);
        setDraft(String(next));
        return next;
    };

    const handleChange = (event) => {
        const nextDraft = event.target.value;
        if (!isCalibrationNumberDraft(nextDraft)) return;
        setDraft(nextDraft);
        const parsed = parseCalibrationNumberDraft(nextDraft);
        if (parsed !== null) {
            onValueChange(clampMm(parsed, min, max, value));
        }
    };

    const handleKeyDown = (event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            const parsedDraft = parseCalibrationNumberDraft(draft);
            const base = parsedDraft ?? value;
            const delta = event.key === 'ArrowUp' ? step : -step;
            const next = stepWithinBounds(base, delta, min, max, step);
            setDraft(String(next));
            onValueChange(next);
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            commit();
            event.currentTarget.blur();
        } else if (event.key === 'Escape') {
            setDraft(String(value));
            event.currentTarget.blur();
        }
    };

    return (
        <input
            {...props}
            type="text"
            inputMode="decimal"
            dir="ltr"
            role="spinbutton"
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={value}
            value={draft}
            onFocus={() => setIsEditing(true)}
            onChange={handleChange}
            onBlur={() => {
                commit();
                setIsEditing(false);
            }}
            onKeyDown={handleKeyDown}
            className={className}
        />
    );
};

const clampPatientFieldOrder = (value) => {
    if (!Number.isFinite(value)) return 1;
    return Math.max(1, Math.min(PATIENT_FIELD_KEYS.length, Math.trunc(value)));
};

const normalizePageSize = (value) => (value === 'A5' ? 'A5' : 'A4');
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

const PrintSettingsPage = () => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const [printTemplateMode, setPrintTemplateMode] = useState('standard');
    const [selectedDesignTheme, setSelectedDesignTheme] = useState(() => normalizeDesignTheme(localStorage.getItem(DESIGN_THEME_KEY)));
    const [printPatientRow, setPrintPatientRow] = useState(false);
    const [sampleNameChoice, setSampleNameChoice] = useState(null);
    const sampleNameLanguage = sampleNameChoice ?? (isRtl ? 'fa' : 'en');
    const [prePrintedTopMm, setPrePrintedTopMm] = useState(0);
    const [prePrintedLeftMm, setPrePrintedLeftMm] = useState(0);
    const [prePrintedPatientRowFields, setPrePrintedPatientRowFields] = useState(DEFAULT_PREPRINTED_PATIENT_ROW_FIELDS);
    const [prePrintedLayoutConfig, setPrePrintedLayoutConfig] = useState(DEFAULT_PREPRINTED_LAYOUT_CONFIG);
    const [instructionLangSetting, setInstructionLangSetting] = useState('follow_ui');
    const [isAlignmentTestPrint, setIsAlignmentTestPrint] = useState(false);
    const [licenseGateState, setLicenseGateState] = useState('checking');
    const [timeAnomaly, setTimeAnomaly] = useState(false);
    const [hasLoadedPrintSettings, setHasLoadedPrintSettings] = useState(false);
    const [calibrationOverlayImage, setCalibrationOverlayImage] = useState(null);
    const [calibrationOverlayOpacity, setCalibrationOverlayOpacity] = useState(0.5);
    const [calibrationOverlayScale, setCalibrationOverlayScale] = useState(1);
    const [calibrationOverlayX, setCalibrationOverlayX] = useState(0);
    const [calibrationOverlayY, setCalibrationOverlayY] = useState(0);
    const [expandedVitalKey, setExpandedVitalKey] = useState(null);
    const [newVitalPreset, setNewVitalPreset] = useState('');
    const [customVitalLabel, setCustomVitalLabel] = useState('');
    const [customVitalUnit, setCustomVitalUnit] = useState('');
    const prePrintedStorageKey = getPrePrintedStorageKey(user?.id);
    const pageSizeConfig = PREPRINTED_PAGE_SIZES[prePrintedLayoutConfig.pageSize] || PREPRINTED_PAGE_SIZES.A4;
    const patientRowYMaxMm = getPatientRowYMaxMm(prePrintedLayoutConfig.pageSize);
    const previewScale = 0.36;
    const previewWidthMm = pageSizeConfig.widthMm * previewScale;
    const previewHeightMm = pageSizeConfig.heightMm * previewScale;

    useEffect(() => {
        const saved = localStorage.getItem('doctorya_instruction_lang');
        if (saved && ['follow_ui', 'fa', 'ps'].includes(saved)) {
            setInstructionLangSetting(saved);
        }
    }, []);

    useEffect(() => {
        localStorage.setItem(DESIGN_THEME_KEY, selectedDesignTheme);
    }, [selectedDesignTheme]);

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

    useEffect(() => {
        const loadPrintStatus = async () => {
            if (!user?.id) return;
            const licenseStatus = await LicenseService.getStatus(user.id);
            if (licenseStatus.accessStatus === 'ACTIVE') {
                setLicenseGateState('valid');
            } else if (licenseStatus.accessStatus === 'UNKNOWN' || licenseStatus.accessStatus === 'LOADING') {
                setLicenseGateState('checking');
            } else {
                setLicenseGateState('invalid');
            }
        };
        loadPrintStatus();
    }, [user?.id]);

    useEffect(() => {
        runTimeGuardCheck();
    }, []);

    const handleBack = () => {
        navigate('/app', { replace: true });
    };

    const licenseActive = licenseGateState === 'valid';
    const isPrintDisabled = !licenseActive;
    const isPrintActionBlocked = isPrintDisabled || timeAnomaly;

    const runTimeGuardCheck = () => {
        const result = checkAndUpdateTimeGuard();
        if (!result.ok) {
            setTimeAnomaly(true);
            return false;
        }
        setTimeAnomaly(false);
        return true;
    };

    const handleTestPrintAlignment = () => {
        if (isPrintDisabled) return;
        if (!runTimeGuardCheck()) return;
        setIsAlignmentTestPrint(true);
        const onAfterPrint = () => {
            window.removeEventListener('afterprint', onAfterPrint);
            setIsAlignmentTestPrint(false);
        };
        window.addEventListener('afterprint', onAfterPrint);
        setTimeout(() => {
            window.print();
        }, 60);
    };

    const handleOverlayImageUpload = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEvent) => {
            setCalibrationOverlayImage(loadEvent.target?.result || null);
        };
        reader.readAsDataURL(file);
    };

    const patientFieldLabel = (fieldKey) => {
        if (fieldKey === 'name') return t('settings.printSettings.printName');
        if (fieldKey === 'age') return t('settings.printSettings.printAge');
        if (fieldKey === 'gender') return t('settings.printSettings.printGender');
        return t('settings.printSettings.printDate');
    };

    const setPatientFieldOrder = (fieldKey, orderValue) => {
        setPrePrintedLayoutConfig((prev) => {
            const current = normalizeLayoutConfig(prev);
            const targetIndex = clampPatientFieldOrder(orderValue) - 1;
            const nextOrder = current.patientRow.fieldOrder.filter((key) => key !== fieldKey);
            nextOrder.splice(targetIndex, 0, fieldKey);
            return {
                ...current,
                patientRow: {
                    ...current.patientRow,
                    fieldOrder: nextOrder
                }
            };
        });
    };

    const updateVitalItems = (updater) => {
        setPrePrintedLayoutConfig((prev) => {
            const current = normalizeLayoutConfig(prev);
            return {
                ...current,
                leftColumn: {
                    ...current.leftColumn,
                    vitalItems: updater(current.leftColumn.vitalItems)
                }
            };
        });
    };

    const updateVitalItem = (vitalKey, updates) => {
        updateVitalItems((items) => items.map((item) => (
            item.key === vitalKey ? { ...item, ...updates } : item
        )));
    };

    const moveVitalItem = (vitalKey, direction) => {
        updateVitalItems((items) => {
            const fromIndex = items.findIndex((item) => item.key === vitalKey);
            const toIndex = fromIndex + direction;
            if (fromIndex < 0 || toIndex < 0 || toIndex >= items.length) return items;
            const next = [...items];
            const [moved] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, moved);
            return next;
        });
    };

    const moveVitalItemTo = (vitalKey, targetKey) => {
        if (!vitalKey || vitalKey === targetKey) return;
        updateVitalItems((items) => {
            const fromIndex = items.findIndex((item) => item.key === vitalKey);
            const toIndex = items.findIndex((item) => item.key === targetKey);
            if (fromIndex < 0 || toIndex < 0) return items;
            const next = [...items];
            const [moved] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, moved);
            return next;
        });
    };

    const addPresetVital = () => {
        const catalogItem = PREPRINTED_VITAL_CATALOG[newVitalPreset];
        if (!catalogItem) return;
        updateVitalItems((items) => [
            ...items,
            {
                key: newVitalPreset,
                label: catalogItem.label,
                unit: catalogItem.unit,
                enabled: true,
                xOffsetMm: 0,
                gapAfterMm: prePrintedLayoutConfig.leftColumn.vitalsRowGapMm
            }
        ]);
        setNewVitalPreset('');
    };

    const addCustomVital = () => {
        const label = customVitalLabel.trim().slice(0, 40);
        const unit = customVitalUnit.trim().slice(0, 20);
        if (!label) return;
        const randomPart = typeof globalThis.crypto?.randomUUID === 'function'
            ? globalThis.crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        updateVitalItems((items) => [
            ...items,
            {
                key: `custom-${randomPart}`,
                label,
                unit,
                enabled: true,
                xOffsetMm: 0,
                gapAfterMm: prePrintedLayoutConfig.leftColumn.vitalsRowGapMm
            }
        ]);
        setCustomVitalLabel('');
        setCustomVitalUnit('');
    };

    const removeVitalItem = (vitalKey) => {
        if (PREPRINTED_CORE_VITAL_KEYS.includes(vitalKey)) {
            updateVitalItem(vitalKey, { enabled: false });
            return;
        }
        updateVitalItems((items) => items.filter((item) => item.key !== vitalKey));
        if (expandedVitalKey === vitalKey) setExpandedVitalKey(null);
    };

    const availablePresetVitals = Object.entries(PREPRINTED_VITAL_CATALOG)
        .filter(([key]) => !prePrintedLayoutConfig.leftColumn.vitalItems.some((item) => item.key === key));

    const renderSystemVitalSettings = () => (
        <details className="group rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-blue-900 dark:text-blue-200">
                <span>{t('settings.printSettings.systemVitalsAdvancedTitle')}</span>
                <ChevronDown size={17} className="transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-blue-200 dark:border-blue-900/60 p-3 md:p-4 space-y-4">
                <p className="text-xs text-gray-500 dark:text-gray-400">{t('settings.printSettings.systemVitalsHint')}</p>
                <label className="flex items-start gap-2.5 rounded-lg border border-blue-100 dark:border-blue-900/50 bg-white/80 dark:bg-gray-900/60 px-3 py-2.5 text-sm text-gray-700 dark:text-gray-200 font-medium">
                    <input
                        type="checkbox"
                        checked={prePrintedLayoutConfig.leftColumn.autoAppendVitalUnits !== false}
                        onChange={(event) => setPrePrintedLayoutConfig((prev) => ({
                            ...prev,
                            leftColumn: { ...prev.leftColumn, autoAppendVitalUnits: event.target.checked }
                        }))}
                        className="mt-0.5 rounded border-gray-300 dark:border-gray-600"
                    />
                    <span>
                        <span className="block">{t('settings.printSettings.autoAppendVitalUnits')}</span>
                        <span className="mt-0.5 block text-[10px] font-normal text-gray-500 dark:text-gray-400">{t('settings.printSettings.autoAppendVitalUnitsHint')}</span>
                    </span>
                </label>

                <div className="space-y-2">
                    {prePrintedLayoutConfig.leftColumn.vitalItems.map((item, index, items) => (
                        <div
                            key={item.key}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                                event.preventDefault();
                                moveVitalItemTo(event.dataTransfer.getData('text/plain'), item.key);
                            }}
                            className={`flex items-center gap-2 rounded-lg border bg-white p-2 dark:bg-gray-900/70 ${item.enabled ? 'border-gray-200 dark:border-gray-700' : 'border-gray-200/70 dark:border-gray-800 opacity-70'}`}
                        >
                            <button type="button" draggable onDragStart={(event) => event.dataTransfer.setData('text/plain', item.key)} title={t('settings.printSettings.dragToReorder')} aria-label={t('settings.printSettings.dragToReorder')} className="cursor-grab rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 active:cursor-grabbing"><GripVertical size={16} /></button>
                            <input type="checkbox" checked={item.enabled} onChange={(event) => updateVitalItem(item.key, { enabled: event.target.checked })} aria-label={`${item.label} ${t('settings.printSettings.vitalPrintEnabled')}`} className="rounded border-gray-300 dark:border-gray-600" />
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{item.label}</div>
                                {item.unit && <div className="truncate text-[10px] text-gray-400">{item.unit}</div>}
                            </div>
                            <button type="button" disabled={index === 0} onClick={() => moveVitalItem(item.key, -1)} aria-label={t('settings.printSettings.moveVitalUp')} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-800"><ArrowUp size={14} /></button>
                            <button type="button" disabled={index === items.length - 1} onClick={() => moveVitalItem(item.key, 1)} aria-label={t('settings.printSettings.moveVitalDown')} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-800"><ArrowDown size={14} /></button>
                            {!PREPRINTED_CORE_VITAL_KEYS.includes(item.key) && <button type="button" onClick={() => removeVitalItem(item.key)} aria-label={t('settings.printSettings.removeVital')} className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 size={14} /></button>}
                        </div>
                    ))}
                </div>

                <div className="space-y-3 rounded-lg border border-dashed border-blue-300 dark:border-blue-800 bg-white/60 dark:bg-gray-900/40 p-3">
                    <div className="text-xs font-semibold text-gray-700 dark:text-gray-200">{t('settings.printSettings.addVital')}</div>
                    {availablePresetVitals.length > 0 && (
                        <div className="flex gap-2">
                            <select value={newVitalPreset} onChange={(event) => setNewVitalPreset(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-2 text-xs text-gray-700 dark:text-gray-200">
                                <option value="">{t('settings.printSettings.choosePresetVital')}</option>
                                {availablePresetVitals.map(([key, meta]) => <option key={key} value={key}>{meta.label}{meta.unit ? ` (${meta.unit})` : ''}</option>)}
                            </select>
                            <button type="button" disabled={!newVitalPreset} onClick={addPresetVital} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"><Plus size={14} />{t('settings.printSettings.add')}</button>
                        </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_90px_auto] gap-2">
                        <input value={customVitalLabel} maxLength={40} onChange={(event) => setCustomVitalLabel(event.target.value)} placeholder={t('settings.printSettings.customVitalName')} className="min-w-0 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-2 text-xs text-gray-700 dark:text-gray-200" />
                        <input value={customVitalUnit} maxLength={20} onChange={(event) => setCustomVitalUnit(event.target.value)} placeholder={t('settings.printSettings.customVitalUnit')} className="min-w-0 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-2 text-xs text-gray-700 dark:text-gray-200" />
                        <button type="button" disabled={!customVitalLabel.trim()} onClick={addCustomVital} className="inline-flex items-center justify-center gap-1 rounded-lg border border-blue-500 px-3 py-2 text-xs font-semibold text-blue-600 disabled:opacity-40 dark:text-blue-400"><Plus size={14} />{t('settings.printSettings.add')}</button>
                    </div>
                </div>
            </div>
        </details>
    );

    return (
        <>
            <div className="min-h-screen bg-gray-100 dark:bg-gray-900 p-4 md:p-6">
                <div className="max-w-4xl mx-auto">
                    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4 mb-8">
                        {!isRtl && (
                            <button onClick={handleBack} aria-label={t('database.back')} className="flex items-center justify-center p-2 bg-white dark:bg-gray-800 rounded-full shadow hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300">
                                <ArrowLeft size={18} />
                            </button>
                        )}
                        <div className={`col-start-2 w-full ${isRtl ? 'text-right' : 'text-left'}`}>
                            <h1 className="text-2xl font-bold text-gray-800 dark:text-white">{t('settings.printSettings.title')}</h1>
                        </div>
                        {isRtl && (
                            <button onClick={handleBack} aria-label={t('database.back')} className="col-start-3 flex items-center justify-center p-2 bg-white dark:bg-gray-800 rounded-full shadow hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300">
                                <ArrowLeft size={18} className="rotate-180" />
                            </button>
                        )}
                    </div>

                    <div className="bg-white dark:bg-white/5 rounded-2xl shadow-xl border border-gray-200 dark:border-white/10 p-5 md:p-6">
                        <div className="space-y-6">
                            {user?.id && <label dir={isRtl ? 'rtl' : 'ltr'} className="flex items-center gap-3 rounded-xl border p-4 text-sm font-semibold dark:text-white">
                                <input key={user.id} type="checkbox"
                                    defaultChecked={nextPatientEnabled(user.id)}
                                    onChange={event => localStorage.setItem(nextPatientSettingKey(user.id), String(event.target.checked))} />
                                {t('prescription.nextAfterPrint')}
                            </label>}
                            <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 p-4 md:p-5">
                                <label htmlFor="page-print-template-mode" className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2 block">
                                    {t('settings.printSettings.templateMode')}
                                </label>
                                <select
                                    id="page-print-template-mode"
                                    value={printTemplateMode}
                                    onChange={(e) => setPrintTemplateMode(e.target.value)}
                                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="standard">{t('settings.printSettings.standardTemplate')}</option>
                                    <option value="preprinted">{t('settings.printSettings.prePrintedPaper')}</option>
                                </select>
                            </div>

                            {printTemplateMode === 'standard' && (
                                <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 p-4 md:p-5">
                                    <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-300 mb-4 uppercase tracking-wide">
                                        {t('settings.printSettings.templateGalleryTitle')}
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {DESIGN_TEMPLATES.map((template) => {
                                            const selected = selectedDesignTheme === template.id;
                                            return (
                                                <button
                                                    key={template.id}
                                                    type="button"
                                                    onClick={() => setSelectedDesignTheme(template.id)}
                                                    aria-pressed={selected}
                                                    className={`relative group flex flex-col items-center gap-3 p-3 rounded-xl border-2 transition-all ${
                                                        selected
                                                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-900/20 shadow-sm'
                                                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-800'
                                                    }`}
                                                >
                                                    <DesignTemplatePreview variant={template.id} />
                                                    <span className={`text-sm font-medium ${selected ? 'text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'}`}>
                                                        {t(template.labelKey)}
                                                    </span>
                                                    {selected && (
                                                        <div className="absolute top-2 end-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center text-white shadow-sm">
                                                            <Check size={12} strokeWidth={3} />
                                                        </div>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            {printTemplateMode === 'preprinted' && (
                                <div className="space-y-6 text-left" dir="ltr">
                                    <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03] p-4 md:p-5">                                        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-4 md:gap-6 items-start">
                                            <div className="space-y-4">
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="flex flex-col gap-1.5">
                                                        <label htmlFor="page-preprinted-left-mm" className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                                                            {t('settings.printSettings.leftOffsetMm')}
                                                        </label>
                                                        <CalibrationNumberInput
                                                            id="page-preprinted-left-mm"
                                                            step={0.1}
                                                            min={0}
                                                            max={150}
                                                            value={prePrintedLeftMm}
                                                            onValueChange={setPrePrintedLeftMm}
                                                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                                                        />
                                                    </div>
                                                    <div className="flex flex-col gap-1.5">
                                                        <label htmlFor="page-preprinted-top-mm" className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                                                            {t('settings.printSettings.topOffsetMm')}
                                                        </label>
                                                        <CalibrationNumberInput
                                                            id="page-preprinted-top-mm"
                                                            step={0.1}
                                                            min={0}
                                                            max={200}
                                                            value={prePrintedTopMm}
                                                            onValueChange={setPrePrintedTopMm}
                                                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                                                        />
                                                    </div>
                                                    <div className="flex flex-col gap-1.5">
                                                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.printSettings.lowerSectionsXOffset')}</label>
                                                        <CalibrationNumberInput
                                                            step={0.1}
                                                            min={-100}
                                                            max={200}
                                                            value={prePrintedLayoutConfig.leftColumn.lowerSectionsOffsetXMm}
                                                            onValueChange={(next) => setPrePrintedLayoutConfig((prev) => ({
                                                                ...prev,
                                                                leftColumn: { ...prev.leftColumn, lowerSectionsOffsetXMm: next }
                                                            }))}
                                                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                                                        />
                                                    </div>
                                                    <div className="flex flex-col gap-1.5">
                                                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.printSettings.lowerSectionsYOffset')}</label>
                                                        <CalibrationNumberInput
                                                            step={0.1}
                                                            min={-100}
                                                            max={200}
                                                            value={prePrintedLayoutConfig.leftColumn.lowerSectionsOffsetYMm}
                                                            onValueChange={(next) => setPrePrintedLayoutConfig((prev) => ({
                                                                ...prev,
                                                                leftColumn: { ...prev.leftColumn, lowerSectionsOffsetYMm: next }
                                                            }))}
                                                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                                                        />
                                                    </div>
                                                </div>
                                                <details className="group rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/20">
                                                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 text-sm font-semibold text-blue-900 dark:text-blue-200">
                                                        <span>{t('settings.printSettings.vitalsAdvancedTitle', { defaultValue: 'Advanced vital signs layout' })}</span>
                                                        <ChevronDown size={17} className="transition-transform group-open:rotate-180" />
                                                    </summary>
                                                    <div className="border-t border-blue-200 dark:border-blue-900/60 p-3 space-y-4">
                                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                            <div className="flex flex-col gap-1.5">
                                                                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.printSettings.vitalsHorizontalOffset')}</label>
                                                                <CalibrationNumberInput
                                                                    step={0.1}
                                                                    min={PREPRINTED_VITALS_OFFSET_X_MIN_MM}
                                                                    max={PREPRINTED_VITALS_OFFSET_X_MAX_MM}
                                                                    value={prePrintedLayoutConfig.leftColumn.vitalsOffsetXMm}
                                                                    onValueChange={(next) => setPrePrintedLayoutConfig((prev) => ({
                                                                        ...prev,
                                                                        leftColumn: { ...prev.leftColumn, vitalsOffsetXMm: next }
                                                                    }))}
                                                                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                                />
                                                            </div>
                                                            <div className="flex flex-col gap-1.5">
                                                                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.printSettings.vitalsYOffset')}</label>
                                                                <CalibrationNumberInput
                                                                    step={0.1}
                                                                    min={-100}
                                                                    max={200}
                                                                    value={prePrintedLayoutConfig.leftColumn.vitalsOffsetYMm}
                                                                    onValueChange={(next) => setPrePrintedLayoutConfig((prev) => ({
                                                                        ...prev,
                                                                        leftColumn: { ...prev.leftColumn, vitalsOffsetYMm: next }
                                                                    }))}
                                                                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                                />
                                                            </div>
                                                            <div className="flex flex-col gap-1.5">
                                                                <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.printSettings.vitalsDefaultGap')}</label>
                                                                <CalibrationNumberInput
                                                                    step={0.1}
                                                                    min={PREPRINTED_VITALS_GAP_MIN_MM}
                                                                    max={PREPRINTED_VITALS_GAP_MAX_MM}
                                                                    value={prePrintedLayoutConfig.leftColumn.vitalsRowGapMm}
                                                                    onValueChange={(next) => setPrePrintedLayoutConfig((prev) => {
                                                                        const current = normalizeLayoutConfig(prev);
                                                                        return {
                                                                            ...current,
                                                                            leftColumn: {
                                                                                ...current.leftColumn,
                                                                                vitalsRowGapMm: next,
                                                                                vitalItems: current.leftColumn.vitalItems.map((item) => ({ ...item, gapAfterMm: next }))
                                                                            }
                                                                        };
                                                                    })}
                                                                    className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
                                                                />
                                                            </div>
                                                        </div>

                                                        <label className="flex items-center gap-2.5 rounded-lg border border-blue-100 dark:border-blue-900/50 bg-white/80 dark:bg-gray-900/60 px-3 py-2.5 text-sm text-gray-700 dark:text-gray-200 font-medium">
                                                            <input
                                                                type="checkbox"
                                                                checked={prePrintedLayoutConfig.leftColumn.printVitalLabels === true}
                                                                onChange={(e) => setPrePrintedLayoutConfig((prev) => ({
                                                                    ...prev,
                                                                    leftColumn: { ...prev.leftColumn, printVitalLabels: e.target.checked }
                                                                }))}
                                                                className="rounded border-gray-300 dark:border-gray-600"
                                                            />
                                                            <span>{t('settings.printSettings.printVitalLabels')}</span>
                                                        </label>

                                                        <label className="flex items-start gap-2.5 rounded-lg border border-blue-100 dark:border-blue-900/50 bg-white/80 dark:bg-gray-900/60 px-3 py-2.5 text-sm text-gray-700 dark:text-gray-200 font-medium">
                                                            <input
                                                                type="checkbox"
                                                                checked={prePrintedLayoutConfig.leftColumn.autoAppendVitalUnits !== false}
                                                                onChange={(event) => setPrePrintedLayoutConfig((prev) => ({
                                                                    ...prev,
                                                                    leftColumn: { ...prev.leftColumn, autoAppendVitalUnits: event.target.checked }
                                                                }))}
                                                                className="mt-0.5 rounded border-gray-300 dark:border-gray-600"
                                                            />
                                                            <span>
                                                                <span className="block">{t('settings.printSettings.autoAppendVitalUnits')}</span>
                                                                <span className="mt-0.5 block text-[10px] font-normal text-gray-500 dark:text-gray-400">{t('settings.printSettings.autoAppendVitalUnitsHint')}</span>
                                                            </span>
                                                        </label>

                                                        <div className="space-y-2">
                                                            {prePrintedLayoutConfig.leftColumn.vitalItems.map((item, index, items) => (
                                                                <div
                                                                    key={item.key}
                                                                    onDragOver={(event) => event.preventDefault()}
                                                                    onDrop={(event) => {
                                                                        event.preventDefault();
                                                                        moveVitalItemTo(event.dataTransfer.getData('text/plain'), item.key);
                                                                    }}
                                                                    className={`rounded-lg border bg-white dark:bg-gray-900/70 ${item.enabled ? 'border-gray-200 dark:border-gray-700' : 'border-gray-200/70 dark:border-gray-800 opacity-70'}`}
                                                                >
                                                                    <div className="flex items-center gap-2 p-2">
                                                                        <button
                                                                            type="button"
                                                                            draggable
                                                                            onDragStart={(event) => event.dataTransfer.setData('text/plain', item.key)}
                                                                            title={t('settings.printSettings.dragToReorder')}
                                                                            aria-label={t('settings.printSettings.dragToReorder')}
                                                                            className="cursor-grab rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 active:cursor-grabbing"
                                                                        >
                                                                            <GripVertical size={16} />
                                                                        </button>
                                                                        <input
                                                                            type="checkbox"
                                                                            checked={item.enabled}
                                                                            onChange={(event) => updateVitalItem(item.key, { enabled: event.target.checked })}
                                                                            aria-label={`${item.label} ${t('settings.printSettings.vitalPrintEnabled')}`}
                                                                            className="rounded border-gray-300 dark:border-gray-600"
                                                                        />
                                                                        <div className="min-w-0 flex-1">
                                                                            <div className="truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{item.label}</div>
                                                                            {item.unit && <div className="truncate text-[10px] text-gray-400">{item.unit}</div>}
                                                                        </div>
                                                                        <div className="flex items-center gap-1">
                                                                            <button type="button" disabled={index === 0} onClick={() => moveVitalItem(item.key, -1)} aria-label={t('settings.printSettings.moveVitalUp')} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-800"><ArrowUp size={14} /></button>
                                                                            <button type="button" disabled={index === items.length - 1} onClick={() => moveVitalItem(item.key, 1)} aria-label={t('settings.printSettings.moveVitalDown')} className="rounded p-1.5 text-gray-500 hover:bg-gray-100 disabled:opacity-30 dark:hover:bg-gray-800"><ArrowDown size={14} /></button>
                                                                            <button type="button" onClick={() => setExpandedVitalKey((current) => current === item.key ? null : item.key)} aria-expanded={expandedVitalKey === item.key} className="rounded px-2 py-1.5 text-[11px] font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50">{t('settings.printSettings.fineTuneVital')}</button>
                                                                            {!PREPRINTED_CORE_VITAL_KEYS.includes(item.key) && (
                                                                                <button type="button" onClick={() => removeVitalItem(item.key)} aria-label={t('settings.printSettings.removeVital')} className="rounded p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 size={14} /></button>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                    {expandedVitalKey === item.key && (
                                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-gray-100 dark:border-gray-800 p-3">
                                                                            <div className="flex flex-col gap-1.5">
                                                                                <label className="text-[11px] font-medium text-gray-500">{t('settings.printSettings.vitalXAdjustment')}</label>
                                                                                <CalibrationNumberInput step={0.1} min={-50} max={50} value={item.xOffsetMm} onValueChange={(next) => updateVitalItem(item.key, { xOffsetMm: next })} className="w-full rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-500" />
                                                                            </div>
                                                                            <div className="flex flex-col gap-1.5">
                                                                                <label className="text-[11px] font-medium text-gray-500">{t('settings.printSettings.gapAfterVital')}</label>
                                                                                <CalibrationNumberInput step={0.1} min={PREPRINTED_VITALS_GAP_MIN_MM} max={PREPRINTED_VITALS_GAP_MAX_MM} value={item.gapAfterMm} onValueChange={(next) => updateVitalItem(item.key, { gapAfterMm: next })} className="w-full rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-500" />
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>

                                                        <div className="space-y-3 rounded-lg border border-dashed border-blue-300 dark:border-blue-800 bg-white/60 dark:bg-gray-900/40 p-3">
                                                            <div className="text-xs font-semibold text-gray-700 dark:text-gray-200">{t('settings.printSettings.addVital')}</div>
                                                            {availablePresetVitals.length > 0 && (
                                                                <div className="flex gap-2">
                                                                    <select value={newVitalPreset} onChange={(event) => setNewVitalPreset(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-2 text-xs text-gray-700 dark:text-gray-200">
                                                                        <option value="">{t('settings.printSettings.choosePresetVital')}</option>
                                                                        {availablePresetVitals.map(([key, meta]) => <option key={key} value={key}>{meta.label}{meta.unit ? ` (${meta.unit})` : ''}</option>)}
                                                                    </select>
                                                                    <button type="button" disabled={!newVitalPreset} onClick={addPresetVital} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"><Plus size={14} />{t('settings.printSettings.add')}</button>
                                                                </div>
                                                            )}
                                                            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_90px_auto] gap-2">
                                                                <input value={customVitalLabel} maxLength={40} onChange={(event) => setCustomVitalLabel(event.target.value)} placeholder={t('settings.printSettings.customVitalName')} className="min-w-0 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-2 text-xs text-gray-700 dark:text-gray-200" />
                                                                <input value={customVitalUnit} maxLength={20} onChange={(event) => setCustomVitalUnit(event.target.value)} placeholder={t('settings.printSettings.customVitalUnit')} className="min-w-0 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-2 py-2 text-xs text-gray-700 dark:text-gray-200" />
                                                                <button type="button" disabled={!customVitalLabel.trim()} onClick={addCustomVital} className="inline-flex items-center gap-1 rounded-lg border border-blue-500 px-3 py-2 text-xs font-semibold text-blue-600 disabled:opacity-40 dark:text-blue-400"><Plus size={14} />{t('settings.printSettings.add')}</button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </details>
                                                <div className="pt-4 border-t border-gray-200 dark:border-white/10 space-y-3">
                                                    <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                                                        {t('settings.printSettings.calibrationOverlay')}
                                                    </h3>
                                                    {!calibrationOverlayImage ? (
                                                        <div className="flex flex-col gap-2">
                                                            <input
                                                                type="file"
                                                                accept="image/*"
                                                                onChange={handleOverlayImageUpload}
                                                                className="block w-full text-xs text-gray-500 file:mr-2 file:py-2 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                                            />
                                                            <p className="text-[10px] text-gray-400">{t('settings.printSettings.overlayUploadHint')}</p>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-3 bg-gray-100 dark:bg-gray-800/50 p-3 rounded-lg">
                                                            <div className="flex justify-between items-center">
                                                                <span className="text-[10px] font-medium text-gray-500">{t('settings.printSettings.overlayActive')}</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setCalibrationOverlayImage(null)}
                                                                    className="text-[10px] text-red-500 hover:text-red-600"
                                                                >
                                                                    {t('settings.printSettings.overlayRemove')}
                                                                </button>
                                                            </div>
                                                            <div className="space-y-2">
                                                                <div className="flex items-center justify-between">
                                                                    <label className="text-[10px] text-gray-500">{t('settings.printSettings.overlayOpacity')}</label>
                                                                    <input
                                                                        type="range"
                                                                        min="0"
                                                                        max="1"
                                                                        step="0.1"
                                                                        value={calibrationOverlayOpacity}
                                                                        onChange={(e) => setCalibrationOverlayOpacity(Number(e.target.value))}
                                                                        className="w-20 h-1 bg-gray-300 rounded-lg appearance-none cursor-pointer"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[10px] text-gray-500 block mb-1">{t('settings.printSettings.overlayScale')}</label>
                                                                    <input
                                                                        type="number"
                                                                        step="0.01"
                                                                        value={calibrationOverlayScale}
                                                                        onChange={(e) => setCalibrationOverlayScale(Number(e.target.value))}
                                                                        className="w-full text-xs px-2 py-1 rounded border border-gray-300 dark:border-gray-600 dark:bg-gray-900"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="flex flex-col gap-3 pt-1 border-t border-gray-200 dark:border-white/10">
                                                    <TimeGuardBanner visible={timeAnomaly} onRecheck={runTimeGuardCheck} lang={i18n.language} />
                                                    {licenseGateState === 'invalid' && (
                                                        <p className="text-xs text-amber-700 dark:text-amber-300 text-center">
                                                            {t('license.licenseRequiredMessageForTestPrint', { defaultValue: LICENSE_REQUIRED_MESSAGE })}
                                                        </p>
                                                    )}
                                                    {timeAnomaly && (
                                                        <p className="text-xs text-red-600 dark:text-red-400 text-center">{TIME_GUARD_MESSAGE}</p>
                                                    )}
                                                    <div className="flex justify-center">
                                                        <button
                                                            type="button"
                                                            onClick={handleTestPrintAlignment}
                                                            disabled={isPrintActionBlocked}
                                                            className={`w-auto px-6 py-2.5 rounded-lg text-white text-sm font-semibold transition-colors shadow-sm ${isPrintActionBlocked ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
                                                        >
                                                            {t('settings.printSettings.testPrintAlignment')}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                                    {t('settings.printSettings.preview')}
                                                </h3>
                                                {printPatientRow && prePrintedPatientRowFields.name && (
                                                    <label dir={isRtl ? 'rtl' : 'ltr'} className="mb-3 flex flex-wrap items-center gap-2 text-sm dark:text-gray-100">
                                                        {t('settings.printSettings.samplePatientName')}
                                                        <select value={sampleNameLanguage} onChange={event => setSampleNameChoice(event.target.value)}
                                                            className="rounded-md border border-gray-300 bg-white px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900">
                                                            {Object.entries(CALIBRATION_SAMPLE_NAMES).map(([language, name]) => (
                                                                <option key={language} value={language} lang={language} dir="auto">{name}</option>
                                                            ))}
                                                        </select>
                                                    </label>
                                                )}
                                                <div className="w-full flex justify-center bg-white/70 dark:bg-gray-800/60 rounded-xl py-8 border border-gray-200 dark:border-white/10 relative overflow-hidden">
                                                    <div style={{ width: `${previewWidthMm}mm`, height: `${previewHeightMm}mm`, position: 'relative', background: 'white', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)', border: '1px solid #d1d5db', overflow: 'hidden' }}>
                                                        <div
                                                            style={{
                                                                transform: `scale(${previewScale})`,
                                                                transformOrigin: 'top left',
                                                                width: `${pageSizeConfig.widthMm}mm`,
                                                                height: `${pageSizeConfig.heightMm}mm`,
                                                                background: 'white',
                                                                position: 'absolute',
                                                                top: 0,
                                                                left: 0
                                                            }}
                                                        >
                                                            <PrePrintedPrintTemplate
                                                                user={user}
                                                                patient={{}}
                                                                vitals={{}}
                                                                medicines={[]}
                                                                instructionLangSetting={instructionLangSetting}
                                                                printPatientRow={printPatientRow}
                                                                topMm={prePrintedTopMm}
                                                                leftMm={prePrintedLeftMm}
                                                                patientRowFields={prePrintedPatientRowFields}
                                                                layoutConfig={prePrintedLayoutConfig}
                                                                sampleNameLanguage={sampleNameLanguage}
                                                                testMode={true}
                                                                hideRulers={true}
                                                                preview={true}
                                                                calibrationOverlayImage={calibrationOverlayImage}
                                                                calibrationOverlayOpacity={calibrationOverlayOpacity}
                                                                calibrationOverlayScale={calibrationOverlayScale}
                                                                calibrationOverlayX={calibrationOverlayX}
                                                                calibrationOverlayY={calibrationOverlayY}
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="absolute bottom-2 left-0 right-0 text-[10px] text-gray-400 dark:text-gray-500 text-center px-4 pointer-events-none">
                                                        {t('settings.printSettings.previewGuide')}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03] p-4 md:p-5 space-y-4">
                                        <label className="flex items-center gap-2.5 text-sm text-gray-700 dark:text-gray-200 font-medium">
                                            <input
                                                type="checkbox"
                                                checked={printPatientRow}
                                                onChange={(e) => setPrintPatientRow(e.target.checked)}
                                                className="rounded border-gray-300 dark:border-gray-600"
                                            />
                                            <span>{t('settings.printSettings.printPatientRow')}</span>
                                        </label>
                                        {printPatientRow && (
                                            <div className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900/40 p-3 md:p-4 space-y-4">
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="flex flex-col gap-1.5">
                                                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.printSettings.patientRowY')}</label>
                                                        <CalibrationNumberInput
                                                            step={0.1}
                                                            min={PREPRINTED_PATIENT_ROW_Y_MIN_MM}
                                                            max={patientRowYMaxMm}
                                                            value={prePrintedLayoutConfig.patientRow.rowYmm}
                                                            onValueChange={(next) => setPrePrintedLayoutConfig((prev) => ({
                                                                ...prev,
                                                                patientRow: { ...prev.patientRow, rowYmm: next }
                                                            }))}
                                                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                                                        />
                                                    </div>
                                                    <div className="flex flex-col gap-1.5">
                                                        <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">{t('settings.printSettings.patientRowStartX')}</label>
                                                        <CalibrationNumberInput
                                                            step={0.1}
                                                            min={PREPRINTED_PATIENT_ROW_START_X_MIN_MM}
                                                            max={getPatientRowStartXMaxMm(prePrintedLayoutConfig.pageSize)}
                                                            value={prePrintedLayoutConfig.patientRow.startXmm}
                                                            onValueChange={(next) => setPrePrintedLayoutConfig((prev) => ({
                                                                ...prev,
                                                                patientRow: { ...prev.patientRow, startXmm: next }
                                                            }))}
                                                            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-sm px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-500"
                                                        />
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    {PATIENT_FIELD_KEYS.map((fieldKey) => (
                                                        <div key={fieldKey} className="flex items-center justify-between rounded-md border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 px-3 py-2">
                                                            <label className="flex items-center gap-2 min-w-0">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={prePrintedPatientRowFields[fieldKey] !== false}
                                                                    onChange={(e) => setPrePrintedPatientRowFields((prev) => ({ ...prev, [fieldKey]: e.target.checked }))}
                                                                    className="rounded border-gray-300 dark:border-gray-600"
                                                                />
                                                                <span className="text-sm text-gray-700 dark:text-gray-200">{patientFieldLabel(fieldKey)}</span>
                                                            </label>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[10px] text-gray-500">{t('settings.printSettings.axisXmm')}</span>
                                                                <CalibrationNumberInput
                                                                    step={0.1}
                                                                    min={PREPRINTED_PATIENT_ROW_X_MIN_MM}
                                                                    max={getPatientRowFieldXMaxMm(
                                                                        prePrintedLayoutConfig.pageSize,
                                                                        fieldKey,
                                                                        prePrintedLayoutConfig.patientRow.startXmm
                                                                    )}
                                                                    value={prePrintedLayoutConfig.patientRow[`${fieldKey}Xmm`]}
                                                                    onValueChange={(next) => setPrePrintedLayoutConfig((prev) => ({
                                                                        ...prev,
                                                                        patientRow: { ...prev.patientRow, [`${fieldKey}Xmm`]: next }
                                                                    }))}
                                                                    className="w-20 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-xs text-center px-1 py-1.5 outline-none focus:ring-2 focus:ring-blue-500"
                                                                />
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            {printTemplateMode === 'standard' && renderSystemVitalSettings()}
                        </div>
                    </div>
                </div>
            </div>
            {isAlignmentTestPrint && (
                <PrePrintedPrintTemplate
                    user={user}
                    patient={{}}
                    vitals={{}}
                    medicines={[]}
                    instructionLangSetting={instructionLangSetting}
                    printPatientRow={printPatientRow}
                    topMm={prePrintedTopMm}
                    leftMm={prePrintedLeftMm}
                    patientRowFields={prePrintedPatientRowFields}
                    layoutConfig={prePrintedLayoutConfig}
                    sampleNameLanguage={sampleNameLanguage}
                    testMode={isAlignmentTestPrint}
                />
            )}
        </>
    );
};

export default PrintSettingsPage;
