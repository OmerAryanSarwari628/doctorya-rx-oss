import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LicenseService } from '../services/LicenseService';
import { useTranslation } from 'react-i18next';
import ThemeToggle from '../components/ThemeToggle';
import LanguageToggle from '../components/LanguageToggle';
import SupportModal from '../components/SupportModal';
import { Copy, Check, AlertCircle, CheckCircle2, XCircle, ArrowLeft } from 'lucide-react';


const LicensePage = ({ managementMode = false }) => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';
    const ltrInlineClass = isRtl ? 'ltrInline' : '';
    const [status, setStatus] = useState(null);
    const [fingerprint, setFingerprint] = useState('');
    const [licenseKey, setLicenseKey] = useState('');
    const [message, setMessage] = useState('');
    const [isSuccessMessage, setIsSuccessMessage] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isActivating, setIsActivating] = useState(false);
    const [copied, setCopied] = useState(false);
    const [showSupportModal, setShowSupportModal] = useState(false);
    const resolveAllowedNextPath = (value) => {
        const normalized = String(value || '').trim().toLowerCase();
        if (normalized === '/login' || normalized === '/signup') return normalized;
        return null;
    };
    const nextPath = resolveAllowedNextPath(location.state?.next);
    const invalidSignatureMessage = 'This license key is invalid or corrupted. Please check the key and request a valid license key if needed.';
    const fingerprintMismatchMessage = 'This license was generated for a different device. Please request a license key for this device fingerprint.';
    const formatDate = (value) => {
        if (!value) return '';
        return new Date(value).toLocaleDateString();
    };

    useEffect(() => {
        loadData();
    }, [managementMode]);

    const loadData = async () => {
        await LicenseService.init();
        const s = await LicenseService.getStatus();
        const f = managementMode ? '' : await LicenseService.getFingerprint();
        setStatus(s);
        setFingerprint(f);
        setLoading(false);
    };

    const handleActivate = async () => {
        if (isActivating || !licenseKey.trim()) return;
        setIsActivating(true);
        setMessage('');
        setIsSuccessMessage(false);
        const result = await LicenseService.activate(licenseKey, { preserveExistingActive: managementMode });
        if (result.success) {
            const refreshedStatus = await LicenseService.getStatus();
            if (refreshedStatus?.accessStatus === 'ACTIVE') {
                setMessage(t(managementMode ? 'license.management.renewedSuccessfully' : 'license.successMessage'));
                setIsSuccessMessage(true);
            } else if (refreshedStatus?.licenseState === 'NOT_YET_ACTIVE') {
                setMessage(
                    t('license.statusHelperNotYetActive', {
                        date: formatDate(refreshedStatus?.activationDate),
                        activationDate: formatDate(refreshedStatus?.activationDate)
                    })
                );
                setIsSuccessMessage(false);
            } else if (refreshedStatus?.licenseState === 'EXPIRED') {
                setMessage(t('license.expiredMessage'));
                setIsSuccessMessage(false);
            } else {
                setMessage(t('license.invalidMessage'));
                setIsSuccessMessage(false);
            }
            await loadData();
            setLicenseKey('');
            if (refreshedStatus?.licensed && !managementMode) {
                navigate(nextPath || '/app/dashboard', { replace: true });
                return;
            }
        } else {
            setMessage(managementMode ? t('license.management.activationFailed') : t('license.errorPrefix') + result.message);
            setIsSuccessMessage(false);
        }
        setIsActivating(false);
    };

    const handleCopyFingerprint = async () => {
        try {
            await navigator.clipboard.writeText(fingerprint);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const getStatusBadge = () => {
        if (!status) return null;

        if (status.type === 'unlicensed') {
            return (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 font-semibold border border-red-200 dark:border-red-800">
                    <XCircle className="w-4 h-4" />
                    <span>{t('license.licenseRequired')}</span>
                </div>
            );
        }

        if (status.type === 'full') {
            if (status.status === 'expired') {
                return (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 font-semibold border border-red-200 dark:border-red-800">
                        <XCircle className="w-4 h-4" />
                        <span>{t('license.licenseExpired')}</span>
                    </div>
                );
            }
            if (status.status === 'warning') {
                return (
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 font-semibold border border-orange-200 dark:border-orange-800">
                        <AlertCircle className="w-4 h-4" />
                        <span>{t('license.licenseActiveWarning')}</span>
                    </div>
                );
            }
            return (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 font-semibold border border-green-200 dark:border-green-800">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t('license.fullLicenseActive')}</span>
                </div>
            );
        }

        return null;
    };

    const getStatusHelperText = () => {
        if (!status) return null;

        if (status.type === 'unlicensed') {
            if (status.licenseState === 'INVALID_SIGNATURE') {
                return (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {t('license.statusHelperInvalidSignature', { defaultValue: invalidSignatureMessage })}
                    </p>
                );
            }
            if (status.licenseState === 'FINGERPRINT_MISMATCH') {
                return (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {t('license.statusHelperFingerprintMismatch', { defaultValue: fingerprintMismatchMessage })}
                    </p>
                );
            }
            if (status.licenseState === 'NOT_YET_ACTIVE' && status.activationDate) {
                return (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {t('license.statusHelperNotYetActive', { activationDate: new Date(status.activationDate).toLocaleDateString() })}
                    </p>
                );
            }
            return (
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {t('license.statusHelperUnlicensed')}
                </p>
            );
        }

        if (status.type === 'full') {
            if (status.status === 'expired') {
                return (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {t('license.statusHelperExpired')}
                    </p>
                );
            }
            if (status.status === 'warning') {
                return (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {t('license.statusHelperWarning', { daysLeft: status.daysLeft })}
                    </p>
                );
            }
            return (
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {t('license.statusHelperActive', { expiryDate: new Date(status.expiryDate).toLocaleDateString() })}
                </p>
            );
        }

        return null;
    };

    if (loading) {
        return (
            <div className={`relative bg-[#F6FAFF] dark:bg-gray-900 flex items-center justify-center ${managementMode ? 'min-h-[calc(100dvh-7rem)]' : 'min-h-[100dvh]'}`}>
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600 dark:text-gray-400">{t('license.loading')}</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`relative bg-[#F6FAFF] font-sans transition-colors duration-300 dark:bg-gray-900 flex items-center justify-center px-4 pb-5 pt-20 lg:px-6 lg:py-5 ${managementMode ? 'min-h-[calc(100dvh-7rem)]' : 'min-h-[100dvh]'}`}>
            {/* Background Image & Overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50/90 to-white/80 dark:from-gray-900/95 dark:to-gray-800/90 backdrop-blur-sm z-0 pointer-events-none" />

            {/* Top Left Back Button */}
            {!managementMode && <div className="absolute top-5 left-5 z-20">
                <button
                    onClick={() => {
                        if (managementMode) {
                            navigate('/app/settings');
                        } else {
                            navigate('/welcome', {
                                replace: true,
                                state: { skipAutoRedirect: true }
                            });
                        }
                    }}
                    className="p-3 bg-white/80 dark:bg-gray-800/80 shadow-lg backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all group"
                    title={t(managementMode ? 'license.management.backToSettings' : 'common.back')}
                    aria-label={t(managementMode ? 'license.management.backToSettings' : 'common.back')}
                >
                    <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
                </button>
            </div>}

            {/* Top Right Toggles */}
            {!managementMode && <div className="absolute top-5 right-5 z-20 flex items-center space-x-3">
                <LanguageToggle className="bg-white/80 dark:bg-gray-800/80 shadow-lg backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200" />
                <ThemeToggle className="bg-white/80 dark:bg-gray-800/80 shadow-lg backdrop-blur-md border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200" />
            </div>}

            {/* Main Content Card */}
            <div className="relative z-10 w-full max-w-6xl overflow-hidden rounded-[28px] border border-sky-100 bg-white shadow-[0_24px_70px_-30px_rgba(0,64,110,0.35)] dark:border-slate-700 dark:bg-slate-900 animate-fadeInUp">
                <div dir={isRtl ? 'rtl' : 'ltr'} className={`grid ${managementMode ? 'lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]' : 'md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]'}`}>
                <section className="min-w-0 bg-gradient-to-br from-[#e8f7fc] via-[#f3faff] to-white p-6 sm:p-8 lg:p-9 dark:from-[#102d45] dark:via-[#10253b] dark:to-slate-900" dir={isRtl ? 'rtl' : 'ltr'}>
                    <div className="mb-5 flex items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#0077B6] shadow-lg shadow-sky-700/20">
                            <img src="/pwa-192x192-v2.png" alt="" className="h-10 w-10 object-contain" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0077B6] dark:text-sky-300" dir="ltr">DOCTORYA RX</p>
                            <p className="text-sm text-slate-600 dark:text-slate-300">{t('brand.subtitle')}</p>
                        </div>
                    </div>
                {managementMode && (
                    <button
                        type="button"
                        onClick={() => navigate('/app/settings')}
                        className={`mb-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-sky-200 bg-white/80 px-3 py-2 text-sm font-semibold text-[#075985] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] dark:border-slate-600 dark:bg-slate-800 dark:text-sky-200 dark:hover:bg-slate-700 ${rtlClass}`}
                    >
                        <ArrowLeft className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
                        {t('license.management.backToSettings')}
                    </button>
                )}
                <h1 className={`mb-4 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl ${rtlClass}`}>
                    {t(managementMode ? 'license.management.title' : 'license.title')}
                </h1>

                {/* Status Section */}
                <div className="rounded-2xl border border-sky-100 bg-white/75 p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/70">
                    <h2 className={`mb-3 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white ${rtlClass}`}>
                        <div className="h-2 w-2 rounded-full bg-[#00B4D8]"></div>
                        {t('license.currentStatus')}
                    </h2>
                    
                    <div className="flex flex-col gap-2">
                        <div className={`flex-1 ${rtlClass}`}>
                            {getStatusBadge()}
                            {getStatusHelperText()}
                        </div>
                    </div>

                    {status?.type === 'full' && (
                        <div className="mt-3 space-y-2">
                            <div className={`rounded-xl border border-sky-100 bg-sky-50/70 px-4 py-3 dark:border-sky-900/40 dark:bg-sky-900/20 ${rtlClass}`}>
                                <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">
                                    <span className="font-semibold">{t('license.expires')}</span> <span className={ltrInlineClass}>{new Date(status.expiryDate).toLocaleDateString()}</span>
                                </p>
                                {status.daysLeft !== undefined && status.daysLeft > 0 && (
                                    <p className="text-sm text-gray-600 dark:text-gray-300">
                                        <span className="font-semibold">{t('license.daysRemaining')}</span> <span className={ltrInlineClass}>{status.daysLeft}</span>
                                    </p>
                                )}
                            </div>
                            {status.status === 'warning' && (
                                <div className={`p-3 rounded-xl bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-sm font-medium flex items-center gap-2 ${rtlClass}`}>
                                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                    <span>{t('license.warningMessage', { daysLeft: status.daysLeft })}</span>
                                </div>
                            )}
                            {status.status === 'expired' && (
                                <div className={`p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-medium flex items-center gap-2 ${rtlClass}`}>
                                    <XCircle className="w-4 h-4 flex-shrink-0" />
                                    <span>{t('license.licenseExpiredMessage')}</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                </section>

                {/* Activation Section */}
                <section className="min-w-0 p-6 sm:p-8 lg:p-9" dir={isRtl ? 'rtl' : 'ltr'}>
                    <h2 className={`mb-5 flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white ${rtlClass}`}>
                        <div className="h-2 w-2 rounded-full bg-[#00B4D8]"></div>
                        {t(managementMode ? 'license.management.renewReplace' : 'license.activateTitle')}
                    </h2>

                    {/* Fingerprint Field */}
                    {!managementMode && <div className="mb-5">
                        <label htmlFor="license-device-fingerprint" className={`block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2 ml-1 ${rtlClass}`}>
                            {t('license.fingerprintLabel')}
                        </label>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <input
                                    id="license-device-fingerprint"
                                    type="text"
                                    readOnly
                                    value={fingerprint}
                                    className="w-full h-[50px] px-4 py-2 rounded-[12px] border border-gray-200 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/70 text-gray-900 dark:text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 overflow-x-auto break-all ltrInline"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={handleCopyFingerprint}
                                aria-label={t(copied ? 'license.copied' : 'license.copy')}
                                className="px-5 h-[50px] rounded-[12px] bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-semibold border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-blue-300 dark:hover:border-blue-600 transition-all duration-200 flex items-center justify-center gap-2 shadow-sm hover:shadow-md transform hover:-translate-y-0.5 active:translate-y-0"
                            >
                                {copied ? (
                                    <>
                                        <Check className="w-4 h-4 text-green-600 dark:text-green-400" />
                                        <span className={`hidden sm:inline ${rtlClass}`}>{t('license.copied')}</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy className="w-4 h-4" />
                                        <span className={`hidden sm:inline ${rtlClass}`}>{t('license.copy')}</span>
                                    </>
                                )}
                            </button>
                        </div>
                        <p className={`mt-2 text-sm text-slate-600 dark:text-slate-300 ${rtlClass}`}>
                            {t('license.fingerprintHelp')}
                        </p>
                    </div>}

                    {managementMode && status?.licensed && (
                        <p className={`mb-5 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-200 ${rtlClass}`}>
                            {t('license.management.currentRemainsActive')}
                        </p>
                    )}

                    {/* License Key Input */}
                    <div className="mb-5">
                        <label htmlFor="license-key-input" className={`block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-2 ml-1 ${rtlClass}`}>
                            {t(managementMode ? 'license.management.enterNewKey' : 'license.enterKey')}
                        </label>
                        <textarea
                            id="license-key-input"
                            rows="3"
                            value={licenseKey}
                            onChange={(e) => setLicenseKey(e.target.value)}
                            className="w-full min-h-[88px] px-5 py-3 rounded-[12px] border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono text-sm placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all duration-200 resize-none shadow-sm ltrInline"
                            placeholder={t('license.keyPlaceholder')}
                        ></textarea>
                        <p className={`mt-2 text-sm text-slate-600 dark:text-slate-300 ${rtlClass}`}>
                            {t('license.keyHelp')}
                        </p>
                        <div className={`mt-2 ml-1 ${rtlClass}`}>
                            <button
                                type="button"
                                onClick={() => setShowSupportModal(true)}
                                className="inline-flex min-h-9 items-center text-sm font-semibold text-[#0077B6] hover:text-[#005f91] dark:text-sky-300 dark:hover:text-sky-200 hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                            >
                                {t('license.needHelpActivating')}
                            </button>
                        </div>
                    </div>

                    {/* Activate Button */}
                    <button
                        type="button"
                        onClick={handleActivate}
                        disabled={isActivating || !licenseKey.trim()}
                        className={`w-full h-[50px] rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold shadow-lg hover:shadow-blue-500/30 transform hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 flex items-center justify-center gap-2
                            ${isActivating || !licenseKey.trim() ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                        {isActivating ? (
                            <>
                                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                <span>{t('license.activating')}</span>
                            </>
                        ) : (
                            <>
                                <CheckCircle2 className="w-5 h-5" />
                                <span>{t(managementMode ? 'license.management.activateNew' : 'license.activateButton')}</span>
                            </>
                        )}
                    </button>

                    {/* Message Display */}
                    {message && (
                        <div className={`mt-4 p-4 rounded-xl border text-sm font-medium flex items-center gap-2 animate-fadeIn ${
                            isSuccessMessage
                                ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800' 
                                : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                        } ${rtlClass}`}>
                            {isSuccessMessage ? (
                                <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                            ) : (
                                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                            )}
                            <span>{message}</span>
                        </div>
                    )}
                </section>
                </div>
            </div>

            {/* Support Modal */}
            <SupportModal 
                isOpen={showSupportModal} 
                onClose={() => setShowSupportModal(false)} 
            />

            {/* Custom CSS for animations */}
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
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .animate-fadeIn {
                    animation: fadeIn 0.3s ease-out;
                }
            `}</style>
        </div>
    );
};

export default LicensePage;
