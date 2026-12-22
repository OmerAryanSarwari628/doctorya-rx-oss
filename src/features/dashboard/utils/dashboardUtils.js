import { createPatientIdentityResolver, getLegacyPatientIdentity } from '../../patients/utils/patientIdentity.js';

const padDatePart = (value) => String(value).padStart(2, '0');

export const DASHBOARD_LOCALES = {
    en: 'en-US',
    fa: 'fa-AF',
    ps: 'ps-AF'
};

export const getDashboardLocale = (language) =>
    DASHBOARD_LOCALES[language] || DASHBOARD_LOCALES.en;

export const getLocalDateKey = (value) => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
};

export const getLocalDayBounds = (referenceDate = new Date()) => {
    const start = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate()
    );
    const next = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate() + 1
    );
    return { start, next };
};

export const getDashboardTrendBounds = (referenceDate = new Date()) => {
    const { next } = getLocalDayBounds(referenceDate);
    const start = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate() - 29
    );
    return { start, next };
};

export const isDateInLocalDay = (value, bounds) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return false;
    return date >= bounds.start && date < bounds.next;
};

export const getPrescriptionPatientIdentity = (prescription) =>
    createPatientIdentityResolver([]).resolvePrescription(prescription);

export const buildPrescriptionTrend = (
    prescriptions,
    language,
    referenceDate = new Date()
) => {
    const locale = getDashboardLocale(language);
    const counts = new Map();

    prescriptions.forEach((prescription) => {
        const key = getLocalDateKey(prescription?.createdAt);
        if (key) counts.set(key, (counts.get(key) || 0) + 1);
    });

    return Array.from({ length: 30 }, (_, index) => {
        const daysAgo = 29 - index;
        const date = new Date(
            referenceDate.getFullYear(),
            referenceDate.getMonth(),
            referenceDate.getDate() - daysAgo,
            12
        );
        const key = getLocalDateKey(date);
        return {
            key,
            date,
            label: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date),
            shortLabel: new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' }).format(date),
            count: counts.get(key) || 0
        };
    });
};

export { getLegacyPatientIdentity };

export const hasMeaningfulDraft = (draft) => {
    if (!draft) return false;
    const patientName = String(draft.patient?.name ?? '').trim();
    const notes = String(draft.notes ?? '').trim();
    const vitals = draft.vitals || {};

    return Boolean(
        patientName ||
        draft.medicines?.length ||
        draft.findings?.length ||
        draft.diagnosis?.length ||
        notes ||
        Object.values(vitals).some((value) => String(value || '').trim())
    );
};

export const normalizeLicenseSummary = (status) => {
    if (!status) return { state: 'unavailable', expiryDate: null, daysLeft: null };
    if (status.licenseState === 'EXPIRED' || status.accessStatus === 'EXPIRED') {
        return { state: 'expired', expiryDate: status.expiryDate || null, daysLeft: 0 };
    }
    if (status.licenseState === 'WARNING' || status.status === 'warning') {
        return {
            state: 'warning',
            expiryDate: status.expiryDate || null,
            daysLeft: Number.isFinite(status.daysLeft) ? status.daysLeft : null
        };
    }
    if (status.licensed && status.accessStatus === 'ACTIVE') {
        return {
            state: 'active',
            expiryDate: status.expiryDate || null,
            daysLeft: Number.isFinite(status.daysLeft) ? status.daysLeft : null
        };
    }
    return { state: 'unavailable', expiryDate: null, daysLeft: null };
};

export const aggregateDashboardData = ({
    patients,
    totalPatients,
    totalPrescriptions,
    windowPrescriptions,
    recentPrescriptions,
    language,
    referenceDate = new Date()
}) => {
    const { resolvePrescription } = createPatientIdentityResolver(patients);
    const bounds = getLocalDayBounds(referenceDate);
    const todayPrescriptions = windowPrescriptions.filter((prescription) =>
        isDateInLocalDay(prescription?.createdAt, bounds)
    );
    const todayPatientIdentities = new Set(
        todayPrescriptions.map(resolvePrescription).filter(Boolean)
    );
    const patientNamesById = new Map(
        patients
            .filter((patient) => patient?.id)
            .map((patient) => [patient.id, patient.name])
    );
    const recentPrescriptionSummaries = recentPrescriptions
        .map((prescription) => ({
            id: prescription?.id,
            createdAt: prescription?.createdAt,
            patientName: patientNamesById.get(prescription?.patientId) || prescription?.patient?.name || '',
            medicineCount: prescription?.medicineCount ?? 0
        }));

    return {
        totalPatients,
        todayPatients: todayPatientIdentities.size,
        totalPrescriptions,
        todayPrescriptions: todayPrescriptions.length,
        trend: buildPrescriptionTrend(windowPrescriptions, language, referenceDate),
        recentPrescriptions: recentPrescriptionSummaries
    };
};
