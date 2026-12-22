import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { LOGIN_PASSWORD_MAX_LENGTH } from '../utils/passwordPolicy';

const ConfirmDeleteAccountModal = ({ isOpen, accountLabel, onClose, onConfirm }) => {
    const { t, i18n } = useTranslation();
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const inputRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setPassword('');
            setError('');
            setLoading(false);
            // Focus input after animation
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!password) {
            setError(t('validation.password'));
            return;
        }

        setLoading(true);
        setError('');

        try {
            // onConfirm should return true if deletion was successful (correct password)
            const success = await onConfirm(password);
            if (!success) {
                setError(t('login.deleteFailedInvalidPassword'));
                inputRef.current?.select();
            }
        } catch (err) {
            setError(t('login.deleteFailedGeneric'));
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const isRTL = i18n.dir() === 'rtl';

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
            <div 
                className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform transition-all scale-100"
            >
                {/* Header */}
                <div className="px-6 py-4 border-b border-red-50 dark:border-red-900/20 flex justify-between items-center bg-red-50/50 dark:bg-red-900/10">
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                        <AlertTriangle className="w-5 h-5" />
                        <h3 className={`text-lg font-bold ${isRTL ? 'rtlText' : ''}`}>
                            {t('login.confirmDeleteTitle')}
                        </h3>
                    </div>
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
                    <div className="mb-6">
                        <p className={`text-gray-600 dark:text-gray-300 mb-4 leading-relaxed ${isRTL ? 'rtlText' : ''}`}>
                            {t('login.confirmDeleteDesc', { name: accountLabel })}
                        </p>
                        
                        <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/20 rounded-xl p-3 mb-6">
                            <p className={`text-sm text-amber-800 dark:text-amber-400 font-medium ${isRTL ? 'rtlText' : ''}`}>
                                {t('login.recoverWarning')}
                            </p>
                        </div>

                        <label className={`block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 ${isRTL ? 'rtlText' : ''}`}>
                            {t('login.password')}
                        </label>
                        <input
                            ref={inputRef}
                            type="password"
                            value={password}
                            maxLength={LOGIN_PASSWORD_MAX_LENGTH}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                setError('');
                            }}
                            className={`w-full px-4 py-3 rounded-xl border ${error ? 'border-red-500 bg-red-50/10' : 'border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700'} text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500/20 focus:border-red-500 outline-none transition-all`}
                            placeholder="••••••••"
                        />
                        {error && (
                            <p className="mt-2 text-sm text-red-500 flex items-center gap-1">
                                <AlertTriangle className="w-4 h-4" />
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
                            className={`px-6 py-2.5 rounded-xl bg-red-600 text-white font-bold shadow-lg shadow-red-500/30 hover:bg-red-700 transition-all flex items-center gap-2 ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                            {loading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : null}
                            {t('login.confirm')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ConfirmDeleteAccountModal;
