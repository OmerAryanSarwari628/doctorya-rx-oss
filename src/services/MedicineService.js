import { db } from '../db/dexie';
import { uuid } from '../utils/authCrypto';
import { normalizeBaseText, normalizeText } from '../utils/normalizeText';

const SEARCH_CACHE_TTL_MS = 30000;
const SEARCH_CACHE_MAX = 120;
const searchCache = new Map();

const getCachedSearch = (cacheKey) => {
    const cached = searchCache.get(cacheKey);
    if (!cached) return null;
    if (Date.now() - cached.time > SEARCH_CACHE_TTL_MS) {
        searchCache.delete(cacheKey);
        return null;
    }
    return cached.results;
};

const setCachedSearch = (cacheKey, results) => {
    if (!cacheKey) return;
    if (searchCache.size >= SEARCH_CACHE_MAX) {
        const firstKey = searchCache.keys().next().value;
        if (firstKey) searchCache.delete(firstKey);
    }
    searchCache.set(cacheKey, { results, time: Date.now() });
};

export const MedicineService = {
    /**
     * Search medicines with prefix-first then contains logic
     * @param {string} query 
     * @returns {Promise<Array<{id: string, name: string}>>}
     */
    async search(query) {
        try {
            if (!query || query.trim().length === 0) {
                // Return top 10 latest added if query is empty
                return await db.medicines
                    .orderBy('createdAt')
                    .reverse()
                    .limit(10)
                    .toArray();
            }

            const normalizedQuery = normalizeBaseText(query);
            const queryNoSpace = normalizedQuery.replace(/\s+/g, '');
            const tokens = normalizedQuery.split(' ').filter(Boolean);
            const queryCompactNumeric = queryNoSpace.replace(/(mcg|mg|iu|g|%)/g, '');
            const remainingText = queryNoSpace.replace(/\d/g, '').replace(/[.,]/g, '').replace(/(mcg|mg|iu|g|%)/g, '');
            const isNumericFriendlyQuery = /\d/.test(queryNoSpace) && remainingText.length === 0;
            const cacheKey = normalizedQuery || queryNoSpace;
            const cachedResults = getCachedSearch(cacheKey);
            if (cachedResults) {
                return cachedResults;
            }

            const results = [];
            const resultIds = new Set();

            if (!isNumericFriendlyQuery) {
                const prefixMatches = await db.medicines
                    .where('nameKey')
                    .startsWith(normalizedQuery)
                    .limit(10)
                    .toArray();

                for (const med of prefixMatches) {
                    if (!resultIds.has(med.id)) {
                        resultIds.add(med.id);
                        results.push(med);
                    }
                }

                if (results.length >= 10) {
                    setCachedSearch(cacheKey, results);
                    return results;
                }

                if (tokens.length <= 1 && results.length > 0) {
                    setCachedSearch(cacheKey, results);
                    return results;
                }
            }

            const remainingAfterPrefix = 10 - results.length;
            if (tokens.length > 1 && remainingAfterPrefix > 0) {
                const tokenMatches = await db.medicines
                    .filter((m) => !resultIds.has(m.id) && tokens.every((token) => m.nameKey.includes(token)))
                    .limit(remainingAfterPrefix)
                    .toArray();

                for (const med of tokenMatches) {
                    if (!resultIds.has(med.id)) {
                        resultIds.add(med.id);
                        results.push(med);
                    }
                }
            }

            const remainingAfterTokens = 10 - results.length;
            const shouldRunContains = remainingAfterTokens > 0 && (results.length === 0 || tokens.length > 1 || isNumericFriendlyQuery);
            if (shouldRunContains) {
                const containsMatches = await db.medicines
                    .filter((m) => {
                        if (resultIds.has(m.id)) return false;
                        if (isNumericFriendlyQuery) {
                            return m.nameKey.includes(normalizedQuery) || m.nameKey.includes(queryNoSpace) || (queryCompactNumeric && m.nameKey.includes(queryCompactNumeric));
                        }
                        return m.nameKey.includes(normalizedQuery);
                    })
                    .limit(remainingAfterTokens)
                    .toArray();

                for (const med of containsMatches) {
                    if (!resultIds.has(med.id)) {
                        resultIds.add(med.id);
                        results.push(med);
                    }
                }
            }

            setCachedSearch(cacheKey, results);
            return results;
        } catch (error) {
            console.error('MedicineService: search failed', error);
            return [];
        }
    },

    /**
     * Add a medicine to the dictionary if it doesn't exist
     * @param {object} param0 { name }
     * @returns {Promise<object>} { id, name }
     */
    async add({ name }) {
        if (!name || !name.trim()) return null;

        const nameKey = normalizeText(name);
        
        try {
            // Check for duplicate case-insensitively using index
            const existing = await db.medicines.where('nameKey').equals(nameKey).first();
            if (existing) return existing;

            const newMed = {
                id: uuid(),
                name: name.trim(),
                nameKey,
                createdAt: new Date().toISOString()
            };

            await db.medicines.add(newMed);
            searchCache.clear();
            return newMed;
        } catch (error) {
            console.error('MedicineService: add failed', error);
            return null;
        }
    },

    /**
     * Get all medicines sorted by name
     * @returns {Promise<Array>}
     */
    async getAll() {
        try {
            return await db.medicines.orderBy('name').toArray();
        } catch (error) {
            console.error('MedicineService: getAll failed', error);
            return [];
        }
    },

    /**
     * Remove a medicine by ID
     * @param {string} id 
     */
    async remove(id) {
        try {
            await db.medicines.delete(id);
            searchCache.clear();
            return true;
        } catch (error) {
            console.error('MedicineService: remove failed', error);
            return false;
        }
    },

    /**
     * Clear all medicines
     */
    async clearAll() {
        try {
            await db.medicines.clear();
            searchCache.clear();
            return true;
        } catch (error) {
            console.error('MedicineService: clearAll failed', error);
            return false;
        }
    },

    /**
     * Export all medicines as an array of names
     */
    async exportJson() {
        try {
            const all = await this.getAll();
            return all.map(m => m.name);
        } catch (error) {
            console.error('MedicineService: exportJson failed', error);
            return [];
        }
    }
};
