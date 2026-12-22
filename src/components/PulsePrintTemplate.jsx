import React from 'react';
import { formatDateTime12Hour } from '../utils/localDate';
import {
    ClinicLogo,
    ContactItems,
    getPrintRootProps,
    PatientDate,
    PrintBrandFooter,
    PrintPageSetup,
    PulseLine,
    SponsorLogo,
    usePrintTemplateViewModel,
    VitalItems
} from './print/PrintTemplateFoundation';

const PulsePrintTemplate = ({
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
    const medicineRows = Array.isArray(medicines) ? medicines : [];
    const clinicalFindings = Array.isArray(findings) ? findings : [];
    const diagnoses = Array.isArray(diagnosis) ? diagnosis : [];

    return (
        <div id="standard-prescription-print-template" {...getPrintRootProps(pageSize)}>
            <PrintPageSetup pageSize={pageSize} />
            <article className="flow-print-sheet pulse-print-sheet relative bg-white text-[#10232e]">
                <div aria-hidden="true" className="pointer-events-none absolute inset-block-0 inset-inline-start-0 z-0 w-[11mm] bg-[#0b5d6b]" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                    <div className="absolute inset-inline-start-1/2 top-[92mm] -translate-x-1/2 whitespace-nowrap text-[9px] font-black uppercase tracking-[0.32em] text-white/75 [writing-mode:vertical-rl]">Doctorya RX</div>
                </div>
                <div aria-hidden="true" className="pulse-cross-pattern pointer-events-none absolute end-6 top-[90mm] z-0 h-40 w-40 opacity-[0.035]" />

                <div className="pulse-content relative z-10 ps-[8mm]">
                    <header className="flow-print-block">
                        <div className="pulse-header-grid grid grid-cols-[minmax(0,1fr)_92px] items-start gap-5">
                            <div className="min-w-0">
                                <div className="mb-3 flex items-center gap-3">
                                    <div className="h-2 w-14 bg-[#ef8354]" />
                                    <div className="h-px flex-1 bg-[#9fc8ce]" />
                                </div>
                                {(view.identity.clinic.en || view.identity.clinic.local) && (
                                    <div className="leading-tight text-[#0b5d6b]">
                                        {view.identity.clinic.en && <div className="break-words font-black uppercase tracking-tight [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('clinicEn') }}>{view.identity.clinic.en}</div>}
                                        {view.identity.clinic.local && <div dir="rtl" className="mt-1 break-words font-black [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('clinicLocal') }}>{view.identity.clinic.local}</div>}
                                    </div>
                                )}
                                <div className="mt-3 grid grid-cols-2 gap-5 pulse-identity-grid">
                                    <div>
                                        {view.identity.doctor.en && <div className="break-words font-bold [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('doctorEn') }}>{view.identity.doctor.en}</div>}
                                        {view.identity.specialty.en && <div className="mt-1 font-semibold uppercase tracking-[0.1em] text-[#55747b]" style={{ fontSize: view.getHeaderFontSize('specialtyEn') }}>{view.identity.specialty.en}</div>}
                                        {view.identity.info.en && <div className="mt-1 break-words text-[#688188] [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('infoEn') }}>{view.identity.info.en}</div>}
                                    </div>
                                    <div dir="rtl" className="text-end">
                                        {view.identity.doctor.local && <div className="break-words font-bold [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('doctorLocal') }}>{view.identity.doctor.local}</div>}
                                        {view.identity.specialty.local && <div className="mt-1 font-semibold text-[#55747b]" style={{ fontSize: view.getHeaderFontSize('specialtyLocal') }}>{view.identity.specialty.local}</div>}
                                        {view.identity.info.local && <div className="mt-1 break-words text-[#688188] [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('infoLocal') }}>{view.identity.info.local}</div>}
                                    </div>
                                </div>
                            </div>
                            <div>
                                <div className="ms-auto flex h-[78px] w-[78px] items-center justify-center border-2 border-[#0b5d6b] p-2">
                                    <ClinicLogo user={user} />
                                </div>
                                <div className="mt-2 text-end text-4xl font-black italic leading-none text-[#ef8354]">Rx</div>
                            </div>
                        </div>
                        <PulseLine className="mt-3 h-8 w-full text-[#0b5d6b] opacity-80" />
                    </header>

                    <section dir={view.isRtl ? 'rtl' : 'ltr'} className="flow-print-block pulse-patient-grid grid grid-cols-[minmax(0,1.8fr)_0.55fr_0.75fr_1fr] border-s-[5px] border-[#ef8354] bg-[#edf7f8] px-4 py-3">
                        <div className="min-w-0">
                            <div className="text-[9px] font-black uppercase tracking-[0.16em] text-[#0b5d6b]">{view.t('prescription.patientName')}</div>
                            <div className="mt-1 break-words text-[16px] font-black [overflow-wrap:anywhere]">{patient?.name}</div>
                            <div className="mt-1 text-[10px] text-[#55747b]">{view.t('appShell.patients.patientId')}: <span dir="ltr" className="font-mono font-bold text-[#10232e]">{patientNumberDisplay}</span></div>
                        </div>
                        <div className="px-3"><div className="text-[9px] font-black text-[#0b5d6b]">{view.t('prescription.age')}</div><div className="mt-1 font-bold">{patient?.age}</div></div>
                        <div className="px-3"><div className="text-[9px] font-black text-[#0b5d6b]">{view.t('prescription.gender')}</div><div className="mt-1 font-bold">{view.getLocalizedGender(patient?.gender)}</div></div>
                        <div className="px-3"><div className="text-[9px] font-black text-[#0b5d6b]">{view.t('prescription.date')}</div><div className="mt-1 text-[10px] font-bold"><PatientDate patientDate={{ ...view.patientDate, gregorian: view.patientDate.gregorian || patient?.date }} /></div></div>
                    </section>

                    <section className="flow-print-block mt-5">
                        <div className="grid grid-cols-6 gap-2 pulse-vitals-grid">
                            {VitalItems({ vitals }).map((item) => (
                                <div key={item.label} className="border-b-2 border-[#9fc8ce] pb-2">
                                    <div className="text-[9px] font-black text-[#0b5d6b]">{item.label}</div>
                                    <div className="mt-0.5 min-h-[1em] break-words text-[10px] font-bold [overflow-wrap:anywhere]">{item.value}</div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {(clinicalFindings.length > 0 || diagnoses.length > 0) && (
                        <section className="flow-print-block mt-6 grid grid-cols-[1.15fr_0.85fr] gap-6 pulse-clinical-grid">
                            {clinicalFindings.length > 0 && (
                                <div>
                                    <h2 className="flow-print-heading flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-[#0b5d6b]"><span className="h-3 w-3 bg-[#ef8354]" /><span>{view.t('prescription.clinicalFindings')}</span></h2>
                                    <div className="mt-2 border-s border-[#9fc8ce] ps-4 text-[11px] leading-relaxed">
                                        {clinicalFindings.map((item, index) => <div key={index} className="mb-1.5 break-words [overflow-wrap:anywhere]">{item}</div>)}
                                    </div>
                                </div>
                            )}
                            {diagnoses.length > 0 && (
                                <div>
                                    <h2 className="flow-print-heading flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.16em] text-[#0b5d6b]"><span className="h-3 w-3 border-[3px] border-[#ef8354]" /><span>{view.t('prescription.diagnosisAssessment')}</span></h2>
                                    <div className="mt-2 border-y border-[#9fc8ce] py-2 text-[11px] font-bold leading-relaxed">
                                        {diagnoses.map((item, index) => <div key={index} className="mb-1 break-words last:mb-0 [overflow-wrap:anywhere]">{String(index + 1).padStart(2, '0')} / {item}</div>)}
                                    </div>
                                </div>
                            )}
                        </section>
                    )}

                    <section className="mt-7">
                        <div className="mb-2 flex items-center gap-3">
                            <h2 className="flow-print-heading text-[11px] font-black uppercase tracking-[0.2em] text-[#0b5d6b]">{view.t('prescription.rx')}</h2>
                            <div className="h-[3px] w-10 bg-[#ef8354]" />
                            <div className="h-px flex-1 bg-[#9fc8ce]" />
                        </div>
                        <div className="relative">
                            <div aria-hidden="true" className="absolute inset-block-3 inset-inline-start-[13px] w-px bg-[#9fc8ce]" />
                            {medicineRows.map((medicine, index) => (
                                <div key={medicine.id || index} className="flow-print-medicine pulse-medicine-row relative grid grid-cols-[28px_minmax(0,1fr)] gap-4 py-3">
                                    <div className="relative z-10 flex h-7 w-7 items-center justify-center border-2 border-[#0b5d6b] bg-white text-[9px] font-black text-[#0b5d6b]">{index + 1}</div>
                                    <div className="min-w-0 border-b border-[#d7e8ea] pb-3" dir="ltr">
                                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                                                    <span className="bg-[#0b5d6b] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">{medicine.type || 'Tab'}</span>
                                                    <span className="break-words text-[14px] font-black leading-snug [overflow-wrap:anywhere]">{medicine.name}</span>
                                                </div>
                                                <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-4 text-[10px] leading-relaxed pulse-medicine-meta">
                                                    <span className="whitespace-nowrap font-mono font-black text-[#0b5d6b]">{medicine.frequency}</span>
                                                    <span dir="auto" className="break-words text-[#4e6870] [overflow-wrap:anywhere]">{view.getInstructionLabel(medicine.instructions)}</span>
                                                </div>
                                            </div>
                                            <div className="border-s border-[#9fc8ce] ps-3 text-end font-mono text-[11px] font-black">N-{medicine.quantity}</div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {medicineRows.length === 0 && <div className="py-8 text-center text-sm italic text-[#688188]">{view.t('prescription.noMedicines')}</div>}
                        </div>
                    </section>

                    {String(notes || '').trim() && (
                        <section className="flow-print-block mt-6 bg-[linear-gradient(90deg,#edf7f8_0,#ffffff_100%)] px-4 py-3">
                            <h2 className="flow-print-heading text-[10px] font-black uppercase tracking-[0.16em] text-[#0b5d6b]">{view.t('prescription.adviceNotes')}</h2>
                            <div dir="auto" className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-relaxed [overflow-wrap:anywhere]">{notes}</div>
                        </section>
                    )}

                    <div className="flow-print-signature mt-9 flex justify-end">
                        <div className="w-44 border-t-2 border-[#0b5d6b] pt-1 text-center text-[9px] font-black uppercase tracking-wider text-[#55747b]">{view.t('prescription.signature')}</div>
                    </div>

                    <footer className="flow-print-footer mt-6 border-t border-[#9fc8ce] pt-2 text-[10px]">
                        <PulseLine className="h-5 w-full text-[#ef8354]" />
                        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_150px] items-start gap-4 pulse-footer-grid">
                            <div>
                                <ContactItems user={user} textClass="text-[10px] text-[#4e6870]" iconClass="text-[#0b5d6b]" />
                                {user?.footerMessage && <div dir="auto" className="mt-2 break-words font-semibold [overflow-wrap:anywhere]">{user.footerMessage}</div>}
                            </div>
                            <div className="flex justify-end"><SponsorLogo user={user} /></div>
                        </div>
                        <div className="mt-3 flex flex-wrap justify-between gap-2 text-[9px] text-[#688188]"><span>{view.t('prescription.validityNote')}</span><span>{formatDateTime12Hour(new Date())}</span></div>
                        <PrintBrandFooter className="mt-1 text-[#688188]" />
                    </footer>
                </div>
            </article>
        </div>
    );
};

export default PulsePrintTemplate;
