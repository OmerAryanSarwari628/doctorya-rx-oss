import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import FloatingToggles from '../components/FloatingToggles';
import { AuthService } from '../services/AuthService';
import { MAX_DOCTORS } from '../config';

const logo = '/pwa-512x512-v2.png';

const WelcomePage = () => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [accountCount, setAccountCount] = useState(0);
    const [showLimitMessage, setShowLimitMessage] = useState(false);
    const [logoLoadFailed, setLogoLoadFailed] = useState(false);

    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';

    useEffect(() => {
        const checkAccounts = async () => {
            try {
                const count = await AuthService.getDoctorCount();
                setAccountCount(count);
            } catch (error) {
                console.error("Failed to check account count:", error);
            }
        };
        checkAccounts();
    }, []);

    const handleSignupClick = (e) => {
        e.preventDefault();
        if (accountCount >= MAX_DOCTORS) {
            setShowLimitMessage(true);
        } else {
            navigate('/signup', { state: { licenseIntent: true } });
        }
    };

    const handleLoginClick = (e) => {
        e.preventDefault();
        navigate('/login', { state: { licenseIntent: true } });
    };

    return (
        <div className="min-h-screen relative font-sans flex items-center justify-center p-4 bg-[#F6FAFF] dark:bg-gray-900 overflow-hidden">
            {/* Background overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50/90 to-white/80 dark:from-gray-900/95 dark:to-gray-800/90 backdrop-blur-sm z-0 pointer-events-none" />

            {/* Header Controls */}
            <FloatingToggles />

            {/* Main Content Card */}
            <div className="relative z-10 w-full max-w-2xl bg-white/80 dark:bg-gray-800/60 backdrop-blur-xl rounded-[24px] shadow-[0_20px_40px_-5px_rgba(0,0,0,0.1)] border border-white/50 dark:border-gray-700 p-8 md:p-12 text-center animate-fadeInUp">
                
                <div className="mb-8 flex justify-center">
                     <img
                         src={logoLoadFailed ? '/pwa-192x192-v2.png' : logo}
                         alt="Doctorya-RX"
                         width="512"
                         height="512"
                         loading="eager"
                         fetchPriority="high"
                         onError={() => setLogoLoadFailed(true)}
                         className="h-24 w-24 drop-shadow-lg bg-white/20 rounded-full p-2 backdrop-blur-sm animate-bounce-slow"
                     />
                </div>

                <div dir="ltr" className="w-full flex flex-col items-center text-center">
                    <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 dark:text-white mb-4 tracking-tight">
                        {t('brand.name')}
                    </h1>
                    <p className="text-xl text-gray-600 dark:text-gray-300 mb-12 font-light leading-relaxed text-center">
                        {t('welcome.tagline')}
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-center w-full max-w-md mx-auto mb-10">
                    <button
                        onClick={handleSignupClick}
                        className="flex-1 py-4 px-6 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold shadow-lg hover:shadow-blue-500/30 transform hover:-translate-y-0.5 transition-all duration-200 text-center flex items-center justify-center text-lg"
                    >
                        {t('btn.signup')}
                    </button>
                    <button
                        onClick={handleLoginClick}
                        className="flex-1 py-4 px-6 bg-white dark:bg-gray-700/50 text-gray-900 dark:text-white font-bold rounded-xl shadow-lg hover:bg-gray-50 dark:hover:bg-gray-700 transform hover:-translate-y-0.5 transition-all duration-200 text-center border border-gray-200 dark:border-gray-600 backdrop-blur-sm flex items-center justify-center text-lg"
                    >
                        {t('btn.login')}
                    </button>
                </div>

                {showLimitMessage && (
                    <div className="mb-8 w-full max-w-md mx-auto bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-start gap-3 text-left animate-fadeIn">
                        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                        <p className={`text-sm text-amber-800 dark:text-amber-300 font-medium ${rtlClass}`}>
                            {t('welcome.accountLimitDesc')}
                        </p>
                    </div>
                )}

                <div className="border-t border-gray-200/60 dark:border-gray-700/60 pt-4">
                    <Link
                        to="/license"
                        state={{ from: '/welcome', skipAutoRedirect: true }}
                        className="text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                        {t('welcome.activateLicense')}
                    </Link>
                </div>
            </div>

            {/* Footer */}
            <div className="absolute bottom-4 text-center text-xs text-gray-400 dark:text-gray-500 z-10">
                &copy; {new Date().getFullYear()} Doctorya-RX. {t('welcome.copyright')}
            </div>

            {/* Animations */}
            <style>{`
                @keyframes fadeInUp {
                    from {
                        opacity: 0;
                        transform: translateY(20px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                .animate-fadeInUp {
                    animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1);
                }
                @keyframes bounce-slow {
                    0%, 100% { transform: translateY(0); }
                    50% { transform: translateY(-10px); }
                }
                .animate-bounce-slow {
                    animation: bounce-slow 3s ease-in-out infinite;
                }
            `}</style>
        </div>
    );
};

export default WelcomePage;
