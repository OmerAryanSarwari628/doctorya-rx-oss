import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getInstructionLang } from '../utils/textUtils';
import { getDualPrescriptionDateDisplay } from '../utils/prescriptionDate';
import { getSingleLineTextDirection } from '../utils/singleLineTextDirection';
import { PrintBrandFooter } from './print/PrintTemplateFoundation';

const MAX_PAGE_UNITS = 22;
const PREPRINT_BOTTOM_SAFE_MM = 20;
const MEDICINE_UNIT_HEIGHT_MM = 13.5;
const MIN_PAGE_UNITS = 6;

export const CALIBRATION_SAMPLE_NAMES = { en: 'Sample Patient', fa: 'مریض آزمایشی' };

const SAMPLE_PATIENT = {
    age: '35',
    gender: 'Male',
    date: '2026-01-01'
};

const SAMPLE_MEDICINES = [
    { id: 'sample-1', type: 'Tab', name: 'Panadol', quantity: '10', frequency: '1-0-1', instructions: 'After Meal' },
    { id: 'sample-2', type: 'Cap', name: 'Amoxicillin', quantity: '14', frequency: '1-1-1', instructions: 'Before Meal' },
    { id: 'sample-3', type: 'Syr', name: 'Cough Syrup', quantity: '1', frequency: '1-0-1', instructions: 'Before Sleep' },
    { id: 'sample-4', type: 'Tab', name: 'Metformin 500mg', quantity: '20', frequency: '1-0-1', instructions: 'After Meal' },
    { id: 'sample-5', type: 'Cap', name: 'Omeprazole', quantity: '14', frequency: '1-0-0', instructions: 'یک ساعت قبل از غذا مصرف شود تا اثر بهتری داشته باشد' },
    { id: 'sample-6', type: 'Tab', name: 'Vitamin D', quantity: '8', frequency: '0-0-1', instructions: 'After Meal' }
];
const SAMPLE_FINDINGS = ['Fever for 3 days', 'Mild dehydration'];
const SAMPLE_DIAGNOSIS = ['Acute Upper Respiratory Infection'];
const SAMPLE_NOTES = 'Hydration advised.\nReview after 3 days.';
const SAMPLE_VITALS = {
    bp: '120/80',
    hr: '78',
    pr: '76',
    rr: '18',
    temp: '37.1',
    weight: '68',
    spo2: '98',
    height: '172',
    bmi: '23',
    glucose: '105'
};

export const PREPRINTED_VITAL_CATALOG = {
    bp: { label: 'BP', unit: 'mmHg', core: true },
    hr: { label: 'HR', unit: 'bpm', core: true },
    pr: { label: 'PR', unit: 'bpm', core: true },
    rr: { label: 'RR', unit: '/min', core: true },
    temp: { label: 'Temp', unit: '°C', core: true },
    weight: { label: 'Weight', unit: 'kg', core: true },
    spo2: { label: 'SpO₂', unit: '%' },
    height: { label: 'Height', unit: 'cm' },
    bmi: { label: 'BMI', unit: '' },
    glucose: { label: 'Glucose', unit: 'mg/dL' }
};

export const PREPRINTED_CORE_VITAL_KEYS = Object.keys(PREPRINTED_VITAL_CATALOG)
    .filter((key) => PREPRINTED_VITAL_CATALOG[key].core);

export const buildDefaultPreprintedVitalItems = (gapAfterMm = 10) => (
    PREPRINTED_CORE_VITAL_KEYS.map((key) => ({
        key,
        label: PREPRINTED_VITAL_CATALOG[key].label,
        unit: PREPRINTED_VITAL_CATALOG[key].unit,
        enabled: true,
        xOffsetMm: 0,
        gapAfterMm
    }))
);

export const DEFAULT_PREPRINTED_PATIENT_ROW_FIELDS = {
    name: true,
    age: true,
    gender: true,
    date: true
};

export const PATIENT_FIELD_KEYS = ['name', 'age', 'gender', 'date'];

export const PATIENT_FIELD_META = {
    name: { widthMm: 72, dir: 'auto', textAlign: 'left' },
    age: { widthMm: 24, dir: 'ltr', textAlign: 'center' },
    gender: { widthMm: 24, dir: 'auto', textAlign: 'center' },
    date: { widthMm: 46, dir: 'ltr', textAlign: 'center' }
};

export const PATIENT_FIELD_MAX_WIDTH_MM = Math.max(
    ...Object.values(PATIENT_FIELD_META).map((field) => field.widthMm)
);

