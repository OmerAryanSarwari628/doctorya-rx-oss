import React from 'react';
import { ArchiveRestore, FileClock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getDashboardLocale } from '../utils/dashboardUtils';

const cardClass = 'doctorya-card p-4';

export const DraftStatusCard = ({ hasDraft, loading, error }) => {
    const { t } = useTranslation();
    const draftIconClass = !loading && !error && hasDraft
        ? 'bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300'
        : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300';
    return (
        <article className={cardClass}>
            <div className="flex items-start gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${draftIconClass}`}>
                    <FileClock size={19} aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                    <h2 className="font-bold text-slate-900 dark:text-white">{t('appShell.dashboard.draftStatus')}</h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {loading ? t('appShell.dashboard.loading') : error ? t('appShell.dashboard.loadError') : hasDraft ? t('appShell.dashboard.unsavedDraftAvailable') : t('appShell.dashboard.noActiveDraft')}
                    </p>
                    {!loading && !error && hasDraft && (
                        <Link to="/app" className="mt-3 inline-flex min-h-9 items-center rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">
                            {t('appShell.dashboard.continuePrescription')}
                        </Link>
                    )}
                </div>
            </div>
        </article>
    );
};

export const LicenseStatusCard = ({ license, loading, error }) => {
    const { t, i18n } = useTranslation();
    const locale = getDashboardLocale(i18n.language);
    const state = error ? 'unavailable' : license?.state || 'unavailable';
    const statusClass = state === 'active'
        ? 'text-emerald-600 dark:text-emerald-300'
        : state === 'warning'
            ? 'text-amber-600 dark:text-amber-300'
            : state === 'expired' || error
                ? 'text-red-600 dark:text-red-300'
                : 'text-slate-600 dark:text-slate-300';
    const iconClass = state === 'active'
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300'
        : state === 'warning'
            ? 'bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300'
            : state === 'expired'
                ? 'bg-red-100 text-red-700 dark:bg-red-400/10 dark:text-red-300'
                : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300';
    const expiryDate = license?.expiryDate ? new Date(license.expiryDate) : null;
    const expiryText = expiryDate && !Number.isNaN(expiryDate.getTime())
        ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(expiryDate)
        : null;

    return (
        <article className={cardClass}>
            <div className="flex items-start gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
                    <ShieldCheck size={19} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                    <h2 className="font-bold text-slate-900 dark:text-white">{t('appShell.dashboard.licenseStatus')}</h2>
                    <p className={`mt-1 text-sm font-semibold ${loading ? 'text-slate-500 dark:text-slate-400' : statusClass}`}>
                        {loading ? t('appShell.dashboard.loading') : t(`appShell.dashboard.licenseStates.${state}`)}
                    </p>
                    {!loading && expiryText && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {t('appShell.dashboard.expiresOn', { date: expiryText })}
                            {Number.isFinite(license.daysLeft) ? ` · ${t('appShell.dashboard.daysRemaining', { count: license.daysLeft })}` : ''}
                        </p>
                    )}
                </div>
            </div>
        </article>
    );
};

export const BackupShortcutCard = () => {
    const { t } = useTranslation();
    return (
        <article className={cardClass}>
            <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CAF0F8] text-[#0077B6] dark:bg-[#00B4D8]/10 dark:text-[#00B4D8]">
                    <ArchiveRestore size={19} aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                    <h2 className="font-bold text-slate-900 dark:text-white">{t('appShell.dashboard.backupTitle')}</h2>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('appShell.dashboard.localDataReminder')}</p>
                    <Link to="/app/backup" className="mt-3 inline-flex min-h-9 items-center rounded-lg border border-[#CAF0F8] px-3 py-1.5 text-sm font-semibold text-[#0077B6] transition-colors hover:bg-[#00B4D8]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] dark:border-[#00B4D8]/20 dark:text-[#00B4D8]">
                        {t('appShell.dashboard.openBackup')}
                    </Link>
                </div>
            </div>
        </article>
    );
};
