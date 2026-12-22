import React from 'react';
import { CalendarDays, FileText, RefreshCw, Stethoscope, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../context/AuthContext';
import useDashboardData from '../hooks/useDashboardData';
import DashboardStatCard from '../components/DashboardStatCard';
import PrescriptionTrendChart from '../components/PrescriptionTrendChart';
import RecentPrescriptionsCard from '../components/RecentPrescriptionsCard';
import {
    BackupShortcutCard,
    DraftStatusCard,
    LicenseStatusCard
} from '../components/DashboardSupportCards';

const DashboardPage = () => {
    const { user } = useAuth();
    const { t, i18n } = useTranslation();
    const { data, loading, errors, refresh } = useDashboardData(user?.id);
    const isEnglish = i18n.language.startsWith('en');
    const doctorName = isEnglish
        ? (user?.doctorNameEn || user?.doctorName || user?.doctorNameLocal || user?.username)
        : (user?.doctorNameLocal || user?.doctorName || user?.doctorNameEn || user?.username);

    const stats = [
        { key: 'totalPatients', value: data.totalPatients, icon: Users, error: errors.patients },
        { key: 'todayPatients', value: data.todayPatients, icon: CalendarDays, error: errors.prescriptions },
        { key: 'totalPrescriptions', value: data.totalPrescriptions, icon: FileText, error: errors.prescriptions },
        { key: 'todayPrescriptions', value: data.todayPrescriptions, icon: Stethoscope, error: errors.prescriptions }
    ];

    return (
        <div className="mx-auto max-w-[1500px] space-y-5">
            <section className="overflow-hidden rounded-2xl bg-gradient-to-r from-[#0077B6] to-[#00B4D8] px-5 py-5 text-white shadow-sm md:px-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-100">{t('appShell.dashboard.clinicalOverview')}</p>
                        <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
                            {t('appShell.dashboard.welcome', { name: doctorName || t('appShell.dashboard.doctorFallback') })}
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-blue-50">{t('appShell.dashboard.clinicalSubtitle')}</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={refresh}
                            disabled={loading}
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-60"
                        >
                            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
                            {t('appShell.dashboard.refresh')}
                        </button>
                        <Link
                            to="/app"
                            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#0077B6] transition-colors hover:bg-[#CAF0F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0077B6]"
                        >
                            <FileText size={19} aria-hidden="true" />
                            {t('appShell.dashboard.newPrescription')}
                        </Link>
                    </div>
                </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t('appShell.dashboard.statistics')}>
                {stats.map((stat) => (
                    <DashboardStatCard
                        key={stat.key}
                        title={t(`appShell.dashboard.stats.${stat.key}`)}
                        value={stat.value}
                        icon={stat.icon}
                        loading={loading}
                        error={stat.error}
                    />
                ))}
            </section>

            <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(290px,1fr)]">
                <PrescriptionTrendChart data={data.trend} loading={loading} error={errors.prescriptions} />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                    <DraftStatusCard hasDraft={data.hasDraft} loading={loading} error={errors.draft} />
                    <LicenseStatusCard license={data.license} loading={loading} error={errors.license} />
                    <BackupShortcutCard />
                </div>
            </div>

            <RecentPrescriptionsCard
                prescriptions={data.recentPrescriptions}
                loading={loading}
                error={errors.prescriptions}
            />
        </div>
    );
};

export default DashboardPage;