export const DEFAULT_PREPRINTED_LAYOUT_CONFIG = {
    pageSize: 'A4',
    patientRow: {
        fieldGapMm: 4,
        fieldOrder: [...PATIENT_FIELD_KEYS],
        startXmm: 0,
        rowYmm: 0,
        nameXmm: 0,
        ageXmm: 76,
        genderXmm: 104,
        dateXmm: 132
    },
    leftColumn: {
        startTopMm: 0,
        vitalsOffsetXMm: 1,
        vitalsOffsetYMm: 0,
        printVitalLabels: false,
        autoAppendVitalUnits: true,
        lowerSectionsOffsetXMm: 0,
        lowerSectionsOffsetYMm: 0,
        vitalsRowGapMm: 10,
        vitalItems: buildDefaultPreprintedVitalItems(10)
    },
    medicineBlock: {
        rowGapMm: 3
    }
};
const PREPRINTED_LEFT_COLUMN_START_LEFT_MM = 5;
const PREPRINTED_LEFT_COLUMN_SECTION_GAP_MM = 3;
const PREPRINTED_LEFT_COLUMN_WIDTH_MM = 58;
export const PREPRINTED_VITALS_OFFSET_X_MIN_MM = 1;
export const PREPRINTED_VITALS_OFFSET_X_MAX_MM = 20;
const PREPRINTED_LEFT_COLUMN_OFFSET_MIN_MM = -100;
const PREPRINTED_LEFT_COLUMN_OFFSET_MAX_MM = 200;
export const PREPRINTED_VITALS_GAP_MIN_MM = 0;
export const PREPRINTED_VITALS_GAP_MAX_MM = 30;
export const PREPRINTED_PAGE_SIZES = {
    A4: { widthMm: 210, heightMm: 297 },
    A5: { widthMm: 148, heightMm: 210 }
};
export const PREPRINTED_PATIENT_ROW_Y_MIN_MM = 0;
export const PREPRINTED_PATIENT_ROW_Y_MAX_MM = 60;
export const PREPRINTED_PATIENT_ROW_X_MIN_MM = 0;
export const PREPRINTED_PATIENT_ROW_START_X_MIN_MM = -20;
export const PREPRINTED_PATIENT_ROW_X_MAX_MM = 200;
const PREPRINTED_PATIENT_ROW_HEIGHT_MM = 16;
const PREPRINTED_NAME_MIN_HEIGHT_MM = 5.5;
const NAME_FIELD_CLEARANCE_MM = 1;
// Less than one wide glyph at the print font size cannot reliably hold a name.
const MIN_INLINE_NAME_WIDTH_MM = 5;
const PREPRINTED_CONTENT_PADDING_MM = 6.35;
const PREPRINTED_MM_TO_PX = 96 / 25.4;
const PREPRINTED_VITAL_VALUE_GAP_PX = 10 * PREPRINTED_MM_TO_PX;
const PREPRINTED_VITALS_TO_NEXT_SECTION_GAP_PX = 20 * PREPRINTED_MM_TO_PX;

export const clampMm = (value, min, max, fallback = 0) => {
    if (!Number.isFinite(value)) return fallback;
    return Math.max(min, Math.min(max, value));
};

export const normalizePageSize = (rawSize) => (rawSize === 'A5' ? 'A5' : 'A4');

const normalizeVitalLabel = (value, fallback = '') => (
    String(value || fallback).trim().slice(0, 40)
);

const normalizeVitalUnit = (value, fallback = '') => (
    String(value ?? fallback).trim().slice(0, 20)
);

export const normalizePreprintedVitalItems = (rawItems, fallbackGapMm = 10) => {
    const fallbackGap = clampMm(Number(fallbackGapMm), PREPRINTED_VITALS_GAP_MIN_MM, PREPRINTED_VITALS_GAP_MAX_MM, 10);
    if (!Array.isArray(rawItems)) return buildDefaultPreprintedVitalItems(fallbackGap);

    const seen = new Set();
    const normalized = rawItems.flatMap((rawItem) => {
        const key = String(rawItem?.key || '').trim();
        const catalogItem = PREPRINTED_VITAL_CATALOG[key];
        const isCustom = /^custom-[a-z0-9-]{8,80}$/i.test(key);
        if ((!catalogItem && !isCustom) || seen.has(key)) return [];
        const label = normalizeVitalLabel(rawItem?.label, catalogItem?.label);
        if (!label) return [];
        seen.add(key);
        return [{
            key,
            label,
            unit: normalizeVitalUnit(rawItem?.unit, catalogItem?.unit),
            enabled: rawItem?.enabled !== false,
            xOffsetMm: clampMm(Number(rawItem?.xOffsetMm), -50, 50, 0),
            gapAfterMm: clampMm(Number(rawItem?.gapAfterMm), PREPRINTED_VITALS_GAP_MIN_MM, PREPRINTED_VITALS_GAP_MAX_MM, fallbackGap)
        }];
    });

    PREPRINTED_CORE_VITAL_KEYS.forEach((key) => {
        if (seen.has(key)) return;
        normalized.push({
            key,
            label: PREPRINTED_VITAL_CATALOG[key].label,
            unit: PREPRINTED_VITAL_CATALOG[key].unit,
            enabled: false,
            xOffsetMm: 0,
            gapAfterMm: fallbackGap
        });
    });
    return normalized;
};

export const normalizeFieldOrder = (rawOrder) => {
    if (!Array.isArray(rawOrder)) return [...PATIENT_FIELD_KEYS];
    const filtered = rawOrder.filter((key, index) => PATIENT_FIELD_KEYS.includes(key) && rawOrder.indexOf(key) === index);
    const missing = PATIENT_FIELD_KEYS.filter((key) => !filtered.includes(key));
    return [...filtered, ...missing];
};

export const buildDefaultPatientRowPositions = (gapMm) => {
    const nameWidth = PATIENT_FIELD_META.name.widthMm;
    const ageWidth = PATIENT_FIELD_META.age.widthMm;
    const genderWidth = PATIENT_FIELD_META.gender.widthMm;
    return {
        rowYmm: 0,
        nameXmm: 0,
        ageXmm: nameWidth + gapMm,
        genderXmm: nameWidth + gapMm + ageWidth + gapMm,
        dateXmm: nameWidth + gapMm + ageWidth + gapMm + genderWidth + gapMm
    };
};

