import React from 'react';
import { ChevronDown, Filter, Search, X } from 'lucide-react';

const HistoryToolbar = ({
    t, searchTerm, setSearchTerm, showFilters, setShowFilters,
    activeFilterCount, dateMode, setDateMode, specificDate, setSpecificDate,
    dateFrom, setDateFrom, dateTo, setDateTo,
    medicineFilter, setMedicineFilter, genderFilter, setGenderFilter,
    diagnosisFilter, setDiagnosisFilter, diagnosisOptions,
    sortBy, setSortBy, clearFilters
}) => (
    <section className="doctorya-card mb-4 p-4" aria-label={t('history.filters')}>
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="min-w-0 flex-1">
                <label htmlFor="history-search" className="mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200">{t('history.searchLabel')}</label>
                <div className="relative">
                    <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" size={19} aria-hidden="true" />
                    <input id="history-search" type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder={t('history.filterPlaceholder')} className="min-h-11 w-full rounded-xl border border-slate-200 bg-transparent py-2.5 ps-10 pe-4 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/15 dark:text-white dark:placeholder-slate-500" />
                </div>
            </div>
            <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 md:w-auto">
                <Filter size={18} aria-hidden="true" />{t('history.filters')}
                {activeFilterCount > 0 && <span dir="ltr" className="rounded-full bg-blue-600 px-2 py-0.5 text-xs text-white">{activeFilterCount}</span>}
                <ChevronDown size={16} aria-hidden="true" className={`transition-transform ${showFilters ? 'rotate-180' : ''}`} />
            </button>
        </div>

        {showFilters && (
            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-white/10">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-7">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.dateFilter')}<select value={dateMode} onChange={(event) => setDateMode(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-900 dark:text-white"><option value="today">{t('history.today')}</option><option value="specific">{t('history.specificDate')}</option><option value="range">{t('history.dateRange')}</option></select></label>
                    {dateMode === 'specific' && <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.specificDate')}<input type="date" value={specificDate} onChange={(event) => setSpecificDate(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-white/15 dark:text-white" /></label>}
                    {dateMode === 'range' && <>
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.fromDate')}<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-white/15 dark:text-white" /></label>
                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.toDate')}<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-white/15 dark:text-white" /></label>
                    </>}
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.medicineName')}<input type="text" value={medicineFilter} onChange={(event) => setMedicineFilter(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-white/15 dark:text-white" /></label>
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.genderFilter')}<select value={genderFilter} onChange={(event) => setGenderFilter(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-900 dark:text-white"><option value="">{t('history.allGenders')}</option><option value="Male">{t('prescription.male')}</option><option value="Female">{t('prescription.female')}</option><option value="Child">{t('prescription.child')}</option></select></label>
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.diagnosisFilter')}<select value={diagnosisFilter} onChange={(event) => setDiagnosisFilter(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-900 dark:text-white" dir="auto"><option value="">{t('history.allDiagnoses')}</option>{diagnosisOptions.map((diagnosis) => <option key={diagnosis} value={diagnosis}>{diagnosis}</option>)}</select></label>
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t('history.sortBy')}<select value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-900 dark:text-white"><option value="date-desc">{t('history.sortNewest')}</option><option value="date-asc">{t('history.sortOldest')}</option><option value="name-asc">{t('history.sortNameAsc')}</option><option value="name-desc">{t('history.sortNameDesc')}</option></select></label>
                </div>
                {activeFilterCount > 0 && <button type="button" onClick={clearFilters} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-slate-200 dark:hover:bg-white/10"><X size={16} aria-hidden="true" />{t('history.clearFilters')}</button>}
            </div>
        )}
    </section>
);

export default HistoryToolbar;
