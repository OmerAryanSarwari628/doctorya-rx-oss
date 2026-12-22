import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AuthService } from '../services/AuthService';
import { generateRecoveryKey, hashRecoveryKey } from '../utils/recoveryKey';
import { useTranslation } from 'react-i18next';
import { Upload, X, ArrowLeft, Key, AlertTriangle } from 'lucide-react';

import FloatingToggles from '../components/FloatingToggles';
import useSingleLineCaretVisibility from '../hooks/useSingleLineCaretVisibility';
import { getSingleLineTextDirection } from '../utils/singleLineTextDirection';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../utils/passwordPolicy';

const SIGNUP_STANDARD_MAX_LENGTH = 100;
const SIGNUP_ADDITIONAL_INFO_MAX_LENGTH = 350;
const SIGNUP_PASSWORD_MIN_LENGTH = PASSWORD_MIN_LENGTH;
const SIGNUP_STANDARD_FIELDS = new Set([
    'clinicNameEn',
    'clinicNameLocal',
    'doctorNameEn',
    'doctorNameLocal',
    'specialtyEn',
    'specialtyLocal',
    'address',
    'phone',
    'whatsapp',
    'footerMessage',
    'username'
]);
const SIGNUP_ADDITIONAL_INFO_FIELDS = new Set(['additionalInfoEn', 'additionalInfoLocal']);
const limitByCharacters = (value, maxLength) => Array.from(String(value || '')).slice(0, maxLength).join('');

// --- Helper Components (Defined OUTSIDE to prevent focus loss) ---

const RecoveryKeyModal = ({ recoveryKey, onClose }) => {
    const { t, i18n } = useTranslation();
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';
    const [copyStatus, setCopyStatus] = useState('');
    const inputRef = useRef(null);
    const timeoutRef = useRef(null);

    useEffect(() => {
        return () => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
        };
    }, []);

    const showStatus = (status) => {
        setCopyStatus(status);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => setCopyStatus(''), 1500);
    };

    const handleCopy = async () => {
        if (navigator.clipboard) {
            try {
                await navigator.clipboard.writeText(recoveryKey);
                showStatus('copied');
                return;
            } catch (e) {
            }
        }
        if (inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        }
        showStatus('hint');
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn">
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 max-w-md w-full border border-gray-100 dark:border-gray-700 shadow-2xl transform scale-100 transition-all text-center">
                
                <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-6 text-blue-600 dark:text-blue-400">
                    <Key className="w-10 h-10" />
                </div>

                <h3 className={`text-2xl font-bold text-gray-900 dark:text-white mb-2 ${rtlClass}`}>
                    {t('recovery.keyTitle')}
                </h3>
                
                <p className={`text-gray-500 dark:text-gray-400 mb-6 ${rtlClass}`}>
                    {t('recovery.keyBody')}
                </p>

                <div className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl p-4 mb-6">
                    <div className="flex items-center gap-3">
                        <input
                            ref={inputRef}
                            readOnly
                            value={recoveryKey}
                            className="flex-1 bg-transparent text-xl font-mono font-bold text-blue-600 dark:text-blue-400 tracking-wider break-all text-center outline-none"
                        />
                        <button
                            type="button"
                            onClick={handleCopy}
                            aria-label={t('recovery.copyAria')}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
                        >
                            {t('recovery.copyButton')}
                        </button>
                    </div>
                    {copyStatus && (
                        <div className={`mt-2 text-xs font-medium ${copyStatus === 'copied' ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'} ${rtlClass}`}>
                            {copyStatus === 'copied' ? t('recovery.copiedToast') : t('recovery.copyFallbackHint')}
                        </div>
                    )}
                </div>

                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/30 rounded-xl p-4 mb-8 flex items-start text-left">
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-500 mt-0.5 mr-3 flex-shrink-0" />
                    <p className={`text-sm text-amber-800 dark:text-amber-200 font-medium ${rtlClass}`}>
                        {t('recovery.keyWarning')}
                    </p>
                </div>

                <button
                    onClick={onClose}
                    className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                >
                    {t('recovery.savedButton')}
                </button>
            </div>
        </div>
    );
};

const StepperIndicator = ({ currentStep, totalSteps }) => {
    return (
        <div className="flex items-center justify-center mb-8">
            {[...Array(totalSteps)].map((_, index) => {
                const stepNum = index + 1;
                const isActive = stepNum === currentStep;
                const isCompleted = stepNum < currentStep;

                return (
                    <React.Fragment key={stepNum}>
                        <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 font-bold transition-all duration-300
                            ${isActive
                                ? 'bg-blue-600 border-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.5)] scale-110 ring-2 ring-blue-100 dark:ring-blue-900'
                                : isCompleted
                                    ? 'bg-green-500 border-green-500 text-white'
                                    : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-600 text-gray-400 dark:text-gray-500'
                            }`}
                        >
                            {isCompleted ? (
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            ) : (
                                stepNum
                            )}
                        </div>
                        {stepNum < totalSteps && (
                            <div className={`w-12 h-1 mx-2 rounded-full transition-colors duration-300
                                ${isCompleted ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'}`}
                            />
                        )}
                    </React.Fragment>
                );
            })}
            {/* Recovery Key Modal - REMOVED from here */}
        </div>
    );
};

