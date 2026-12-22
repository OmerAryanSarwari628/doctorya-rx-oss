import React, { Suspense, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import AppHeader from './AppHeader';
import AppSidebar from './AppSidebar';
import PageContent from './PageContent';
import LogoutConfirmDialog from '../components/LogoutConfirmDialog';

const AppShell = () => {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(
        () => typeof window !== 'undefined' && window.innerWidth < 1280
    );
    const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const { user, logout } = useAuth();
    const { i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const isPrescriptionPath = location.pathname === '/app' || location.pathname === '/app/prescription';

    const handleLogoutConfirm = async () => {
        if (isLoggingOut) return;
        setIsLoggingOut(true);
        try {
            await logout();
            navigate('/welcome', { replace: true, state: { fromLogout: true } });
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
            <AppSidebar collapsed={sidebarCollapsed} onLogout={() => setIsLogoutDialogOpen(true)} />
            <div
                className={`min-h-screen transition-[margin] duration-300 print:ml-0 ${sidebarCollapsed ? 'ml-20' : 'ml-[17rem]'}`}
            >
                <AppHeader user={user} onToggleSidebar={() => setSidebarCollapsed((value) => !value)} />
                <div dir={isRtl && !isPrescriptionPath ? 'rtl' : 'ltr'}>
                    <PageContent>
                        <Suspense fallback={<div className="min-h-16" aria-busy="true" aria-label="Loading page" />}>
                            <Outlet />
                        </Suspense>
                    </PageContent>
                </div>
            </div>
            <LogoutConfirmDialog
                isOpen={isLogoutDialogOpen}
                isConfirming={isLoggingOut}
                onCancel={() => setIsLogoutDialogOpen(false)}
                onConfirm={handleLogoutConfirm}
            />
        </div>
    );
};

export default AppShell;
