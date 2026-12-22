import React, { useState } from 'react';
import { CalendarDays, Eye, FilePlus2, Files, UserRound } from 'lucide-react';
import { formatPatientNumber } from '../utils/patientIdentity';

const INITIAL_LIMIT = 150;

const PatientsDirectory = ({ rows, t, locale, onViewHistory, onNewPrescription }) => {
    const [limit, setLimit] = useState(INITIAL_LIMIT);
    const visibleRows = rows.slice(0, limit);
    const formatDate = (value) => value
        ? new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value))
        : t('appShell.patients.never');

    return (
        <>
            <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
                {visibleRows.map((row) => {
                    const gender = row.gender
                        ? t(`prescription.${String(row.gender).toLowerCase()}`, { defaultValue: row.gender })
                        : '—';
                    return (
                        <article key={row.identity} className="doctorya-card doctorya-card-interactive flex min-h-[230px] min-w-0 flex-col p-4 transition hover:shadow-md">
                            <header className="flex min-w-0 items-start gap-3">
                                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300"><UserRound size={21} aria-hidden="true" /></span>
                                <div className="min-w-0 flex-1">
                                    <h2 className="truncate text-base font-bold text-slate-900 dark:text-white" title={row.name}>{row.name}</h2>
                                    <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-[#CAF0F8] px-2 py-1 text-xs font-bold text-[#0077B6] dark:bg-[#00B4D8]/10 dark:text-[#00B4D8]">{t('appShell.patients.patientId')}: <b className="font-mono" dir="ltr">{formatPatientNumber(row.patientNumber)}</b></span>
                                </div>
                            </header>

                            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                                <div className="min-w-0"><dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('appShell.patients.age')}</dt><dd className="mt-0.5 truncate font-medium text-slate-800 dark:text-slate-100">{row.age || '—'}</dd></div>
                                <div className="min-w-0"><dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('appShell.patients.gender')}</dt><dd className="mt-0.5 truncate font-medium text-slate-800 dark:text-slate-100">{gender}</dd></div>
                                <div className="col-span-2 flex min-w-0 items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-white/5"><CalendarDays size={16} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('appShell.patients.lastVisit')}</dt><dd className="truncate font-medium text-slate-800 dark:text-slate-100" dir="auto">{formatDate(row.lastVisit)}</dd></div></div>
                                <div className="col-span-2 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><Files size={16} className="shrink-0 text-slate-400" aria-hidden="true" /><dt>{t('appShell.patients.prescriptionCount')}</dt><dd className="font-bold text-slate-900 dark:text-white" dir="ltr">{row.prescriptionCount}</dd></div>
                            </dl>

                            <footer className="mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                                <button type="button" onClick={() => onViewHistory(row)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10" aria-label={`${t('appShell.patients.viewHistory')}: ${row.name}`}><Eye size={16} aria-hidden="true" />{t('appShell.patients.viewHistory')}</button>
                                {!row.isLegacyOnly && <button type="button" onClick={() => onNewPrescription(row.patientId)} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#00B4D8] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#0077B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900" aria-label={`${t('appShell.patients.newPrescription')}: ${row.name}`}><FilePlus2 size={16} aria-hidden="true" />{t('appShell.patients.newPrescription')}</button>}
                            </footer>
                        </article>
                    );
                })}
            </div>
            {rows.length > limit && <div className="mt-5 text-center"><button type="button" onClick={() => setLimit((value) => value + INITIAL_LIMIT)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10">{t('appShell.patients.showMore')}</button></div>}
        </>
    );
};

export default PatientsDirectory;
