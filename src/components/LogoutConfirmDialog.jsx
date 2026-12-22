import React, { useEffect, useRef } from 'react';
import { LogOut, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const LogoutConfirmDialog = ({ isOpen, isConfirming, onCancel, onConfirm }) => {
    const { t, i18n } = useTranslation();
    const cancelRef = useRef(null);
    const isRtl = i18n.dir() === 'rtl';

    useEffect(() => {
        if (!isOpen) return undefined;
        cancelRef.current?.focus();
        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !isConfirming) onCancel();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, isConfirming, onCancel]);

    if (!isOpen) return null;

    return (
        <div className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" role="presentation">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="logout-dialog-title"
                aria-describedby="logout-dialog-description"
                dir={isRtl ? 'rtl' : 'ltr'}
                className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
            >
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-700">
                    <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                        <LogOut className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                        <h2 id="logout-dialog-title" className="text-lg font-bold">{t('appShell.logoutConfirm.title')}</h2>
                    </div>
                    <button type="button" onClick={onCancel} disabled={isConfirming} aria-label={t('appShell.logoutConfirm.cancel')} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-700">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </div>
                <div className="px-6 py-5">
                    <p id="logout-dialog-description" className="leading-relaxed text-slate-600 dark:text-slate-300">{t('appShell.logoutConfirm.message')}</p>
                    <div className="mt-6 flex justify-end gap-3">
                        <button ref={cancelRef} type="button" onClick={onCancel} disabled={isConfirming} className="rounded-xl px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-700">{t('appShell.logoutConfirm.cancel')}</button>
                        <button type="button" onClick={onConfirm} disabled={isConfirming} className="rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">{t('appShell.logoutConfirm.confirm')}</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LogoutConfirmDialog;
