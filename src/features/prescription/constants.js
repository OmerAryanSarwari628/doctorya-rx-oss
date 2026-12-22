export const PREPRINTED_PRINT_SETTINGS_KEY = 'doctorya.print.preprinted.v1';
export const DESIGN_THEME_KEY = 'doctorya.print.designTheme';
export const ALLOWED_DESIGN_THEMES = ['standard', 'modern', 'classic', 'clinical', 'signature', 'pulse'];
export const VISIBLE_DESIGN_THEMES = ['standard', 'classic', 'modern'];
export const CURRENT_SUPPORTED_PAPER_SIZE = 'A4';
export const HEADER_TYPOGRAPHY_TARGET_SCALES_KEY = 'rx.headerTypographyTargetScales';
export const TYPOGRAPHY_PREFERENCES_KEY = 'rx.typographyPreferences.v1';
export const TYPOGRAPHY_TARGETS = Object.freeze([
    'clinicEn', 'clinicLocal', 'doctorEn', 'doctorLocal',
    'specialtyEn', 'specialtyLocal', 'infoEn', 'infoLocal',
    'footerAddress', 'footerPhone', 'footerWhatsapp',
    'footerMessage', 'footerTimestamp'
]);
export const TYPOGRAPHY_COLOR_PRESETS = Object.freeze([
    '#000000', '#1e3a8a', '#0f766e', '#7f1d1d', '#581c87'
]);
export const FOOTER_TYPOGRAPHY_CLASS_MAP = {
    contact: {
        '-2': 'text-[10px]',
        '-1': 'text-[10px]',
        '0': 'text-[11px]',
        '1': 'text-xs',
        '2': 'text-sm',
        '3': 'text-base',
        '4': 'text-lg',
        '5': 'text-xl'
    },
    message: {
        '-2': 'text-[10px]',
        '-1': 'text-[10px]',
        '0': 'text-[11px]',
        '1': 'text-xs',
        '2': 'text-sm',
        '3': 'text-base',
        '4': 'text-lg',
        '5': 'text-xl'
    },
    timestamp: {
        '-2': 'text-[9px]',
        '-1': 'text-[9px]',
        '0': 'text-[10px]',
        '1': 'text-[11px]',
        '2': 'text-xs',
        '3': 'text-sm',
        '4': 'text-base',
        '5': 'text-lg'
    }
};
export const FOOTER_TYPOGRAPHY_PX_MAP = {
    contact: { '-2': 10, '-1': 10, '0': 11, '1': 12, '2': 14, '3': 16, '4': 18, '5': 20 },
    message: { '-2': 10, '-1': 10, '0': 11, '1': 12, '2': 14, '3': 16, '4': 18, '5': 20 },
    timestamp: { '-2': 9, '-1': 9, '0': 10, '1': 11, '2': 12, '3': 14, '4': 16, '5': 18 }
};
export const HEADER_TYPOGRAPHY_PX_MAP = {
    clinicH1: { '-2': 20, '-1': 20, '0': 24, '1': 30, '2': 36, '3': 48, '4': 60, '5': 72 },
    clinicLocalH1: { '-2': 18, '-1': 18, '0': 20, '1': 24, '2': 30, '3': 36, '4': 48, '5': 60 },
    doctorH2: { '-2': 14, '-1': 14, '0': 16, '1': 18, '2': 20, '3': 24, '4': 30, '5': 36 },
    specialtyH1: { '-2': 18, '-1': 18, '0': 20, '1': 24, '2': 30, '3': 36, '4': 48, '5': 60 },
    specialtyH2: { '-2': 14, '-1': 14, '0': 16, '1': 18, '2': 20, '3': 24, '4': 30, '5': 36 },
    specialtyH3: { '-2': 12, '-1': 14, '0': 14, '1': 16, '2': 18, '3': 20, '4': 24, '5': 30 },
    infoPrimary: { '-2': 16, '-1': 16, '0': 18, '1': 20, '2': 24, '3': 30, '4': 36, '5': 48 },
    infoSecondary: { '-2': 14, '-1': 14, '0': 16, '1': 18, '2': 20, '3': 24, '4': 30, '5': 36 },
    infoTertiary: { '-2': 12, '-1': 14, '0': 14, '1': 16, '2': 18, '3': 20, '4': 24, '5': 30 }
};
export const TYPOGRAPHY_CONTROL_WIDTH = 276;
export const TYPOGRAPHY_CONTROL_HEIGHT = 48;
export const TYPOGRAPHY_TOUCH_DOUBLE_TAP_MS = 360;
export const PREDEFINED_MEDICINE_TYPES = ['Amp', 'Inj', 'Vial', 'Tab', 'Syp', 'Cap', 'Softgel', 'Cream', 'Oint', 'Powder', 'Sachet', 'Gel', 'Lotion', 'Inhaler', 'Serum', 'Inf', 'Drop'];
export const VITAL_MAX_LENGTH = 20;
export const RX_TEXT_MAX_LENGTH = 50;
export const RX_QTY_MAX_LENGTH = 3;
export const PATIENT_NAME_MAX_LENGTH = 30;
export const PATIENT_AGE_MAX_LENGTH = 3;
export const PATIENT_AGE_INPUT_MAX_LENGTH = 5;
export const ALLOWED_INSTRUCTION_LANGUAGE_VALUES = ['follow_ui', 'fa', 'ps'];
