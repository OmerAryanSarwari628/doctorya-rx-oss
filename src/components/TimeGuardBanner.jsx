import React, { useEffect, useState } from 'react';

const TimeGuardBanner = ({ visible, onRecheck, lang }) => {
    const [isChecking, setIsChecking] = useState(false);
    const [feedback, setFeedback] = useState('');
    useEffect(() => {
        if (!visible) {
            setIsChecking(false);
            setFeedback('');
        }
    }, [visible]);
    if (!visible) return null;

    // Normalize language code
    const getNormalizedLang = (l) => {
        if (!l) {
            // Fallback to navigator.language if no lang provided
            if (typeof navigator !== 'undefined') {
                l = navigator.language;
            } else {
                return 'en';
            }
        }
        const lower = l.toLowerCase();
        if (lower.startsWith('fa') || lower.includes('prs')) return 'fa';
        if (lower.startsWith('ps') || lower.includes('pus')) return 'ps';
        return 'en';
    };

    const currentLang = getNormalizedLang(lang);

    const STRINGS = {
        fa: {
            title: "ساعت دستگاه درست نیست",
            body: "لطفاً ساعت دستگاه تان را دقیق کنید، دوباره به برنامه برگردید و «چک دوباره» را بزنید.",
            button: "چک دوباره",
            checking: "در حال بررسی...",
            stillInvalid: "بررسی انجام شد؛ ساعت هنوز نادرست است.",
            resolved: "ساعت بررسی شد و مشکل برطرف شد.",
            rtl: true
        },
        ps: {
            title: "د وسیلې ساعت سم نه دی",
            body: "مهرباني وکړئ د وسیلې ساعت سم کړئ، بېرته برنامه ته راشئ او «بیاکتنه» کېکاږئ.",
            button: "بیاکتنه",
            checking: "اوس مهال بیاکتنه روانه ده...",
            stillInvalid: "بیاکتنه بشپړه شوه؛ ساعت لا هم ناسم دی.",
            resolved: "ساعت بیاکتنه شو او ستونزه هواره شوه.",
            rtl: true
        },
        en: {
            title: "Device time is incorrect",
            body: "Please correct your device time, return to the app, and press “Re-check”.",
            button: "Re-check",
            checking: "Checking...",
            stillInvalid: "Check completed. Device time is still invalid.",
            resolved: "Check completed. Device time issue is resolved.",
            rtl: false
        }
    };

    const text = STRINGS[currentLang];
    const dir = text.rtl ? 'rtl' : 'ltr';
    const handleRecheck = async () => {
        if (isChecking) return;
        setIsChecking(true);
        setFeedback('');
        try {
            const result = await Promise.resolve(onRecheck?.());
            if (result === false) {
                setFeedback('stillInvalid');
            } else {
                setFeedback('resolved');
            }
        } catch {
            setFeedback('stillInvalid');
        } finally {
            setIsChecking(false);
        }
    };

    return (
        <div 
            className="w-full mb-3 rounded-lg border border-red-200 dark:border-red-800/50 bg-red-50/80 dark:bg-red-900/20 p-3 shadow-sm"
            dir={dir}
        >
            <div className="flex flex-col gap-1.5">
                <h3 className="text-sm font-bold text-red-800 dark:text-red-300">
                    {text.title}
                </h3>
                <p className="text-xs text-red-700 dark:text-red-400 leading-relaxed opacity-90">
                    {text.body}
                </p>
                <button
                    type="button"
                    onClick={handleRecheck}
                    disabled={isChecking}
                    className={`mt-1 self-start inline-flex items-center justify-center px-3 py-1 text-xs font-medium rounded border border-red-200 dark:border-red-700 text-red-700 dark:text-red-200 transition-colors shadow-sm ${isChecking ? 'bg-red-100 dark:bg-red-800/60 cursor-wait opacity-80' : 'bg-white dark:bg-red-900/40 hover:bg-red-50 dark:hover:bg-red-900/60'}`}
                >
                    {isChecking ? text.checking : text.button}
                </button>
                {feedback === 'stillInvalid' && (
                    <p className="text-xs text-red-700 dark:text-red-300 font-medium">{text.stillInvalid}</p>
                )}
                {feedback === 'resolved' && (
                    <p className="text-xs text-green-700 dark:text-green-300 font-medium">{text.resolved}</p>
                )}
            </div>
        </div>
    );
};

export default TimeGuardBanner;
