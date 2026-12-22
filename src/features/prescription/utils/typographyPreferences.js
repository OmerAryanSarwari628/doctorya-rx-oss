import { TYPOGRAPHY_TARGETS } from '../constants.js';

const TYPOGRAPHY_TARGET_SET = new Set(TYPOGRAPHY_TARGETS);
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const clampTypographyScale = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 0;
    return Math.max(-2, Math.min(5, Math.trunc(numeric)));
};

export const normalizeTypographyColor = (value) => {
    const color = String(value || '').trim().toLowerCase();
    return HEX_COLOR_PATTERN.test(color) ? color : null;
};

export const getTypographyColorContrastRatio = (value) => {
    const color = normalizeTypographyColor(value);
    if (!color) return null;
    const channels = [1, 3, 5].map((start) => {
        const channel = Number.parseInt(color.slice(start, start + 2), 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    const luminance = (0.2126 * channels[0]) + (0.7152 * channels[1]) + (0.0722 * channels[2]);
    return 1.05 / (luminance + 0.05);
};

export const normalizeTypographyTargetScales = (raw) => {
    const normalized = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return normalized;
    for (const [target, value] of Object.entries(raw)) {
        if (!TYPOGRAPHY_TARGET_SET.has(target)) continue;
        normalized[target] = clampTypographyScale(value);
    }
    return normalized;
};

export const normalizeTypographyTargetStyles = (raw) => {
    const normalized = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return normalized;
    for (const [target, value] of Object.entries(raw)) {
        if (!TYPOGRAPHY_TARGET_SET.has(target) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
        const color = normalizeTypographyColor(value.color);
        const bold = value.bold === true;
        if (color || bold) normalized[target] = { ...(color ? { color } : {}), ...(bold ? { bold: true } : {}) };
    }
    return normalized;
};

export const normalizeTypographyPreferences = (raw) => ({
    version: 1,
    scales: normalizeTypographyTargetScales(raw?.scales),
    styles: normalizeTypographyTargetStyles(raw?.styles)
});

export const buildTypographyPreferencesStorageKey = (baseKey, doctorId) => {
    const normalizedId = String(doctorId ?? '').trim();
    return normalizedId ? `${baseKey}:${encodeURIComponent(normalizedId)}` : null;
};

export const getTypographyTargetClass = (styles, target) => {
    const targetStyle = styles?.[target];
    return [targetStyle?.color ? 'rx-typography-color' : '', targetStyle?.bold ? 'rx-typography-bold' : ''].filter(Boolean).join(' ');
};

export const getTypographyTargetStyle = (styles, target) => {
    const color = normalizeTypographyColor(styles?.[target]?.color);
    return color ? { '--rx-typography-color': color } : undefined;
};
