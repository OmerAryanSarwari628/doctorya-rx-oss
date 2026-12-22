
/**
 * Simple localStorage-based usage tracking for smart ordering.
 * 
 * Storage Key Format: usage:<accountId>:<category>
 * Value: JSON object mapping itemValue -> count
 */

const getStorageKey = (accountId, category) => `usage:${accountId}:${category}`;

export const usageStore = {
    /**
     * Get usage counts for a specific category and account.
     * @param {string} accountId 
     * @param {string} category 
     * @returns {object} map of value -> count
     */
    getCounts: (accountId, category) => {
        if (!accountId || !category) return {};
        try {
            const key = getStorageKey(accountId, category);
            const stored = localStorage.getItem(key);
            return stored ? JSON.parse(stored) : {};
        } catch (e) {
            console.error('usageStore: failed to read', e);
            return {};
        }
    },

    /**
     * Increment usage count for an item.
     * @param {string} accountId 
     * @param {string} category 
     * @param {string} value 
     */
    bump: (accountId, category, value) => {
        if (!accountId || !category || !value) return;
        if (value === 'Other') return; // Don't track 'Other' generic option

        try {
            const key = getStorageKey(accountId, category);
            const counts = usageStore.getCounts(accountId, category);
            
            counts[value] = (counts[value] || 0) + 1;
            
            localStorage.setItem(key, JSON.stringify(counts));
        } catch (e) {
            console.error('usageStore: failed to bump', e);
        }
    },

    /**
     * Remove a tracked value from usage counts.
     * @param {string} accountId
     * @param {string} category
     * @param {string} value
     */
    remove: (accountId, category, value) => {
        if (!accountId || !category || !value) return;
        try {
            const key = getStorageKey(accountId, category);
            const counts = usageStore.getCounts(accountId, category);
            if (!(value in counts)) return;
            delete counts[value];
            localStorage.setItem(key, JSON.stringify(counts));
        } catch (e) {
            console.error('usageStore: failed to remove', e);
        }
    },

    /**
     * Get usage score for an item.
     * @param {string} accountId 
     * @param {string} category 
     * @param {string} value 
     * @returns {number} count (default 0)
     */
    score: (accountId, category, value) => {
        const counts = usageStore.getCounts(accountId, category);
        return counts[value] || 0;
    },

    /**
     * Rank a list of items based on usage score (desc) then alphabetical (asc).
     * @param {string} accountId 
     * @param {string} category 
     * @param {Array} items 
     * @param {Function} getValueFn function to extract string value from item
     * @returns {Array} sorted items
     */
    rankList: (accountId, category, items, getValueFn = (x) => x) => {
        if (!accountId || !category || !items || items.length === 0) return items;

        const counts = usageStore.getCounts(accountId, category);

        // Create a shallow copy to sort
        return [...items].sort((a, b) => {
            const valA = getValueFn(a);
            const valB = getValueFn(b);

            const scoreA = counts[valA] || 0;
            const scoreB = counts[valB] || 0;

            if (scoreA !== scoreB) {
                return scoreB - scoreA; // Higher score first
            }

            // Tie-break alphabetically
            const strA = String(valA || '').toLowerCase();
            const strB = String(valB || '').toLowerCase();
            if (strA < strB) return -1;
            if (strA > strB) return 1;
            return 0;
        });
    }
};