const ErrorMessage = ({ message }) => {
    if (!message) return null;
    return (
        <div className="flex items-center mt-1 text-xs text-red-500 font-medium ml-1 animate-pulse">
            <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {message}
        </div>
    );
};

const BilingualField = ({
    labelKey,
    nameEn,
    nameLocal,
    valueEn,
    valueLocal,
    onChange,
    errorEn,
    errorLocal,
    placeholderEn,
    placeholderLocal,
    t,
    multiline = false,
    required = true,
    requiredLabel,
    isRtl
}) => {
    const InputComponent = multiline ? 'textarea' : 'input';
    const heightClass = multiline ? 'min-h-[100px] py-3 resize-y' : 'h-[52px]';
    const rtlClass = isRtl ? 'rtlText' : '';
    const englishInputRef = useRef(null);
    const localInputRef = useRef(null);
    useSingleLineCaretVisibility(englishInputRef, valueEn);
    useSingleLineCaretVisibility(localInputRef, valueLocal);

    return (
        <div className="space-y-3">
            <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 ml-1 ${rtlClass}`}>
                {t(labelKey)} 
                {required && <span className="text-red-500">*</span>}
                {requiredLabel && <span className="text-blue-600 dark:text-blue-400 text-xs ml-2 font-medium bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-md">{requiredLabel}</span>}
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* English Field */}
                <div className="relative w-full min-w-0">
                    <InputComponent
                        ref={multiline ? undefined : englishInputRef}
                        name={nameEn}
                        type={multiline ? undefined : "text"}
                        value={valueEn}
                        dir={multiline ? undefined : getSingleLineTextDirection(valueEn)}
                        onChange={onChange}
                        placeholder={placeholderEn}
                        className={`appearance-none block w-full ${heightClass} px-5 rounded-[14px] border 
                            ${errorEn ? 'border-red-500 bg-red-50/10' : 'border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50'}
                            text-gray-900 dark:text-white font-medium placeholder:text-left placeholder:font-normal placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white dark:focus:bg-gray-800
                            transition-all duration-200 shadow-sm hover:border-blue-300/50 dark:hover:border-blue-700/50 ${isRtl && multiline ? 'signup-rtl-input' : ''}`}
                    />
                    <ErrorMessage message={errorEn} />
                </div>

                {/* Local Field */}
                <div className="relative w-full min-w-0">
                    <InputComponent
                        ref={multiline ? undefined : localInputRef}
                        name={nameLocal}
                        type={multiline ? undefined : "text"}
                        value={valueLocal}
                        dir={multiline ? undefined : getSingleLineTextDirection(valueLocal)}
                        onChange={onChange}
                        placeholder={placeholderLocal}
                        className={`appearance-none block w-full ${heightClass} px-5 rounded-[14px] border border-blue-100 dark:border-blue-900/30 bg-blue-50/20 dark:bg-blue-900/10
                            text-gray-900 dark:text-white font-medium placeholder:font-normal placeholder-gray-600 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white dark:focus:bg-gray-800
                            transition-all duration-200 shadow-sm hover:border-blue-300/50 dark:hover:border-blue-700/50 ${isRtl && multiline ? 'signup-rtl-input' : ''}`}
                    />
                    <ErrorMessage message={errorLocal} />
                </div>
            </div>
        </div>
    );
};

const StandardField = ({ label, name, type = "text", value, onChange, onBlur, onPaste, onDrop, error, placeholder, required = false, readOnly = false, className = '', isRtl, autoComplete, dir, maxLength }) => {
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password';
    const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;
    const rtlClass = isRtl ? 'rtlText' : '';
    const inputRef = useRef(null);
    const inputDirection = dir === 'auto' ? getSingleLineTextDirection(value) : dir;
    useSingleLineCaretVisibility(inputRef, value);

    return (
        <div>
            <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ml-1 ${rtlClass}`}>
                {label} {required && <span className="text-red-500">*</span>}
            </label>
            <div className="relative group">
                <input
                    ref={inputRef}
                    name={name}
                    type={inputType}
                    value={value}
                    maxLength={maxLength}
                    autoComplete={autoComplete}
                    dir={inputDirection}
                    onChange={onChange}
                    onBlur={onBlur}
                    onPaste={onPaste}
                    onDrop={onDrop}
                    placeholder={placeholder}
                    readOnly={readOnly}
                    className={`appearance-none block w-full h-[52px] px-5 rounded-[14px] border 
                    ${error ? 'border-red-500 bg-red-50/10' : 'border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50'}
                    ${readOnly ? 'bg-gray-100 dark:bg-gray-900 cursor-not-allowed opacity-70' : ''}
                    ${className}
                    text-gray-900 dark:text-white font-medium placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white dark:focus:bg-gray-800
                    transition-all duration-200 shadow-sm hover:border-blue-300/50 dark:hover:border-blue-700/50 ${isPassword ? 'pr-12' : ''}`}
                />
                {isPassword && !readOnly && (
                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 focus:outline-none transition-colors p-1 rounded-full hover:bg-blue-50 dark:hover:bg-gray-700"
                    >
                        {showPassword ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                        ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                            </svg>
                        )}
                    </button>
                )}
            </div>
            <ErrorMessage message={error} />
        </div>
    );
};

