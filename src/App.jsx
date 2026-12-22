/*
PRINT SAFETY RULE: 
Do NOT modify print templates or print-related classes when working on responsive layout. 
All responsive changes must be screen-only and must not affect A4 print rendering.
*/
import React, { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LicenseService } from './services/LicenseService';
import AppShell from './layout/AppShell';
import MobileBlockedScreen from './components/MobileBlockedScreen';
import CaretVisibilityManager from './components/CaretVisibilityManager';

const loadLoginPage = () => import('./pages/LoginPage');
const loadSignUpPage = () => import('./pages/SignUpPage');
const loadLicensePage = () => import('./pages/LicensePage');
const loadWelcomePage = () => import('./pages/WelcomePage');
const loadPrescriptionPage = () => import('./pages/PrescriptionPage');
const loadDashboardPage = () => import('./features/dashboard/pages/DashboardPage');
const loadPatientsPage = () => import('./features/patients/pages/PatientsPage');
const loadHistoryPage = () => import('./pages/HistoryPage');
const LoginPage = lazy(loadLoginPage);
const SignUpPage = lazy(loadSignUpPage);
const LicensePage = lazy(loadLicensePage);
const WelcomePage = lazy(loadWelcomePage);
const PrescriptionPage = lazy(loadPrescriptionPage);
const DashboardPage = lazy(loadDashboardPage);
const PatientsPage = lazy(loadPatientsPage);
const BackupPage = lazy(() => import('./features/backup/pages/BackupPage'));
const SettingsPage = lazy(() => import('./features/settings/pages/SettingsPage'));
const HistoryPage = lazy(loadHistoryPage);
const AboutPage = lazy(() => import('./pages/AboutPage'));
const DatabaseManagerPage = lazy(() => import('./pages/DatabaseManagerPage'));
const PrintSettingsPage = lazy(() => import('./pages/PrintSettingsPage'));

const ACCESS_STATUS = {
    ACTIVE: 'ACTIVE',
    EXPIRED: 'EXPIRED',
    INVALID: 'INVALID',
    UNKNOWN: 'UNKNOWN',
    LOADING: 'LOADING'
};

const LICENSE_GATE_STATUS = {
    CHECKING: 'checking',
    VALID: 'valid',
    INVALID: 'invalid'
};

const getLicenseGateStatus = (accessStatus) => {
    if (accessStatus === ACCESS_STATUS.ACTIVE) return LICENSE_GATE_STATUS.VALID;
    if (accessStatus === ACCESS_STATUS.EXPIRED || accessStatus === ACCESS_STATUS.INVALID) {
        return LICENSE_GATE_STATUS.INVALID;
    }
    return LICENSE_GATE_STATUS.CHECKING;
};

const LicenseCheckingScreen = () => (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    </div>
);

const PublicPageLoadingScreen = () => (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900" aria-busy="true" aria-label="Loading" />
);

const useLicenseGateStatus = ({ doctorId, enabled = true }) => {
    const subject = doctorId || '__DEVICE__';
    const [result, setResult] = useState({ subject: null, status: LICENSE_GATE_STATUS.CHECKING });

    useEffect(() => {
        if (!enabled) return undefined;

        let mounted = true;
        const checkLicense = async () => {
            try {
                const status = await LicenseService.getStatus(doctorId);
                if (mounted) {
                    setResult({ subject, status: getLicenseGateStatus(status?.accessStatus) });
                }
            } catch (error) {
                console.error('License check failed:', error);
                if (mounted) {
                    setResult({ subject, status: LICENSE_GATE_STATUS.CHECKING });
                }
            }
        };

        checkLicense();
        return () => {
            mounted = false;
        };
    }, [doctorId, enabled, subject]);

    if (!enabled || result.subject !== subject) return LICENSE_GATE_STATUS.CHECKING;
    return result.status;
};

// Global keyboard handler for Backspace navigation
const GlobalKeyboardHandler = () => {
    const navigate = useNavigate();

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.metaKey) {
                const active = document.activeElement;
                const tag = active?.tagName;
                const isEditable = 
                    tag === 'INPUT' || 
                    tag === 'TEXTAREA' || 
                    active?.isContentEditable;
                
                if (!isEditable) {
                    e.preventDefault();
                    navigate(-1);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [navigate]);

    return null;
};

