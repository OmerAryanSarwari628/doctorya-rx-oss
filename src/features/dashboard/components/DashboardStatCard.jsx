import React from 'react';

const DashboardStatCard = ({ title, value, icon: Icon, loading, error }) => (
    <article className="doctorya-card p-4 transition-colors">
        <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{title}</p>
                {loading ? (
                    <div className="mt-2 h-8 w-16 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
                ) : (
                    <p className={`mt-1 text-3xl font-bold tracking-tight ${error ? 'text-red-500' : 'text-slate-900 dark:text-white'}`}>
                        {error ? '—' : value ?? 0}
                    </p>
                )}
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CAF0F8] text-[#0077B6] dark:bg-[#00B4D8]/10 dark:text-[#00B4D8]">
                <Icon size={20} aria-hidden="true" />
            </div>
        </div>
    </article>
);

export default DashboardStatCard;
