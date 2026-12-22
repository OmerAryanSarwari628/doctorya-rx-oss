import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone } from 'lucide-react';
import { HEADER_TYPOGRAPHY_PX_MAP } from '../../features/prescription/constants';
import { getInstructionLang } from '../../utils/textUtils';
import { getDualPrescriptionDateDisplay } from '../../utils/prescriptionDate';

export const PRINT_PAGE_SIZES = {
    A4: { widthMm: 210, heightMm: 297 },
    A5: { widthMm: 148, heightMm: 210 }
};

export const normalizeDesignedPageSize = (value) => (value === 'A5' ? 'A5' : 'A4');

const normalizeDistinctFields = (enRaw, localRaw, baseRaw) => {
    const enValue = String(enRaw || '').trim();
    const localValue = String(localRaw || '').trim();
    const baseValue = String(baseRaw || '').trim();
    const en = enValue || (!localValue ? baseValue : '');
    const local = en && localValue && en.toLowerCase() === localValue.toLowerCase() ? '' : localValue;
    return { en, local };
};

const clampScale = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 0;
    return Math.max(-2, Math.min(5, Math.trunc(numeric)));
};

const resolveIdentityRoles = (identity) => {
    const hasClinic = Boolean(identity.clinic.en || identity.clinic.local);
    const hasDoctor = Boolean(identity.doctor.en || identity.doctor.local);
    const hasSpecialty = Boolean(identity.specialty.en || identity.specialty.local);
    return {
        clinicEn: 'clinicH1',
        clinicLocal: 'clinicLocalH1',
        doctorEn: hasClinic ? 'doctorH2' : 'clinicH1',
        doctorLocal: hasClinic ? 'doctorH2' : 'clinicLocalH1',
        specialtyEn: hasClinic ? 'specialtyH3' : hasDoctor ? 'specialtyH2' : 'specialtyH1',
        specialtyLocal: hasClinic ? 'specialtyH3' : hasDoctor ? 'specialtyH2' : 'specialtyH1',
        infoEn: hasClinic ? 'infoTertiary' : hasDoctor ? 'specialtyH3' : hasSpecialty ? 'infoSecondary' : 'infoPrimary',
        infoLocal: hasClinic ? 'infoTertiary' : hasDoctor ? 'specialtyH3' : hasSpecialty ? 'infoSecondary' : 'infoPrimary'
    };
};

export const usePrintTemplateViewModel = ({ user, patient, instructionLangSetting, headerTypographyTargetScales }) => {
    const { t, i18n } = useTranslation();
    const instructionLang = getInstructionLang(i18n.language, instructionLangSetting);
    const instructionOptions = useMemo(() => [
        ['After Meal', 'prescription.afterMeal'],
        ['Before Meal', 'prescription.beforeMeal'],
        ['With Food', 'prescription.withFood'],
        ['At Bedtime', 'prescription.atBedtime'],
        ['With Water', 'prescription.withWater'],
        ['As Needed', 'prescription.asNeeded'],
        ['IV - ATD', 'prescription.ivAtd'],
        ['IM', 'prescription.im'],
        ['Vaginal', 'prescription.vaginal'],
        ['Topical', 'prescription.topical'],
        ['With Milk', 'prescription.withMilk']
    ].map(([value, key]) => ({ value, label: i18n.t(key, { lng: instructionLang }) })), [i18n, instructionLang]);
    const instructionLabels = useMemo(
        () => new Map(instructionOptions.map((option) => [option.value, option.label])),
        [instructionOptions]
    );
    const language = String(i18n.resolvedLanguage || i18n.language || 'en').toLowerCase();
    const isRtl = language.startsWith('fa') || language.startsWith('ps');
    const identity = {
        clinic: normalizeDistinctFields(user?.clinicNameEn, user?.clinicNameLocal, user?.clinicName),
        doctor: normalizeDistinctFields(user?.doctorNameEn, user?.doctorNameLocal, user?.doctorName),
        specialty: normalizeDistinctFields(user?.specialtyEn, user?.specialtyLocal, user?.specialty),
        info: {
            en: String(user?.additionalInfoEn || '').trim(),
            local: String(user?.additionalInfoLocal || '').trim()
        }
    };
    const roles = resolveIdentityRoles(identity);
    const getHeaderFontSize = (target) => {
        const scaleKey = String(clampScale(headerTypographyTargetScales?.[target] || 0));
        const role = roles[target];
        return HEADER_TYPOGRAPHY_PX_MAP[role]?.[scaleKey] || HEADER_TYPOGRAPHY_PX_MAP[role]?.['0'];
    };
    const getLocalizedGender = (value) => {
        const normalized = String(value || '').trim().toLowerCase();
        if (normalized === 'male') return t('prescription.male');
        if (normalized === 'female') return t('prescription.female');
        if (normalized === 'child') return t('prescription.child');
        return value;
    };

    return {
        t,
        isRtl,
        identity,
        patientDate: getDualPrescriptionDateDisplay(patient?.date),
        getHeaderFontSize,
        getInstructionLabel: (value) => instructionLabels.get(value) || value,
        getLocalizedGender
    };
};