function getNameSlot(row, otherFields, pageWidthMm) {
    const pageRoom = Math.max(0, pageWidthMm - row.startXmm - row.nameXmm);
    const fullWidth = Math.min(PATIENT_FIELD_META.name.widthMm, pageRoom);
    let inlineWidth = fullWidth;
    for (const field of otherFields) {
        const left = row[`${field.key}Xmm`];
        if (left + field.widthMm <= row.nameXmm) continue;
        inlineWidth = Math.min(inlineWidth, left - row.nameXmm - NAME_FIELD_CLEARANCE_MM);
    }
    // Existing calibrations can put two fields at the very same X. Keep that
    // physical X and flow below the occupied row when even one glyph won't fit.
    if (inlineWidth < fullWidth && inlineWidth < MIN_INLINE_NAME_WIDTH_MM) {
        return { widthMm: fullWidth, gridRow: 2 };
    }
    return { widthMm: inlineWidth, gridRow: 1 };
}

export const getPatientRowStartXMaxMm = (pageSize) => {
    if (normalizePageSize(pageSize) !== 'A5') {
        return PREPRINTED_PATIENT_ROW_X_MAX_MM;
    }
    const widthMm = PREPRINTED_PAGE_SIZES.A5.widthMm;
    return Math.max(PREPRINTED_PATIENT_ROW_START_X_MIN_MM, widthMm - PATIENT_FIELD_MAX_WIDTH_MM);
};

export const getPatientRowFieldXMaxMm = (pageSize, fieldKey, startXmm = 0) => {
    if (normalizePageSize(pageSize) !== 'A5') {
        return PREPRINTED_PATIENT_ROW_X_MAX_MM;
    }
    const widthMm = PREPRINTED_PAGE_SIZES.A5.widthMm;
    const fieldWidth = PATIENT_FIELD_META[fieldKey]?.widthMm || 0;
    const adjustedStart = Number.isFinite(startXmm) ? startXmm : 0;
    const max = widthMm - fieldWidth - adjustedStart;
    return Math.max(PREPRINTED_PATIENT_ROW_X_MIN_MM, Math.min(PREPRINTED_PATIENT_ROW_X_MAX_MM, max));
};

export const getPatientRowYMaxMm = (pageSize) => {
    const normalizedPageSize = normalizePageSize(pageSize);
    const pageHeightMm = (PREPRINTED_PAGE_SIZES[normalizedPageSize] || PREPRINTED_PAGE_SIZES.A4).heightMm;
    return Math.max(PREPRINTED_PATIENT_ROW_Y_MIN_MM, pageHeightMm - PREPRINTED_PATIENT_ROW_HEIGHT_MM);
};

