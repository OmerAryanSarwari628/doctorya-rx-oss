import { db } from '../db/dexie';
import { uuid } from '../utils/authCrypto';
import { normalizeText } from '../utils/normalizeText';

/**
 * Generic dictionary service factory for clinical dictionaries
 * @param {string} tableName 
 */
const createDictionaryService = (tableName) => ({
    /**
     * Search dictionary with prefix-first then contains logic
     * @param {string} query 
     * @returns {Promise<Array<{id: string, name: string}>>}
     */
    async search(query) {
        try {
            if (!query || query.trim().length === 0) {
                return await db[tableName]
                    .orderBy('id')
                    .reverse()
                    .limit(10)
                    .toArray();
            }

            const normalizedQuery = normalizeText(query);
            
            // 1. Prefix match on nameKey
            const prefixMatches = await db[tableName]
                .where('nameKey')
                .startsWith(normalizedQuery)
                .limit(10)
                .toArray();

            if (prefixMatches.length >= 10) {
                return prefixMatches;
            }

            // 2. Contains match
            const prefixIds = new Set(prefixMatches.map(m => m.id));
            const containsMatches = await db[tableName]
                .filter(m => m.nameKey.includes(normalizedQuery) && !prefixIds.has(m.id))
                .limit(10 - prefixMatches.length)
                .toArray();

            return [...prefixMatches, ...containsMatches];
        } catch (error) {
            console.error(`${tableName} Service: search failed`, error);
            return [];
        }
    },

    /**
     * Add an entry to the dictionary if it doesn't exist
     * @param {object} param0 { name }
     * @returns {Promise<object>} { id, name }
     */
    async add({ name }) {
        if (!name || !name.trim()) return null;

        const nameKey = normalizeText(name);
        
        try {
            const existing = await db[tableName].where('nameKey').equals(nameKey).first();
            if (existing) return existing;

            const newEntry = {
                id: uuid(),
                name: name.trim(),
                nameKey,
                createdAt: new Date().toISOString()
            };

            await db[tableName].add(newEntry);
            return newEntry;
        } catch (error) {
            console.error(`${tableName} Service: add failed`, error);
            return null;
        }
    },

    /**
     * Get all entries sorted by name
     * @returns {Promise<Array>}
     */
    async getAll() {
        try {
            return await db[tableName].orderBy('name').toArray();
        } catch (error) {
            console.error(`${tableName} Service: getAll failed`, error);
            return [];
        }
    },

    /**
     * Remove an entry by ID
     * @param {string} id 
     */
    async remove(id) {
        try {
            await db[tableName].delete(id);
            return true;
        } catch (error) {
            console.error(`${tableName} Service: remove failed`, error);
            return false;
        }
    },

    /**
     * Clear all entries
     */
    async clearAll() {
        try {
            await db[tableName].clear();
            return true;
        } catch (error) {
            console.error(`${tableName} Service: clearAll failed`, error);
            return false;
        }
    },

    /**
     * Export all entries as an array of names
     */
    async exportJson() {
        try {
            const all = await this.getAll();
            return all.map(m => m.name);
        } catch (error) {
            console.error(`${tableName} Service: exportJson failed`, error);
            return [];
        }
    }
});

export const FindingsService = createDictionaryService('findings');
export const InvestigationService = createDictionaryService('investigations');
export const DiagnosisService = createDictionaryService('diagnoses');
