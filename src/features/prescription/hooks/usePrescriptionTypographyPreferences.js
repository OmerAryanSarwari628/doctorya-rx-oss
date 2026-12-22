import { useEffect, useState } from 'react';
import { HEADER_TYPOGRAPHY_TARGET_SCALES_KEY, TYPOGRAPHY_PREFERENCES_KEY } from '../constants';
import {
    buildTypographyPreferencesStorageKey,
    normalizeTypographyPreferences,
    normalizeTypographyTargetScales
} from '../utils/typographyPreferences';

const EMPTY_PREFERENCES = Object.freeze({ version: 1, scales: {}, styles: {} });

const readJson = (key) => {
    if (!key) return null;
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

const usePrescriptionTypographyPreferences = ({ doctorId }) => {
    const [typographyTargetScales, setTypographyTargetScales] = useState({});
    const [typographyTargetStyles, setTypographyTargetStyles] = useState({});
    const [loadedStorageKey, setLoadedStorageKey] = useState(null);
    const storageKey = buildTypographyPreferencesStorageKey(TYPOGRAPHY_PREFERENCES_KEY, doctorId);

    useEffect(() => {
        setLoadedStorageKey(null);
        if (!storageKey) {
            setTypographyTargetScales(EMPTY_PREFERENCES.scales);
            setTypographyTargetStyles(EMPTY_PREFERENCES.styles);
            return;
        }

        let preferences = readJson(storageKey);
        if (!preferences) {
            const legacyScales = normalizeTypographyTargetScales(readJson(HEADER_TYPOGRAPHY_TARGET_SCALES_KEY));
            preferences = { version: 1, scales: legacyScales, styles: {} };
            try {
                localStorage.setItem(storageKey, JSON.stringify(preferences));
                localStorage.removeItem(HEADER_TYPOGRAPHY_TARGET_SCALES_KEY);
            } catch {
                // In-memory preferences still work if storage is unavailable.
            }
        }

        const normalized = normalizeTypographyPreferences(preferences);
        setTypographyTargetScales(normalized.scales);
        setTypographyTargetStyles(normalized.styles);
        setLoadedStorageKey(storageKey);
    }, [storageKey]);

    useEffect(() => {
        if (!storageKey || loadedStorageKey !== storageKey) return;
        const preferences = normalizeTypographyPreferences({
            version: 1,
            scales: typographyTargetScales,
            styles: typographyTargetStyles
        });
        try {
            localStorage.setItem(storageKey, JSON.stringify(preferences));
        } catch {
            // Prescription work must continue if browser storage is full or disabled.
        }
    }, [loadedStorageKey, storageKey, typographyTargetScales, typographyTargetStyles]);

    return {
        typographyTargetScales,
        setTypographyTargetScales,
        typographyTargetStyles,
        setTypographyTargetStyles
    };
};

export default usePrescriptionTypographyPreferences;
