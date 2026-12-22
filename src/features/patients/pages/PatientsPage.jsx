import React, { useMemo } from 'react';
import { CalendarDays, List, Search, Users } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../context/AuthContext';
import usePatientsDirectory from '../hooks/usePatientsDirectory';
import PatientsDirectory from '../components/PatientsDirectory';
import PatientsList from '../components/PatientsList';

const locales = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' };

const PatientsPage = () => {
    const { user } = useAuth();
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { rows, filteredRows, query, setQuery, loading, error, retry } = usePatientsDirectory(user?.id);
    const isAllView = searchParams.get('view') === 'all';
    const todayRows = useMemo(() => filteredRows.filter((row) => row.hadVisitToday), [filteredRows]);
    const visibleRows = isAllView ? filteredRows : todayRows;
    const todayLabel = useMemo(() => new Intl.DateTimeFormat(locales[i18n.language] || locales.en, { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' }).format(new Date()), [i18n.language]);
    const setView = (all) => setSearchParams(all ? { view: 'all' } : {}, { replace: true });
    const handleSearch = (value) => {
        setQuery(value);
        if (value.trim() && !isAllView) setView(true);
    };
    const onViewHistory = (row) => navigate('/app/history?view=all', { state: { patientFilter: row.patientId ? { patientId: row.patientId } : { prescriptionIds: row.prescriptionIds } } });
    const onNewPrescription = (patientId) => navigate('/app/prescription', { state: { newPrescriptionPatientId: patientId } });

    return (
        <section className="mx-auto max-w-[1600px] min-w-0" dir={i18n.language === 'fa' || i18n.language === 'ps' ? 'rtl' : 'ltr'}>
            <header className="mb-6"><div className="flex items-center gap-3"><span className="rounded-2xl bg-[#00B4D8] p-3 text-white"><Users size={24} /></span><div><h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">{t('appShell.patients.title')}</h1><p className="mt-1 text-slate-600 dark:text-slate-300">{t('appShell.patients.subtitle')}</p></div></div></header>
            <div className="doctorya-card mb-5 p-4"><label htmlFor="patients-search" className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">{t('appShell.patients.searchLabel')}</label><div className="relative"><Search size={19} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input id="patients-search" type="search" value={query} onChange={(event) => handleSearch(event.target.value)} placeholder={t('appShell.patients.searchPlaceholder')} className="min-h-11 w-full rounded-xl border border-slate-200 bg-transparent py-2.5 ps-10 pe-4 text-slate-900 outline-none transition focus:border-[#00B4D8] focus:ring-2 focus:ring-[#00B4D8]/20 dark:border-white/15 dark:text-white dark:placeholder-slate-500" /></div><p className="mt-2 text-sm text-slate-500" aria-live="polite">{t('appShell.patients.showing', { count: visibleRows.length, total: rows.length })}</p></div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><CalendarDays size={19} className="text-[#0077B6]" /><div><h2 className="font-bold text-slate-900 dark:text-white">{isAllView ? t('appShell.patients.allPatients') : todayLabel}</h2><p className="text-sm text-slate-500">{isAllView ? t('appShell.patients.allPatientsCount', { count: filteredRows.length }) : t('appShell.patients.todayPatientsCount', { count: todayRows.length })}</p></div></div><button type="button" aria-pressed={isAllView} onClick={() => setView(!isAllView)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#00B4D8]/40 px-4 py-2 text-sm font-bold text-[#0077B6] hover:bg-[#CAF0F8]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] dark:text-[#00B4D8]"><List size={17} />{isAllView ? t('appShell.patients.backToToday') : t('appShell.patients.viewAll')}</button></div>
            {loading ? <div className="py-16 text-center text-slate-500">{t('appShell.patients.loading')}</div> : error ? <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-900 dark:bg-red-950/20"><p>{error.code === 'DUPLICATE_PATIENT_NUMBERS' ? t('appShell.patients.duplicateNumberError') : t('appShell.patients.loadError')}</p><button type="button" onClick={retry} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white">{t('appShell.patients.retry')}</button></div> : rows.length === 0 ? <div className="py-16 text-center"><Users className="mx-auto mb-3 text-slate-300" size={42} /><p className="font-semibold">{t('appShell.patients.empty')}</p></div> : visibleRows.length === 0 ? <div className="doctorya-card py-16 text-center text-slate-500"><p>{query ? t('appShell.patients.noResults') : t('appShell.patients.noPatientsToday')}</p>{!isAllView && <button type="button" onClick={() => setView(true)} className="mt-4 font-bold text-[#0077B6] hover:underline dark:text-[#00B4D8]">{t('appShell.patients.viewAll')}</button>}</div> : isAllView ? <PatientsList rows={visibleRows} t={t} locale={locales[i18n.language] || locales.en} onViewHistory={onViewHistory} onNewPrescription={onNewPrescription} /> : <PatientsDirectory rows={visibleRows} t={t} locale={locales[i18n.language] || locales.en} onViewHistory={onViewHistory} onNewPrescription={onNewPrescription} />}
        </section>
    );
};

export default PatientsPage;
