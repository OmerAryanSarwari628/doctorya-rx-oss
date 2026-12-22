import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PatientService } from '../../../services/PatientService';
import { PrescriptionService } from '../../../services/PrescriptionService';
import { DraftService } from '../../../services/DraftService';
import { LicenseService } from '../../../services/LicenseService';
import {
    aggregateDashboardData,
    getDashboardTrendBounds,
    hasMeaningfulDraft,
    normalizeLicenseSummary
} from '../utils/dashboardUtils';
import { createPatientIdentityResolver } from '../../patients/utils/patientIdentity';

const emptyData = {
    totalPatients: 0,
    todayPatients: 0,
    totalPrescriptions: 0,
    todayPrescriptions: 0,
    trend: [],
    recentPrescriptions: [],
    hasDraft: false,
    license: { state: 'unavailable', expiryDate: null, daysLeft: null }
};

const useDashboardData = (doctorId) => {
    const { i18n } = useTranslation();
    const [data, setData] = useState(emptyData);
    const [loading, setLoading] = useState(true);
    const [errors, setErrors] = useState({});
    const requestIdRef = useRef(0);
    const patientSummaryRef = useRef(null);

    const refresh = useCallback(async (options = {}) => {
        const requestId = ++requestIdRef.current;
        if (!doctorId) {
            setData(emptyData);
            setErrors({ dashboard: true });
            setLoading(false);
            return;
        }

        setLoading(true);
        const referenceDate = new Date();
        const trendBounds = getDashboardTrendBounds(referenceDate);
        const includeHistorical = options?.includeHistorical !== false || !patientSummaryRef.current;
        const patientSummaryLoad = includeHistorical
            ? (async () => {
                const patients = await PatientService.getAllPatients(doctorId);
                const { tableIdentities, resolvePrescription } = createPatientIdentityResolver(patients);
                const identities = new Set(tableIdentities);
                await PrescriptionService.scanPatientRelationshipsByDoctor(doctorId, (prescription) => {
                    const identity = resolvePrescription(prescription);
                    if (identity) identities.add(identity);
                });
                return { patients, totalPatients: identities.size };
            })()
            : Promise.resolve(patientSummaryRef.current);
        const results = await Promise.allSettled([
            patientSummaryLoad,
            PrescriptionService.countByDoctor(doctorId),
            PrescriptionService.getSummariesByDoctorForDateRange(doctorId, trendBounds.start, trendBounds.next),
            PrescriptionService.getRecentSummariesByDoctor(doctorId, 5),
            DraftService.loadDraft(doctorId),
            LicenseService.getStatus(doctorId)
        ]);
        if (requestId !== requestIdRef.current) return;

        const [patientSummaryResult, countResult, windowResult, recentResult, draftResult, licenseResult] = results;
        const patientsLoaded = patientSummaryResult.status === 'fulfilled' && Array.isArray(patientSummaryResult.value?.patients);
        const prescriptionsLoaded = countResult.status === 'fulfilled' &&
            windowResult.status === 'fulfilled' && Array.isArray(windowResult.value) &&
            recentResult.status === 'fulfilled' && Array.isArray(recentResult.value);
        const nextErrors = {
            patients: !patientsLoaded,
            prescriptions: !prescriptionsLoaded,
            draft: draftResult.status === 'rejected',
            license: licenseResult.status === 'rejected'
        };
        const patientSummary = patientsLoaded ? patientSummaryResult.value : { patients: [], totalPatients: 0 };
        if (patientsLoaded) patientSummaryRef.current = patientSummary;
        const aggregate = aggregateDashboardData({
            patients: patientSummary.patients,
            totalPatients: patientSummary.totalPatients,
            totalPrescriptions: countResult.status === 'fulfilled' ? countResult.value : 0,
            windowPrescriptions: windowResult.status === 'fulfilled' ? windowResult.value : [],
            recentPrescriptions: recentResult.status === 'fulfilled' ? recentResult.value : [],
            language: i18n.language,
            referenceDate
        });

        setData({
            ...aggregate,
            hasDraft: draftResult.status === 'fulfilled' && hasMeaningfulDraft(draftResult.value),
            license: licenseResult.status === 'fulfilled'
                ? normalizeLicenseSummary(licenseResult.value)
                : emptyData.license
        });
        setErrors(nextErrors);
        setLoading(false);
    }, [doctorId, i18n.language]);

    useEffect(() => {
        refresh();
        return () => {
            requestIdRef.current += 1;
        };
    }, [refresh]);

    useEffect(() => {
        const handleFocus = () => {
            if (document.visibilityState === 'visible') refresh({ includeHistorical: false });
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [refresh]);

    return { data, loading, errors, refresh };
};

export default useDashboardData;
