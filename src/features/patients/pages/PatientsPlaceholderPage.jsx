import React from 'react';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const PatientsPlaceholderPage = () => {
    const { t } = useTranslation();

    return (
        <section className="mx-auto max-w-4xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-white/10 dark:bg-white/5">
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300">
                <Users size={28} aria-hidden="true" />
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">{t('appShell.patients.title')}</h1>
            <p className="mt-3 text-slate-600 dark:text-slate-300">{t('appShell.patients.placeholder')}</p>
        </section>
    );
};

export default PatientsPlaceholderPage;