// Signup Branding Panel Component
const SignupBrandPanel = ({ step, customContent, formData }) => {
    const { t, i18n } = useTranslation();
    const [failedBannerSrc, setFailedBannerSrc] = useState(null);
    
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';

    const stepContent = {
        1: {
            title: t('section.clinicInfo'),
            subtitle: t('section.clinicInfoSub'),
            showFeatures: true
        },
        2: {
            title: t('signup.brand.step2Title'),
            subtitle: t('signup.brand.step2Subtitle')
        },
        3: {
            title: t('signup.brand.step3Title'),
            subtitle: t('signup.brand.step3Subtitle')
        }
    };

    const content = customContent || stepContent[step];
    const banner = step === 1
        ? { src: '/signup_step1_banner.jpeg', width: 501, height: 710 }
        : step === 2
            ? { src: '/signup_step2_banner.jpeg', width: 509, height: 717 }
            : step === 3
                ? { src: '/signup_step3_banner_optimized.jpg', width: 768, height: 1152 }
                : { src: '/pwa-512x512-v2.png', width: 512, height: 512 };
    const bannerLoadFailed = failedBannerSrc === banner.src;

    return (
        <div className="bg-gradient-to-br from-blue-50/80 to-blue-100/50 dark:from-gray-800/80 dark:to-gray-800/60 rounded-3xl p-5 border border-blue-100/50 dark:border-gray-700/50 h-full flex flex-col overflow-hidden">
            <div className="flex-1 flex flex-col min-h-0">
                {/* Brand Tagline */}
                <div className="text-center mb-4">
                    <div className="inline-flex items-center px-3 py-1.5 rounded-full bg-blue-600 text-white text-[11px] font-bold shadow-sm">
                        {t('signup.brand.tagline')}
                    </div>
                </div>

                {/* Banner Illustration */}
                <div className={`${step === 2 || step === 3 ? 'mb-4' : 'mb-6'} rounded-xl overflow-hidden shadow-sm border border-blue-100/50 dark:border-gray-700/50 flex-shrink-0 bg-blue-50/50 dark:bg-gray-800/50 flex items-center justify-center ${step === 1 ? 'w-full aspect-[3/4]' : step === 2 ? 'w-full aspect-[4/5]' : step === 3 ? 'w-full aspect-[5/6]' : ''}`}>
                    <img
                        src={bannerLoadFailed ? '/pwa-512x512-v2.png' : banner.src}
                        alt="Doctorya-RX"
                        width={banner.width}
                        height={banner.height}
                        loading="eager"
                        onError={() => setFailedBannerSrc(banner.src)}
                        className={`transform hover:scale-105 transition-transform duration-500 ${bannerLoadFailed ? 'w-full h-full object-contain p-6' : step === 1 || step === 2 || step === 3 ? 'w-full h-full object-cover object-center' : 'w-full h-auto object-cover max-h-48 object-center'}`}
                    />
                </div>

                {/* Step-specific heading area */}
                {step === 1 ? (
                    <div className="mb-5 w-full flex justify-center">
                        <h3
                            dir={isRtl ? 'rtl' : 'ltr'}
                            className="w-full text-center text-xl font-extrabold text-gray-900 dark:text-white leading-tight"
                        >
                            {t('feature.withBrand')}
                        </h3>
                    </div>
                ) : (
                    <div className={`${step === 3 ? 'mb-4' : 'mb-5'} text-center`} dir={isRtl ? 'rtl' : 'ltr'}>
                        <h3 className="text-xl font-extrabold text-gray-900 dark:text-white mb-2 leading-tight">
                            {content.title}
                        </h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed line-clamp-3">
                            {content.subtitle}
                        </p>
                    </div>
                )}

                {/* Feature Bullets for Step 1 */}
                {content.showFeatures && (
                    <div className="flex-1 flex flex-col justify-start items-center space-y-3 mb-4 min-h-0 overflow-y-auto">
                        <div className={`flex items-center justify-center gap-3 w-full ${isRtl ? 'flex-row-reverse' : ''}`}>
                            <div className="flex-shrink-0 w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <svg className="w-3 h-3 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <span className={`text-sm font-medium text-gray-700 dark:text-gray-200 ${isRtl ? 'text-right' : 'text-left'}`}>{t('feature.track')}</span>
                        </div>
                        <div className={`flex items-center justify-center gap-3 w-full ${isRtl ? 'flex-row-reverse' : ''}`}>
                            <div className="flex-shrink-0 w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <svg className="w-3 h-3 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <span className={`text-sm font-medium text-gray-700 dark:text-gray-200 ${isRtl ? 'text-right' : 'text-left'}`}>{t('feature.offline')}</span>
                        </div>
                        <div className={`flex items-center justify-center gap-3 w-full ${isRtl ? 'flex-row-reverse' : ''}`}>
                            <div className="flex-shrink-0 w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <svg className="w-3 h-3 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <span className={`text-sm font-medium text-gray-700 dark:text-gray-200 ${isRtl ? 'text-right' : 'text-left'}`}>{t('feature.print')}</span>
                        </div>
                        <div className={`flex items-center justify-center gap-3 w-full ${isRtl ? 'flex-row-reverse' : ''}`}>
                            <div className="flex-shrink-0 w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <svg className="w-3 h-3 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                            <span className={`text-sm font-medium text-gray-700 dark:text-gray-200 ${isRtl ? 'text-right' : 'text-left'}`}>{t('feature.records')}</span>
                        </div>
                    </div>
                )}

                {/* Required Fields Note for Step 1 */}
                {content.showFeatures && (
                    <div className="mt-auto pt-4 border-t border-blue-200/50 dark:border-gray-700/50 flex-shrink-0">
                        <div className="flex items-center text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                            <svg className="w-3.5 h-3.5 mr-1.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            {t('validation.requiredFieldsNote')}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

// --- Main Component ---

const SignUpPage = () => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const { user, loading } = useAuth();
    
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';

    const [searchParams] = useSearchParams();
    const isEditMode = searchParams.get('mode') === 'edit';

    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        // Step 1: Clinic & Doctor
        clinicNameEn: '', clinicNameLocal: '',
        doctorNameEn: '', doctorNameLocal: '',
        specialtyEn: '', specialtyLocal: '',
        additionalInfoEn: '', additionalInfoLocal: '',
        clinicLogoDataUrl: '',

        // Step 2: Contact
        address: '', phone: '', whatsapp: '', footerMessage: '',

        // Step 3: Credentials
        username: '', password: '', confirmPassword: ''
    });

    // Load existing data if in Edit Mode
    useEffect(() => {
        if (loading) return; // Wait for auth to initialize

        if (isEditMode) {
            // Use user from context instead of AuthService.getCurrentUser() (which is null)
            if (user) {
                setFormData(prev => ({
                    ...prev,
                    clinicNameEn: user.clinicNameEn || '',
                    clinicNameLocal: user.clinicNameLocal || '',
                    doctorNameEn: user.doctorNameEn || '',
                    doctorNameLocal: user.doctorNameLocal || '',
                    specialtyEn: user.specialtyEn || '',
                    specialtyLocal: user.specialtyLocal || '',
                    additionalInfoEn: user.additionalInfoEn || '',
                    additionalInfoLocal: user.additionalInfoLocal || '',
                    clinicLogoDataUrl: user.clinicLogoDataUrl || '',
                    
                    address: user.address || '',
                    phone: user.phone || '',
                    whatsapp: user.whatsapp || '',
                    footerMessage: user.footerMessage || '',
                    
                    username: user.username || '',
                    password: '', // Don't prefill password
                    confirmPassword: ''
                }));
            } else {
                // If no user but in edit mode, redirect to login
                navigate('/login');
            }
        }
    }, [isEditMode, navigate, user, loading]);

    const [errors, setErrors] = useState({});
    const [submitError, setSubmitError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [logoError, setLogoError] = useState('');

    // Track which fields have been touched (for Step 3 validation UX)
    const [touched, setTouched] = useState({});
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [recoveryKey, setRecoveryKey] = useState('');
    const [showRecoveryModal, setShowRecoveryModal] = useState(false);
    const logoInputRef = useRef(null);
    const mountedRef = useRef(true);

    // Scroll to top and reset validation state on step change
    useEffect(() => {
        mountedRef.current = true;
        return () => { mountedRef.current = false; };
    }, []);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        setTouched({});
        setSubmitAttempted(false);
        setErrors({});
    }, [step]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        let nextValue = value;
        if (SIGNUP_ADDITIONAL_INFO_FIELDS.has(name)) {
            nextValue = limitByCharacters(value, SIGNUP_ADDITIONAL_INFO_MAX_LENGTH);
        } else if (SIGNUP_STANDARD_FIELDS.has(name)) {
            nextValue = limitByCharacters(value, SIGNUP_STANDARD_MAX_LENGTH);
        }
        setFormData(prev => ({ ...prev, [name]: nextValue }));

        // Clear specific error when user types
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }));
        }
    };

    const handleLogoUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type (PNG, JPG, SVG)
        const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
        if (!validTypes.includes(file.type)) {
            setLogoError(t('signup.logoErrorType'));
            e.target.value = '';
            return;
        }

        // Validate file size (1MB)
        const maxSize = 1024 * 1024;
        if (file.size > maxSize) {
            setLogoError(t('signup.logoErrorSize'));
            e.target.value = '';
            return;
        }

        // Convert to base64
        const reader = new FileReader();
        reader.onloadend = () => {
            const dataUrl = reader.result;
            setFormData(prev => ({ ...prev, clinicLogoDataUrl: dataUrl }));
            setLogoError('');
        };
        reader.onerror = () => {
            setLogoError(t('signup.logoErrorRead'));
        };
        reader.readAsDataURL(file);
    };

    const handleRemoveLogo = () => {
        setFormData(prev => ({ ...prev, clinicLogoDataUrl: '' }));
        setLogoError('');
        if (logoInputRef.current) {
            logoInputRef.current.value = '';
        }
    };

    const handleBlur = (e) => {
        const { name } = e.target;
        // Mark field as touched
        setTouched(prev => ({ ...prev, [name]: true }));

        // Validate this specific field if on Step 3
        if (step === 3) {
            validateStep3Field(name);
        }
    };

    const validateStep3Field = (fieldName) => {
        const newErrors = { ...errors };

        if (fieldName === 'username') {
            if (!formData.username.trim()) {
                newErrors.username = 'errors.usernameRequired';
            } else {
                delete newErrors.username;
            }
        }

        if (fieldName === 'password') {
            if (!isEditMode && !formData.password) {
                newErrors.password = 'errors.passwordRequired';
            } else if (formData.password && formData.password.length < SIGNUP_PASSWORD_MIN_LENGTH) {
                newErrors.password = 'errors.passwordMinLength';
            } else {
                delete newErrors.password;
            }
            // Also revalidate confirmPassword if it's been touched
            if (touched.confirmPassword || submitAttempted) {
                if (formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword) {
                    newErrors.confirmPassword = 'validation.passwordMismatch';
                } else {
                    delete newErrors.confirmPassword;
                }
            }
        }

        if (fieldName === 'confirmPassword') {
            if (!isEditMode && !formData.confirmPassword) {
                newErrors.confirmPassword = 'errors.confirmPasswordRequired';
            } else if (isEditMode && formData.password && !formData.confirmPassword) {
                newErrors.confirmPassword = 'errors.confirmPasswordRequired';
            } else if (formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword) {
                newErrors.confirmPassword = 'validation.passwordMismatch';
            } else {
                delete newErrors.confirmPassword;
            }
        }

        setErrors(newErrors);
    };

    const validateStep1 = () => {
        const newErrors = {};
        
        const clinicNameEn = formData.clinicNameEn.trim();
        const clinicNameLocal = formData.clinicNameLocal.trim();
        const doctorNameEn = formData.doctorNameEn.trim();
        const doctorNameLocal = formData.doctorNameLocal.trim();

        const clinicChosen = clinicNameEn || clinicNameLocal;
        const doctorChosen = doctorNameEn || doctorNameLocal;

        // 1) Must have at least one group chosen (Clinic OR Doctor)
        if (!clinicChosen && !doctorChosen) {
            // Set group error on the first field (Clinic Name En) to show it at the top
            newErrors.clinicNameEn = 'validation.groupErrorClinicDoctor';
        }

        // 2) Validation Relaxed: Single-language entry is now allowed.
        // We only check if NO fields are filled at all (handled by rule #1).
        // Individual bilingual pairing is no longer enforced.
        
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const validateStep2 = () => {
        const newErrors = {};
        if (!formData.address.trim()) newErrors.address = 'validation.address';
        if (!formData.phone.trim()) newErrors.phone = 'validation.phone';
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const validateStep3 = () => {
        const newErrors = {};
        if (!formData.username.trim()) newErrors.username = 'errors.usernameRequired';
        
        if (!isEditMode) {
            if (!formData.password) newErrors.password = 'errors.passwordRequired';
            else if (formData.password.length < SIGNUP_PASSWORD_MIN_LENGTH) newErrors.password = 'errors.passwordMinLength';
            if (!formData.confirmPassword) newErrors.confirmPassword = 'errors.confirmPasswordRequired';
        } else if (formData.password && formData.password.length < SIGNUP_PASSWORD_MIN_LENGTH) {
            newErrors.password = 'errors.passwordMinLength';
        }
        if (isEditMode && formData.password && !formData.confirmPassword) {
            newErrors.confirmPassword = 'errors.confirmPasswordRequired';
        }
        
        // Only show password mismatch if both fields have values
        if (formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword) {
            newErrors.confirmPassword = 'validation.passwordMismatch';
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const getFieldError = (fieldName) => {
        if (submitAttempted || touched[fieldName]) {
            return errors[fieldName] ? t(errors[fieldName]) : '';
        }
        return '';
    };

    const handleNext = () => {
        let isValid = false;
        if (step === 1) isValid = validateStep1();
        if (step === 2) isValid = validateStep2();

        if (isValid) {
            setStep(prev => prev + 1);
            // Reset validation state for the new step
            setTouched({});
            setSubmitAttempted(false);
            setErrors({});
        }
    };

    const handleBack = () => {
        setStep(prev => prev - 1);
        // Reset validation state
        setTouched({});
        setSubmitAttempted(false);
        setErrors({});
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // If not on the last step, treat Enter key as "Next"
        if (step < 3) {
            handleNext();
            return;
        }

        setSubmitError('');
        setSubmitAttempted(true);

        if (!validateStep3()) return;

        setIsSubmitting(true);

        try {
            // Simulate slight delay for UX
            await new Promise(resolve => setTimeout(resolve, 800));

            let result;
            
            if (isEditMode) {
                // In edit mode, we update the profile directly without checking doctor count
                result = await AuthService.updateProfile({
                    ...formData,
                    username: formData.username.trim()
                });

                if (result.success) {
                    // Navigate back to app on success
                    navigate('/app');
                    return; // Stop execution here to avoid falling into error block
                }
            } else {
                // Normal registration flow
                result = await AuthService.register({
                    ...formData,
                    username: formData.username.trim()
                });

                if (result.success) {
                    // Generate and store recovery key
                    try {
                        const key = generateRecoveryKey();
                        const hash = await hashRecoveryKey(key);
                        await AuthService.storeRecoveryHash(formData.username.trim(), hash);
                        
                        setRecoveryKey(key);
                        setShowRecoveryModal(true);
                        setIsSubmitting(false); // Stop loading to show modal
                        return; // Stop execution, wait for user to close modal
                    } catch (err) {
                        console.error('Failed to generate recovery key', err);
                        // Fallback to login if key generation fails (shouldn't happen)
                        navigate('/login');
                        return;
                    }
                }
            }

            // Handle errors if success was false
            if (result && !result.success) {
                if (result.code === 'MAX_DOCTORS_REACHED') {
                    setSubmitError(t('common.maxDoctors'));
                } else if (result.message === 'Username already exists') {
                    setSubmitError(t('errors.usernameExists'));
                } else {
                    setSubmitError(result.message || t('common.operationFailed'));
                }
            }
        } catch (error) {
            console.error('SignUpPage: Submit failed', error);
            setSubmitError(error.message || t('common.unexpectedError'));
        } finally {
            // Always stop loading when done (whether success or error)
            // If navigating away, component unmounts anyway, but good practice to reset
            if (mountedRef.current) {
                setIsSubmitting(false);
            }
        }
    };

    return (
        <div className="min-h-screen bg-cover bg-center bg-no-repeat relative font-sans"
            >
            <style>{`
                .local-ltr {
                    text-align: left !important;
                    direction: ltr !important;
                    unicode-bidi: plaintext !important;
                }
                .signup-rtl-input {
                    text-align: right !important;
                    direction: rtl !important;
                }
                .signup-rtl-input::placeholder {
                    text-align: right !important;
                    direction: rtl !important;
                }
            `}</style>

            {/* Overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-50/90 to-white/80 dark:from-gray-900/95 dark:to-gray-800/90 backdrop-blur-sm"></div>

            {/* Top Controls */}
            <FloatingToggles />

            <div className="relative z-10 mx-auto px-4 py-8 sm:py-12 sm:px-6 lg:px-8 flex flex-col min-h-screen justify-center transition-all duration-300 max-w-5xl">

                {/* Main Card */}
                <div className="bg-white/80 dark:bg-gray-800/60 backdrop-blur-xl rounded-[24px] shadow-[0_20px_40px_-5px_rgba(0,0,0,0.1)] border border-white/50 dark:border-gray-700 p-4 sm:p-6 relative overflow-hidden">

                    {/* Stepper Indicator */}
                    <div className="mb-4">
                        <StepperIndicator currentStep={step} totalSteps={3} />
                    </div>

                    <form onSubmit={handleSubmit}>
                        {/* STEP 1: Clinic & Doctor */}
                        {step === 1 && (
                            <div className="animate-fadeIn">
                                {/* Two-column grid on desktop, single column on mobile */}
                                <div className="lg:grid lg:grid-cols-[35%_65%] lg:gap-8 lg:items-stretch">

                                    {/* Left Branding Panel - Desktop Only */}
                                    <div className="hidden lg:block">
                                        <SignupBrandPanel step={1} formData={formData} />
                                    </div>

                                    {/* Right Form Fields */}
                                    <div className="space-y-4 px-2 lg:pl-4 lg:pr-8 pt-1">
                                        {/* Mobile Title - Shown only on mobile */}
                                        <div className="lg:hidden text-center mb-6">
                                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t('section.clinicInfo')}</h2>
                                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('section.clinicInfoSub')}</p>
                                        </div>

                                        {/* Branding Micro-text */}
                                        <div className="hidden lg:block mb-4 pb-3 border-b border-gray-100 dark:border-gray-700/50 text-center">
                                            <h3 className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                                                {t('section.clinicInfo')}
                                            </h3>
                                            <p className="text-xs text-gray-400 dark:text-gray-500">
                                                {t('section.clinicInfoNote')}
                                            </p>
                                        </div>

                                        {/* All Form Fields */}
                                        <div className="space-y-4">
                                            <BilingualField
                                                labelKey="label.clinicName"
                                            nameEn="clinicNameEn" nameLocal="clinicNameLocal"
                                            valueEn={formData.clinicNameEn} valueLocal={formData.clinicNameLocal}
                                            onChange={handleChange}
                                            errorEn={errors.clinicNameEn ? t(errors.clinicNameEn) : ''}
                                            errorLocal={errors.clinicNameLocal ? t(errors.clinicNameLocal) : ''}
                                            placeholderEn={t('placeholder.clinicNameEn')} placeholderLocal={t('placeholders.localShort')}
                                            t={t}
                                            required={false}
                                            isRtl={isRtl}
                                        />
                                        <BilingualField
                                            labelKey="label.doctorName"
                                            nameEn="doctorNameEn" nameLocal="doctorNameLocal"
                                            valueEn={formData.doctorNameEn} valueLocal={formData.doctorNameLocal}
                                            onChange={handleChange}
                                            errorEn={errors.doctorNameEn ? t(errors.doctorNameEn) : ''}
                                            errorLocal={errors.doctorNameLocal ? t(errors.doctorNameLocal) : ''}
                                            placeholderEn={t('placeholder.doctorNameEn')} placeholderLocal={t('placeholders.localShort')}
                                            t={t}
                                            required={false}
                                            isRtl={isRtl}
                                        />
                                        <BilingualField
                                            labelKey="label.specialty"
                                            nameEn="specialtyEn" nameLocal="specialtyLocal"
                                            valueEn={formData.specialtyEn} valueLocal={formData.specialtyLocal}
                                            onChange={handleChange}
                                            errorEn={errors.specialtyEn ? t(errors.specialtyEn) : ''}
                                            errorLocal={errors.specialtyLocal ? t(errors.specialtyLocal) : ''}
                                            placeholderEn={t('placeholder.specialtyEn')} placeholderLocal={t('placeholders.localShort')}
                                            t={t}
                                            required={false}
                                            isRtl={isRtl}
                                        />
                                        <BilingualField
                                            labelKey="label.additionalInfo"
                                            nameEn="additionalInfoEn" nameLocal="additionalInfoLocal"
                                            valueEn={formData.additionalInfoEn} valueLocal={formData.additionalInfoLocal}
                                            onChange={handleChange}
                                            placeholderEn={t('placeholder.additionalInfoEn')} placeholderLocal={t('placeholders.localShort')}
                                            multiline={true}
                                            t={t}
                                            required={false}
                                            isRtl={isRtl}
                                        />

                                        {/* Clinic Logo Upload */}
                                        <div>
                                            <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ml-1 ${rtlClass}`}>
                                                {t('label.clinicLogo')} <span className="text-gray-400 text-xs font-normal">({t('label.optional')})</span>
                                            </label>
                                            <div className={`flex items-center gap-4 ${isRtl ? 'flex-row-reverse' : ''}`}>
                                                {formData.clinicLogoDataUrl && (
                                                    <div className="relative flex-shrink-0">
                                                        <img
                                                            src={formData.clinicLogoDataUrl}
                                                            alt="Clinic Logo Preview"
                                                            className="w-20 h-20 object-contain rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={handleRemoveLogo}
                                                            className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors shadow-sm"
                                                            aria-label={t('signup.removeLogo')}
                                                        >
                                                            <X className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                )}
                                                <div className={`flex-1 ${isRtl ? 'text-right' : ''}`}>
                                                    <input
                                                        type="file"
                                                        ref={logoInputRef}
                                                        accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                                                        onChange={handleLogoUpload}
                                                        className="hidden"
                                                        id="clinic-logo-upload"
                                                    />
                                                    <label
                                                        htmlFor="clinic-logo-upload"
                                                        className={`inline-flex items-center justify-center px-4 py-2 rounded-[14px] border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-200 font-semibold cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isRtl ? 'flex-row-reverse' : ''}`}
                                                    >
                                                        <Upload size={18} className={isRtl ? "ml-2" : "mr-2"} />
                                                        {formData.clinicLogoDataUrl ? t('signup.changeLogo') : t('signup.uploadLogo')}
                                                    </label>
                                                    {logoError && (
                                                        <p className="mt-2 text-sm text-red-500">{logoError}</p>
                                                    )}
                                                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                                        {t('signup.logoHelp')}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* STEP 2: Contact Info - Two Column Layout on Desktop */}
                        {step === 2 && (
                            <div className="animate-fadeIn">
                                {/* Two-column grid on desktop, single column on mobile */}
                                <div className="lg:grid lg:grid-cols-[35%_65%] lg:gap-8 lg:items-stretch">

                                    {/* Left Branding Panel - Desktop Only */}
                                    <div className="hidden lg:block">
                                        <SignupBrandPanel step={2} />
                                    </div>

                                    {/* Right Form Fields */}
                                    <div className="space-y-4 px-2 lg:pl-4 lg:pr-8 pt-1">
                                        {/* Mobile Title - Shown only on mobile */}
                                        <div className="lg:hidden text-center mb-6">
                                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t('section.contactInfo')}</h2>
                                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('section.contactInfoSub')}</p>
                                        </div>

                                        {/* Branding Micro-text */}
                                        <div className="hidden lg:block mb-4 pb-3 border-b border-gray-100 dark:border-gray-700/50 text-center">
                                            <h3 className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                                                {t('section.contactInfo')}
                                            </h3>
                                            <p className="text-xs text-gray-400 dark:text-gray-500">
                                                {t('section.contactInfoSub')}
                                            </p>
                                        </div>

                                        {/* All Form Fields */}
                                        <div className="space-y-4">
                                            <StandardField
                                                label={t('label.address')}
                                            name="address"
                                            value={formData.address}
                                            onChange={handleChange}
                                            error={errors.address ? t(errors.address) : ''}
                                            placeholder={t('placeholder.address')}
                                            required
                                            isRtl={isRtl}
                                            dir="auto"
                                        />
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <StandardField
                                                label={t('label.phone')}
                                                name="phone"
                                                type="text"
                                                value={formData.phone}
                                                onChange={handleChange}
                                                error={errors.phone ? t(errors.phone) : ''}
                                                placeholder={t('placeholder.phone')}
                                                required
                                                isRtl={isRtl}
                                                dir="auto"
                                            />
                                            <StandardField
                                                label={t('label.whatsapp')}
                                                name="whatsapp"
                                                type="text"
                                                value={formData.whatsapp}
                                                onChange={handleChange}
                                                placeholder={t('placeholder.whatsapp')}
                                                isRtl={isRtl}
                                                dir="auto"
                                            />
                                        </div>
                                        <StandardField
                                                label={t('label.footerMessage')}
                                                name="footerMessage"
                                                value={formData.footerMessage}
                                                onChange={handleChange}
                                                placeholder={t('placeholder.footerMessage')}
                                                isRtl={isRtl}
                                                dir="auto"
                                            />
                                        </div>

                                        {/* Info Box */}
                                        <div className="mt-4 p-3 rounded-xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/30 flex items-start">
                                            <svg className="w-4 h-4 text-blue-500 dark:text-blue-400 mt-0.5 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                            <p className={`text-xs text-blue-700 dark:text-blue-300 leading-relaxed ${rtlClass}`}>
                                                {t('section.contactInfoNote')}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* STEP 3: Credentials - Two Column Layout on Desktop */}
                        {step === 3 && (
                            <div className="animate-fadeIn" key="step3">
                                {/* Two-column grid on desktop, single column on mobile */}
                                <div className="lg:grid lg:grid-cols-[35%_65%] lg:gap-8 lg:items-stretch">

                                    {/* Left Branding Panel - Desktop Only */}
                                    <div className="hidden lg:block">
                                        <SignupBrandPanel step={3} />
                                    </div>

                                    {/* Right Form Fields */}
                                    <div className="space-y-4 px-2 lg:pl-4 lg:pr-8 pt-1">
                                        {/* Mobile Title - Shown only on mobile */}
                                        <div className="lg:hidden text-center mb-6">
                                            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t('section.credentials')}</h2>
                                            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('section.credentialsSub')}</p>
                                        </div>

                                        {/* Branding Micro-text */}
                                        <div className="hidden lg:block mb-4 pb-3 border-b border-gray-100 dark:border-gray-700/50 text-center">
                                            <h3 className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                                                {t('section.credentials')}
                                            </h3>
                                            <p className="text-xs text-gray-400 dark:text-gray-500">
                                                {t('section.credentialsSub')}
                                            </p>
                                        </div>

                                        {/* All Form Fields */}
                                        <div className="space-y-4">
                                            <StandardField
                                                label={t('label.username')}
                                                name="username"
                                                value={formData.username}
                                                autoComplete="username"
                                                onChange={handleChange}
                                                onBlur={handleBlur}
                                                error={getFieldError('username')}
                                                placeholder={t('placeholder.username')}
                                                required
                                                readOnly={isEditMode}
                                                className={isEditMode ? "bg-gray-100 dark:bg-gray-800 cursor-not-allowed opacity-70" : ""}
                                                isRtl={isRtl}
                                            />
                                            <StandardField
                                                label={isEditMode ? t('label.newPassword') : t('label.password')}
                                                name="password"
                                                type="password"
                                                value={formData.password}
                                                maxLength={PASSWORD_MAX_LENGTH}
                                                autoComplete="new-password"
                                                onChange={handleChange}
                                                onBlur={handleBlur}
                                                error={getFieldError('password')}
                                                placeholder={isEditMode ? t('placeholder.newPassword') : t('placeholder.password')}
                                                required={!isEditMode}
                                                isRtl={isRtl}
                                            />
                                            <StandardField
                                                label={t('label.confirmPassword')}
                                                name="confirmPassword"
                                                type="password"
                                                value={formData.confirmPassword}
                                                maxLength={PASSWORD_MAX_LENGTH}
                                                autoComplete="new-password"
                                                onChange={handleChange}
                                                onBlur={handleBlur}
                                                onPaste={(e) => e.preventDefault()}
                                                onDrop={(e) => e.preventDefault()}
                                                error={getFieldError('confirmPassword')}
                                                placeholder={t('placeholder.confirmPassword')}
                                                required={!isEditMode}
                                                isRtl={isRtl}
                                            />

                                            {/* Secure Data Message */}
                                            <div className="mt-4 p-3 rounded-xl bg-green-50/50 dark:bg-green-900/10 border border-green-100 dark:border-green-800/30 flex items-start">
                                                <svg className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                                </svg>
                                                <p className={`text-xs text-green-800 dark:text-green-200 leading-relaxed font-medium ${rtlClass}`}>
                                                    {t('security.note')}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Navigation Buttons */}
                        <div className="mt-6 flex justify-between items-center pt-4 border-t border-gray-100 dark:border-gray-700/50">
                            {step > 1 ? (
                                <button
                                    type="button"
                                    onClick={handleBack}
                                    className="px-6 py-2.5 rounded-xl text-gray-600 dark:text-gray-300 font-semibold hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                                >
                                    {t('btn.back')}
                                </button>
                            ) : (
                                isEditMode ? (
                                    <button
                                        type="button"
                                        onClick={() => navigate('/app')}
                                        className="px-6 py-2.5 rounded-xl text-red-600 dark:text-red-400 font-semibold hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                                    >
                                        {t('btn.cancel')}
                                    </button>
                                ) : (
                                    <div className="text-sm text-gray-500 dark:text-gray-400">
                                        {t('text.alreadyHaveAccount')} <Link to="/login" className="text-blue-600 hover:text-blue-700 font-semibold">{t('btn.login')}</Link>
                                    </div>
                                )
                            )}

                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className={`px-8 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white font-bold shadow-lg shadow-blue-500/30 hover:shadow-blue-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200
                                    ${isSubmitting ? 'opacity-70 cursor-not-allowed' : ''}`}
                            >
                                {isSubmitting ? (
                                    <span className="flex items-center">
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        {isEditMode ? t('btn.saving') : t('btn.creating')}
                                    </span>
                                ) : (
                                    step === 3 ? (isEditMode ? t('btn.saveChanges') : t('btn.signup')) : t('btn.next')
                                )}
                            </button>
                        </div>

                        {submitError && (
                            <div className="mt-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800/50 text-red-600 dark:text-red-400 text-sm text-center animate-shake">
                                {submitError}
                            </div>
                        )}
                    </form>
                </div>
            </div>
            {/* Recovery Key Modal */}
            {showRecoveryModal && (
                <RecoveryKeyModal 
                    recoveryKey={recoveryKey} 
                    onClose={() => {
                        setShowRecoveryModal(false);
                        navigate('/login');
                    }} 
                />
            )}
        </div>
    );
};

export default SignUpPage;
