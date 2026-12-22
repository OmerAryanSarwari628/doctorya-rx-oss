import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, Menu, Moon, Settings, Sun, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../components/LanguageToggle';
import { useTheme } from '../context/ThemeContext';
import { formatTime12Hour } from '../utils/localDate';

const localeByLanguage = {
    en: 'en-US',
    fa: 'fa-AF',
    ps: 'ps-AF'
};

const AppHeader = ({ user, onToggleSidebar }) => {
    const { t, i18n } = useTranslation();
    const { theme, toggleTheme } = useTheme();
    const [now, setNow] = useState(() => new Date());
    const isEnglish = i18n.language.startsWith('en');
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const locale = localeByLanguage[i18n.language] || localeByLanguage.en;

    useEffect(() => {
        const intervalId = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(intervalId);
    }, []);

    const dateText = useMemo(
        () => new Intl.DateTimeFormat(locale, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }).format(now),
        [locale, now]
    );
    const timeText = useMemo(
        () => formatTime12Hour(now, locale),
        [locale, now]
    );

    const normalizeDisplayName = (value) => typeof value === 'string' ? value.trim() : '';
    const clinicName = (isEnglish
        ? [user?.clinicNameEn, user?.clinicName, user?.clinicNameLocal]
        : [user?.clinicNameLocal, user?.clinicName, user?.clinicNameEn]
    ).map(normalizeDisplayName).find(Boolean) || '';
    const doctorName = isEnglish
        ? (user?.doctorNameEn || user?.doctorName || user?.doctorNameLocal || user?.username)
        : (user?.doctorNameLocal || user?.doctorName || user?.doctorNameEn || user?.username);

    return (
        <header className="doctorya-header no-print sticky top-0 z-40 flex h-16 items-center gap-2 px-3 text-white md:px-4">
            <button
                type="button"
                onClick={onToggleSidebar}
                className="doctorya-header-control flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label={t('appShell.toggleSidebar')}
                title={t('appShell.toggleSidebar')}
            >
                <Menu size={22} aria-hidden="true" />
            </button>

            {clinicName && (
                <div className="min-w-0 flex-1 px-2" dir={isRtl ? 'rtl' : 'ltr'}>
                    <div className="truncate text-[11px] font-medium text-blue-100">{t('appShell.clinic')}</div>
                    <div className="truncate text-sm font-bold md:text-base">{clinicName}</div>
                </div>
            )}

            <div className="hidden items-center gap-2 xl:flex">
                <div className="doctorya-header-surface flex h-9 items-center gap-2 rounded-xl px-2.5" aria-label={`${t('appShell.date')}: ${dateText}`}>
                    <CalendarDays size={15} aria-hidden="true" />
                    <span className="whitespace-nowrap text-xs font-medium" dir={isRtl ? 'rtl' : 'ltr'}>{dateText}</span>
                </div>
                <div className="doctorya-header-surface flex h-9 items-center gap-2 rounded-xl px-2.5" aria-label={`${t('appShell.time')}: ${timeText}`}>
                    <Clock3 size={15} aria-hidden="true" />
                    <span className="whitespace-nowrap font-mono text-xs font-semibold" dir="ltr">{timeText}</span>
                </div>
            </div>

            <div className={`flex shrink-0 items-center gap-1.5 ${clinicName ? '' : 'ms-auto'}`}>
                <LanguageToggle className="doctorya-header-control rounded-xl focus:ring-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" />
                <button
                    type="button"
                    onClick={toggleTheme}
                    className="doctorya-header-control flex h-10 w-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    aria-label={t('appShell.toggleTheme')}
                    title={t('appShell.toggleTheme')}
                >
                    {theme === 'dark' ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
                </button>
                <Link
                    to="/app/settings"
                    className="doctorya-header-control flex h-10 w-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    aria-label={t('appShell.navigation.settings')}
                    title={t('appShell.navigation.settings')}
                >
                    <Settings size={20} aria-hidden="true" />
                </Link>
                <div className="ml-1 hidden min-w-0 items-center gap-2 border-l border-white/20 pl-3 lg:flex" dir={isRtl ? 'rtl' : 'ltr'}>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                        <UserRound size={18} aria-hidden="true" />
                    </div>
                    <div className="max-w-40 min-w-0">
                        <div className="truncate text-xs text-blue-100">{t('appShell.doctor')}</div>
                        <div className="truncate text-sm font-semibold">{doctorName || user?.username || '—'}</div>
                    </div>
                </div>
            </div>
        </header>
    );
};

export default AppHeader;
