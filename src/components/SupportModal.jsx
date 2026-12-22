import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Copy, Check, Phone, Mail } from 'lucide-react';

const SUPPORT_PHONE = '0787592400';
const SUPPORT_PHONE_LINK = 'tel:0787592400';
const SUPPORT_WHATSAPP = '+93790875412';
const SUPPORT_WHATSAPP_LINK = 'https://wa.me/93790875412';

const WhatsAppIcon = ({ className }) => (
    <svg 
        xmlns="http://www.w3.org/2000/svg" 
        viewBox="0 0 24 24" 
        fill="currentColor" 
        className={className}
    >
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
);

const SupportModal = ({ isOpen, onClose }) => {
    const { t, i18n } = useTranslation();
    const [copiedField, setCopiedField] = useState(null);
    const isRTL = i18n.dir() === 'rtl';

    // Close on ESC key
    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };
        document.addEventListener('keydown', handleEscape);
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isOpen, onClose]);

    // Prevent body scroll when modal is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    const handleCopy = async (text, field) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedField(field);
            setTimeout(() => setCopiedField(null), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    if (!isOpen) return null;

    const contactInfo = [
        {
            type: 'phone',
            label: t('support.phone'),
            value: SUPPORT_PHONE,
            icon: Phone,
            copyValue: SUPPORT_PHONE,
            href: SUPPORT_PHONE_LINK
        },
        {
            type: 'whatsapp',
            label: t('support.whatsapp'),
            value: SUPPORT_WHATSAPP,
            icon: WhatsAppIcon,
            copyValue: SUPPORT_WHATSAPP,
            href: SUPPORT_WHATSAPP_LINK,
            hasWhatsApp: true
        },
        {
            type: 'email',
            label: t('support.email'),
            value: 'support@doctorya.rx',
            icon: Mail,
            copyValue: 'support@doctorya.rx'
        }
    ];

    return (
        <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn"
            onClick={onClose}
        >
            <div 
                className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl rounded-2xl p-6 md:p-8 max-w-md w-full border border-white/50 dark:border-gray-700 shadow-2xl transform scale-100 transition-all"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                        {t('support.title')}
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
                        aria-label={t('support.close')}
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Description */}
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
                    {t('support.description')}
                </p>

                {/* Contact Items */}
                <div className="space-y-3 mb-6">
                    {contactInfo.map((item) => {
                        const Icon = item.icon;
                        const isCopied = copiedField === item.type;
                        const iconContainerClass = item.type === 'whatsapp' 
                            ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                            : "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400";

                        return (
                            <div
                                key={item.type}
                                className="flex items-center gap-3 p-4 rounded-xl bg-gray-50/50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600"
                            >
                                <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${iconContainerClass}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className={`text-xs text-gray-500 dark:text-gray-400 mb-1 ${isRTL ? 'rtlText' : ''}`}>
                                        {item.label}
                                    </p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white break-all ltrInline">
                                        {item.href ? (
                                            <a
                                                href={item.href}
                                                target={item.type === 'whatsapp' ? '_blank' : undefined}
                                                rel={item.type === 'whatsapp' ? 'noopener noreferrer' : undefined}
                                                className="hover:underline"
                                            >
                                                {item.value}
                                            </a>
                                        ) : (
                                            item.value
                                        )}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    {item.hasWhatsApp && (
                                        <a
                                            href={SUPPORT_WHATSAPP_LINK}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900/50 transition-colors"
                                            aria-label="Open WhatsApp"
                                        >
                                            <WhatsAppIcon className="w-4 h-4" />
                                        </a>
                                    )}
                                    <button
                                        onClick={() => handleCopy(item.copyValue, item.type)}
                                        className="px-3 py-2 rounded-lg bg-white dark:bg-gray-600 text-gray-700 dark:text-gray-200 text-xs font-semibold border border-gray-200 dark:border-gray-500 hover:bg-gray-50 dark:hover:bg-gray-500 transition-colors flex items-center gap-1.5"
                                    >
                                        {isCopied ? (
                                            <>
                                                <Check className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                                                <span>{t('support.copied')}</span>
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="w-3.5 h-3.5" />
                                                <span>{t('support.copy')}</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="w-full py-3 bg-gray-100 dark:bg-gray-700 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-white font-bold transition-colors"
                >
                    {t('support.close')}
                </button>
            </div>

            {/* Custom CSS for animation */}
            <style>{`
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .animate-fadeIn {
                    animation: fadeIn 0.2s ease-out;
                }
            `}</style>
        </div>
    );
};

export default SupportModal;
