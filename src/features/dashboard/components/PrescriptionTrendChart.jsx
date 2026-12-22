import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const WIDTH = 700;
const HEIGHT = 180;
const PADDING = { top: 12, right: 12, bottom: 34, left: 34 };

const PrescriptionTrendChart = ({ data, loading, error }) => {
    const { t } = useTranslation();
    const [period, setPeriod] = useState('weekly');
    const visibleData = period === 'weekly' ? data.slice(-7) : data.slice(-30);
    const total = visibleData.reduce((sum, day) => sum + day.count, 0);
    const maxCount = Math.max(1, ...visibleData.map((day) => day.count));
    const yMax = Math.max(2, maxCount);
    const plotWidth = WIDTH - PADDING.left - PADDING.right;
    const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;
    const points = useMemo(() => visibleData.map((day, index) => ({
        ...day,
        x: PADDING.left + (visibleData.length === 1 ? plotWidth / 2 : (index / (visibleData.length - 1)) * plotWidth),
        y: PADDING.top + plotHeight - (day.count / yMax) * plotHeight
    })), [visibleData, plotHeight, plotWidth, yMax]);
    const linePoints = points.map(({ x, y }) => `${x},${y}`).join(' ');
    const areaPoints = points.length
        ? `${PADDING.left},${PADDING.top + plotHeight} ${linePoints} ${PADDING.left + plotWidth},${PADDING.top + plotHeight}`
        : '';
    const yTicks = Array.from(new Set([0, Math.ceil(yMax / 2), yMax]));
    const description = t('appShell.dashboard.trendSummaryPeriod', {
        count: total,
        period: t(`appShell.dashboard.${period}`)
    });

    return (
        <section className="doctorya-card-lg p-4" aria-labelledby="prescription-trend-title">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CAF0F8] text-[#0077B6] dark:bg-[#00B4D8]/10 dark:text-[#00B4D8]">
                        <BarChart3 size={19} aria-hidden="true" />
                    </span>
                    <div>
                        <h2 id="prescription-trend-title" className="font-bold text-slate-900 dark:text-white">{t('appShell.dashboard.trendTitle')}</h2>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t(`appShell.dashboard.${period}Description`)}</p>
                    </div>
                </div>
                <div className="inline-flex gap-1 rounded-full bg-slate-50 p-1 dark:bg-slate-950" role="group" aria-label={t('appShell.dashboard.trendPeriod')}>
                    {['weekly', 'monthly'].map((option) => (
                        <button
                            key={option}
                            type="button"
                            onClick={() => setPeriod(option)}
                            aria-pressed={period === option}
                            className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8] ${period === option ? 'border-transparent bg-[#00B4D8] text-white' : 'border-[#00B4D8] bg-transparent text-[#0077B6] hover:bg-[#00B4D8]/10 dark:text-[#00B4D8]'}`}
                        >
                            {t(`appShell.dashboard.${option}`)}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="h-56 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ) : error ? (
                <div className="flex h-56 items-center justify-center text-sm text-red-500">{t('appShell.dashboard.loadError')}</div>
            ) : (
                <div className="h-60 w-full" role="img" aria-label={description}>
                    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-full w-full" preserveAspectRatio="none" aria-hidden="true">
                        {yTicks.map((tick) => {
                            const y = PADDING.top + plotHeight - (tick / yMax) * plotHeight;
                            return (
                                <g key={tick}>
                                    <line x1={PADDING.left} x2={WIDTH - PADDING.right} y1={y} y2={y} stroke="rgba(202, 240, 248, 0.65)" strokeDasharray="3 5" />
                                    <text x={PADDING.left - 8} y={y + 4} textAnchor="end" fill="#6C757D" className="text-[10px]">{tick}</text>
                                </g>
                            );
                        })}
                        {period === 'monthly' && areaPoints && <polygon points={areaPoints} fill="rgba(0, 180, 216, 0.18)" />}
                        {period === 'monthly' && linePoints && <polyline points={linePoints} fill="none" stroke="#00B4D8" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="transition-all duration-500 ease-out" />}
                        {points.map((point, index) => {
                            const showLabel = period === 'weekly' || index % 5 === 0 || index === points.length - 1;
                            const barWidth = Math.min(32, plotWidth / Math.max(points.length, 1) / 2);
                            const barHeight = Math.max(0, PADDING.top + plotHeight - point.y);
                            return (
                                <g key={point.key}>
                                    {period === 'weekly' ? (
                                        <rect x={point.x - barWidth / 2} y={point.y} width={barWidth} height={barHeight} rx="8" fill="rgba(0, 180, 216, 0.78)" stroke="#00B4D8" className="transition-all duration-500 ease-out" />
                                    ) : (
                                        <circle cx={point.x} cy={point.y} r="3" fill="#0077B6" stroke="#CAF0F8" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                                    )}
                                    {showLabel && <text x={point.x} y={HEIGHT - 9} textAnchor="middle" fill="#6C757D" className="text-[9px]">{period === 'weekly' ? point.shortLabel : point.label}</text>}
                                </g>
                            );
                        })}
                    </svg>
                    {total === 0 && <p className="-mt-5 text-center text-xs text-slate-500 dark:text-slate-400">{t('appShell.dashboard.noTrendData')}</p>}
                </div>
            )}
        </section>
    );
};

export default PrescriptionTrendChart;