export const PrintPageSetup = ({ pageSize }) => {
    const normalized = normalizeDesignedPageSize(pageSize);
    const size = PRINT_PAGE_SIZES[normalized];
    return (
        <style>{`
            @media print {
                @page { size: ${size.widthMm}mm ${size.heightMm}mm; margin: 0; }
                #standard-prescription-print-template {
                    width: ${size.widthMm}mm !important;
                    min-width: ${size.widthMm}mm !important;
                }
            }
        `}</style>
    );
};

export const getPrintRootProps = (pageSize) => {
    const normalized = normalizeDesignedPageSize(pageSize);
    const size = PRINT_PAGE_SIZES[normalized];
    return {
        className: `print-only text-black print-design-root print-size-${normalized.toLowerCase()}`,
        style: {
            '--print-page-width': `${size.widthMm}mm`,
            '--print-page-height': `${size.heightMm}mm`
        }
    };
};

export const PrintBrandFooter = ({ className = '' }) => {
    const { t } = useTranslation();
    return (
        <div
            dir="auto"
            className={`print-brand-footer text-center text-[8px] font-medium leading-tight text-gray-500 ${className}`}
        >
            {t('prescription.generatedWithDoctorya')}
        </div>
    );
};

export const ClinicLogo = ({ user, className = '' }) => {
    const src = String(user?.clinicLogoDataUrl || '').trim();
    if (!src) return null;
    return (
        <img
            src={src}
            alt="Clinic Logo"
            className={`block h-auto max-h-full w-full max-w-full object-contain ${className}`}
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
        />
    );
};

export const SponsorLogo = ({ user, className = '' }) => {
    const src = String(user?.sponsorLogoDataUrl || '').trim();
    if (!src) return null;
    return (
        <img
            src={src}
            alt="Sponsored By"
            className={`block h-auto max-h-14 w-full max-w-[150px] object-contain ${className}`}
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
        />
    );
};

export const PatientDate = ({ patientDate }) => (
    <div className="font-mono leading-tight" dir="ltr">
        <div>{patientDate.solarHijri || patientDate.gregorian || ''}</div>
        {patientDate.solarHijri && patientDate.gregorian && <div>{patientDate.gregorian}</div>}
    </div>
);

const DEFAULT_VITAL_PRINT_ITEMS = [
    { key: 'bp', label: 'BP' },
    { key: 'hr', label: 'HR' },
    { key: 'pr', label: 'PR' },
    { key: 'rr', label: 'RR' },
    { key: 'temp', label: 'Temp' },
    { key: 'weight', label: 'Wt' }
];

export const VitalItems = ({ vitals, items }) => (
    (Array.isArray(items) ? items : DEFAULT_VITAL_PRINT_ITEMS)
        .filter((item) => item?.enabled !== false && item?.key)
        .map((item) => ({
            key: item.key,
            label: String(item.label || item.key),
            value: vitals?.[item.key] || ''
        }))
);

export const ContactItems = ({ user, textClass = '', iconClass = '' }) => (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
        {user?.address && (
            <span className="inline-flex min-w-0 items-start gap-1.5">
                <MapPin size={13} className={`mt-0.5 shrink-0 ${iconClass}`} />
                <span className={`whitespace-normal break-words [overflow-wrap:anywhere] ${textClass}`}>{user.address}</span>
            </span>
        )}
        {(user?.phone || user?.contactNumber) && (
            <span className="inline-flex items-center gap-1.5" dir="ltr">
                <Phone size={13} className={`shrink-0 ${iconClass}`} />
                <span className={`font-mono ${textClass}`}>{user.phone || user.contactNumber}</span>
            </span>
        )}
        {user?.whatsapp && <span className={`font-mono ${textClass}`} dir="ltr">WhatsApp: {user.whatsapp}</span>}
    </div>
);

export const StethoscopeWatermark = ({ className = '' }) => (
    <svg aria-hidden="true" viewBox="0 0 240 300" className={`pointer-events-none select-none ${className}`} fill="none">
        <path d="M58 20v55c0 34 20 56 48 56s48-22 48-56V20" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        <path d="M44 20h28M140 20h28" stroke="currentColor" strokeWidth="10" strokeLinecap="round" />
        <path d="M106 131v42c0 42 23 72 61 72 27 0 49-18 49-43" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        <circle cx="216" cy="185" r="18" stroke="currentColor" strokeWidth="7" />
    </svg>
);

export const PulseLine = ({ className = '' }) => (
    <svg aria-hidden="true" viewBox="0 0 520 46" preserveAspectRatio="none" className={`pointer-events-none select-none ${className}`} fill="none">
        <path d="M0 25h92l12-13 15 26 20-36 20 42 17-19h74l11-10 14 19 17-28 20 36 17-17H520" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
);
