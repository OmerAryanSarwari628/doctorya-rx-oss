import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
    ArchiveRestore,
    ClipboardPlus,
    Gauge,
    History,
    LogOut,
    Users
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

const navItems = [
    { to: '/app/dashboard', labelKey: 'appShell.navigation.dashboard', icon: Gauge },
    { to: '/app', labelKey: 'appShell.navigation.prescription', icon: ClipboardPlus, prescription: true },
    { to: '/app/patients', labelKey: 'appShell.navigation.patients', icon: Users },
    { to: '/app/history', labelKey: 'appShell.navigation.history', icon: History },
    { to: '/app/backup', labelKey: 'appShell.navigation.backupRestore', icon: ArchiveRestore }
];

const isPrescriptionRoute = ({ pathname }) =>
    pathname === '/app' || pathname === '/app/prescription';

const AppSidebar = ({ collapsed, onLogout }) => {
    const { t, i18n } = useTranslation();
    const location = useLocation();
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';

    return (
        <aside
            className={`doctorya-sidebar no-print fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden text-white shadow-xl transition-[width] duration-300 ${collapsed ? 'w-20' : 'w-[17rem]'}`}
            aria-label={t('appShell.navigation.primary')}
        >
            <div className={`doctorya-sidebar-brand flex h-24 items-center px-4 ${collapsed ? 'justify-center' : 'gap-3'}`}>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-950/30 p-1 ring-1 ring-white/20 shadow-sm">
                    <img src="/pwa-192x192-v2.png" alt="" className="h-full w-full rounded-lg object-contain" />
                </div>
                {!collapsed && (
                    <div className={`min-w-0 ${isRtl ? 'text-right' : 'text-left'}`} dir={isRtl ? 'rtl' : 'ltr'}>
                        <div className="truncate text-lg font-extrabold tracking-wide">Doctorya RX</div>
                        <div className="truncate text-xs font-medium text-cyan-100">
                            {t('appShell.electronicPrescription')}
                        </div>
                    </div>
                )}
            </div>

            <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-6">
                {navItems.map(({ to, labelKey, icon: Icon, prescription }) => {
                    const active = prescription ? isPrescriptionRoute(location) : location.pathname === to;
                    return (
                        <Link
                            key={to}
                            to={to}
                            className={`doctorya-sidebar-nav group flex min-h-12 items-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${collapsed ? 'justify-center px-2' : 'gap-3 px-4'} ${active ? 'is-active' : ''}`}
                            title={collapsed ? t(labelKey) : undefined}
                            aria-current={active ? 'page' : undefined}
                        >
                            <Icon size={21} className="shrink-0" aria-hidden="true" />
                            {!collapsed && (
                                <span className="truncate text-sm font-semibold" dir={isRtl ? 'rtl' : 'ltr'}>
                                    {t(labelKey)}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </nav>

            <div className="border-t border-white/15 p-3">
                <button
                    type="button"
                    onClick={onLogout}
                    className={`flex min-h-12 w-full items-center rounded-xl text-red-50 transition-colors hover:bg-red-500/20 focus:outline-none focus:ring-2 focus:ring-red-200 ${collapsed ? 'justify-center px-2' : 'gap-3 px-4'}`}
                    title={collapsed ? t('appShell.logout') : undefined}
                >
                    <LogOut size={21} className="shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="text-sm font-semibold">{t('appShell.logout')}</span>}
                </button>
            </div>
        </aside>
    );
};

export default AppSidebar;
