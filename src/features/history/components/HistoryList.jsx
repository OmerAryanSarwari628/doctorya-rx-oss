import React, { useEffect, useState } from 'react';
import { Edit3, Printer, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateTime12Hour } from '../../../utils/localDate';

const PAGE_SIZE = 100;

const HistoryList = ({ prescriptions, getPatientName, getPatientNumber, t, locale, timeAnomaly, onPatientClick, onPrint, onDelete }) => {
    const [limit, setLimit] = useState(PAGE_SIZE);
    useEffect(() => setLimit(PAGE_SIZE), [prescriptions]);

    return (
        <div className="doctorya-card overflow-hidden">
            <div className="hidden grid-cols-[minmax(9rem,1.1fr)_minmax(11rem,1.5fr)_minmax(8rem,0.8fr)_minmax(12rem,1.5fr)_minmax(10rem,0.8fr)] gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 md:grid">
                <span>{t('history.visitDate')}</span><span>{t('prescription.patientName')}</span><span>{t('appShell.patients.patientId')}</span><span>{t('history.medicinePreview')}</span><span>{t('appShell.patients.actions')}</span>
            </div>
            {prescriptions.slice(0, limit).map((prescription) => {
                const date = new Date(prescription.createdAt);
                const valid = !Number.isNaN(date.getTime());
                const medicines = Array.isArray(prescription.medicines) ? prescription.medicines : [];
                return <article key={prescription.id} className="grid min-w-0 gap-2 border-b border-slate-100 px-4 py-3 last:border-b-0 dark:border-white/10 md:grid-cols-[minmax(9rem,1.1fr)_minmax(11rem,1.5fr)_minmax(8rem,0.8fr)_minmax(12rem,1.5fr)_minmax(10rem,0.8fr)] md:items-center md:gap-3">
                    <div className="text-sm text-slate-700 dark:text-slate-200" dir="auto">{valid ? formatDateTime12Hour(date, locale, { dateOptions: { year: 'numeric', month: 'short', day: 'numeric' } }) : '—'}</div>
                    <button type="button" onClick={(event) => onPatientClick(event, prescription)} className="min-w-0 truncate text-start font-bold text-slate-900 hover:text-blue-600 hover:underline dark:text-white dark:hover:text-blue-400" title={getPatientName(prescription) || t('history.unknownPatient')}>{getPatientName(prescription) || t('history.unknownPatient')}</button>
                    <div className="flex gap-2 text-sm"><span className="text-slate-500 md:hidden">{t('appShell.patients.patientId')}:</span><b className="font-mono text-[#0077B6] dark:text-[#00B4D8]" dir="ltr">{getPatientNumber(prescription)}</b></div>
                    <div className="min-w-0 truncate text-sm text-slate-700 dark:text-slate-200" title={medicines.map((item) => item?.name).filter(Boolean).join(', ')}>{medicines[0]?.name || t('history.none')}{medicines.length > 1 ? ` ${t('history.moreMedicines', { count: medicines.length - 1 })}` : ''}</div>
                    <div className="flex gap-2">
                        <button type="button" aria-label={t('history.printAction')} title={t('history.printAction')} onClick={(event) => onPrint(event, prescription.id)} disabled={timeAnomaly} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:text-slate-200"><Printer size={16} /></button>
                        <Link to={`/app?edit=${prescription.id}`} aria-label={t('history.editAction')} title={t('history.editAction')} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 dark:border-white/15 dark:text-slate-200"><Edit3 size={16} /></Link>
                        <button type="button" aria-label={t('history.deleteAction')} title={t('history.deleteAction')} onClick={(event) => onDelete(event, prescription.id)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 dark:border-red-900 dark:text-red-300"><Trash2 size={16} /></button>
                    </div>
                </article>;
            })}
            {prescriptions.length > limit && <div className="border-t border-slate-100 p-4 text-center dark:border-white/10"><button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)} className="rounded-xl border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-100 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10">{t('history.loadMore')}</button></div>}
        </div>
    );
};

export default HistoryList;
