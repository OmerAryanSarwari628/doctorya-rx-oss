import React from 'react';
import { ArchiveRestore } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import BackupRestorePanel from '../components/BackupRestorePanel';

const BackupPage = () => {
    const { t } = useTranslation();

    return (
        <section className="mx-auto max-w-6xl">
            <div className="mb-7">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
                    <ArchiveRestore size={28} aria-hidden="true" />
                </div>
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">{t('appShell.backup.title')}</h1>
                <p className="mt-2 text-slate-600 dark:text-slate-300">{t('appShell.dashboard.localDataReminder')}</p>
            </div>
            <BackupRestorePanel />
        </section>
    );
};

export default BackupPage;
