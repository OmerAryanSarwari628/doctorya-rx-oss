const RTL_STRONG_CHARACTER = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const LTR_STRONG_CHARACTER = /[A-Za-z\u00c0-\u02af\u0370-\u058f]/;

export const getSingleLineTextDirection = (value) => {
    for (const character of String(value || '')) {
        if (RTL_STRONG_CHARACTER.test(character)) return 'rtl';
        if (LTR_STRONG_CHARACTER.test(character)) return 'ltr';
    }
    return 'auto';
};
