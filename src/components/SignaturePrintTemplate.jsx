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
    StethoscopeWatermark,
    usePrintTemplateViewModel,
    VitalItems
} from './print/PrintTemplateFoundation';

const SignaturePrintTemplate = ({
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
            <article className="flow-print-sheet signature-print-sheet relative bg-white text-[#172a36]">
                <StethoscopeWatermark className="absolute end-6 top-[33%] z-0 h-[280px] w-[220px] text-[#0f766e] opacity-[0.045]" />

                <header className="flow-print-block relative z-10 border-b border-[#b79b61] pb-5">
                    <div className="signature-header-grid grid grid-cols-[minmax(0,1fr)_104px] items-start gap-8">
                        <div className="min-w-0 border-s-[5px] border-[#123f4b] ps-5">
                            {(view.identity.doctor.en || view.identity.doctor.local) && (
                                <div className="text-[#123f4b]">
                                    {view.identity.doctor.en && <div className="break-words font-serif font-bold leading-tight [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('doctorEn') }}>{view.identity.doctor.en}</div>}
                                    {view.identity.doctor.local && <div dir="rtl" className="mt-1 break-words font-serif font-bold leading-tight [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('doctorLocal') }}>{view.identity.doctor.local}</div>}
                                </div>
                            )}
                            {(view.identity.specialty.en || view.identity.specialty.local) && (
                                <div className="mt-2 text-[#5d6c70]">
                                    {view.identity.specialty.en && <div className="font-semibold uppercase tracking-[0.12em]" style={{ fontSize: view.getHeaderFontSize('specialtyEn') }}>{view.identity.specialty.en}</div>}
                                    {view.identity.specialty.local && <div dir="rtl" className="mt-1 font-semibold" style={{ fontSize: view.getHeaderFontSize('specialtyLocal') }}>{view.identity.specialty.local}</div>}
                                </div>
                            )}
                            {(view.identity.info.en || view.identity.info.local) && (
                                <div className="mt-3 max-w-[95%] break-words leading-relaxed text-[#68777b] [overflow-wrap:anywhere]">
                                    {view.identity.info.en && <div style={{ fontSize: view.getHeaderFontSize('infoEn') }}>{view.identity.info.en}</div>}
                                    {view.identity.info.local && <div dir="rtl" style={{ fontSize: view.getHeaderFontSize('infoLocal') }}>{view.identity.info.local}</div>}
                                </div>
                            )}
                        </div>
                        <div className="text-center">
                            <div className="mx-auto flex h-20 w-20 items-center justify-center border border-[#b79b61] p-2">
                                <ClinicLogo user={user} />
                            </div>
                            {(view.identity.clinic.en || view.identity.clinic.local) && (
                                <div className="mt-3 leading-tight text-[#123f4b]">
                                    {view.identity.clinic.en && <div className="break-words font-serif font-bold [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('clinicEn') }}>{view.identity.clinic.en}</div>}
                                    {view.identity.clinic.local && <div dir="rtl" className="mt-1 break-words font-serif font-bold [overflow-wrap:anywhere]" style={{ fontSize: view.getHeaderFontSize('clinicLocal') }}>{view.identity.clinic.local}</div>}
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                <section dir={view.isRtl ? 'rtl' : 'ltr'} className="flow-print-block signature-patient-grid mt-5 grid grid-cols-[34px_minmax(0,1.7fr)_0.55fr_0.7fr_1fr] border-y border-[#d8c9a9]">
                    <div className="flex items-center justify-center bg-[#123f4b] py-3 text-[10px] font-black uppercase tracking-[0.16em] text-white [writing-mode:vertical-rl]">Rx</div>
                    <div className="min-w-0 px-4 py-3">
                        <div className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#8b713c]">{view.t('prescription.patientName')}</div>
                        <div className="mt-1 break-words font-serif text-[16px] font-bold [overflow-wrap:anywhere]">{patient?.name}</div>
                        <div className="mt-1 text-[10px] text-[#68777b]">{view.t('appShell.patients.patientId')}: <span dir="ltr" className="font-mono font-bold text-[#172a36]">{patientNumberDisplay}</span></div>
                    </div>
                    <div className="border-s border-[#e5dcc8] px-3 py-3"><div className="text-[9px] font-bold text-[#8b713c]">{view.t('prescription.age')}</div><div className="mt-1 font-semibold">{patient?.age}</div></div>
                    <div className="border-s border-[#e5dcc8] px-3 py-3"><div className="text-[9px] font-bold text-[#8b713c]">{view.t('prescription.gender')}</div><div className="mt-1 font-semibold">{view.getLocalizedGender(patient?.gender)}</div></div>
                    <div className="border-s border-[#e5dcc8] px-3 py-3"><div className="text-[9px] font-bold text-[#8b713c]">{view.t('prescription.date')}</div><div className="mt-1 text-[10px] font-semibold"><PatientDate patientDate={{ ...view.patientDate, gregorian: view.patientDate.gregorian || patient?.date }} /></div></div>
                </section>

                <section className="flow-print-block mt-5 grid grid-cols-[1fr_2.2fr] gap-7 signature-clinical-grid">
                    <div>
                        <h2 className="flow-print-heading font-serif text-sm font-bold text-[#123f4b]">{view.t('prescription.vitals')}</h2>
                        <div className="mt-2 border-y border-[#d8c9a9]">
                            {VitalItems({ vitals }).map((item) => (
                                <div key={item.label} className="grid grid-cols-[42px_minmax(0,1fr)] border-b border-[#eee8db] py-1.5 last:border-0">
                                    <span className="text-[9px] font-bold text-[#8b713c]">{item.label}</span>
                                    <span className="break-words text-[10px] font-semibold [overflow-wrap:anywhere]">{item.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-4">
                        {clinicalFindings.length > 0 && (
                            <div>
                                <h2 className="flow-print-heading flex items-center gap-3 font-serif text-sm font-bold text-[#123f4b]"><span>{view.t('prescription.clinicalFindings')}</span><span className="h-px flex-1 bg-[#d8c9a9]" /></h2>
                                <div className="mt-2 columns-2 gap-6 text-[11px] leading-relaxed signature-clinical-copy">
                                    {clinicalFindings.map((item, index) => <div key={index} className="mb-1.5 break-inside-avoid break-words [overflow-wrap:anywhere]">— {item}</div>)}
                                </div>
                            </div>
                        )}
                        {diagnoses.length > 0 && (
                            <div>
                                <h2 className="flow-print-heading flex items-center gap-3 font-serif text-sm font-bold text-[#123f4b]"><span>{view.t('prescription.diagnosisAssessment')}</span><span className="h-px flex-1 bg-[#d8c9a9]" /></h2>
                                <div className="mt-2 space-y-1 text-[11px] font-semibold leading-relaxed">
                                    {diagnoses.map((item, index) => <div key={index} className="break-words [overflow-wrap:anywhere]">◆ {item}</div>)}
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                <section className="relative z-10 mt-7">
                    <div className="mb-1 grid grid-cols-[46px_minmax(0,1fr)_80px] items-end border-b border-[#b79b61] pb-2 signature-rx-heading">
                        <span className="font-serif text-4xl font-bold italic leading-none text-[#123f4b]">Rx</span>
                        <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#8b713c]">{view.t('prescription.medicineName')}</span>
                        <span className="text-end text-[9px] font-bold uppercase tracking-wider text-[#8b713c]">{view.t('prescription.qty')}</span>
                    </div>
                    {medicineRows.map((medicine, index) => (
                        <div key={medicine.id || index} className="flow-print-medicine signature-medicine-row grid grid-cols-[34px_minmax(0,1fr)_80px] border-b border-[#e5dcc8] py-3">
                            <div className="font-serif text-lg font-bold text-[#8b713c]">{String(index + 1).padStart(2, '0')}</div>
                            <div className="min-w-0 pe-4" dir="ltr">
                                <div className="flex flex-wrap items-baseline gap-2">
                                    <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#0f766e]">{medicine.type || 'Tab'}</span>
                                    <span className="break-words font-serif text-[14px] font-bold [overflow-wrap:anywhere]">{medicine.name}</span>
                                </div>
                                <div className="mt-1.5 flex flex-wrap items-start gap-x-5 gap-y-1 text-[10px] leading-relaxed text-[#55666a]">
                                    <span className="whitespace-nowrap font-mono font-bold text-[#172a36]">{medicine.frequency}</span>
                                    <span dir="auto" className="min-w-[45%] flex-1 break-words [overflow-wrap:anywhere]">{view.getInstructionLabel(medicine.instructions)}</span>
                                </div>
                            </div>
                            <div className="text-end font-mono text-[11px] font-bold">N-{medicine.quantity}</div>
                        </div>
                    ))}
                    {medicineRows.length === 0 && <div className="py-8 text-center text-sm italic text-[#8b8f8d]">{view.t('prescription.noMedicines')}</div>}
                </section>

                {String(notes || '').trim() && (
                    <section className="flow-print-block relative z-10 mt-6 border-y border-[#d8c9a9] py-4">
                        <h2 className="flow-print-heading font-serif text-sm font-bold text-[#123f4b]">{view.t('prescription.adviceNotes')}</h2>
                        <div dir="auto" className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-[1.75] [overflow-wrap:anywhere]">{notes}</div>
                    </section>
                )}

                <div className="flow-print-signature mt-10 flex justify-end">
                    <div className="w-48 border-t border-[#8b713c] pt-1 text-center font-serif text-[10px] font-bold text-[#68777b]">{view.t('prescription.signature')}</div>
                </div>

                <footer className="flow-print-footer relative z-10 mt-6 border-t-[3px] border-[#123f4b] pt-3 text-[10px]">
                    <div className="grid grid-cols-[minmax(0,1fr)_160px] items-start gap-5 signature-footer-grid">
                        <div>
                            <ContactItems user={user} textClass="text-[10px] text-[#44575c]" iconClass="text-[#0f766e]" />
                            {user?.footerMessage && <div dir="auto" className="mt-2 break-words font-serif font-semibold [overflow-wrap:anywhere]">{user.footerMessage}</div>}
                        </div>
                        <div className="flex justify-end"><SponsorLogo user={user} /></div>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-[#e5dcc8] pt-2 text-[9px] text-[#68777b]">
                        <span>{view.t('prescription.validityNote')}</span>
                        <span>{formatDateTime12Hour(new Date())}</span>
                    </div>
                    <PrintBrandFooter className="mt-1 text-[#68777b]" />
                </footer>
            </article>
        </div>
    );
};

export default SignaturePrintTemplate;
