import React, { useEffect, useState } from 'react';
import { Eye, FilePlus2 } from 'lucide-react';
import { formatPatientNumber } from '../utils/patientIdentity';

const PAGE_SIZE = 100;

const PatientsList = ({ rows, t, locale, onViewHistory, onNewPrescription }) => {
    const [limit, setLimit] = useState(PAGE_SIZE);
    useEffect(() => setLimit(PAGE_SIZE), [rows]);
    const visibleRows = rows.slice(0, limit);
    const formatDate = (value) => value
        ? new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value))
        : t('appShell.patients.never');

    return (
        <div className="doctorya-card overflow-hidden">
            <div className="hidden grid-cols-[minmax(11rem,2fr)_minmax(8rem,1fr)_minmax(8rem,1fr)_minmax(7rem,0.7fr)_minmax(13rem,1.2fr)] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 md:grid" role="row">
                <span>{t('appShell.patients.name')}</span><span>{t('appShell.patients.patientId')}</span><span>{t('appShell.patients.lastVisit')}</span><span>{t('appShell.patients.prescriptionCount')}</span><span>{t('appShell.patients.actions')}</span>
            </div>
            <div role="rowgroup">
                {visibleRows.map((row) => (
                    <article key={row.identity} className="grid min-w-0 gap-2 border-b border-slate-100 px-4 py-3 last:border-b-0 dark:border-white/10 md:grid-cols-[minmax(11rem,2fr)_minmax(8rem,1fr)_minmax(8rem,1fr)_minmax(7rem,0.7fr)_minmax(13rem,1.2fr)] md:items-center md:gap-3" role="row">
                        <div className="min-w-0"><h2 className="truncate font-bold text-slate-900 dark:text-white" title={row.name}>{row.name}</h2><p className="mt-0.5 text-xs text-slate-500 md:hidden">{row.age || '—'} · {row.gender ? t(`prescription.${String(row.gender).toLowerCase()}`, { defaultValue: row.gender }) : '—'}</p></div>
                        <div className="flex items-center gap-2 text-sm"><span className="text-slate-500 md:hidden">{t('appShell.patients.patientId')}:</span><b className="font-mono text-[#0077B6] dark:text-[#00B4D8]" dir="ltr">{formatPatientNumber(row.patientNumber)}</b></div>
                        <div className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><span className="text-slate-500 md:hidden">{t('appShell.patients.lastVisit')}:</span><span dir="auto">{formatDate(row.lastVisit)}</span></div>
                        <div className="flex items-center gap-2 text-sm"><span className="text-slate-500 md:hidden">{t('appShell.patients.prescriptionCount')}:</span><b dir="ltr">{row.prescriptionCount}</b></div>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => onViewHistory(row)} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"><Eye size={15} />{t('appShell.patients.viewHistory')}</button>
                            {!row.isLegacyOnly && <button type="button" onClick={() => onNewPrescription(row.patientId)} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-[#00B4D8] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#0077B6]"><FilePlus2 size={15} />{t('appShell.patients.newPrescription')}</button>}
                        </div>
                    </article>
                ))}
            </div>
            {rows.length > limit && <div className="border-t border-slate-100 p-4 text-center dark:border-white/10"><button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10">{t('appShell.patients.loadMore')}</button></div>}
        </div>
    );
};

export default PatientsList;
