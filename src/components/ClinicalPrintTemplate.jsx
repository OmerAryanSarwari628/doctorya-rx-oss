import React from 'react';
import { formatDateTime12Hour } from '../utils/localDate';
import {
    ClinicLogo,
    ContactItems,
    getPrintRootProps,
    PatientDate,
    PrintBrandFooter,
    PrintPageSetup,
    SponsorLogo,
    usePrintTemplateViewModel,
    VitalItems
} from './print/PrintTemplateFoundation';

const IdentityLines = ({ identity, getHeaderFontSize }) => (
    <div className="min-w-0 text-center">
        {(identity.clinic.en || identity.clinic.local) && (
            <div className="leading-tight text-slate-950">
                {identity.clinic.en && <div className="font-bold tracking-tight" style={{ fontSize: getHeaderFontSize('clinicEn') }}>{identity.clinic.en}</div>}
                {identity.clinic.local && <div dir="rtl" className="mt-1 font-bold" style={{ fontSize: getHeaderFontSize('clinicLocal') }}>{identity.clinic.local}</div>}
            </div>
        )}
        {(identity.doctor.en || identity.specialty.en) && (
            <div className="mt-1.5 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-0.5 text-slate-800">
                {identity.doctor.en && <span className="font-semibold" style={{ fontSize: getHeaderFontSize('doctorEn') }}>{identity.doctor.en}</span>}
                {identity.specialty.en && <span className="text-slate-600" style={{ fontSize: getHeaderFontSize('specialtyEn') }}>{identity.specialty.en}</span>}
            </div>
        )}
        {(identity.doctor.local || identity.specialty.local) && (
            <div dir="rtl" className="mt-1 flex flex-wrap items-baseline justify-center gap-x-2 gap-y-1 text-slate-800">
                {identity.doctor.local && <span className="font-semibold" style={{ fontSize: getHeaderFontSize('doctorLocal') }}>{identity.doctor.local}</span>}
                {identity.specialty.local && <span className="text-slate-600" style={{ fontSize: getHeaderFontSize('specialtyLocal') }}>{identity.specialty.local}</span>}
            </div>
        )}
        {(identity.info.en || identity.info.local) && (
            <div className="mt-1.5 leading-snug text-slate-500">
                {identity.info.en && <div className="break-words [overflow-wrap:anywhere]" style={{ fontSize: getHeaderFontSize('infoEn') }}>{identity.info.en}</div>}
                {identity.info.local && <div dir="rtl" className="break-words [overflow-wrap:anywhere]" style={{ fontSize: getHeaderFontSize('infoLocal') }}>{identity.info.local}</div>}
            </div>
        )}
    </div>
);

export const CLINICAL_MEDICINE_CAPACITY = Object.freeze({ A4: 9, A5: 2 });

export const paginateClinicalMedicines = (medicines, pageSize = 'A4') => {
    const rows = Array.isArray(medicines) ? medicines : [];
    const capacity = pageSize === 'A5' ? CLINICAL_MEDICINE_CAPACITY.A5 : CLINICAL_MEDICINE_CAPACITY.A4;
    if (rows.length === 0) return [{ medicines: [], startIndex: 0 }];
    const pages = [];
    for (let startIndex = 0; startIndex < rows.length; startIndex += capacity) {
        pages.push({ medicines: rows.slice(startIndex, startIndex + capacity), startIndex });
    }
    return pages;
};

