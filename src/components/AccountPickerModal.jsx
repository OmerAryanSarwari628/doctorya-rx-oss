import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X, User, Trash2, AlertTriangle } from 'lucide-react';
import { MAX_DOCTORS } from '../config';

const AccountPickerModal = ({ 
    isOpen, 
    onClose, 
    accounts, 
    onSelectAccount, 
    onDeleteAccount,
    onCreateAccount,
    currentUsername 
}) => {
    const { t, i18n } = useTranslation();
    const [searchQuery, setSearchQuery] = useState('');
    const [showLimitMessage, setShowLimitMessage] = useState(false);
    const modalRef = useRef(null);
    const searchInputRef = useRef(null);

    const isRTL = i18n.dir() === 'rtl';
    const isAtLimit = accounts.length >= MAX_DOCTORS;
    const isSearchEnabled = accounts.length > MAX_DOCTORS;
    
    // Fail-safe translation lookup: returns empty string if key missing
    const maxDoctorsHelpText = t('login.maxDoctorsHelp', { defaultValue: '' });

    // Handle ESC key
    useEffect(() => {
        const handleEsc = (e) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) {
            window.addEventListener('keydown', handleEsc);
            setShowLimitMessage(false);
            if (isSearchEnabled) {
                setTimeout(() => searchInputRef.current?.focus(), 100);
            }
        }
        return () => window.removeEventListener('keydown', handleEsc);
    }, [isOpen, onClose, isSearchEnabled]);

    const filteredAccounts = useMemo(() => {
        if (!isSearchEnabled) return accounts;
        if (!searchQuery.trim()) return accounts;
        
        const query = searchQuery.toLowerCase().trim();
        return accounts.filter(acc => {
            const doctorName = (acc.doctorNameEn || acc.doctorNameLocal || '').toLowerCase();
            const clinicName = (acc.clinicNameEn || acc.clinicNameLocal || '').toLowerCase();
            const username = (acc.username || '').toLowerCase();
            
            return doctorName.includes(query) || 
                   clinicName.includes(query) || 
                   username.includes(query);
        });
    }, [accounts, searchQuery, isSearchEnabled]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity animate-fadeIn" 
                onClick={onClose}
            />

            {/* Modal Content */}
            <div 
                ref={modalRef}
                className={`relative w-full max-w-lg bg-white dark:bg-gray-900 shadow-2xl 
                    rounded-t-[24px] sm:rounded-[24px] overflow-hidden 
                    flex flex-col
                    animate-slideUp sm:animate-zoomIn`}
            >
                {/* Header */}
                <div className="p-4 sm:p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-xl">
                            <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div>
                            <h3 className={`text-lg font-bold text-gray-900 dark:text-white ${isRTL ? 'rtlText' : ''}`}>
                                {t('login.chooseAccountTitle')}
                            </h3>
                            <p className={`text-xs text-gray-500 dark:text-gray-400 ${isRTL ? 'rtlText' : ''}`}>
                                {accounts.length} {t('login.accountsSaved')}
                            </p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-400"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Search Bar */}
                {isSearchEnabled && (
                    <div className="p-4 sm:p-6 pb-2 sm:pb-2">
                        <div className="relative group">
                            <Search className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-500 transition-colors`} />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={t('placeholder.searchAccounts')}
                                className={`w-full h-12 ${isRTL ? 'pr-12 pl-4 rtlText' : 'pl-12 pr-4'} rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all`}
                            />
                        </div>
                    </div>
                )}

                {/* Account List */}
                <div className={`p-4 sm:p-6 ${isSearchEnabled ? 'pt-2 sm:pt-2' : ''}`}>
                    {filteredAccounts.length > 0 ? (
                        <div className="grid grid-cols-1 gap-3">
                            {filteredAccounts.map((acc) => {
                                const isEnglish = i18n.language.startsWith('en');
                                const doctorName = isEnglish 
                                    ? (acc.doctorNameEn || acc.doctorNameLocal || acc.username) 
                                    : (acc.doctorNameLocal || acc.doctorNameEn || acc.username);
                                const clinicName = isEnglish 
                                    ? (acc.clinicNameEn || acc.clinicNameLocal) 
                                    : (acc.clinicNameLocal || acc.clinicNameEn);
                                const isSelected = currentUsername === acc.username;

                                return (
                                    <div 
                                        key={acc.id}
                                        className={`group relative flex items-center p-4 rounded-2xl border transition-all duration-200 cursor-pointer
                                            ${isSelected 
                                                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-2 ring-blue-500/10' 
                                                : 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-800/50 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md'
                                            }`}
                                        onClick={() => onSelectAccount(acc.username)}
                                    >
                                        <div className={`p-3 rounded-xl ${isSelected ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-400 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 group-hover:text-blue-500'} transition-colors`}>
                                            <User className="w-6 h-6" />
                                        </div>
                                        
                                        <div className={`flex-1 ${isRTL ? 'mr-4' : 'ml-4'} min-w-0`}>
                                            {/* Display doctor name as stored without prefixes */}
                                            <h4 className={`text-sm font-bold text-gray-900 dark:text-white truncate ${isRTL ? 'rtlText' : ''}`}>
                                                {doctorName}
                                            </h4>
                                            <p className={`text-xs text-gray-500 dark:text-gray-400 truncate ${isRTL ? 'rtlText' : ''}`}>
                                                {clinicName}
                                            </p>
                                            <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1 font-mono ltrInline">
                                                @{acc.username}
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onDeleteAccount(acc);
                                            }}
                                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                            title={t('login.deleteAccount')}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="w-16 h-16 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                                <Search className="w-8 h-8 text-gray-300 dark:text-gray-600" />
                            </div>
                            <h4 className={`text-gray-900 dark:text-white font-semibold mb-1 ${isRTL ? 'rtlText' : ''}`}>
                                {t('login.noAccountsFound')}
                            </h4>
                            <p className={`text-sm text-gray-500 dark:text-gray-400 ${isRTL ? 'rtlText' : ''}`}>
                                {t('login.tryDifferentSearch')}
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 sm:p-6 border-t border-gray-100 dark:border-gray-800">
                    {showLimitMessage && maxDoctorsHelpText && (
                        <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-300 text-sm font-medium flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <span>{maxDoctorsHelpText}</span>
                        </div>
                    )}
                    <button
                        type="button"
                        disabled={isAtLimit}
                        onClick={() => {
                            if (isAtLimit) {
                                setShowLimitMessage(true);
                                return;
                            }
                            onCreateAccount?.();
                        }}
                        className={`w-full h-12 rounded-xl font-semibold transition-all ${
                            isAtLimit
                                ? 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-500/20'
                        }`}
                    >
                        {t('login.createAccount')}
                    </button>
                    {isAtLimit && maxDoctorsHelpText && (
                        <p className="mt-2 text-xs text-amber-700 dark:text-amber-400 text-center">
                            {maxDoctorsHelpText}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AccountPickerModal;
