import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthService } from '../services/AuthService';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, AlertTriangle, Info, Trash2, User, ChevronRight, Key, CheckCircle, ArrowLeft } from 'lucide-react';

import FloatingToggles from '../components/FloatingToggles';
import SupportModal from '../components/SupportModal';
import ConfirmDeleteAccountModal from '../components/ConfirmDeleteAccountModal';
import AccountPickerModal from '../components/AccountPickerModal';
import { capitalizeWords } from '../utils/textUtils';
import { LOGIN_PASSWORD_MAX_LENGTH, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../utils/passwordPolicy';
import { MAX_DOCTORS } from '../config';

const LOGIN_USERNAME_MAX_LENGTH = 100;
const clampLoginUsername = (value) => Array.from(String(value || '')).slice(0, LOGIN_USERNAME_MAX_LENGTH).join('');

const RecoveryFlowModal = ({ onClose, initialUsername }) => {
    const { t, i18n } = useTranslation();
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';

    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        username: initialUsername || '',
        recoveryKey: '',
        newPassword: '',
        confirmPassword: ''
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [recoveryToken, setRecoveryToken] = useState('');

    const handleClose = () => {
        AuthService.revokeRecoveryGrant(formData.username);
        setRecoveryToken('');
        onClose();
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: name === 'username' ? clampLoginUsername(value) : value });
        setError('');
    };

    const handleVerifyKey = async (e) => {
        e.preventDefault();
        if (!formData.username.trim() || !formData.recoveryKey.trim()) {
            setError(t('recovery.failed')); 
            return;
        }

        setLoading(true);
        // Verify key
        const result = await AuthService.verifyRecoveryKey(formData.username, formData.recoveryKey);
        setLoading(false);

        if (result.success && result.recoveryToken) {
            setRecoveryToken(result.recoveryToken);
            setStep(2);
            setError('');
        } else {
            setError(t('recovery.failed'));
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (formData.newPassword.length < PASSWORD_MIN_LENGTH || formData.newPassword.length > PASSWORD_MAX_LENGTH) {
            setError(t('errors.passwordMinLength'));
            return;
        }
        if (formData.newPassword !== formData.confirmPassword) {
            setError(t('validation.passwordMismatch'));
            return;
        }

        setLoading(true);
        const result = await AuthService.resetPassword(formData.username, formData.newPassword, recoveryToken);
        setLoading(false);

        if (result.success) {
            setRecoveryToken('');
            setStep(3);
        } else {
            setError(t('common.operationFailed'));
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn">
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 max-w-md w-full border border-gray-100 dark:border-gray-700 shadow-2xl transform scale-100 transition-all">
                
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <button onClick={handleClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors">
                        <ArrowLeft className="w-5 h-5 text-gray-500" />
                    </button>
                    <h3 className={`text-xl font-bold dark:text-white ${rtlClass}`}>{t('recovery.modalTitle')}</h3>
                    <div className="w-9"></div> {/* Spacer for centering */}
                </div>

                {/* Step 1: Verify Key */}
                {step === 1 && (
                    <form onSubmit={handleVerifyKey} className="space-y-5">
                        <div className="text-center mb-4">
                            <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-3 text-blue-600 dark:text-blue-400">
                                <Key className="w-8 h-8" />
                            </div>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{t('recovery.resetHint')}</p>
                        </div>

                        <div>
                            <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ${rtlClass}`}>
                                {t('recovery.username')}
                            </label>
                            <input
                                name="username"
                                type="text"
                                value={formData.username}
                                maxLength={LOGIN_USERNAME_MAX_LENGTH}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all ${rtlClass}`}
                                placeholder={t('placeholder.username')}
                            />
                        </div>

                        <div>
                            <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ${rtlClass}`}>
                                {t('recovery.keyLabel')}
                            </label>
                            <input
                                name="recoveryKey"
                                type="text"
                                value={formData.recoveryKey}
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all font-mono text-center tracking-wider uppercase placeholder:normal-case placeholder:font-sans placeholder:tracking-normal"
                                placeholder={t('recovery.keyPlaceholder')}
                            />
                        </div>

                        {error && <p className="text-red-500 text-sm text-center animate-shake">{error}</p>}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all disabled:opacity-50"
                        >
                            {loading ? <span className="animate-pulse">...</span> : t('recovery.continue')}
                        </button>
                    </form>
                )}

                {/* Step 2: Reset Password */}
                {step === 2 && (
                    <form onSubmit={handleResetPassword} className="space-y-5 animate-fadeIn">
                        <div className="text-center mb-4">
                            <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                                {t('recovery.resetButton')}
                            </h4>
                            <p className="text-sm text-gray-500">{formData.username}</p>
                        </div>

                        <div>
                            <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ${rtlClass}`}>
                                {t('recovery.newPassword')}
                            </label>
                            <div className="relative">
                                <input
                                    name="newPassword"
                                    type={showPassword ? "text" : "password"}
                                    value={formData.newPassword}
                                    maxLength={PASSWORD_MAX_LENGTH}
                                    onChange={handleChange}
                                    className={`w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all ${rtlClass}`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ${rtlClass}`}>
                                {t('recovery.confirmPassword')}
                            </label>
                            <input
                                name="confirmPassword"
                                type={showPassword ? "text" : "password"}
                                value={formData.confirmPassword}
                                maxLength={PASSWORD_MAX_LENGTH}
                                onChange={handleChange}
                                className={`w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all ${rtlClass}`}
                            />
                        </div>

                        {error && <p className="text-red-500 text-sm text-center animate-shake">{error}</p>}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl shadow-lg shadow-green-500/20 transition-all disabled:opacity-50"
                        >
                            {loading ? <span className="animate-pulse">...</span> : t('recovery.resetButton')}
                        </button>
                    </form>
                )}

                {/* Step 3: Success */}
                {step === 3 && (
                    <div className="text-center py-8 animate-fadeIn">
                        <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6 text-green-600 dark:text-green-400 animate-bounce-slow">
                            <CheckCircle className="w-10 h-10" />
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                            {t('recovery.success')}
                        </h3>
                        <p className="text-gray-500 mb-8">
                            {t('login.subtitle')}
                        </p>
                        <button
                            onClick={handleClose}
                            className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg transition-all"
                        >
                            {t('btn.login')}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

const LoginPage = () => {
    const { t, i18n } = useTranslation();
    const { login, user } = useAuth();
    const navigate = useNavigate();
    
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [showRecoveryFlow, setShowRecoveryFlow] = useState(false);
    const [showForgotWarning, setShowForgotWarning] = useState(false);
    const [showSupportModal, setShowSupportModal] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [touched, setTouched] = useState({ username: false, password: false });
    const [accounts, setAccounts] = useState([]);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [accountToDelete, setAccountToDelete] = useState(null);
    const [showAccountPicker, setShowAccountPicker] = useState(false);
    const [createAccountMessage, setCreateAccountMessage] = useState('');
    const [brandImageLoadFailed, setBrandImageLoadFailed] = useState(false);
    const passwordInputRef = useRef(null);
    const explicitInteractionRef = useRef(false);

    useEffect(() => {
        if (user) {
            navigate('/app/dashboard');
        }
    }, [user, navigate]);

    useEffect(() => {
        loadAccounts();
    }, []);
    
    useEffect(() => {
        if (accounts.length < MAX_DOCTORS) {
            setCreateAccountMessage('');
        }
    }, [accounts.length]);

    const loadAccounts = async () => {
        const list = await AuthService.listAccounts();
        setAccounts(list);
    };

    const handleDeleteAccount = async (password) => {
        if (!accountToDelete) return false;
        
        const result = await AuthService.deleteAccountWithPassword(accountToDelete.id, password);
        if (result.success) {
            // If the deleted account was selected, clear it
            if (username === accountToDelete.username) {
                setUsername('');
            }
            setShowDeleteModal(false);
            setAccountToDelete(null);
            loadAccounts();
            return true;
        }
        return false;
    };

    const handleSelectAccount = (selectedUsername) => {
        setUsername(selectedUsername);
        setShowAccountPicker(false);
        // Small delay to ensure modal is closed and input is visible
        setTimeout(() => {
            passwordInputRef.current?.focus();
        }, 300);
    };

    const handleCreateAccount = () => {
        if (accounts.length >= MAX_DOCTORS) {
            setCreateAccountMessage('Two doctor accounts already exist. To create another, delete one of the existing accounts.');
            return;
        }
        navigate('/signup', { state: { from: '/login' } });
    };

    // Compute doctor's full name with title synchronously to prevent flicker during language changes
    const doctorDisplayName = useMemo(() => {
        const currentUser = AuthService.getCurrentUser();
        if (!currentUser) return '';

        const isEnglish = i18n.language.startsWith('en');
        const rawName = isEnglish
            ? (currentUser.doctorNameEn || currentUser.doctorName || '')
            : (currentUser.doctorNameLocal || currentUser.doctorName || '');

        if (!rawName) return '';

        const trimmedName = rawName.trim();
        if (!trimmedName) return '';

        // Strip existing title prefixes
        const stripEnglishTitle = (name) => name.replace(/^dr\.?\s+/i, '').trim();
        const stripLocalTitle = (name) => name.replace(/^داکتر\s+/i, '').trim();
        const sanitizedName = isEnglish ? stripEnglishTitle(trimmedName) : stripLocalTitle(trimmedName);

        if (!sanitizedName) return '';

        // Capitalize English names for proper formatting
        const displayName = isEnglish ? capitalizeWords(sanitizedName) : sanitizedName;
        
        // Add appropriate title
        const title = isEnglish ? 'Dr' : 'داکتر';

        return `${title} ${displayName}`.trim();
    }, [i18n.language]);

    const handleBlur = (field) => {
        setTouched(prev => ({ ...prev, [field]: true }));
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        if (!explicitInteractionRef.current) {
            return;
        }
        setError('');

        const isUsernameValid = username.trim().length > 0;
        const isPasswordValid = password.length > 0;

        if (!isUsernameValid || !isPasswordValid) {
            setTouched({ username: true, password: true });
            return;
        }

        setIsSubmitting(true);

        try {
            // Simulate slight delay for UX
            await new Promise(resolve => setTimeout(resolve, 600));

            const result = await login(username.trim(), password);
            if (result.success) {
                navigate('/app/dashboard');
            } else {
                const isInvalidCreds = result.message && result.message.toLowerCase().includes('invalid');
                setError(isInvalidCreds ? t('errors.invalidCredentials') : (result.message || t('login.failed')));
                setIsSubmitting(false);
            }
        } catch (err) {
            setError(t('common.errorOccurred'));
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen relative bg-[#F6FAFF] dark:bg-gray-900 transition-colors duration-300 font-sans flex items-center justify-center px-3 pb-3 pt-5 md:px-4 md:pb-4 md:pt-7">
            {/* Background overlay */}
            <div className="absolute inset-0 bg-gradient-to-b from-blue-50/50 to-white/80 dark:from-gray-900/80 dark:to-gray-900 z-0 pointer-events-none" />

            {/* Top Right Toggles */}
            <FloatingToggles />

            <div className="relative z-10 w-full max-w-5xl bg-white/80 dark:bg-gray-800/70 backdrop-blur-xl rounded-[24px] shadow-[0_20px_40px_-5px_rgba(0,0,0,0.1)] border border-white/50 dark:border-gray-700 overflow-hidden flex flex-col md:flex-row">

                {/* Left Side - Brand Panel */}
                <div className="w-full md:w-5/12 bg-white dark:bg-gray-900 relative overflow-hidden">
                    <img
                        src={brandImageLoadFailed ? '/pwa-512x512-v2.png' : '/login_brand_panel.jpeg'}
                        alt="Doctorya-RX"
                        width="581"
                        height="916"
                        loading="eager"
                        fetchPriority="high"
                        onError={() => setBrandImageLoadFailed(true)}
                        className={`block w-full h-full ${brandImageLoadFailed ? 'object-contain p-8' : `object-cover ${isRtl ? 'object-[50%_45%]' : 'object-[50%_45%]'} scale-[1.06]`}`}
                    />
                </div>

                {/* Right Side - Login Form with entrance animation */}
                <div className="w-full md:w-7/12 p-6 md:p-8 lg:p-10 flex flex-col justify-center bg-white dark:bg-gray-900 animate-fadeInUp">
                    <div className="max-w-md mx-auto w-full">
                        {/* Personalized Greeting */}
                        <div className="text-center mb-6">
                            <h2 className={`text-3xl font-bold text-gray-900 dark:text-white mb-3 ${rtlClass} !text-center`}>
                                {doctorDisplayName ? t('login.welcomeNamed', { name: doctorDisplayName }) : t('login.welcome')}
                            </h2>
                            <p className={`text-sm text-gray-500 dark:text-gray-400 ${rtlClass} !text-center`}>{t('login.subtitle')}</p>
                        </div>

                        {/* Account Picker Trigger */}
                        {accounts.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setShowAccountPicker(true)}
                                    className="w-full mb-6 p-3 rounded-2xl border border-blue-100 dark:border-blue-900/30 bg-blue-50/50 dark:bg-blue-900/10 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all flex items-center justify-between group"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm group-hover:scale-110 transition-transform">
                                        <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                                    </div>
                                    <div className={isRtl ? 'text-right' : 'text-left'}>
                                        <span className={`block text-sm font-bold text-gray-900 dark:text-white ${rtlClass}`}>
                                            {t('login.chooseAccountTitle')}
                                        </span>
                                        <span className={`block text-xs text-gray-500 dark:text-gray-400 ${rtlClass}`}>
                                            {accounts.length} {t('login.accountsSaved')}
                                        </span>
                                    </div>
                                </div>
                                <ChevronRight className={`w-5 h-5 text-gray-400 group-hover:text-blue-500 transition-colors ${i18n.dir() === 'rtl' ? 'rotate-180' : ''}`} />
                            </button>
                        )}

                        <form onSubmit={handleLogin} className="space-y-5">
                            {/* Username Field */}
                            <div>
                                <label className={`block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1.5 ml-1 ${rtlClass}`}>
                                    {t('label.username')}
                                </label>
                                <input
                                    type="text"
                                    value={username}
                                    autoComplete="username"
                                    maxLength={LOGIN_USERNAME_MAX_LENGTH}
                                    onChange={(e) => {
                                        explicitInteractionRef.current = true;
                                        setUsername(clampLoginUsername(e.target.value));
                                    }}
                                    onBlur={() => handleBlur('username')}
                                    placeholder={t('placeholder.username')}
                                    className={`appearance-none block w-full h-[50px] px-5 rounded-[12px] border bg-white dark:bg-gray-800
                                    text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:shadow-sm
                                    transition-all duration-200 ${rtlClass}
                                    ${touched.username && !username.trim() ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'}`}
                                />
                                {touched.username && !username.trim() && (
                                    <p className={`mt-1 text-sm text-red-500 ml-1 ${rtlClass}`}>{t('errors.usernameRequired')}</p>
                                )}
                            </div>

                            {/* Password Field */}
                            <div>
                                <label className={`block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1.5 ml-1 ${rtlClass}`}>
                                    {t('label.password')}
                                </label>
                                <div className="relative">
                                    <input
                                        ref={passwordInputRef}
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        maxLength={LOGIN_PASSWORD_MAX_LENGTH}
                                        autoComplete="current-password"
                                        onChange={(e) => {
                                            explicitInteractionRef.current = true;
                                            setPassword(e.target.value);
                                        }}
                                        onBlur={() => handleBlur('password')}
                                        placeholder={t('placeholder.password')}
                                        className={`appearance-none block w-full h-[50px] px-5 rounded-[12px] border bg-white dark:bg-gray-800
                                        text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:shadow-sm
                                        transition-all duration-200 pr-12
                                        ${touched.password && !password ? 'border-red-500' : 'border-gray-200 dark:border-gray-700'}`}
                                    />
                                    <button
                                        type="button"
                                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 focus:outline-none transition-colors"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label="Toggle password visibility"
                                    >
                                        {showPassword ? (
                                            <Eye className="w-5 h-5" />
                                        ) : (
                                            <EyeOff className="w-5 h-5" />
                                        )}
                                    </button>
                                </div>
                                {touched.password && !password && (
                                    <p className="mt-1 text-sm text-red-500 ml-1">{t('errors.passwordRequired')}</p>
                                )}
                            </div>

                            {/* Error Message */}
                            {error && (
                                <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-300 text-sm font-medium text-center animate-shake">
                                    {error}
                                </div>
                            )}

                            {/* Forgot Password Link & Support */}
                            <div className="flex items-center justify-between">
                                <button
                                    type="button"
                                    onClick={() => setShowSupportModal(true)}
                                    className="text-sm font-medium text-gray-600 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
                                >
                                    {t('support.title')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowRecoveryFlow(true)}
                                    className="text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                                >
                                    {t('login.forgotPassword')}
                                </button>
                            </div>

                            {/* Login Button */}
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                onClick={() => {
                                    explicitInteractionRef.current = true;
                                }}
                                className={`w-full h-[50px] rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold shadow-lg hover:shadow-blue-500/30 transform hover:-translate-y-0.5 transition-all duration-200 flex items-center justify-center
                                ${isSubmitting ? 'opacity-75 cursor-wait' : ''}`}
                            >
                                {isSubmitting ? (
                                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                ) : (
                                    t('btn.login')
                                )}
                            </button>

                            {/* Create Account Link */}
                            <div className="text-center mt-4 pt-4 border-t border-gray-100 dark:border-gray-700/50">
                                <p className={`text-gray-600 dark:text-gray-400 text-sm`} dir={isRtl ? 'rtl' : 'ltr'}>
                                    {t('login.noAccount')}
                                    <button
                                        type="button"
                                        onClick={handleCreateAccount}
                                        className="mx-2 font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                                    >
                                        {t('login.createAccount')}
                                    </button>
                                </p>
                                {createAccountMessage && (
                                    <p className={`mt-3 text-xs text-amber-700 dark:text-amber-400 ${rtlClass}`}>
                                        {createAccountMessage}
                                    </p>
                                )}

                                {/* Security Note - Enhanced Pill Style */}
                                <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 text-xs sm:text-sm rounded-xl px-4 py-2.5 flex items-center justify-center gap-2">
                                    <Info className="w-4 h-4 flex-shrink-0" />
                                    <span className={rtlClass}>{t('security.note')}</span>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            {/* Modal Components */}
            <AccountPickerModal
                isOpen={showAccountPicker}
                onClose={() => setShowAccountPicker(false)}
                accounts={accounts}
                onSelectAccount={handleSelectAccount}
                onDeleteAccount={(acc) => {
                    setAccountToDelete(acc);
                    setShowDeleteModal(true);
                }}
                currentUsername={username}
                onCreateAccount={handleCreateAccount}
            />

            <SupportModal 
                isOpen={showSupportModal} 
                onClose={() => setShowSupportModal(false)} 
            />

            {/* Recovery Flow Modal */}
            {showRecoveryFlow && (
                <RecoveryFlowModal 
                    initialUsername={username}
                    onClose={() => setShowRecoveryFlow(false)}
                />
            )}

            {/* Confirm Delete Account Modal */}
            <ConfirmDeleteAccountModal
                isOpen={showDeleteModal}
                accountLabel={accountToDelete ? (i18n.language.startsWith('en') ? (accountToDelete.doctorNameEn || accountToDelete.doctorNameLocal || accountToDelete.username) : (accountToDelete.doctorNameLocal || accountToDelete.doctorNameEn || accountToDelete.username)) : ''}
                onClose={() => {
                    setShowDeleteModal(false);
                    setAccountToDelete(null);
                }}
                onConfirm={handleDeleteAccount}
            />

            {/* Custom CSS for entrance animation */}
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
                    animation: fadeInUp 0.25s ease-out;
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .animate-fadeIn {
                    animation: fadeIn 0.2s ease-out;
                }
                @keyframes shake {
                    0%, 100% { transform: translateX(0); }
                    10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
                    20%, 40%, 60%, 80% { transform: translateX(5px); }
                }
                .animate-shake {
                    animation: shake 0.5s ease-in-out;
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

export default LoginPage;
