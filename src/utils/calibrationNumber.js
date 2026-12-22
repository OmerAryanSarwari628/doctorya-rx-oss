const PERSIAN_ZERO_CODE_POINT = '۰'.charCodeAt(0);
const ARABIC_ZERO_CODE_POINT = '٠'.charCodeAt(0);

export const normalizeCalibrationNumberText = (rawValue) => String(rawValue ?? '')
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - PERSIAN_ZERO_CODE_POINT))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - ARABIC_ZERO_CODE_POINT))
    .replace(/[٫,]/g, '.')
    .replace(/[−–]/g, '-');

export const isCalibrationNumberDraft = (rawValue) => (
    /^-?\d*(?:\.\d*)?$/.test(normalizeCalibrationNumberText(rawValue).trim())
);

export const parseCalibrationNumberDraft = (rawValue) => {
    const normalized = normalizeCalibrationNumberText(rawValue).trim();
    if (normalized === '' || normalized === '-' || normalized === '.' || normalized === '-.') return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
};
