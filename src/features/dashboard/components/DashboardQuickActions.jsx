import React from 'react';
import { ArchiveRestore, ClipboardPlus, History, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const actions = [
    { to: '/app', key: 'newPrescription', icon: ClipboardPlus, primary: true },
    { to: '/app/patients', key: 'patients', icon: Users },
    { to: '/app/history', key: 'history', icon: History },
    { to: '/app/backup', key: 'backupRestore', icon: ArchiveRestore }
];

const DashboardQuickActions = () => {
    const { t } = useTranslation();

    return (
        <section aria-labelledby="dashboard-quick-actions-title">
            <h2 id="dashboard-quick-actions-title" className="mb-4 text-lg font-bold text-slate-900 dark:text-white">
                {t('appShell.dashboard.quickActions')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {actions.map(({ to, key, icon: Icon, primary }) => (
                    <Link
                        key={key}
                        to={to}
                        className={`flex items-center gap-3 rounded-2xl border p-4 font-semibold shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${primary ? 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-white/10 dark:bg-slate-900/70 dark:text-slate-100'}`}
                    >
                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${primary ? 'bg-white/15' : 'bg-blue-100 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300'}`}>
                            <Icon size={21} aria-hidden="true" />
                        </span>
                        <span>{t(`appShell.dashboard.actions.${key}`)}</span>
                    </Link>
                ))}
            </div>
        </section>
    );
};

export default DashboardQuickActions;
