import {
    CURRENT_SUPPORTED_PAPER_SIZE,
    PATIENT_AGE_INPUT_MAX_LENGTH,
    PATIENT_AGE_MAX_LENGTH,
    PATIENT_NAME_MAX_LENGTH,
    RX_QTY_MAX_LENGTH,
    RX_TEXT_MAX_LENGTH,
    VISIBLE_DESIGN_THEMES,
    VITAL_MAX_LENGTH
} from '../constants';

export const normalizeDesignTheme = (value) => (
    VISIBLE_DESIGN_THEMES.includes(value) ? value : 'standard'
);

export const getCurrentPrintProfile = (profiles, storedPageSize) => {
    if (!profiles || typeof profiles !== 'object') return null;
    return profiles[storedPageSize] || profiles[CURRENT_SUPPORTED_PAPER_SIZE] || null;
};

export const normalizeCurrentPaperSize = () => CURRENT_SUPPORTED_PAPER_SIZE;

export const getLocalTodayISODate = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const clampHeaderTypographyScale = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 0;
    return Math.max(-2, Math.min(5, Math.trunc(numeric)));
};

export const normalizeHeaderTypographyTargetScales = (raw) => {
    const defaults = {};
    if (!raw || typeof raw !== 'object') return defaults;
    Object.entries(raw).forEach(([key, value]) => {
        defaults[key] = clampHeaderTypographyScale(value);
    });
    return defaults;
};

export const normalizeCustomOptionValue = (value) => String(value || '').trim();
export const clampVitalInput = (value) => Array.from(String(value ?? '')).slice(0, VITAL_MAX_LENGTH).join('');

const normalizeNumericVitalWithSuffix = (value, suffix) => {
    const raw = String(value ?? '');
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
        const withSuffix = `${trimmed}${suffix}`;
        return withSuffix.length <= VITAL_MAX_LENGTH ? withSuffix : trimmed;
    }
    return raw;
};

export const normalizeWeightVitalValue = (value) => normalizeNumericVitalWithSuffix(value, ' kg');
export const normalizeHeartRateVitalValue = (value) => normalizeNumericVitalWithSuffix(value, ' bpm');
export const normalizeRespRateVitalValue = (value) => normalizeNumericVitalWithSuffix(value, ' /min');
export const normalizeTempVitalValue = (value) => normalizeNumericVitalWithSuffix(value, ' °C');
export const normalizeBpVitalValue = (value) => {
    const raw = String(value ?? '');
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^\d+\s*\/\s*\d+$/.test(trimmed)) {
        const withUnit = `${trimmed} mmHg`;
        return withUnit.length <= VITAL_MAX_LENGTH ? withUnit : trimmed;
    }
    return raw;
};

export const includesCaseInsensitive = (list, value) => {
    const normalized = normalizeCustomOptionValue(value).toLowerCase();
    if (!normalized) return false;
    return list.some((item) => normalizeCustomOptionValue(item).toLowerCase() === normalized);
};

export const appendUniqueCaseInsensitive = (list, value) => {
    const trimmed = normalizeCustomOptionValue(value);
    if (!trimmed) return list;
    if (includesCaseInsensitive(list, trimmed)) return list;
    return [...list, trimmed];
};

export const clampRxText = (value) => Array.from(String(value || '')).slice(0, RX_TEXT_MAX_LENGTH).join('');
export const sanitizeQty = (value) => String(value || '').replace(/\D+/g, '').slice(0, RX_QTY_MAX_LENGTH);

export const normalizePatientAgeDigits = (value) => String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - '۰'.charCodeAt(0)))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - '٠'.charCodeAt(0)));

export const sanitizePatientAgeInput = (value) => {
    const raw = normalizePatientAgeDigits(value);
    const hasUnsupportedLetters = Array.from(raw).some((char) => /\p{L}/u.test(char) && !/[dmy]/i.test(char));
    const upper = raw.toUpperCase();
    let digits = '';
    for (const char of upper) {
        if (/\d/.test(char)) {
            if (digits.length < PATIENT_AGE_MAX_LENGTH) digits += char;
            continue;
        }
        if (digits.length > 0) break;
    }
    if (!digits) return '';
    if (hasUnsupportedLetters) return digits;
    const tail = upper.slice(upper.indexOf(digits) + digits.length);
    const tailHasHyphen = tail.includes('-');
    const tailHasSpace = /\s/.test(tail);
    const unitMatch = tail.match(/[DMY]/);
    const unit = unitMatch ? unitMatch[0] : '';
    if (unit) {
        if (tailHasHyphen) return `${digits}-${unit}`;
        if (tailHasSpace) return `${digits} ${unit}`;
        return `${digits}${unit}`;
    }
    if (tailHasHyphen) return `${digits}-`;
    if (tailHasSpace) return `${digits} `;
    return digits;
};

export const sanitizePatientNameInput = (value) => (
    Array.from(String(value || '').replace(/\p{Nd}+/gu, '')).slice(0, PATIENT_NAME_MAX_LENGTH).join('')
);

export const getPatientAgeNumber = (value) => {
    const match = normalizePatientAgeDigits(value).match(/\d{1,3}/);
    return match ? Number(match[0]) : null;
};

const normalizeMedicineDuplicateKeyPart = (value) => (
    String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()
);

export const hasMedicineDuplicate = (items, name, type, excludeId = null) => {
    const normalizedName = normalizeMedicineDuplicateKeyPart(name);
    const normalizedType = normalizeMedicineDuplicateKeyPart(type);
    if (!normalizedName || !normalizedType) return false;
    return items.some((item) => {
        if (excludeId !== null && excludeId !== undefined && item.id === excludeId) return false;
        return (
            normalizeMedicineDuplicateKeyPart(item.name) === normalizedName &&
            normalizeMedicineDuplicateKeyPart(item.type) === normalizedType
        );
    });
};

export const normalizePageSize = (value) => (value === 'A5' ? 'A5' : 'A4');

// Retained as an exported contract because the input currently uses this exact maxLength.
export { PATIENT_AGE_INPUT_MAX_LENGTH };