export const normalizeLayoutConfig = (rawConfig) => {
    const patientRowRaw = rawConfig?.patientRow || {};
    const leftColumnRaw = rawConfig?.leftColumn || {};
    const medicineBlockRaw = rawConfig?.medicineBlock || {};
    const pageSize = normalizePageSize(rawConfig?.pageSize);
    const patientRowStartMax = getPatientRowStartXMaxMm(pageSize);
    const patientRowYMax = getPatientRowYMaxMm(pageSize);
    const fallbackGapMm = clampMm(
        Number(patientRowRaw?.fieldGapMm),
        0,
        30,
        DEFAULT_PREPRINTED_LAYOUT_CONFIG.patientRow.fieldGapMm
    );
    const fallbackPositions = buildDefaultPatientRowPositions(fallbackGapMm);
    const startXmm = clampMm(
        Number(patientRowRaw?.startXmm),
        PREPRINTED_PATIENT_ROW_START_X_MIN_MM,
        patientRowStartMax,
        DEFAULT_PREPRINTED_LAYOUT_CONFIG.patientRow.startXmm
    );
    const normalizedVitalsRowGapMm = clampMm(
        Number(leftColumnRaw?.vitalsRowGapMm),
        PREPRINTED_VITALS_GAP_MIN_MM,
        PREPRINTED_VITALS_GAP_MAX_MM,
        DEFAULT_PREPRINTED_LAYOUT_CONFIG.leftColumn.vitalsRowGapMm
    );
    return {
        pageSize,
        patientRow: {
            fieldGapMm: fallbackGapMm,
            fieldOrder: normalizeFieldOrder(patientRowRaw?.fieldOrder),
            startXmm,
            rowYmm: clampMm(
                Number(patientRowRaw?.rowYmm),
                PREPRINTED_PATIENT_ROW_Y_MIN_MM,
                patientRowYMax,
                fallbackPositions.rowYmm
            ),
            nameXmm: clampMm(
                Number(patientRowRaw?.nameXmm),
                PREPRINTED_PATIENT_ROW_X_MIN_MM,
                getPatientRowFieldXMaxMm(pageSize, 'name', startXmm),
                fallbackPositions.nameXmm
            ),
            ageXmm: clampMm(
                Number(patientRowRaw?.ageXmm),
                PREPRINTED_PATIENT_ROW_X_MIN_MM,
                getPatientRowFieldXMaxMm(pageSize, 'age', startXmm),
                fallbackPositions.ageXmm
            ),
            genderXmm: clampMm(
                Number(patientRowRaw?.genderXmm),
                PREPRINTED_PATIENT_ROW_X_MIN_MM,
                getPatientRowFieldXMaxMm(pageSize, 'gender', startXmm),
                fallbackPositions.genderXmm
            ),
            dateXmm: clampMm(
                Number(patientRowRaw?.dateXmm),
                PREPRINTED_PATIENT_ROW_X_MIN_MM,
                getPatientRowFieldXMaxMm(pageSize, 'date', startXmm),
                fallbackPositions.dateXmm
            )
        },
        leftColumn: {
            startTopMm: clampMm(Number(leftColumnRaw?.startTopMm), 0, 260, DEFAULT_PREPRINTED_LAYOUT_CONFIG.leftColumn.startTopMm),
            vitalsOffsetXMm: clampMm(
                Number(leftColumnRaw?.vitalsOffsetXMm),
                PREPRINTED_VITALS_OFFSET_X_MIN_MM,
                PREPRINTED_VITALS_OFFSET_X_MAX_MM,
                DEFAULT_PREPRINTED_LAYOUT_CONFIG.leftColumn.vitalsOffsetXMm
            ),
            vitalsOffsetYMm: clampMm(
                Number(leftColumnRaw?.vitalsOffsetYMm),
                PREPRINTED_LEFT_COLUMN_OFFSET_MIN_MM,
                PREPRINTED_LEFT_COLUMN_OFFSET_MAX_MM,
                DEFAULT_PREPRINTED_LAYOUT_CONFIG.leftColumn.vitalsOffsetYMm
            ),
            printVitalLabels: leftColumnRaw?.printVitalLabels === true,
            autoAppendVitalUnits: leftColumnRaw?.autoAppendVitalUnits !== false,
            lowerSectionsOffsetXMm: clampMm(
                Number(leftColumnRaw?.lowerSectionsOffsetXMm),
                PREPRINTED_LEFT_COLUMN_OFFSET_MIN_MM,
                PREPRINTED_LEFT_COLUMN_OFFSET_MAX_MM,
                DEFAULT_PREPRINTED_LAYOUT_CONFIG.leftColumn.lowerSectionsOffsetXMm
            ),
            lowerSectionsOffsetYMm: clampMm(
                Number(leftColumnRaw?.lowerSectionsOffsetYMm),
                PREPRINTED_LEFT_COLUMN_OFFSET_MIN_MM,
                PREPRINTED_LEFT_COLUMN_OFFSET_MAX_MM,
                DEFAULT_PREPRINTED_LAYOUT_CONFIG.leftColumn.lowerSectionsOffsetYMm
            ),
            vitalsRowGapMm: normalizedVitalsRowGapMm,
            vitalItems: normalizePreprintedVitalItems(leftColumnRaw?.vitalItems, normalizedVitalsRowGapMm)
        },
        medicineBlock: {
            rowGapMm: clampMm(Number(medicineBlockRaw?.rowGapMm), 0, 60, DEFAULT_PREPRINTED_LAYOUT_CONFIG.medicineBlock.rowGapMm)
        }
    };
};

const normalizeText = (value) => String(value || '').trim();
const normalizeTextList = (values) => {
    if (!Array.isArray(values)) return [];
    return values.map((item) => normalizeText(item)).filter(Boolean);
};

const clampOffset = (value, type) => {
    if (!Number.isFinite(value)) return 0;
    if (type === 'left') {
        return Math.max(0, Math.min(150, value));
    }
    if (type === 'top') {
        return Math.max(0, Math.min(200, value));
    }
    return Math.max(-30, Math.min(30, value));
};

const chunkMedicines = (items, getInstructionLabel, maxPageUnits = MAX_PAGE_UNITS) => {
    if (!items || items.length === 0) return [{ items: [], units: 0 }];
    const result = [];
    let pageItems = [];
    let pageUnits = 0;
    items.forEach((med) => {
        const instructionLabel = getInstructionLabel(med.instructions);
        const nameLength = String(med?.name || '').trim().length;
        const instructionLength = String(instructionLabel || '').trim().length;
        let weight = 1;
        if (nameLength > 26 || instructionLength > 28) weight += 1;
        if (nameLength > 48 || instructionLength > 54) weight += 1;
        if (pageItems.length > 0 && pageUnits + weight > maxPageUnits) {
            result.push({ items: pageItems, units: pageUnits });
            pageItems = [];
            pageUnits = 0;
        }
        pageItems.push(med);
        pageUnits += weight;
    });
    if (pageItems.length === 0) return [{ items: [], units: 0 }];
    result.push({ items: pageItems, units: pageUnits });
    const filtered = result.filter((page) => page.items.length > 0);
    return filtered.length > 0 ? filtered : [{ items: [], units: 0 }];
};

