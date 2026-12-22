import React from 'react';
import { CalendarDays, Clock3, Edit3, Pill, Printer, Trash2, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatTime12Hour } from '../../../utils/localDate';

const ActionButton = ({ label, className, children, ...props }) => (
    <button type="button" aria-label={label} title={label} className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${className}`} {...props}>{children}</button>
);

const PrescriptionHistoryCard = ({ prescription, patientName, patientNumber, t, locale, isRtl, timeAnomaly, onPatientClick, onPrint, onDelete }) => {
    const createdAt = new Date(prescription.createdAt);
    const validDate = !Number.isNaN(createdAt.getTime());
    const firstMedicine = prescription.medicines?.[0]?.name || t('history.none');
    const additionalMedicines = Math.max(0, (prescription.medicines?.length || 0) - 1);
    const genderKey = String(prescription.patient?.gender || '').toLowerCase();
    const gender = genderKey ? t(`prescription.${genderKey}`, { defaultValue: prescription.patient?.gender }) : '—';

    return (
        <article className="doctorya-card doctorya-card-interactive group flex min-h-[230px] min-w-0 flex-col p-4 transition hover:shadow-md" dir={isRtl ? 'rtl' : 'ltr'}>
            <header className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <button type="button" onClick={(event) => onPatientClick(event, prescription)} className="block max-w-full truncate text-start text-base font-bold text-slate-900 underline-offset-4 hover:text-blue-600 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-white dark:hover:text-blue-400" title={patientName || t('history.unknownPatient')}>{patientName || t('history.unknownPatient')}</button>
                    <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#CAF0F8] px-2 py-1 text-xs font-bold text-[#0077B6] dark:bg-[#00B4D8]/10 dark:text-[#00B4D8]">{t('appShell.patients.patientId')}: <b className="font-mono" dir="ltr">{patientNumber}</b></span>
                </div>
                {prescription.updatedAt && prescription.updatedAt !== prescription.createdAt && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">{t('history.updated')}</span>}
            </header>

            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm text-slate-600 dark:text-slate-300">
                <div className="flex min-w-0 items-center gap-2"><UserRound size={15} className="shrink-0 text-slate-400" aria-hidden="true" /><dt className="sr-only">{t('history.patientMetadata')}</dt><dd className="truncate">{t('history.ageShort', { age: prescription.patient?.age || '—' })} · {gender}</dd></div>
                <div className="flex min-w-0 items-center gap-2"><CalendarDays size={15} className="shrink-0 text-slate-400" aria-hidden="true" /><dt className="sr-only">{t('history.visitDate')}</dt><dd className="truncate" dir="auto">{validDate ? new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(createdAt) : '—'}</dd></div>
                <div className="col-span-2 flex min-w-0 items-center gap-2"><Clock3 size={15} className="shrink-0 text-slate-400" aria-hidden="true" /><dt className="sr-only">{t('history.visitTime')}</dt><dd dir="ltr">{formatTime12Hour(createdAt, locale)}</dd></div>
            </dl>

            <div className="mt-3 min-w-0 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/5">
                <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400"><Pill size={14} aria-hidden="true" />{t('history.medicinePreview')}</div>
                <p className="line-clamp-2 break-words text-sm font-medium text-slate-800 dark:text-slate-100" dir="auto">{firstMedicine}{additionalMedicines > 0 && <span className="ms-1 text-blue-600 dark:text-blue-400">{t('history.moreMedicines', { count: additionalMedicines })}</span>}</p>
            </div>

            <footer className={`mt-auto flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10 ${isRtl ? 'justify-start' : 'justify-end'}`}>
                <ActionButton label={t('history.printAction')} onClick={(event) => onPrint(event, prescription.id)} disabled={timeAnomaly} className={timeAnomaly ? 'cursor-not-allowed border-slate-200 text-slate-300 dark:border-white/10 dark:text-slate-600' : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10'}><Printer size={17} aria-hidden="true" /></ActionButton>
                <Link to={`/app?edit=${prescription.id}`} aria-label={t('history.editAction')} title={t('history.editAction')} className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"><Edit3 size={17} aria-hidden="true" /></Link>
                <ActionButton label={t('history.deleteAction')} onClick={(event) => onDelete(event, prescription.id)} className="border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30"><Trash2 size={17} aria-hidden="true" /></ActionButton>
            </footer>
        </article>
    );
};

export default PrescriptionHistoryCard;