const ClinicalPrintTemplate = ({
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
    pageSize = 'A4'
}) => {
    const view = usePrintTemplateViewModel({ user, patient, instructionLangSetting, headerTypographyTargetScales });
    if (!user) return null;
    const clinicalFindings = Array.isArray(findings) ? findings : [];
    const diagnoses = Array.isArray(diagnosis) ? diagnosis : [];
    const medicineRows = Array.isArray(medicines) ? medicines : [];
    const pages = paginateClinicalMedicines(medicineRows, pageSize);
    const patientDate = { ...view.patientDate, fallback: patient?.date };

    return (
        <div id="standard-prescription-print-template" {...getPrintRootProps(pageSize)}>
            <PrintPageSetup pageSize={pageSize} />
            <style>{`@media print { .clinical-print-page:not(:last-child) { break-after: page; page-break-after: always; } }`}</style>
            {pages.map((page, pageIndex) => {
                const isFirstPage = pageIndex === 0;
                const isLastPage = pageIndex === pages.length - 1;
                return (
            <article
                key={`clinical-page-${pageIndex}`}
                className="flow-print-sheet clinical-print-sheet clinical-print-page relative flex flex-col bg-white text-slate-950"
                data-clinical-page-index={pageIndex + 1}
                data-clinical-page-count={pages.length}
                data-clinical-medicine-count={page.medicines.length}
            >
                {isFirstPage ? (
                <>
                <header className="flow-print-block border-b-2 border-blue-800 pb-2.5">
                    <div className="clinical-header-grid grid grid-cols-[62px_minmax(0,1fr)] items-center gap-4">
                        <div className="clinical-header-logo flex h-[58px] w-[58px] items-center justify-center">
                            <ClinicLogo user={user} />
                        </div>
                        <IdentityLines identity={view.identity} getHeaderFontSize={view.getHeaderFontSize} />
                    </div>
                </header>

                <section dir={view.isRtl ? 'rtl' : 'ltr'} className="flow-print-block mt-3 border-y border-blue-100 bg-blue-50/65 px-3 py-2">
                    <div className="clinical-patient-grid grid grid-cols-[minmax(0,2fr)_0.65fr_0.8fr_1.1fr] items-center gap-x-4 gap-y-2">
                        <div className="clinical-patient-name min-w-0">
                            <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-blue-700">{view.t('prescription.patientName')}</div>
                            <div className="mt-0.5 break-words text-[14px] font-bold leading-snug [overflow-wrap:anywhere]">{patient?.name}</div>
                            <div className="mt-0.5 text-[9px] text-slate-600">{view.t('appShell.patients.patientId')}: <span dir="ltr" className="font-mono font-bold text-slate-900">{patientNumberDisplay}</span></div>
                        </div>
                        <div><div className="text-[9px] font-bold uppercase tracking-wider text-blue-700">{view.t('prescription.age')}</div><div className="mt-0.5 text-[11px] font-semibold">{patient?.age}</div></div>
                        <div><div className="text-[9px] font-bold uppercase tracking-wider text-blue-700">{view.t('prescription.gender')}</div><div className="mt-0.5 text-[11px] font-semibold">{view.getLocalizedGender(patient?.gender)}</div></div>
                        <div><div className="text-[9px] font-bold uppercase tracking-wider text-blue-700">{view.t('prescription.date')}</div><div className="mt-0.5 text-[10px] font-semibold"><PatientDate patientDate={{ ...patientDate, gregorian: patientDate.gregorian || patientDate.fallback }} /></div></div>
                    </div>
                </section>

                <section className="flow-print-block mt-3">
                    <div className="mb-1 flex items-center gap-3">
                        <h2 className="flow-print-heading text-[10px] font-extrabold uppercase tracking-[0.2em] text-blue-800">{view.t('prescription.vitals')}</h2>
                        <div className="h-px flex-1 bg-blue-100" />
                    </div>
                    <div className="clinical-vitals-grid grid grid-cols-6 divide-x divide-blue-100 border-y border-blue-100">
                        {VitalItems({ vitals }).map((item) => (
                            <div key={item.label} className="px-2 py-1.5 text-center">
                                <div className="text-[9px] font-bold text-blue-700">{item.label}</div>
                                <div className="mt-0.5 min-h-[1em] break-words text-[11px] font-semibold">{item.value}</div>
                            </div>
                        ))}
                    </div>
                </section>

                {(clinicalFindings.length > 0 || diagnoses.length > 0) && (
                    <section className="flow-print-block clinical-summary-grid mt-3 grid grid-cols-2 gap-4">
                        {clinicalFindings.length > 0 && (
                            <div>
                                <h2 className="flow-print-heading border-b border-blue-200 pb-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-800">{view.t('prescription.clinicalFindings')}</h2>
                                <ul className="mt-1 space-y-0.5 text-[10.5px] leading-snug text-slate-800">
                                    {clinicalFindings.map((item, index) => <li key={index} className="break-words [overflow-wrap:anywhere]">• {item}</li>)}
                                </ul>
                            </div>
                        )}
                        {diagnoses.length > 0 && (
                            <div>
                                <h2 className="flow-print-heading border-b border-blue-200 pb-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-800">{view.t('prescription.diagnosisAssessment')}</h2>
                                <ul className="mt-1 space-y-0.5 text-[10.5px] font-semibold leading-snug text-slate-900">
                                    {diagnoses.map((item, index) => <li key={index} className="break-words [overflow-wrap:anywhere]">• {item}</li>)}
                                </ul>
                            </div>
                        )}
                    </section>
                )}

                </>
                ) : (
                    <header dir={view.isRtl ? 'rtl' : 'ltr'} className="flow-print-block mb-2 flex items-end justify-between gap-4 border-b-2 border-blue-800 pb-2">
                        <div className="min-w-0">
                            <div className="break-words text-[13px] font-bold text-blue-950 [overflow-wrap:anywhere]">{view.identity.clinic.en || view.identity.clinic.local || view.identity.doctor.en || view.identity.doctor.local}</div>
                            <div className="mt-0.5 break-words text-[10px] font-semibold text-slate-600 [overflow-wrap:anywhere]">{patient?.name} · <span dir="ltr" className="font-mono">{patientNumberDisplay}</span></div>
                        </div>
                        <div dir="ltr" className="shrink-0 text-[9px] font-bold text-slate-500">{pageIndex + 1} / {pages.length}</div>
                    </header>
                )}

                <section className="mt-3">
                    <div className="mb-1 flex items-end justify-between gap-4 border-b-2 border-blue-800 pb-1">
                        <h2 className="flow-print-heading text-[11px] font-extrabold uppercase tracking-[0.18em] text-blue-800">{view.t('appShell.dashboard.medicines')}</h2>
                        <span className="text-[8.5px] font-bold uppercase tracking-[0.18em] text-slate-500">{view.t('prescription.medicineName')}</span>
                    </div>
                    <div>
                        {page.medicines.map((medicine, index) => (
                            <div key={medicine.id || page.startIndex + index} className="flow-print-medicine clinical-medicine-row grid grid-cols-[26px_minmax(0,1fr)] gap-2.5 border-b border-slate-200 py-1.5">
                                <div className="flex h-[22px] w-[22px] items-center justify-center bg-blue-800 text-[9px] font-bold text-white">{page.startIndex + index + 1}</div>
                                <div className="min-w-0" dir="ltr">
                                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                        <span className="border border-blue-200 px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-blue-800">{medicine.type || 'Tab'}</span>
                                        <span className="min-w-0 break-words text-[13px] font-bold leading-snug [overflow-wrap:anywhere]">{medicine.name}</span>
                                    </div>
                                    <div className="clinical-medicine-meta mt-1 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 text-[10px] leading-snug">
                                        <span className="font-mono font-semibold text-slate-900">{medicine.frequency}</span>
                                        <span dir="auto" className="break-words text-center text-slate-700 [overflow-wrap:anywhere]">{view.getInstructionLabel(medicine.instructions)}</span>
                                        <span className="whitespace-nowrap font-mono font-bold">N-{medicine.quantity}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                        {medicineRows.length === 0 && <div className="py-6 text-center text-[11px] italic text-slate-400">{view.t('prescription.noMedicines')}</div>}
                    </div>
                </section>

                {isLastPage && String(notes || '').trim() && (
                    <section className="flow-print-block mt-3 border-s-[3px] border-blue-700 bg-slate-50 px-3 py-2">
                        <h2 className="flow-print-heading text-[10px] font-extrabold uppercase tracking-[0.16em] text-blue-800">{view.t('prescription.adviceNotes')}</h2>
                        <div dir="auto" className="mt-1 whitespace-pre-wrap break-words text-[10.5px] leading-snug text-slate-900 [overflow-wrap:anywhere]">{notes}</div>
                    </section>
                )}

                {isLastPage && (
                    <div className="mt-auto pt-4">
                        <div className="flow-print-signature ms-auto w-40 border-t border-slate-500 pt-1 text-center text-[8.5px] font-bold uppercase tracking-wider text-slate-500">{view.t('prescription.signature')}</div>

                        <footer className="flow-print-footer mt-4 border-t-2 border-blue-800 pt-2 text-[9px] text-slate-700">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <ContactItems user={user} textClass="text-[9px]" iconClass="text-blue-700" />
                                <SponsorLogo user={user} />
                            </div>
                            {user?.footerMessage && <div dir="auto" className="mt-1 break-words text-center font-medium [overflow-wrap:anywhere]">{user.footerMessage}</div>}
                            <div className="mt-1 flex flex-wrap justify-between gap-2 text-[8px] text-slate-500">
                                <span>{view.t('prescription.validityNote')}</span>
                                <span>{formatDateTime12Hour(new Date())}</span>
                            </div>
                            <PrintBrandFooter className="mt-1" />
                        </footer>
                    </div>
                )}
            </article>
                );
            })}
        </div>
    );
};

export default ClinicalPrintTemplate;
