/**
 * Capitalizes the first letter of each word in a string.
 * Preserves numbers, units, and spacing.
 * @param {string} text - The text to capitalize
 * @returns {string} - Text with first letter of each word capitalized
 */
export const capitalizeWords = (text) => {
    if (!text || typeof text !== 'string') return text;
    
    return text
        .split(' ')
        .map(word => {
            if (!word) return word;
            // Skip if word starts with a number or is all uppercase (like abbreviations)
            if (/^\d/.test(word)) return word;
            // Capitalize first letter, keep rest as-is
            return word.charAt(0).toUpperCase() + word.slice(1);
        })
        .join(' ');
};

/**
 * Applies capitalizeWords to an object's specified fields.
 * @param {Object} obj - The object to process
 * @param {string[]} fields - Array of field names to capitalize
 * @returns {Object} - New object with capitalized fields
 */
export const capitalizeObjectFields = (obj, fields) => {
    if (!obj || typeof obj !== 'object') return obj;
    
    const result = { ...obj };
    fields.forEach(field => {
        if (result[field] && typeof result[field] === 'string') {
            result[field] = capitalizeWords(result[field]);
        }
    });
    
    return result;
};

export const getInstructionLang = (uiLang, instructionLangSetting) => {
    if (!instructionLangSetting || instructionLangSetting === 'follow_ui') return uiLang;
    return instructionLangSetting;
};