// Protected Route Component
const ProtectedRoute = ({ children }) => {
    const { user, loading } = useAuth();
    const licenseStatus = useLicenseGateStatus({
        doctorId: user?.id,
        enabled: !loading && Boolean(user?.id)
    });

    useEffect(() => {
        if (licenseStatus !== LICENSE_GATE_STATUS.VALID || typeof window === 'undefined') return undefined;
        const preloadPrimaryRoutes = () => {
            void loadPrescriptionPage();
            void loadDashboardPage();
            void loadPatientsPage();
            void loadHistoryPage();
        };
        if ('requestIdleCallback' in window) {
            const idleId = window.requestIdleCallback(preloadPrimaryRoutes);
            return () => window.cancelIdleCallback(idleId);
        }
        const frameId = window.requestAnimationFrame(preloadPrimaryRoutes);
        return () => window.cancelAnimationFrame(frameId);
    }, [licenseStatus]);
    
    if (loading) return <LicenseCheckingScreen />;

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (licenseStatus === LICENSE_GATE_STATUS.CHECKING) return <LicenseCheckingScreen />;

    if (licenseStatus === LICENSE_GATE_STATUS.INVALID) {
        return <Navigate to="/license" replace />;
    }

    return children;
};

const PreAuthLicenseGuard = ({ children }) => {
    const location = useLocation();
    const licenseStatus = useLicenseGateStatus({});

    if (licenseStatus === LICENSE_GATE_STATUS.CHECKING) return <LicenseCheckingScreen />;

    if (licenseStatus === LICENSE_GATE_STATUS.INVALID) {
        return <Navigate to="/license" replace state={{ from: location }} />;
    }

    return children;
};

const OnboardingGuard = () => {
    const { hasDoctors, loading } = useAuth();
    const location = useLocation();
    const licenseStatus = useLicenseGateStatus({
        enabled: !loading && hasDoctors
    });
    
    if (loading) return <LicenseCheckingScreen />;

    // Skip auto-redirect if we came from logout OR explicit back navigation (skipAutoRedirect)
    if (location.state?.fromLogout || location.state?.skipAutoRedirect) {
        return <Navigate to="/welcome" replace />;
    }

    if (hasDoctors) {
        if (licenseStatus === LICENSE_GATE_STATUS.CHECKING) return <LicenseCheckingScreen />;
        if (licenseStatus === LICENSE_GATE_STATUS.INVALID) {
            return <Navigate to="/license" replace state={{ from: location }} />;
        }
        return <Navigate to="/login" replace />;
    }

    return <Navigate to="/welcome" replace />;
};

function App() {
    // Mobile Gate Implementation
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        // Safe client-side check
        if (typeof window === 'undefined') return;

        let timeoutId;
        
        const checkWidth = () => {
            setIsMobile(window.innerWidth < 768);
        };

        const handleResize = () => {
            // Simple throttle/debounce to avoid excessive updates
            if (timeoutId) clearTimeout(timeoutId);
            timeoutId = setTimeout(checkWidth, 100);
        };

        // Initial check
        checkWidth();

        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('resize', handleResize);
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, []);

    // Render blocked screen if on mobile
    if (isMobile) {
        return <MobileBlockedScreen />;
    }

    // Render app normally if on tablet/desktop
    return (
        <Router>
            <GlobalKeyboardHandler />
            <CaretVisibilityManager />
            <AuthProvider>
                <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white transition-colors duration-300">
                    <Suspense fallback={<PublicPageLoadingScreen />}>
                        <Routes>
                            <Route path="/" element={<OnboardingGuard />} />
                            <Route path="/welcome" element={<WelcomePage />} />
                            <Route path="/login" element={<PreAuthLicenseGuard><LoginPage /></PreAuthLicenseGuard>} />
                            <Route path="/signup" element={<PreAuthLicenseGuard><SignUpPage /></PreAuthLicenseGuard>} />
                            <Route path="/license" element={<LicensePage />} />

                            {/* Protected application shell */}
                            <Route path="/app" element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
                                <Route index element={<PrescriptionPage embeddedInShell />} />
                                <Route path="prescription" element={<PrescriptionPage embeddedInShell />} />
                                <Route path="dashboard" element={<DashboardPage />} />
                                <Route path="patients" element={<PatientsPage />} />
                                <Route path="backup" element={<BackupPage />} />
                                <Route path="settings" element={<SettingsPage />} />
                                <Route path="settings/license" element={<LicensePage managementMode />} />
                                <Route path="history" element={<HistoryPage />} />
                                <Route path="about" element={<AboutPage />} />
                                <Route path="database" element={<DatabaseManagerPage />} />
                                <Route path="print-settings" element={<PrintSettingsPage />} />
                            </Route>
                        </Routes>
                    </Suspense>
                </div>
            </AuthProvider>
        </Router>
    );
}

export default App;
