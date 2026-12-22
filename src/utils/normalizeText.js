/**
 * Normalizes text for case-insensitive indexing and searching.
 * Trims, collapses multiple spaces, and converts to lowercase.
 * @param {string} text 
 * @returns {string}
 */
export const normalizeBaseText = (text) => {
    if (!text) return '';
    return text
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
};

export const normalizeText = (text) => {
    const base = normalizeBaseText(text);
    if (!base) return '';

    const shouldExpand = /\d/.test(base) || /\b(?:mg|mcg|g|iu|%)\b/.test(base);
    if (!shouldExpand) return base;

    const noSpace = base.replace(/\s+/g, '');
    const compactDose = base
        .replace(/(\d+(?:[.,]\d+)?)\s*(mg|mcg|g|iu|%)(?=\b)/g, '$1')
        .replace(/\b(mg|mcg|g|iu|%)\b/g, '')
        .replace(/\s+/g, '');

    const variants = [base];
    if (noSpace && noSpace !== base) variants.push(noSpace);
    if (compactDose && !variants.includes(compactDose)) variants.push(compactDose);

    return variants.join(' ');
};

export const toTitleCase = (text) => {
    if (!text) return '';
    return text
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .split(' ')
        .map(word => (word ? word[0].toUpperCase() + word.slice(1) : ''))
        .join(' ');
};
