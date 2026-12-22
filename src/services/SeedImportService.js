import { MedicineService } from './MedicineService';
import { DiagnosisService, FindingsService, InvestigationService } from './DataService';
import { normalizeText } from '../utils/normalizeText';

export const SeedImportService = {
    /**
     * Import medicines, findings, and diagnoses from JSON
     * @param {object|string} jsonData 
     * @returns {Promise<object>} { success: boolean, report: object, error: string }
     */
    async importFromJson(jsonData) {
        let data;
        try {
            data = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
        } catch (e) {
            return { success: false, error: 'Invalid JSON format', report: null };
        }

        const report = {
            medicines: { imported: 0, skipped: 0 },
            findings: { imported: 0, skipped: 0 },
            diagnoses: { imported: 0, skipped: 0 }
        };

        try {
            // Handle different formats
            if (data.type && Array.isArray(data.items)) {
                // Single list format: { type: "medicines", items: [...] }
                await this._processItems(data.type, data.items, report);
            } else {
                // Multi-list format: { medicines: [...], findings: [...], diagnoses: [...] }
                if (Array.isArray(data.medicines)) await this._processItems('medicines', data.medicines, report);
                if (Array.isArray(data.findings)) await this._processItems('findings', data.findings, report);
                if (Array.isArray(data.diagnoses)) await this._processItems('diagnoses', data.diagnoses, report);
            }

            return { success: true, report, error: null };
        } catch (error) {
            console.error('SeedImportService: import failed', error);
            return { success: false, error: error.message, report };
        }
    },

    /**
     * Import specifically for medicines
     */
    async importMedicinesFromJson(jsonData) {
        return this._importType('medicines', jsonData);
    },

    /**
     * Import specifically for findings
     */
    async importFindingsFromJson(jsonData) {
        return this._importType('findings', jsonData);
    },

    /**
     * Import specifically for investigations
     */
    async importInvestigationsFromJson(jsonData) {
        return this._importType('investigations', jsonData);
    },

    async importDiagnosesFromJson(jsonData) {
        return this._importType('diagnoses', jsonData);
    },

    /**
     * Generic internal helper for per-type import
     */
    async _importType(type, jsonData) {
        let data;
        try {
            data = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
        } catch (e) {
            return { success: false, error: 'Invalid JSON format', report: null };
        }

        const report = {
            [type]: { imported: 0, skipped: 0 }
        };

        try {
            let items = [];
            if (Array.isArray(data)) {
                // Format: ["...", "..."]
                items = data;
            } else if (data.items && Array.isArray(data.items)) {
                // Format: { items: ["..."] }
                items = data.items;
            } else if (data[type] && Array.isArray(data[type])) {
                // Format: { [type]: ["..."] }
                items = data[type];
            } else if (data.type === type && Array.isArray(data.items)) {
                // Format: { type: type, items: ["..."] }
                items = data.items;
            } else {
                return { success: false, error: 'Compatible items not found in JSON', report };
            }

            await this._processItems(type, items, report);
            return { success: true, report: report[type], error: null };
        } catch (error) {
            console.error(`SeedImportService: ${type} import failed`, error);
            return { success: false, error: error.message, report: report[type] };
        }
    },

    /**
     * Internal helper to process items for a specific table
     */
    async _processItems(type, items, report) {
        let service;
        let reportKey = type;

        if (type === 'medicines') {
            service = MedicineService;
        } else if (type === 'findings') {
            service = FindingsService;
        } else if (type === 'investigations') {
            service = InvestigationService;
        } else if (type === 'diagnoses') {
            service = DiagnosisService;
        } else {
            return;
        }

        for (const item of items) {
            const name = typeof item === 'string' ? item : item?.name;
            
            if (!name || typeof name !== 'string' || !name.trim()) {
                report[reportKey].skipped++;
                continue;
            }

            try {
                const nameKey = normalizeText(name);
                
                // Optimized: check existence by nameKey index directly
                const tableName = reportKey;
                const { db } = await import('../db/dexie');
                const existing = await db[tableName].where('nameKey').equals(nameKey).first();
                
                if (existing) {
                    report[reportKey].skipped++;
                } else {
                    const result = await service.add({ name: name.trim() });
                    if (result && result.createdAt) {
                        report[reportKey].imported++;
                    } else {
                        report[reportKey].skipped++;
                    }
                }
            } catch (err) {
                console.error(`SeedImportService: failed to process ${type} item`, err);
                report[reportKey].skipped++;
            }
        }
    }
};
