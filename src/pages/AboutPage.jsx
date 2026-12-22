import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart, Shield, WifiOff, FileText, LifeBuoy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { APP_VERSION } from '../version.js';

const AboutPage = () => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();

    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';
    const ltrInlineClass = isRtl ? 'ltrInline' : '';

    const handleBack = () => {
        navigate('/app/settings', { replace: true });
    };

    return (
        <div className={`min-h-screen bg-gray-100 dark:bg-gray-900 p-4`}>
            <div className="max-w-2xl mx-auto">

                {/* Header */}
                <div className={`flex items-center gap-4 mb-8 ${rtlClass}`}>
                    <button onClick={handleBack} className={`p-2 bg-white dark:bg-gray-800 rounded-full shadow hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 ${isRtl ? 'rotate-180' : ''}`}>
                        <ArrowLeft size={20} />
                    </button>
                    <h1 className={`text-2xl font-bold text-gray-800 dark:text-white ${rtlClass}`}>{t('brand.name')}</h1>
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden">

                    {/* Hero Section */}
                    <div className="bg-blue-600 p-8 text-center text-white">
                        <div className="w-20 h-20 bg-white rounded-full mx-auto mb-4 flex items-center justify-center text-blue-600">
                            <Heart size={40} fill="currentColor" />
                        </div>
                        <h2 className={`text-3xl font-bold mb-2 ${rtlClass} !text-center`}>{t('brand.name')}</h2>
                        <p className={`opacity-90 ${rtlClass} !text-center`}>{t('brand.subtitle')}</p>
                        <p className={`text-sm mt-2 opacity-75 ${rtlClass} !text-center`}>{t('about.version')} <span className={ltrInlineClass}>{APP_VERSION}</span></p>
                    </div>

                    {/* Content */}
                    <div className={`p-8 space-y-6 ${isRtl ? 'w-full text-right flex flex-col items-end' : ''}`} dir={isRtl ? 'rtl' : undefined}>

                        {/* Security & Privacy */}
                        <div className={`feature-row w-full flex items-center gap-4 ${isRtl ? 'flex-row-reverse justify-end' : 'flex-row justify-start'}`}>
                            <div className="flex-shrink-0 p-3 bg-blue-100 dark:bg-blue-900 rounded-lg text-blue-600 dark:text-blue-300">
                                <Shield size={24} />
                            </div>
                            <div className={`flex-1 ${isRtl ? 'text-right' : ''} ${rtlClass}`}>
                                <h3 className="font-bold text-gray-800 dark:text-white mb-1">{t('about.securityTitle')}</h3>
                                <p className="text-gray-600 dark:text-gray-300 text-sm">{t('about.securityDesc')}</p>
                            </div>
                        </div>

                        {/* Offline First */}
                        <div className={`feature-row w-full flex items-center gap-4 ${isRtl ? 'flex-row-reverse justify-end' : 'flex-row justify-start'}`}>
                            <div className="flex-shrink-0 p-3 bg-green-100 dark:bg-green-900 rounded-lg text-green-600 dark:text-green-300">
                                <WifiOff size={24} />
                            </div>
                            <div className={`flex-1 ${isRtl ? 'text-right' : ''} ${rtlClass}`}>
                                <h3 className="font-bold text-gray-800 dark:text-white mb-1">{t('about.offlineTitle')}</h3>
                                <p className="text-gray-600 dark:text-gray-300 text-sm">{t('about.offlineDesc')}</p>
                            </div>
                        </div>

                        {/* License */}
                        <div className={`feature-row w-full flex items-center gap-4 ${isRtl ? 'flex-row-reverse justify-end' : 'flex-row justify-start'}`}>
                            <div className="flex-shrink-0 p-3 bg-orange-100 dark:bg-orange-900 rounded-lg text-orange-600 dark:text-orange-300">
                                <FileText size={24} />
                            </div>
                            <div className={`flex-1 ${isRtl ? 'text-right' : ''} ${rtlClass}`}>
                                <h3 className="font-bold text-gray-800 dark:text-white mb-1">{t('about.licenseTitle')}</h3>
                                <p className="text-gray-600 dark:text-gray-300 text-sm">{t('about.licenseDesc')}</p>
                            </div>
                        </div>

                        {/* Support */}
                        <div className={`feature-row w-full flex items-center gap-4 ${isRtl ? 'flex-row-reverse justify-end' : 'flex-row justify-start'}`}>
                            <div className="flex-shrink-0 p-3 bg-purple-100 dark:bg-purple-900 rounded-lg text-purple-600 dark:text-purple-300">
                                <LifeBuoy size={24} />
                            </div>
                            <div className={`flex-1 ${isRtl ? 'text-right' : ''} ${rtlClass}`}>
                                <h3 className="font-bold text-gray-800 dark:text-white mb-1">{t('about.supportTitle')}</h3>
                                <p className="text-gray-600 dark:text-gray-300 text-sm mb-2">{t('about.supportDesc')}</p>
                                <a href="mailto:support@doctorya.com" className={`text-blue-600 hover:underline text-sm font-medium ${ltrInlineClass}`}>support@doctorya.com</a>
                            </div>
                        </div>

                    </div>

                    {/* Footer */}
                    <div className={`bg-gray-50 dark:bg-gray-700 p-4 !text-center text-xs text-gray-500 dark:text-gray-400 ${rtlClass}`}>
                        &copy; <span className={ltrInlineClass}>{new Date().getFullYear()}</span> {t('brand.copyright')}
                    </div>

                </div>
            </div>
        </div>
    );
};

export default AboutPage;
