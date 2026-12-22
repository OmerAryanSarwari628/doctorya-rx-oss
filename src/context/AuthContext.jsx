import React, { createContext, useContext, useState, useEffect } from 'react';
import { AuthService } from '../services/AuthService';
import { StarterSeedService } from '../services/StarterSeedService';
import { DEV_AUTO_LOGIN } from '../config';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [hasDoctors, setHasDoctors] = useState(false);

    useEffect(() => {
        let mounted = true;

        const initAuth = async () => {
            // Safety timeout to prevent infinite white screen
            const timeoutId = setTimeout(() => {
                if (mounted) {
                    console.warn('AuthContext: Initialization timed out');
                    setLoading(false);
                }
            }, 3000);

            try {
                // Complete the versioned starter dictionaries before the app becomes ready.
                // A failure remains non-fatal and Database Management retries the same check.
                try {
                    await StarterSeedService.init();
                } catch (err) {
                    console.warn('AuthContext: Seed init warning', err);
                }

                // Check if any doctors exist (for onboarding routing)
                try {
                    const doctorCount = await AuthService.getDoctorCount();
                    if (mounted) setHasDoctors(doctorCount > 0);
                } catch (err) {
                    console.error('AuthContext: Failed to check doctor count:', err);
                    // Default to false (Welcome) or true (Login) based on error?
                    // Safer to assume true to avoid showing Welcome to existing users?
                    // But if DB is broken, nothing works.
                }

                // Priority 1: Check existing session in sessionStorage (Source of Truth for current tab)
                // We use sessionStorage to ensure login does NOT persist across restarts by default
                const sessionDoctorId = sessionStorage.getItem('currentDoctorId');
                
                if (sessionDoctorId) {
                    let currentUser = await AuthService.getCurrentUserAsync();
                    if (!currentUser) {
                        await new Promise(resolve => setTimeout(resolve, 200));
                        currentUser = await AuthService.getCurrentUserAsync();
                    }
                    if (!currentUser) {
                        await new Promise(resolve => setTimeout(resolve, 1000));
                        currentUser = await AuthService.getCurrentUserAsync();
                    }
                    if (currentUser && currentUser.id === sessionDoctorId) {
                        setUser(currentUser);
                    } else {
                        console.warn('AuthContext: Session unresolved');
                    }
                }
                
                // Priority 2: Auto-login (DEV mode only)
                if (DEV_AUTO_LOGIN) {
                    const result = await AuthService.autoLogin();
                    if (result.success) {
                        setUser(result.user);
                        sessionStorage.setItem('currentDoctorId', result.user.id);
                        // return; // Don't return, let finally run
                    }
                }
            } catch (error) {
                console.error("AuthContext: Initialization failed:", error);
            } finally {
                clearTimeout(timeoutId);
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        initAuth();

        // Listen for session updates (e.g., from Profile Edit or Login)
        const handleSessionUpdate = (event) => {
            if (event.detail) {
                setUser(event.detail);
                if (event.detail.id) {
                    sessionStorage.setItem('currentDoctorId', event.detail.id);
                    setHasDoctors(true);
                }
            } else {
                // Logout case
                setUser(null);
                sessionStorage.removeItem('currentDoctorId');
            }
        };

        window.addEventListener('user_session_updated', handleSessionUpdate);
        return () => {
            mounted = false;
            window.removeEventListener('user_session_updated', handleSessionUpdate);
        };
    }, []);

    const checkDoctorCount = async () => {
        const count = await AuthService.getDoctorCount();
        setHasDoctors(count > 0);
    };

    const login = async (username, password) => {
        const result = await AuthService.login(username, password);
        if (result.success) {
            setUser(result.user);
            sessionStorage.setItem('currentDoctorId', result.user.id);
            setHasDoctors(true);
        }
        return result;
    };

    const logout = async () => {
        await AuthService.logout();
        setUser(null);
        sessionStorage.removeItem('currentDoctorId');
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading, hasDoctors, checkDoctorCount }}>
            {loading ? (
                <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                </div>
            ) : (
                children
            )}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
