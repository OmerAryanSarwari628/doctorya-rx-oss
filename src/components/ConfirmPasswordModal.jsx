import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthService } from '../services/AuthService';
import { LOGIN_PASSWORD_MAX_LENGTH } from '../utils/passwordPolicy';

const ConfirmPasswordModal = ({ isOpen, onClose, onConfirm }) => {
    const { t, i18n } = useTranslation();
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setPassword('');
            setShowPassword(false);
            setError('');
            setLoading(false);
            // Focus input after animation
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!password) {
            setError(t('errors.passwordRequired') || 'Password is required');
            return;
        }

        setLoading(true);
        setError('');

        // Simulate slight delay for security UX
        await new Promise(resolve => setTimeout(resolve, 500));

        const result = await AuthService.verifyPassword(password);
        setLoading(false);

        if (result.success) {
            onConfirm();
            onClose();
        } else {
            setError(t('errors.passwordIncorrect') || 'Incorrect password');
            inputRef.current?.select();
        }
    };

    if (!isOpen) return null;

    const isRTL = i18n.dir() === 'rtl';

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
            <div 
                className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all scale-100"
            >
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
                    <h3 className={`text-lg font-bold text-gray-900 dark:text-white ${isRTL ? 'rtlText' : ''}`}>
                        {t('login.confirmPassword')}
                    </h3>
                    <button 
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleSubmit} className="p-6">
                    <p className={`text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed ${isRTL ? 'rtlText' : ''}`}>
                        {t('login.confirmPasswordDesc')}
                    </p>

                    <div className="mb-6">
                        <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ${isRTL ? 'rtlText' : ''}`}>
                            {t('login.currentPassword')}
                        </label>
                        <div className="relative">
                            <input
                                ref={inputRef}
                                type={showPassword ? "text" : "password"}
                                value={password}
                                maxLength={LOGIN_PASSWORD_MAX_LENGTH}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                    setError('');
                                }}
                                className={`w-full px-4 py-3 ${isRTL ? 'pl-10' : 'pr-10'} rounded-xl border ${error ? 'border-red-500 bg-red-50/10' : 'border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700'} text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all`}
                                placeholder={isRTL ? '••••••••' : '••••••••'}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                onMouseDown={(e) => e.preventDefault()}
                                className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300`}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                                )}
                            </button>
                        </div>
                        {error && (
                            <p className="mt-2 text-sm text-red-500 animate-pulse flex items-center gap-1">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                {error}
                            </p>
                        )}
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3 justify-end">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-5 py-2.5 rounded-xl text-gray-600 dark:text-gray-300 font-medium hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                        >
                            {t('login.cancel')}
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className={`px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold shadow-lg shadow-blue-500/30 hover:bg-blue-700 transition-all flex items-center gap-2 ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                            {loading && (
                                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            )}
                            {t('login.confirmContinue')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ConfirmPasswordModal;
