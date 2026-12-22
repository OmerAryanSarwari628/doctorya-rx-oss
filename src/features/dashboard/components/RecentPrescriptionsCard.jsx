import React from 'react';
import { FileText, Pencil, Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDateTime12Hour } from '../../../utils/localDate';
import { getDashboardLocale } from '../utils/dashboardUtils';

const RecentPrescriptionsCard = ({ prescriptions, loading, error }) => {
    const { t, i18n } = useTranslation();
    const locale = getDashboardLocale(i18n.language);

    return (
        <section className="doctorya-card-lg" aria-labelledby="recent-prescriptions-title">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
                <div>
                    <h2 id="recent-prescriptions-title" className="text-lg font-bold text-slate-900 dark:text-white">
                        {t('appShell.dashboard.recentPrescriptions')}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('appShell.dashboard.recentPrescriptionsSubtitle')}</p>
                </div>
                <FileText size={22} className="text-[#0077B6] dark:text-[#00B4D8]" aria-hidden="true" />
            </div>

            {loading ? (
                <div className="space-y-3 p-5">
                    {[1, 2, 3].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}
                </div>
            ) : error ? (
                <div className="p-8 text-center text-sm text-red-500">{t('appShell.dashboard.loadError')}</div>
            ) : prescriptions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">{t('appShell.dashboard.noRecentPrescriptions')}</div>
            ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/5">
                    {prescriptions.map((prescription) => (
                        <article key={prescription.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
                            <div className="min-w-0">
                                <h3 className="truncate font-semibold text-slate-900 dark:text-white">
                                    {prescription.patientName || t('appShell.dashboard.unknownPatient')}
                                </h3>
                                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                                    <span>{formatDateTime12Hour(prescription.createdAt, locale, { dateOptions: { dateStyle: 'medium' } })}</span>
                                    <span>{t('appShell.dashboard.medicineCount', { count: prescription.medicineCount })}</span>
                                </div>
                            </div>
                            <Link
                                to={`/app?edit=${encodeURIComponent(prescription.id)}`}
                                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#00B4D8] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0077B6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8]"
                            >
                                <Pencil size={16} aria-hidden="true" />
                                {t('appShell.dashboard.viewEdit')}
                            </Link>
                            <Link
                                to={`/app?edit=${encodeURIComponent(prescription.id)}&print=true`}
                                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/5"
                            >
                                <Printer size={16} aria-hidden="true" />
                                {t('appShell.dashboard.print')}
                            </Link>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
};

export default RecentPrescriptionsCard;
