import React, { useMemo, useState, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Phone } from 'lucide-react';
import { getInstructionLang } from '../utils/textUtils';
import { getDualPrescriptionDateDisplay } from '../utils/prescriptionDate';
import { formatDateTime12Hour } from '../utils/localDate';
import PrescriptionHeader from './prescription/PrescriptionHeader';
import { normalizePatientAddress } from '../features/patients/utils/patientAddress';
import { getTypographyTargetClass, getTypographyTargetStyle } from '../features/prescription/utils/typographyPreferences';
import {
    getPrintRootProps,
    normalizeDesignedPageSize,
    PRINT_PAGE_SIZES,
    PrintBrandFooter,
    PrintPageSetup,
    VitalItems
} from './print/PrintTemplateFoundation';

const ModernPrintTemplate = ({
    user,
    patient,
    patientNumberDisplay = '—',
    vitals,
    medicines,
    findings,
    diagnosis,
    notes,
    instructionLangSetting,
    headerTypographyTargetScales = {},
    typographyTargetStyles = {},
    vitalLayoutItems,
    pageSize = 'A4'
}) => {
    const { t, i18n } = useTranslation();
    const printableVitalItems = VitalItems({ vitals, items: vitalLayoutItems });

    // Timing/instruction dropdown options (mirrored from main page for label lookup)
    const instructionLang = getInstructionLang(i18n.language, instructionLangSetting);
    const instructionOptions = useMemo(() => [
        { value: 'After Meal', label: i18n.t('prescription.afterMeal', { lng: instructionLang }) },
        { value: 'Before Meal', label: i18n.t('prescription.beforeMeal', { lng: instructionLang }) },
        { value: 'With Food', label: i18n.t('prescription.withFood', { lng: instructionLang }) },
        { value: 'At Bedtime', label: i18n.t('prescription.atBedtime', { lng: instructionLang }) },
        { value: 'With Water', label: i18n.t('prescription.withWater', { lng: instructionLang }) },
        { value: 'As Needed', label: i18n.t('prescription.asNeeded', { lng: instructionLang }) },
        { value: 'IV - ATD', label: i18n.t('prescription.ivAtd', { lng: instructionLang }) },
        { value: 'IM', label: i18n.t('prescription.im', { lng: instructionLang }) },
        { value: 'Vaginal', label: i18n.t('prescription.vaginal', { lng: instructionLang }) },
        { value: 'Topical', label: i18n.t('prescription.topical', { lng: instructionLang }) },
        { value: 'With Milk', label: i18n.t('prescription.withMilk', { lng: instructionLang }) },
        { value: 'Other', label: i18n.t('prescription.other', { lng: instructionLang }) + '...' }
    ], [i18n, instructionLang]);

    const getInstructionLabel = (val) => {
        const option = instructionOptions.find(o => o.value === val);
        return option ? option.label : val;
    };
    const patientDualDateDisplay = getDualPrescriptionDateDisplay(patient?.date);
    const getLocalizedGender = (value) => {
        const normalized = String(value || '').trim().toLowerCase();
        if (normalized === 'male') return t('prescription.male');
        if (normalized === 'female') return t('prescription.female');
        if (normalized === 'child') return t('prescription.child');
        return value;
    };
    const isPrintPatientInfoRtl = useMemo(() => {
        const lang = String(i18n.resolvedLanguage || i18n.language || 'en').toLowerCase();
        return lang.startsWith('fa') || lang.startsWith('ps');
    }, [i18n.language, i18n.resolvedLanguage]);
    const getTargetScale = (target) => Math.max(-2, Math.min(5, Math.trunc(Number(headerTypographyTargetScales?.[target]) || 0)));
    const getFooterTypographyClass = (target, type = 'contact') => {
        const scale = getTargetScale(target);
        if (type === 'message') {
            return ({ '-2': 'text-[10px]', '-1': 'text-[10px]', '0': 'text-[11px]', '1': 'text-xs', '2': 'text-sm', '3': 'text-base', '4': 'text-lg', '5': 'text-xl' })[String(scale)] || 'text-[11px]';
        }
        if (type === 'timestamp') {
            return ({ '-2': 'text-[9px]', '-1': 'text-[9px]', '0': 'text-[10px]', '1': 'text-[11px]', '2': 'text-xs', '3': 'text-sm', '4': 'text-base', '5': 'text-lg' })[String(scale)] || 'text-[10px]';
        }
        return ({ '-2': 'text-[10px]', '-1': 'text-[10px]', '0': 'text-[11px]', '1': 'text-xs', '2': 'text-sm', '3': 'text-base', '4': 'text-lg', '5': 'text-xl' })[String(scale)] || 'text-[11px]';
    };
    const getCustomClass = (target) => getTypographyTargetClass(typographyTargetStyles, target);
    const getCustomStyle = (target) => getTypographyTargetStyle(typographyTargetStyles, target);

    if (!user) return null;

    const layoutTiers = {
        relaxed: {
            gapClass: 'gap-3',
            paddingClass: 'py-2',
            gapPx: 12,
            fallbackRowHeight: 56,
            indexTextClass: 'text-[11px]',
            tagTextClass: 'text-[10px]',
            nameTextClass: 'text-base',
            metaTextClass: 'text-sm'
        },
        medium: {
            gapClass: 'gap-1.5',
            paddingClass: 'py-1',
            gapPx: 6,
            fallbackRowHeight: 46,
            indexTextClass: 'text-[10px]',
            tagTextClass: 'text-[9px]',
            nameTextClass: 'text-[15px]',
            metaTextClass: 'text-[13px]'
        },
        compact: {
            gapClass: 'gap-0.5',
            paddingClass: 'py-0',
            gapPx: 2,
            fallbackRowHeight: 38,
            indexTextClass: 'text-[9px]',
            tagTextClass: 'text-[8px]',
            nameTextClass: 'text-[14px]',
            metaTextClass: 'text-[12px]'
        }
    };
    const MM_TO_PX = 96 / 25.4;
    const normalizedPageSize = normalizeDesignedPageSize(pageSize);
    const pageSizeConfig = PRINT_PAGE_SIZES[normalizedPageSize];
    const PAGE_HEIGHT_PX = pageSizeConfig.heightMm * MM_TO_PX;
    const PAGE_WIDTH_PX = pageSizeConfig.widthMm * MM_TO_PX;
    const PAGE_CAPACITY_SAFETY_PX = 8;
    const ROW_FIT_SAFETY_PX = 3;
    const hasFindings = findings && findings.length > 0;
    const hasDiagnosis = diagnosis && diagnosis.length > 0;
    const hasNotes = notes && notes.trim().length > 0;
    const hasLogo = !!(user?.sponsorLogoDataUrl && user.sponsorLogoDataUrl.trim() !== '');

    const pageListMeasureRefs = useRef({
        single: null,
        first: null,
        middle: null,
        last: null
    });
    const leftPanelMeasureRefs = useRef({ single: null, first: null });
    const relaxedMeasureRowRefs = useRef([]);
    const mediumMeasureRowRefs = useRef([]);
    const compactMeasureRowRefs = useRef([]);

    const [pageCapacities, setPageCapacities] = useState({ single: 560, first: 540, middle: 620, last: 560 });
    const [rowHeightsByTier, setRowHeightsByTier] = useState({ relaxed: [], medium: [], compact: [] });
    const [notesFitLeftByVariant, setNotesFitLeftByVariant] = useState({ single: true, first: true });
    const headerScaleFingerprint = JSON.stringify(headerTypographyTargetScales || {});
    const typographyStyleFingerprint = JSON.stringify(typographyTargetStyles || {});
    const clinicalContentFingerprint = JSON.stringify({ findings, diagnosis, notes, printableVitalItems });

    useLayoutEffect(() => {
        const single = pageListMeasureRefs.current.single?.clientHeight || 0;
        const first = pageListMeasureRefs.current.first?.clientHeight || 0;
        const middle = pageListMeasureRefs.current.middle?.clientHeight || 0;
        const last = pageListMeasureRefs.current.last?.clientHeight || 0;
        if (single > 0 && first > 0 && middle > 0 && last > 0) {
            setPageCapacities({ single, first, middle, last });
        }
        const getHeights = (refs) => medicines.map((_, idx) => {
            const el = refs.current[idx];
            return el ? Math.ceil(el.getBoundingClientRect().height) : 0;
        });
        const nextRelaxedHeights = getHeights(relaxedMeasureRowRefs);
        const nextMediumHeights = getHeights(mediumMeasureRowRefs);
        const nextCompactHeights = getHeights(compactMeasureRowRefs);

        if (
            nextRelaxedHeights.length === medicines.length &&
            nextMediumHeights.length === medicines.length &&
            nextCompactHeights.length === medicines.length
        ) {
            setRowHeightsByTier({
                relaxed: nextRelaxedHeights,
                medium: nextMediumHeights,
                compact: nextCompactHeights
            });
        }

        const fitsLeftPanel = (variant) => {
            const element = leftPanelMeasureRefs.current[variant];
            return !hasNotes || !element || element.scrollHeight <= element.clientHeight + 1;
        };
        const nextNotesFit = {
            single: fitsLeftPanel('single'),
            first: fitsLeftPanel('first')
        };
        setNotesFitLeftByVariant((current) => (
            current.single === nextNotesFit.single && current.first === nextNotesFit.first
                ? current
                : nextNotesFit
        ));
    }, [medicines, instructionOptions, hasFindings, hasDiagnosis, hasNotes, hasLogo, clinicalContentFingerprint, headerScaleFingerprint, typographyStyleFingerprint, pageSize, notesFitLeftByVariant.single, notesFitLeftByVariant.first, user?.footerMessage, user?.address, user?.phone, user?.contactNumber, user?.whatsapp]);

    const pages = useMemo(() => {
        if (!medicines || medicines.length === 0) return [{ items: [] }];

        const selectTierForCapacity = (startIndex, capacity, remaining) => {
            const getFitCount = (tierKey) => {
                const tier = layoutTiers[tierKey];
                const heights = rowHeightsByTier[tierKey] || [];
                let used = 0;
                let idx = startIndex;
                const safeCapacity = Math.max(80, capacity - PAGE_CAPACITY_SAFETY_PX);
                while (idx < medicines.length) {
                    const rowHeight = heights[idx] || tier.fallbackRowHeight;
                    const projected = used + (idx > startIndex ? tier.gapPx : 0) + rowHeight + ROW_FIT_SAFETY_PX;
                    if (projected > safeCapacity && idx > startIndex) break;
                    if (projected > safeCapacity && idx === startIndex) return 1;
                    used = projected;
                    idx += 1;
                }
                return Math.max(1, idx - startIndex);
            };

            const fitRelaxed = getFitCount('relaxed');
            const fitMedium = getFitCount('medium');
            const fitCompact = getFitCount('compact');
            const maxFit = Math.max(fitRelaxed, fitMedium, fitCompact);

            let chosenTier = ['relaxed', 'medium', 'compact'].find((tier) => {
                if (tier === 'relaxed') return fitRelaxed === maxFit;
                if (tier === 'medium') return fitMedium === maxFit;
                return fitCompact === maxFit;
            }) || 'compact';

            if (remaining <= fitRelaxed && remaining <= 5) {
                chosenTier = 'relaxed';
            } else if (remaining <= fitMedium && remaining <= 12) {
                chosenTier = 'medium';
            }

            return {
                tier: chosenTier,
                fitCount: chosenTier === 'relaxed' ? fitRelaxed : chosenTier === 'medium' ? fitMedium : fitCompact
            };
        };

        const chunks = [];
        let start = 0;
        let pageIndex = 0;
        while (start < medicines.length) {
            const remaining = medicines.length - start;
            const lastVariant = pageIndex === 0 ? 'single' : 'last';
            const lastCapacity = pageCapacities[lastVariant];
            const lastFit = selectTierForCapacity(start, lastCapacity, remaining);
            if (remaining <= lastFit.fitCount) {
                chunks.push({
                    variant: lastVariant,
                    tier: lastFit.tier,
                    items: medicines.slice(start, start + remaining)
                });
                break;
            }
            const currentVariant = pageIndex === 0 ? 'first' : 'middle';
            const currentCapacity = pageCapacities[currentVariant];
            const currentFit = selectTierForCapacity(start, currentCapacity, remaining);
            const fitCount = Math.max(1, Math.min(currentFit.fitCount, remaining));
            const end = start + fitCount;
            chunks.push({ variant: currentVariant, tier: currentFit.tier, items: medicines.slice(start, end) });
            start = end;
            pageIndex += 1;
        }
        const filtered = chunks.filter((chunk) => chunk.items && chunk.items.length > 0);
        return filtered.length > 0 ? filtered : [{ items: [] }];
    }, [medicines, rowHeightsByTier, pageCapacities.single, pageCapacities.first, pageCapacities.middle, pageCapacities.last]);
    const notesFitLeft = !hasNotes || (
        pages.length === 1 ? notesFitLeftByVariant.single : notesFitLeftByVariant.first
    );

    const RenderPrintHeader = () => (
        <PrescriptionHeader
            user={user}
            typographyTargetScales={headerTypographyTargetScales}
            typographyTargetStyles={typographyTargetStyles}
            activeTypographyTarget={null}
            setActiveTypographyTarget={() => {}}
        />
    );

    const RenderPatientInfoRow = () => (
        <div className="mb-4 border border-sky-200 bg-white py-1.5 px-4 text-sm flex-none rounded-sm">
            <div dir={isPrintPatientInfoRtl ? 'rtl' : 'ltr'} className="print-patient-fields flex gap-8 w-full items-center">
                <div className="flex-1 min-w-0">
                    <label className="rx-patient-demographics-emphasis block text-[10px] text-sky-600 uppercase font-black tracking-wide mb-0.5">{t('prescription.patientName')}</label>
                    <div className="rx-patient-demographics-emphasis font-black text-base text-slate-900 leading-tight whitespace-normal break-words [overflow-wrap:anywhere]">
                        {patient.name}
                    </div>
                    <div className="mt-1 flex items-baseline gap-1.5 text-[10px] leading-none text-sky-600"><span className="font-semibold uppercase tracking-wide">{t('appShell.patients.patientId')}:</span><span className="font-mono text-xs font-semibold text-slate-900" dir="ltr">{patientNumberDisplay}</span></div>
                </div>
                <div className="print-patient-divider w-px h-8 bg-sky-200 mx-2"></div>
                <div className="w-16 flex-shrink-0">
                    <label className="rx-patient-demographics-emphasis block text-[10px] text-sky-600 uppercase font-black tracking-wide mb-0.5">{t('prescription.age')}</label>
                    <div className="rx-patient-demographics-emphasis font-black text-slate-900 leading-none">
                        {patient.age}
                    </div>
                </div>
                <div className="print-patient-divider w-px h-8 bg-sky-200 mx-2"></div>
                <div className="w-20 flex-shrink-0">
                    <label className="rx-patient-demographics-emphasis block text-[10px] text-sky-600 uppercase font-black tracking-wide mb-0.5">{t('prescription.gender')}</label>
                    <div className="rx-patient-demographics-emphasis font-black text-slate-900 leading-none">
                        {getLocalizedGender(patient.gender)}
                    </div>
                </div>
                <div className="print-patient-divider w-px h-8 bg-sky-200 mx-2"></div>
                <div className="w-32 flex-shrink-0 text-right">
                    <label className="rx-patient-demographics-emphasis block text-[10px] text-sky-600 uppercase font-black tracking-wide mb-0.5">{t('prescription.date')}</label>
                    <div className="rx-patient-demographics-emphasis font-black text-slate-900 leading-tight font-mono">
                        <div>{patientDualDateDisplay.solarHijri || patientDualDateDisplay.gregorian || patient.date}</div>
                        {patientDualDateDisplay.solarHijri && patientDualDateDisplay.gregorian && (
                            <div>{patientDualDateDisplay.gregorian}</div>
                        )}
                    </div>
                </div>
            </div>
            {normalizePatientAddress(patient.address) && (
                <div dir={isPrintPatientInfoRtl ? 'rtl' : 'ltr'} className="print-patient-address mt-2 border-t border-sky-200 pt-1.5 pb-0.5 text-start text-[13px] leading-[1.45] text-slate-900 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    <span className="rx-patient-demographics-emphasis font-black">{t('prescription.patientAddress')}: </span><bdi dir="auto" className="font-bold">{normalizePatientAddress(patient.address)}</bdi>
                </div>
            )}
        </div>
    );

    const RenderLeftNotesBlock = () => hasNotes ? (
        <div data-print-notes-placement="left" dir="auto" className="flex-none text-start">
            <h4 className="print-advice-title mb-1.5 mt-3 border-b border-sky-200 pb-0.5 text-[11px] font-bold uppercase tracking-wide text-sky-700">
                {t('prescription.adviceNotes')}
            </h4>
            <div className="whitespace-pre-wrap break-words text-[10px] font-medium leading-snug text-slate-800 [overflow-wrap:anywhere]">
                {notes}
            </div>
        </div>
    ) : null;

    const RenderBottomNotesBlock = () => hasNotes ? (
        <div data-print-notes-placement="bottom" dir="auto" className="mt-3 flex-none rounded-sm border border-sky-200 bg-sky-50/60 px-3 py-2 text-start">
            <h4 className="print-advice-title mb-1.5 border-b border-sky-200 pb-0.5 text-[11px] font-bold uppercase tracking-wide text-sky-700">
                {t('prescription.adviceNotes')}
            </h4>
            <div className="whitespace-pre-wrap break-words text-[10px] font-medium leading-snug text-slate-800 [overflow-wrap:anywhere]">
                {notes}
            </div>
        </div>
    ) : null;

    return (
        <>
        <div id="standard-prescription-print-template" {...getPrintRootProps(pageSize)} className={`${getPrintRootProps(pageSize).className} color-print-template text-slate-800 font-sans print:font-sans`}>
            <PrintPageSetup pageSize={pageSize} />
            {(() => {
                let runningIndex = 0;
                return pages.map((page, pageIndex) => {
                const chunk = page.items;
                const pageStartIndex = runningIndex;
                runningIndex += chunk.length;
                const pageVariant = page.variant || (pageIndex === 0 && pages.length === 1 ? 'single' : pageIndex === 0 ? 'first' : pageIndex === pages.length - 1 ? 'last' : 'middle');
                const isFirstPage = pageVariant === 'first' || pageVariant === 'single';
                const isLastPage = pageVariant === 'last' || pageVariant === 'single';
                const pageLayout = layoutTiers[page.tier || 'medium'] || layoutTiers.medium;
                const medicineListHeight = Math.max(160, Math.floor(pageCapacities[pageVariant] || pageCapacities.middle));

                // Helper to determine if we should show a section (populated OR placeholder)
                const shouldShowSection = (hasContent) => hasContent;

                return (
                    <div key={pageIndex} className="print-page relative">
                        {/* Watermark - Bottom Right */}
                        {/* Border Frame Container */}
                        <div className="border-frame flex-1 border border-sky-200 print:border-sky-200 bg-white print:bg-white p-6 flex flex-col z-10">

                        <div
                            className="relative mb-4 overflow-hidden rounded-[18px] border border-sky-200 bg-white"
                            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                        >
                            <div
                                className="absolute inset-x-0 top-0 h-[28mm]"
                                style={{
                                    background: 'linear-gradient(135deg, #0e7490 0%, #0f766e 100%)'
                                }}
                            />
                            <div
                                className="absolute top-[-7mm] right-[-16mm] h-[34mm] w-[85mm] rounded-[999px]"
                                style={{
                                    backgroundColor: '#14b8a6',
                                    opacity: 0.28,
                                    transform: 'rotate(-8deg)'
                                }}
                            />
                            <div
                                className="absolute top-[11mm] left-[-14mm] h-[18mm] w-[92mm] rounded-[999px]"
                                style={{
                                    backgroundColor: '#67e8f9',
                                    opacity: 0.22,
                                    transform: 'rotate(3deg)'
                                }}
                            />
                            <div
                                className="absolute top-[17mm] right-[8mm] h-[10mm] w-[52mm] rounded-[999px]"
                                style={{
                                    backgroundColor: '#ccfbf1',
                                    opacity: 0.52,
                                    transform: 'rotate(-6deg)'
                                }}
                            />
                            <div className="relative z-10 px-5 pt-4 pb-3">
                                <div className="mb-3 flex items-center gap-3">
                                    <span
                                        className="text-[10px] font-bold uppercase tracking-[0.35em]"
                                        style={{ color: '#ecfeff' }}
                                    >
                                        RX
                                    </span>
                                    <div className="h-px flex-1 bg-white/60"></div>
                                </div>
                                <div
                                    className="rounded-[16px] bg-white px-5 pt-4 pb-1"
                                    style={{
                                        border: '1px solid rgba(255,255,255,0.72)',
                                        boxShadow: '0 10px 24px rgba(14,116,144,0.08)'
                                    }}
                                >
                                    <RenderPrintHeader />
                                </div>
                            </div>
                        </div>

                        {/* Patient Info Row */}
                        <RenderPatientInfoRow />

                        {/* Rx Symbol */}
                        <div className="mb-2 flex-none pl-1">
                            <div className="text-3xl font-sans font-bold text-sky-700 leading-none">Rx</div>
                        </div>

                        {/* Main Content Grid (Flexible) */}
                        <div className="flex gap-8 flex-1 items-stretch min-h-0 overflow-hidden print-main-grid">
                            
                            {/* Left Panel (Vitals & Findings) */}
                            <div className="w-[22%] flex-none min-h-0 border-r border-sky-200 pr-5 flex flex-col gap-4 overflow-hidden print-left-panel">
                                
                                {/* Vitals (Repeated on all pages) */}
                                {printableVitalItems.length > 0 && <div className="flex-none">
                                    <h4 className="text-[11px] font-bold text-sky-700 uppercase tracking-wide mb-2 border-b border-sky-200 pb-0.5">
                                        {t('prescription.vitals')}
                                    </h4>
                                    <div className="flex flex-col gap-2 text-[11px] leading-tight">
                                        {printableVitalItems.map((item) => (
                                            <div key={item.key} className="grid grid-cols-[2.25rem_1fr] gap-1.5 items-baseline">
                                                <span className="font-semibold text-sky-700 text-[10px] uppercase">{item.label}</span>
                                                <div className="font-semibold text-slate-900 border-b border-sky-100 pb-px min-h-[1.1em] leading-tight">
                                                    {item.value || ''}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>}

                                {/* Clinical Findings (First Page Only) */}
                                {isFirstPage && (
                                    <div className="print-left-col-text flex min-h-0 flex-col gap-3">
                                        {shouldShowSection(hasFindings) && (
                                            <div className="flex-none">
                                                <h4 className="text-[11px] font-bold text-sky-700 uppercase tracking-wide mb-1.5 border-b border-sky-200 pb-0.5 mt-3">
                                                    {t('prescription.clinicalFindings')}
                                                </h4>
                                                {hasFindings ? (
                                                    <ul className="list-disc pl-4 text-[11px] leading-snug text-slate-800 marker:text-sky-400 font-medium">
                                                        {findings.map((finding, idx) => (
                                                            <li key={idx} className="mb-0.5 last:mb-0">{finding}</li>
                                                        ))}
                                                    </ul>
                                                ) : (
                                                    <div className="h-16"></div>
                                                )}
                                            </div>
                                        )}

                                        {/* Diagnosis / Assessment */}
                                        {shouldShowSection(hasDiagnosis) && (
                                            <div className="flex-none">
                                                <h4 className="text-[11px] font-bold text-sky-700 uppercase tracking-wide mb-1.5 border-b border-sky-200 pb-0.5 mt-3">
                                                    {t('prescription.diagnosisAssessment')}
                                                </h4>
                                                {hasDiagnosis ? (
                                                    <ul className="list-disc pl-4 text-[11px] leading-snug text-slate-800 marker:text-sky-400 font-medium">
                                                        {diagnosis.map((item, idx) => (
                                                            <li key={idx} className="mb-0.5 last:mb-0">{item}</li>
                                                        ))}
                                                    </ul>
                                                ) : (
                                                    <div className="h-16"></div>
                                                )}
                                            </div>
                                        )}

                                        {notesFitLeft && <RenderLeftNotesBlock />}

                                    </div>
                                )}

                                {/* Spacer if not first page to push logo down */}
                                {!isFirstPage && <div className="flex-1"></div>}

                                {/* Sponsor Logo (Bottom of Left Panel - Repeated) */}
                                {hasLogo && (
                                    <div className="mt-auto pt-3 border-t border-sky-200 flex-none">
                                        <div className="flex items-center justify-center">
                                            <img
                                                src={user.sponsorLogoDataUrl}
                                                alt="Sponsored By"
                                                className="block h-auto max-h-12 w-full max-w-full object-contain"
                                                style={{ filter: 'none', WebkitFilter: 'none', opacity: 1, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Right Panel (Medicines) */}
                            <div className="flex-1 flex flex-col min-w-0 overflow-hidden print-medicine-panel">
                                <div className="flex-1 overflow-hidden print-medicine-list" style={{ minHeight: `${medicineListHeight}px`, maxHeight: `${medicineListHeight}px` }}>
                                    {/* Medicine Rows (Chunk) */}
                                    <div
                                        className={`flex flex-col ${pageLayout.gapClass} pt-0`}
                                    >
                                        {chunk.map((med, index) => (
                                            <div key={med.id} dir="ltr" className={`text-sm ${pageLayout.paddingClass} print-medicine-row border-b border-sky-100 last:border-0`}>
                                                {/* Line 1: Number + Type + Name */}
                                                <div className="flex items-baseline gap-3 mb-1">
                                                    <span className={`font-bold text-sky-500 text-right w-[20px] flex-shrink-0 ${pageLayout.indexTextClass}`}>
                                                        {pageStartIndex + index + 1}.
                                                    </span>
                                                    <div className="flex items-baseline gap-1.5">
                                                        <span className={`${pageLayout.tagTextClass} font-bold uppercase tracking-wide text-sky-700 bg-sky-50 px-1 rounded-sm border border-sky-200`}>
                                                            {(med.type || 'Tab').substring(0, 3)}
                                                        </span>
                                                        <span className={`font-bold text-slate-900 ${pageLayout.nameTextClass} leading-tight break-words`}>
                                                            {med.name}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Line 2: Dosage (left) + Instruction (left) + Qty (left) */}
                                                <div
                                                    className="print-medicine-details grid items-baseline mt-1"
                                                    dir="ltr"
                                                    style={{
                                                        gridTemplateColumns: "20px auto 1fr 220px 80px 50px",
                                                        columnGap: "16px"
                                                    }}
                                                >
                                                    {/* Col 1: Empty placeholder */}
                                                    <span></span>

                                                    {/* Col 2: Dosage */}
                                                    <span className={`print-medicine-frequency font-semibold text-slate-700 whitespace-nowrap leading-tight ${pageLayout.metaTextClass}`} style={{ gridColumn: 2, paddingInlineStart: '24px', textAlign: 'start' }}>
                                                        {med.frequency}
                                                    </span>

                                                    {/* Col 3: Spacer (1fr) */}
                                                    <span></span>

                                                    {/* Col 4: Instruction (Fixed 220px) */}
                                                    <span
                                                        className={`print-medicine-instruction italic text-slate-600 leading-tight break-words ${pageLayout.metaTextClass} font-medium`}
                                                        dir="auto"
                                                        style={{
                                                            gridColumn: 4,
                                                            display: 'flex',
                                                            justifyContent: 'center',
                                                            alignItems: 'baseline',
                                                            textAlign: 'center',
                                                            unicodeBidi: 'isolate',
                                                            whiteSpace: 'normal',
                                                            overflowWrap: 'anywhere'
                                                        }}
                                                    >
                                                        {getInstructionLabel(med.instructions)}
                                                    </span>

                                                    {/* Col 5: Qty (Fixed 80px) */}
                                                    <span 
                                                        className={`print-medicine-quantity font-bold text-slate-900 whitespace-nowrap leading-tight font-mono ${pageLayout.metaTextClass}`}
                                                        dir="ltr"
                                                        style={{ 
                                                            gridColumn: 5,
                                                            textAlign: 'end', 
                                                            whiteSpace: 'nowrap',
                                                            unicodeBidi: 'isolate'
                                                        }}
                                                    >
                                                        N-{med.quantity}
                                                    </span>

                                                    {/* Col 6: Right gutter (Fixed 50px) */}
                                                    <span style={{ gridColumn: 6 }}></span>
                                                </div>
                                            </div>
                                        ))}
                                        {medicines.length === 0 && (
                                            <div className="text-center text-sky-500 italic text-sm mt-8 border border-dashed border-sky-200 rounded p-4">
                                                {t('prescription.noMedicines')}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                {isLastPage && !notesFitLeft && <RenderBottomNotesBlock />}
                            </div>
                        </div>

                        {/* Signature Line (Last Page Only) */}
                        {isLastPage && (
                            <div className="flex justify-end mt-8 mb-4 flex-none">
                                <div className="w-[200px]">
                                    <div className="border-t-2 border-sky-300 w-full"></div>
                                    <div className="text-[10px] font-bold text-sky-600 text-center mt-1 uppercase tracking-widest">
                                        {t('prescription.signature')}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Spacer to push footer to bottom if content is short */}

                        <div className="print-footer-block flex-none">
                            {/* Warning Line - Directly above footer */}
                            <div className={`text-center ${getFooterTypographyClass('footerValidity', 'timestamp')} text-sky-700 font-semibold uppercase tracking-wide mb-1 pt-2`}>
                                {t('prescription.validityNote')}
                            </div>

                            {/* Footer */}
                            <footer className="pt-4 border-t-2 border-sky-200 flex flex-col gap-1 text-[11px] text-slate-600 flex-none">
                                {/* Line 1: Contact Info */}
                                <div dir="rtl" className="flex items-center justify-between flex-wrap gap-6">
                                    <div className="flex gap-6">
                                        {user?.address && (
                                            <div className="flex items-center gap-1.5">
                                                <MapPin size={14} className="text-sky-500 flex-shrink-0" />
                                                <span style={getCustomStyle('footerAddress')} className={`${getFooterTypographyClass('footerAddress', 'contact')} ${getCustomClass('footerAddress')} text-slate-700 font-medium`}>{user?.address}</span>
                                            </div>
                                        )}
                                        {(user?.phone || user?.contactNumber) && (
                                            <div className="flex items-center gap-1.5">
                                                <Phone size={14} className="text-sky-500 flex-shrink-0" />
                                                <span dir="ltr" style={getCustomStyle('footerPhone')} className={`${getFooterTypographyClass('footerPhone', 'contact')} ${getCustomClass('footerPhone')} text-slate-900 font-semibold font-mono`}>{user?.phone || user?.contactNumber}</span>
                                            </div>
                                        )}
                                        {user?.whatsapp && (
                                            <div className="flex items-center gap-1.5">
                                                <svg 
                                                    xmlns="http://www.w3.org/2000/svg" 
                                                    width="14" 
                                                    height="14" 
                                                    fill="currentColor" 
                                                    className="text-sky-500 flex-shrink-0" 
                                                    viewBox="0 0 16 16"
                                                >
                                                    <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
                                                </svg>
                                                <span dir="ltr" style={getCustomStyle('footerWhatsapp')} className={`${getFooterTypographyClass('footerWhatsapp', 'contact')} ${getCustomClass('footerWhatsapp')} text-slate-900 font-semibold font-mono`}>{user?.whatsapp}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                
                                {/* Line 2: Dynamic Footer Message */}
                                <div style={getCustomStyle('footerMessage')} className={`text-center ${getFooterTypographyClass('footerMessage', 'message')} ${getCustomClass('footerMessage')} text-slate-600 font-medium mt-1`}>
                                    {user?.footerMessage || ''}
                                </div>

                                {/* Line 3: Date/Time */}
                                <div style={getCustomStyle('footerTimestamp')} className={`text-center ${getFooterTypographyClass('footerTimestamp', 'timestamp')} ${getCustomClass('footerTimestamp')} text-slate-500 italic`}>
                                    {formatDateTime12Hour(new Date())}
                                </div>
                                <PrintBrandFooter className="mt-1 text-slate-500 not-italic" />
                            </footer>
                        </div>
                        </div>
                    </div>
                );
            });
            })()}
        </div>
        <div
            className={`print-measure-root print-size-${normalizedPageSize.toLowerCase()}`}
            aria-hidden="true"
            style={{
                position: 'fixed',
                left: -10000,
                top: 0,
                width: `${PAGE_WIDTH_PX}px`,
                opacity: 0,
                pointerEvents: 'none',
                zIndex: -1
            }}
        >
            {['single', 'middle', 'last', 'first'].map((variant) => {
                const isFirstMeasurePage = variant === 'single' || variant === 'first';
                const isLastMeasurePage = variant === 'single' || variant === 'last';
                const pageRefKey = variant;
                return (
                    <div
                        key={variant}
                        className="print-measure-shell"
                        style={{ height: `${PAGE_HEIGHT_PX}px`, boxSizing: 'border-box', padding: '16px 16px 8px', display: 'flex', flexDirection: 'column' }}
                    >
                        <div
                            className="relative mb-4 overflow-hidden rounded-[18px] border border-sky-200 bg-white"
                            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                        >
                            <div
                                className="absolute inset-x-0 top-0 h-[28mm]"
                                style={{ background: 'linear-gradient(135deg, #0e7490 0%, #0f766e 100%)' }}
                            />
                            <div
                                className="absolute top-[-7mm] right-[-16mm] h-[34mm] w-[85mm] rounded-[999px]"
                                style={{ backgroundColor: '#14b8a6', opacity: 0.28, transform: 'rotate(-8deg)' }}
                            />
                            <div
                                className="absolute top-[11mm] left-[-14mm] h-[18mm] w-[92mm] rounded-[999px]"
                                style={{ backgroundColor: '#67e8f9', opacity: 0.22, transform: 'rotate(3deg)' }}
                            />
                            <div
                                className="absolute top-[17mm] right-[8mm] h-[10mm] w-[52mm] rounded-[999px]"
                                style={{ backgroundColor: '#ccfbf1', opacity: 0.52, transform: 'rotate(-6deg)' }}
                            />
                            <div className="relative z-10 px-5 pt-4 pb-3">
                                <div className="mb-3 flex items-center gap-3">
                                    <span className="text-[10px] font-bold uppercase tracking-[0.35em]" style={{ color: '#ecfeff' }}>RX</span>
                                    <div className="h-px flex-1 bg-white/60"></div>
                                </div>
                                <div className="rounded-[16px] bg-white px-5 pt-4 pb-1" style={{ border: '1px solid rgba(255,255,255,0.72)', boxShadow: '0 10px 24px rgba(14,116,144,0.08)' }}>
                                    <RenderPrintHeader />
                                </div>
                            </div>
                        </div>
                        <RenderPatientInfoRow />
                        <div className="mb-2 flex-none pl-1">
                            <div className="text-3xl font-sans font-bold text-sky-700 leading-none">Rx</div>
                        </div>
                        <div className="flex gap-8 flex-1 items-stretch min-h-0 overflow-hidden">
                            <div
                                ref={(element) => {
                                    if (variant === 'single' || variant === 'first') leftPanelMeasureRefs.current[variant] = element;
                                }}
                                className="w-[22%] flex-none min-h-0 border-r border-sky-200 pr-5 flex flex-col gap-4 overflow-hidden"
                            >
                                {printableVitalItems.length > 0 && <div className="flex-none">
                                    <h4 className="text-[11px] font-bold text-sky-700 uppercase tracking-wide mb-2 border-b border-sky-200 pb-0.5">
                                        {t('prescription.vitals')}
                                    </h4>
                                    <div className="flex flex-col gap-2 text-[11px] leading-tight">
                                        {printableVitalItems.map((item) => (
                                            <div key={`${variant}-${item.key}`} className="grid grid-cols-[2.25rem_1fr] gap-1.5 items-baseline">
                                                <span className="text-[10px] font-semibold uppercase text-sky-700">{item.label}</span>
                                                <div className="min-h-[1.1em] border-b border-sky-100 pb-px font-semibold leading-tight text-slate-900">
                                                    {item.value || ''}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>}
                                {isFirstMeasurePage && (
                                    <div className="print-left-col-text flex min-h-0 flex-col gap-3">
                                        {hasFindings && (
                                            <div className="flex-none">
                                                <h4 className="text-[11px] font-bold text-sky-700 uppercase tracking-wide mb-1.5 border-b border-sky-200 pb-0.5 mt-3">
                                                    {t('prescription.clinicalFindings')}
                                                </h4>
                                                <ul className="list-disc pl-4 text-[11px] leading-snug text-slate-800 marker:text-sky-400 font-medium">
                                                    {findings.map((finding, idx) => (
                                                        <li key={`${variant}-finding-${idx}`} className="mb-0.5 last:mb-0">{finding}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        {hasDiagnosis && (
                                            <div className="flex-none">
                                                <h4 className="text-[11px] font-bold text-sky-700 uppercase tracking-wide mb-1.5 border-b border-sky-200 pb-0.5 mt-3">
                                                    {t('prescription.diagnosisAssessment')}
                                                </h4>
                                                <ul className="list-disc pl-4 text-[11px] leading-snug text-slate-800 marker:text-sky-400 font-medium">
                                                    {diagnosis.map((item, idx) => (
                                                        <li key={`${variant}-diagnosis-${idx}`} className="mb-0.5 last:mb-0">{item}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        <RenderLeftNotesBlock />
                                    </div>
                                )}
                                {hasLogo && <div className="mt-auto pt-3 border-t border-sky-200" style={{ height: 64 }} />}
                            </div>
                            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                                <div ref={(el) => { pageListMeasureRefs.current[pageRefKey] = el; }} className="flex-1 overflow-hidden">
                                    <div className={`flex flex-col ${layoutTiers.medium.gapClass} pt-0`} />
                                </div>
                                {(
                                    (variant === 'single' && !notesFitLeftByVariant.single) ||
                                    (variant === 'last' && !notesFitLeftByVariant.first)
                                ) && <RenderBottomNotesBlock />}
                            </div>
                        </div>
                        {isLastMeasurePage && (
                            <div className="flex justify-end mt-8 mb-4 flex-none">
                                <div className="w-[200px]">
                                    <div className="border-t-2 border-sky-300 w-full"></div>
                                    <div className="text-[10px] font-bold text-sky-600 text-center mt-1 uppercase tracking-widest">
                                        {t('prescription.signature')}
                                    </div>
                                </div>
                            </div>
                        )}
                        <div className="print-footer-block flex-none">
                            <div className={`text-center ${getFooterTypographyClass('footerValidity', 'timestamp')} text-sky-700 font-semibold uppercase tracking-wide mb-1 pt-2`}>
                                {t('prescription.validityNote')}
                            </div>
                            <footer className="pt-4 border-t-2 border-sky-200 flex flex-col gap-1 text-[11px] text-slate-600 flex-none">
                                <div dir="rtl" className="flex items-center justify-between flex-wrap gap-6">
                                    <div className="flex gap-6">
                                        {user?.address && (
                                            <div className="flex items-center gap-1.5">
                                                <MapPin size={14} className="text-sky-500 flex-shrink-0" />
                                                <span style={getCustomStyle('footerAddress')} className={`${getFooterTypographyClass('footerAddress', 'contact')} ${getCustomClass('footerAddress')} text-slate-700 font-medium`}>{user?.address}</span>
                                            </div>
                                        )}
                                        {(user?.phone || user?.contactNumber) && (
                                            <div className="flex items-center gap-1.5">
                                                <Phone size={14} className="text-sky-500 flex-shrink-0" />
                                                <span dir="ltr" style={getCustomStyle('footerPhone')} className={`${getFooterTypographyClass('footerPhone', 'contact')} ${getCustomClass('footerPhone')} text-slate-900 font-semibold font-mono`}>{user?.phone || user?.contactNumber}</span>
                                            </div>
                                        )}
                                        {user?.whatsapp && (
                                            <div className="flex items-center gap-1.5">
                                                <span dir="ltr" style={getCustomStyle('footerWhatsapp')} className={`${getFooterTypographyClass('footerWhatsapp', 'contact')} ${getCustomClass('footerWhatsapp')} text-slate-900 font-semibold font-mono`}>{user?.whatsapp}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div style={getCustomStyle('footerMessage')} className={`text-center ${getFooterTypographyClass('footerMessage', 'message')} ${getCustomClass('footerMessage')} text-slate-600 font-medium mt-1`}>
                                    {user?.footerMessage || ''}
                                </div>
                                <div style={getCustomStyle('footerTimestamp')} className={`text-center ${getFooterTypographyClass('footerTimestamp', 'timestamp')} ${getCustomClass('footerTimestamp')} text-slate-500 italic`}>
                                    {formatDateTime12Hour(new Date())}
                                </div>
                                <PrintBrandFooter className="mt-1 text-slate-500 not-italic" />
                            </footer>
                        </div>
                    </div>
                );
            })}
            {Object.entries(layoutTiers).map(([tierKey, tierLayout]) => (
                <div key={tierKey} style={{ width: `${Math.max(250, PAGE_WIDTH_PX * 0.68)}px` }}>
                    {medicines.map((med, idx) => (
                        <div
                            key={`${tierKey}-${med.id || idx}`}
                            ref={(el) => {
                                if (tierKey === 'relaxed') relaxedMeasureRowRefs.current[idx] = el;
                                if (tierKey === 'medium') mediumMeasureRowRefs.current[idx] = el;
                                if (tierKey === 'compact') compactMeasureRowRefs.current[idx] = el;
                            }}
                            dir="ltr"
                            className={`text-sm ${tierLayout.paddingClass} border-b border-sky-100`}
                        >
                            <div className="flex items-baseline gap-3 mb-1">
                                <span className={`font-bold text-sky-500 text-right w-[20px] flex-shrink-0 ${tierLayout.indexTextClass}`}>1.</span>
                                <div className="flex items-baseline gap-1.5">
                                    <span className={`${tierLayout.tagTextClass} font-bold uppercase tracking-wide text-sky-700 bg-sky-50 px-1 rounded-sm border border-sky-200`}>
                                        {(med.type || 'Tab').substring(0, 3)}
                                    </span>
                                    <span className={`font-bold text-slate-900 ${tierLayout.nameTextClass} leading-tight break-words`}>
                                        {med.name}
                                    </span>
                                </div>
                            </div>
                            <div
                                className="print-medicine-details grid items-baseline mt-1"
                                dir="ltr"
                                style={{ gridTemplateColumns: "20px auto 1fr 220px 80px 50px", columnGap: "16px" }}
                            >
                                <span></span>
                                <span className={`print-medicine-frequency font-semibold text-slate-700 whitespace-nowrap leading-tight ${tierLayout.metaTextClass}`} style={{ gridColumn: 2, paddingInlineStart: '24px', textAlign: 'start' }}>
                                    {med.frequency}
                                </span>
                                <span></span>
                                <span
                                    className={`print-medicine-instruction italic text-slate-600 leading-tight break-words ${tierLayout.metaTextClass} font-medium`}
                                    dir="auto"
                                    style={{ gridColumn: 4, display: 'flex', justifyContent: 'center', alignItems: 'baseline', textAlign: 'center', unicodeBidi: 'isolate', whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                                >
                                    {getInstructionLabel(med.instructions)}
                                </span>
                                <span className={`print-medicine-quantity font-bold text-slate-900 whitespace-nowrap leading-tight font-mono ${tierLayout.metaTextClass}`} dir="ltr" style={{ gridColumn: 5, textAlign: 'end', whiteSpace: 'nowrap', unicodeBidi: 'isolate' }}>
                                    N-{med.quantity}
                                </span>
                                <span style={{ gridColumn: 6 }}></span>
                            </div>
                        </div>
                    ))}
                </div>
            ))}
        </div>
        </>
    );
};

export default ModernPrintTemplate;