const PrePrintedPrintTemplate = ({
    user,
    patient,
    patientNumberDisplay = '—',
    vitals = {},
    medicines,
    findings = [],
    diagnosis = [],
    notes = '',
    instructionLangSetting,
    printPatientRow,
    topMm,
    leftMm,
    testMode,
    sampleNameLanguage,
    hideRulers = false,
    preview = false,
    patientRowFields = DEFAULT_PREPRINTED_PATIENT_ROW_FIELDS,
    layoutConfig = DEFAULT_PREPRINTED_LAYOUT_CONFIG,
    calibrationOverlayImage = null,
    calibrationOverlayOpacity = 0.5,
    calibrationOverlayX = 0,
    calibrationOverlayY = 0,
    calibrationOverlayScale = 1
}) => {
    const { t, i18n } = useTranslation();

    const instructionLang = getInstructionLang(i18n.language, instructionLangSetting);
    const instructionOptions = useMemo(() => [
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
        { value: 'With Milk', label: i18n.t('prescription.withMilk', { lng: instructionLang }) },
        { value: 'Other', label: i18n.t('prescription.other', { lng: instructionLang }) + '...' }
    ], [i18n, instructionLang]);

    const getInstructionLabel = (val) => {
        const option = instructionOptions.find((item) => item.value === val);
        return option ? option.label : val;
    };

    if (!user) return null;

    const topOffset = clampOffset(Number(topMm), 'top');
    const leftOffset = clampOffset(Number(leftMm), 'left');
    const printMedicines = testMode ? SAMPLE_MEDICINES : (medicines || []);
    const printPatient = testMode
        ? { ...SAMPLE_PATIENT, name: CALIBRATION_SAMPLE_NAMES[sampleNameLanguage ?? (i18n.dir() === 'rtl' ? 'fa' : 'en')] }
        : (patient || {});
    const printVitals = testMode ? SAMPLE_VITALS : (vitals || {});
    const printFindings = testMode ? SAMPLE_FINDINGS : normalizeTextList(findings);
    const printDiagnosis = testMode ? SAMPLE_DIAGNOSIS : normalizeTextList(diagnosis);
    const printNotes = testMode ? SAMPLE_NOTES : normalizeText(notes);
    const activeLayoutConfig = normalizeLayoutConfig(layoutConfig);
    const pageSizeConfig = PREPRINTED_PAGE_SIZES[activeLayoutConfig.pageSize] || PREPRINTED_PAGE_SIZES.A4;
    const pageWidthMm = pageSizeConfig.widthMm;
    const pageHeightMm = pageSizeConfig.heightMm;
    const rxStartYmm = topOffset + PREPRINTED_CONTENT_PADDING_MM;
    const usableMedicineHeightMm = Math.max(60, pageHeightMm - PREPRINT_BOTTOM_SAFE_MM - rxStartYmm);
    const maxPageUnits = Math.max(MIN_PAGE_UNITS, Math.floor(usableMedicineHeightMm / MEDICINE_UNIT_HEIGHT_MM));
    const pages = chunkMedicines(printMedicines, getInstructionLabel, maxPageUnits);
    const isA5 = activeLayoutConfig.pageSize === 'A5';
    const nonVitalsInsetMm = isA5 ? 2 : 5;
    const medicineDetailColumnGapPx = isA5 ? 12 : 22;
    const medicineDetailInstructionWidthPx = isA5 ? 170 : 220;
    const medicineDetailQuantityWidthPx = isA5 ? 60 : 80;
    const medicineDetailTrailingWidthPx = isA5 ? 38 : 50;
    const medicineDetailFrequencyIndentPx = isA5 ? 18 : 24;
    const medicineDetailShiftPx = isA5 ? -6 : 0;
    const patientRowConfig = activeLayoutConfig.patientRow;
    const leftColumnConfig = activeLayoutConfig.leftColumn;
    const medicineBlockConfig = activeLayoutConfig.medicineBlock;
    const patientDateDisplay = getDualPrescriptionDateDisplay(printPatient?.date);
    const activeFieldVisibility = {
        name: patientRowFields?.name !== false,
        age: patientRowFields?.age !== false,
        gender: patientRowFields?.gender !== false,
        date: patientRowFields?.date !== false
    };
    const otherPatientFields = PATIENT_FIELD_KEYS
        .filter((key) => key !== 'name' && activeFieldVisibility[key])
        .map((fieldKey) => ({ key: fieldKey, ...PATIENT_FIELD_META[fieldKey] }));
    const patientRowValues = {
        name: printPatient?.name || '',
        age: printPatient?.age || '',
        gender: printPatient?.gender || '',
        date: patientDateDisplay.gregorian || printPatient?.date || ''
    };
    const patientNameDirection = getSingleLineTextDirection(patientRowValues.name);
    const patientNameResolvedDirection = patientNameDirection === 'rtl' ? 'rtl' : 'ltr';
    const nameSlot = getNameSlot(patientRowConfig, otherPatientFields, pageWidthMm);
    const renderedVitals = leftColumnConfig.vitalItems
        .filter((item) => item.enabled)
        .map((item) => ({
            ...item,
            value: normalizeText(printVitals?.[item.key])
        }));
    const hasVitals = renderedVitals.length > 0;
    const printableLeftSections = useMemo(() => {
        const sections = [];
        if (hasVitals) {
            sections.push({ key: 'vitals', type: 'vitals', items: renderedVitals });
        }
        if (printFindings.length > 0) {
            sections.push({ key: 'findings', title: t('prescription.clinicalFindings'), type: 'list', items: printFindings });
        }
        if (printDiagnosis.length > 0) {
            sections.push({ key: 'diagnosis', title: t('prescription.diagnosisAssessment'), type: 'list', items: printDiagnosis });
        }
        if (printNotes.length > 0) {
            sections.push({ key: 'notes', title: t('prescription.adviceNotes'), type: 'text', text: printNotes });
        }
        return sections;
    }, [hasVitals, renderedVitals, printFindings, printDiagnosis, printNotes, t]);
    const vitalsSection = printableLeftSections.find((section) => section.type === 'vitals') || null;
    const lowerSections = printableLeftSections.filter((section) => section.type !== 'vitals');
    const previewPageStyle = preview ? {
        position: 'relative',
        width: `${pageWidthMm}mm`,
        height: `${pageHeightMm}mm`,
        minHeight: `${pageHeightMm}mm`,
        maxHeight: `${pageHeightMm}mm`,
        boxSizing: 'border-box',
        margin: 0,
        padding: 0,
        background: 'white',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
    } : undefined;

    const printPageSizeCss = !preview ? `
        @media print {
            @page {
                size: ${pageWidthMm}mm ${pageHeightMm}mm;
                margin: 0;
            }

            #prescription-print-template {
                width: ${pageWidthMm}mm !important;
                min-width: ${pageWidthMm}mm !important;
            }

            #prescription-print-template .print-page {
                width: ${pageWidthMm}mm !important;
                min-width: ${pageWidthMm}mm !important;
                height: ${pageHeightMm}mm !important;
                min-height: ${pageHeightMm}mm !important;
                max-height: ${pageHeightMm}mm !important;
                overflow: hidden !important;
            }
        }
    ` : '';

    return (
        <div 
            id={preview ? undefined : "prescription-print-template"} 
            className={preview ? "text-black text-left bg-white relative" : "print-only text-black text-left"}
            dir="ltr"
            style={{
                '--print-page-width': `${pageWidthMm}mm`,
                '--print-page-height': `${pageHeightMm}mm`,
                textAlign: 'left'
            }}
        >
            {!preview && <style>{printPageSizeCss}</style>}
            {(() => {
                let runningIndex = 0;
                return pages.map((page, pageIndex) => {
                const chunk = page.items;
                const pageStartIndex = runningIndex;
                runningIndex += chunk.length;
                return (
                <div key={pageIndex} className={`${preview ? '' : 'print-page'} relative`} style={previewPageStyle}>
                    <PrintBrandFooter className="absolute bottom-[4mm] left-[10mm] right-[10mm] text-[7px] text-gray-500" />
                    {testMode && !hideRulers && pageIndex === 0 && (
                        <>
                            {/* Horizontal Ruler (Top) */}
                            <div className="absolute top-0 left-0 w-full h-[10mm] border-b border-gray-400 flex z-50 bg-white/50"
                                style={{
                                    backgroundImage: 'repeating-linear-gradient(90deg, #ddd 0, #ddd 1px, transparent 1px, transparent 1mm)'
                                }}>
                                {Array.from({ length: 30 }).map((_, i) => (
                                    <div key={`h-${i}`} className="h-full relative border-r border-gray-400" style={{ width: '10mm' }}>
                                        <div className="absolute bottom-0 right-0 text-[9px] font-mono text-gray-700 pr-0.5 leading-none">{(i + 1) * 10}</div>
                                        <div className="absolute top-0 right-1/2 h-1/2 border-r border-gray-300"></div>
                                    </div>
                                ))}
                            </div>
                            
                            {/* Vertical Ruler (Left) */}
                            <div className="absolute top-0 left-0 h-full w-[10mm] border-r border-gray-400 flex flex-col z-50 bg-white/50"
                                style={{
                                    backgroundImage: 'repeating-linear-gradient(180deg, #ddd 0, #ddd 1px, transparent 1px, transparent 1mm)'
                                }}>
                                {Array.from({ length: 40 }).map((_, i) => (
                                    <div key={`v-${i}`} className="w-full relative border-b border-gray-400" style={{ height: '10mm' }}>
                                        <div className="absolute bottom-0 right-0 text-[9px] font-mono text-gray-700 pr-0.5 leading-none">{(i + 1) * 10}</div>
                                        <div className="absolute left-0 bottom-1/2 w-1/2 border-b border-gray-300"></div>
                                    </div>
                                ))}
                            </div>

                            <div className="absolute top-[20mm] left-1/2 -translate-x-1/2 text-[11px] font-semibold bg-white/95 px-4 py-3 rounded-lg border border-gray-300 shadow-md z-50 text-center whitespace-pre-line leading-relaxed max-w-[80%] print:block hidden">
                                {t('settings.printSettings.testPrintInstruction')}
                            </div>
                        </>
                    )}
                    {preview && pageIndex === 0 && calibrationOverlayImage && (
                        <div
                            className="absolute top-0 left-0 z-0 pointer-events-none"
                            style={{
                                width: `${pageWidthMm}mm`,
                                height: `${pageHeightMm}mm`,
                                overflow: 'hidden'
                            }}
                        >
                            <img
                                src={calibrationOverlayImage}
                                alt="Calibration Overlay"
                                style={{
                                    position: 'absolute',
                                    width: `${pageWidthMm}mm`,
                                    height: `${pageHeightMm}mm`,
                                    top: `${calibrationOverlayY}mm`,
                                    left: `${calibrationOverlayX}mm`,
                                    opacity: calibrationOverlayOpacity,
                                    transform: `scale(${calibrationOverlayScale})`,
                                    transformOrigin: 'top left',
                                    objectFit: 'fill'
                                }}
                            />
                        </div>
                    )}
                    {printPatientRow && (activeFieldVisibility.name || otherPatientFields.length > 0) && (
                        <div
                            dir="ltr"
                            className="absolute z-10 grid content-start items-start justify-items-start"
                            style={{
                                top: `${patientRowConfig.rowYmm}mm`,
                                left: `${patientRowConfig.startXmm}mm`,
                                width: `${pageWidthMm}mm`,
                                gridTemplateColumns: '100%',
                                rowGap: `${NAME_FIELD_CLEARANCE_MM}mm`
                            }}
                        >
                            {activeFieldVisibility.name && (
                                <div
                                    data-preprinted-field="name"
                                    className="relative min-w-0"
                                    style={{
                                        gridColumn: 1,
                                        gridRow: nameSlot.gridRow,
                                        left: `${patientRowConfig.nameXmm}mm`,
                                        width: `${nameSlot.widthMm}mm`,
                                        overflowWrap: 'anywhere'
                                    }}
                                >
                                    <div dir={patientNameResolvedDirection}
                                        className="text-[15px] font-[700] leading-tight"
                                        style={{ minHeight: `${PREPRINTED_NAME_MIN_HEIGHT_MM}mm`, textAlign: 'left' }}>
                                        {patientRowValues.name || '\u00A0'}
                                    </div>
                                    <div data-preprinted-patient-id="true" dir={patientNameResolvedDirection}
                                        className="w-fit max-w-full text-[10px] font-[600] leading-none text-black">
                                        {t('appShell.patients.patientId')}{': '}
                                        <bdi className="font-mono text-[11px]" dir="ltr">{testMode ? '000001' : patientNumberDisplay}</bdi>
                                    </div>
                                </div>
                            )}
                            {otherPatientFields.map(field => (
                                <div
                                    key={field.key}
                                    data-preprinted-field={field.key}
                                    dir={field.dir}
                                    className="relative min-w-0 overflow-hidden text-ellipsis text-[17px] font-[700] leading-tight"
                                    style={{
                                        gridArea: '1 / 1',
                                        left: `${patientRowConfig[`${field.key}Xmm`]}mm`,
                                        width: `${field.widthMm}mm`,
                                        textAlign: field.textAlign,
                                        unicodeBidi: 'isolate',
                                        whiteSpace: field.key === 'date' ? 'normal' : 'nowrap',
                                        lineHeight: field.key === 'date' ? '1.1' : undefined
                                    }}
                                >
                                    {field.key === 'date' ? (
                                        <>
                                            <div>{patientDateDisplay.solarHijri || patientDateDisplay.gregorian || printPatient?.date || '\u00A0'}</div>
                                            {patientDateDisplay.solarHijri && patientDateDisplay.gregorian && (
                                                <div>{patientDateDisplay.gregorian}</div>
                                            )}
                                        </>
                                    ) : (
                                        patientRowValues[field.key] || '\u00A0'
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                    <div
                        className="w-full h-full box-border relative z-10"
                        style={{
                            paddingLeft: `${PREPRINTED_CONTENT_PADDING_MM}mm`,
                            paddingTop: `${PREPRINTED_CONTENT_PADDING_MM}mm`,
                            paddingRight: `calc(15mm + ${PREPRINTED_CONTENT_PADDING_MM}mm)`,
                            paddingBottom: `${PREPRINTED_CONTENT_PADDING_MM}mm`
                        }}
                    >
                        <div>
                            {pageIndex === 0 && printableLeftSections.length > 0 && (
                                <div
                                    className="absolute z-10"
                                    style={{
                                        top: `${leftColumnConfig.startTopMm}mm`,
                                        left: `${PREPRINTED_LEFT_COLUMN_START_LEFT_MM}mm`,
                                        width: `${PREPRINTED_LEFT_COLUMN_WIDTH_MM}mm`,
                                        minWidth: `${PREPRINTED_LEFT_COLUMN_WIDTH_MM}mm`,
                                        maxWidth: `${PREPRINTED_LEFT_COLUMN_WIDTH_MM}mm`,
                                        boxSizing: 'border-box',
                                        overflow: 'visible'
                                    }}
                                >
                                    <div
                                        className="min-w-0"
                                        style={{
                                            position: 'relative',
                                            width: '100%',
                                            minWidth: 0,
                                            maxWidth: '100%',
                                            overflow: 'visible'
                                        }}
                                    >
                                        {vitalsSection && (
                                            <div
                                                className="text-black min-w-0"
                                                style={{
                                                    position: 'absolute',
                                                    top: 0,
                                                    left: 0,
                                                    width: '100%',
                                                    minWidth: 0,
                                                    maxWidth: '100%',
                                                    boxSizing: 'border-box',
                                                    overflow: 'visible'
                                                }}
                                            >
                                                <div
                                                    className="flex flex-col leading-[1.3] min-w-0"
                                                    style={{
                                                        width: '100%',
                                                        minWidth: 0,
                                                        maxWidth: '100%',
                                                        boxSizing: 'border-box',
                                                        overflow: 'visible',
                                                        transform: `translate(${leftColumnConfig.vitalsOffsetXMm}mm, ${leftColumnConfig.vitalsOffsetYMm}mm)`,
                                                        rowGap: 0
                                                    }}
                                                >
                                                    {vitalsSection.items.map((item, itemIndex) => (
                                                        <div
                                                            key={item.key}
                                                            className="text-[15px] font-semibold min-w-0 leading-tight"
                                                            style={{
                                                                whiteSpace: 'nowrap',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                                transform: `translateX(${item.xOffsetMm}mm)`,
                                                                marginBottom: itemIndex < vitalsSection.items.length - 1 ? `${item.gapAfterMm}mm` : 0
                                                            }}
                                                        >
                                                            {leftColumnConfig.printVitalLabels ? `${item.label}: ${item.value}` : item.value}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        {lowerSections.length > 0 && (
                                            <div
                                                className="min-w-0"
                                                style={{
                                                    position: 'absolute',
                                                    top: 0,
                                                    left: 0,
                                                    width: '100%',
                                                    minWidth: 0,
                                                    maxWidth: '100%',
                                                    transform: `translate(${leftColumnConfig.lowerSectionsOffsetXMm}mm, ${leftColumnConfig.lowerSectionsOffsetYMm}mm)`,
                                                    overflow: 'visible'
                                                }}
                                            >
                                                {lowerSections.map((section, sectionIndex) => (
                                                    <div
                                                        key={section.key}
                                                        className="text-black min-w-0"
                                                        style={{
                                                            width: '100%',
                                                            minWidth: 0,
                                                            maxWidth: '100%',
                                                            boxSizing: 'border-box',
                                                            overflow: 'hidden',
                                                            paddingLeft: `${nonVitalsInsetMm}mm`,
                                                            marginBottom: sectionIndex < lowerSections.length - 1
                                                                ? `${PREPRINTED_LEFT_COLUMN_SECTION_GAP_MM}mm`
                                                                : 0
                                                        }}
                                                    >
                                                        <h4 dir="auto" className="text-[12px] font-bold uppercase tracking-wide mb-1 min-w-0" style={{ width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                                            {section.title}
                                                        </h4>
                                                        {section.type === 'list' ? (
                                                            <ul dir="auto" className="list-disc list-inside text-[11px] leading-[1.35] min-w-0" style={{ width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
                                                                {section.items.map((item, index) => (
                                                                    <li key={`${section.key}-${index}`} style={{ minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{item}</li>
                                                                ))}
                                                            </ul>
                                                        ) : (
                                                            <div dir="auto" className="whitespace-pre-wrap text-[11px] leading-[1.35] min-w-0" style={{ width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', overflow: 'hidden', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                                                {section.text}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            <div
                                className="flex flex-col gap-1 pt-2"
                                style={{
                                    marginTop: `${topOffset}mm`,
                                    marginLeft: `${leftOffset}mm`
                                }}
                            >
                            {chunk.map((med, index) => (
                                <div key={med.id || `${pageIndex}-${index}`} dir="ltr" className="text-sm py-0.5 print-medicine-row">
                                        <div className="flex items-baseline gap-2">
                                            <span className="font-bold text-gray-600 text-center leading-tight w-[24px] flex-shrink-0">
                                            {pageStartIndex + index + 1}.
                                            </span>
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-xs font-semibold uppercase">
                                                    {(med.type || 'Tab').substring(0, 3)}
                                                </span>
                                                <span className="text-xs font-semibold text-gray-500">:</span>
                                                <span className="font-bold text-black leading-tight break-words">
                                                    {med.name}
                                                </span>
                                            </div>
                                        </div>
                                        <div
                                            className="grid items-baseline mt-1.5"
                                            dir="ltr"
                                            style={{
                                                gridTemplateColumns: `24px auto 1fr ${medicineDetailInstructionWidthPx}px ${medicineDetailQuantityWidthPx}px ${medicineDetailTrailingWidthPx}px`,
                                                columnGap: `${medicineDetailColumnGapPx}px`,
                                                marginLeft: `${medicineDetailShiftPx}px`
                                            }}
                                        >
                                            <span></span>
                                            <span className="font-bold text-black whitespace-nowrap leading-tight" style={{ gridColumn: 2, paddingInlineStart: `${medicineDetailFrequencyIndentPx}px`, textAlign: 'start' }}>
                                                {med.frequency}
                                            </span>
                                            <span></span>
                                            <span
                                                className="italic text-black leading-tight break-words"
                                                dir="auto"
                                                style={{
                                                    gridColumn: 4,
                                                    display: 'flex',
                                                    justifyContent: 'center',
                                                    alignItems: 'baseline',
                                                    textAlign: 'center',
                                                    unicodeBidi: 'isolate',
                                                    whiteSpace: 'normal',
                                                    overflowWrap: 'anywhere'
                                                }}
                                            >
                                                {getInstructionLabel(med.instructions)}
                                            </span>
                                            <span
                                                className="font-bold text-black whitespace-nowrap leading-tight"
                                                dir="ltr"
                                                style={{
                                                    gridColumn: 5,
                                                    textAlign: 'end',
                                                    whiteSpace: 'nowrap',
                                                    unicodeBidi: 'isolate'
                                                }}
                                            >
                                                N-{med.quantity}
                                            </span>
                                            <span style={{ gridColumn: 6 }}></span>
                                        </div>
                                    </div>
                                ))}
                                {printMedicines.length === 0 && (
                                    <div className="text-gray-500 italic text-xs mt-3">
                                        {t('prescription.noMedicines')}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
                );
            });
            })()}
        </div>
    );
};

export default PrePrintedPrintTemplate;
