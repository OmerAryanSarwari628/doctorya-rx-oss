import React, { useRef, useState } from 'react';
import { CircleUserRound, Database, Image, Info, Languages, Printer, ShieldCheck, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../context/AuthContext';
import { AuthService } from '../../../services/AuthService';
import ConfirmPasswordModal from '../../../components/ConfirmPasswordModal';
import { ALLOWED_INSTRUCTION_LANGUAGE_VALUES } from '../../prescription/constants';

const INSTRUCTION_LANGUAGE_KEY = 'doctorya_instruction_lang';

const readInstructionLanguage = () => {
    const saved = localStorage.getItem(INSTRUCTION_LANGUAGE_KEY);
    return ALLOWED_INSTRUCTION_LANGUAGE_VALUES.includes(saved) ? saved : 'follow_ui';
};

const SettingsPage = () => {
    const { t, i18n } = useTranslation();
    const { user } = useAuth();
    const navigate = useNavigate();
    const sponsorLogoInputRef = useRef(null);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [instructionLanguage, setInstructionLanguage] = useState(readInstructionLanguage);

    const changeInstructionLanguage = (nextValue) => {
        const normalizedValue = ALLOWED_INSTRUCTION_LANGUAGE_VALUES.includes(nextValue)
            ? nextValue
            : 'follow_ui';
        setInstructionLanguage(normalizedValue);
        localStorage.setItem(INSTRUCTION_LANGUAGE_KEY, normalizedValue);
    };

    const handleSponsorLogoUpload = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
        if (!validTypes.includes(file.type)) {
            alert(t('settings.invalidImage'));
            event.target.value = '';
            return;
        }

        const maxSize = 2 * 1024 * 1024;
        if (file.size > maxSize) {
            alert(t('settings.imageSize'));
            event.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onloadend = async () => {
            const result = await AuthService.updateSponsorLogo(reader.result);
            if (result.success) {
                window.location.reload();
            } else {
                alert(t('settings.uploadFailed'));
            }
        };
        reader.onerror = () => alert(t('settings.readFailed'));
        reader.readAsDataURL(file);
    };

    const handleRemoveSponsorLogo = async () => {
        if (!window.confirm(t('settings.removeLogoConfirm'))) return;
        const result = await AuthService.updateSponsorLogo('');
        if (result.success) {
            window.location.reload();
        } else {
            alert(t('settings.removeFailed'));
        }
    };

    const destinationClass = 'doctorya-card doctorya-card-interactive flex min-h-24 items-center gap-4 p-5 text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4D8]';
    const destinations = [
        { key: 'printSettings', icon: Printer, to: '/app/print-settings' },
        { key: 'databaseManagement', icon: Database, to: '/app/database' },
        { key: 'licenseManagement', icon: ShieldCheck, to: '/app/settings/license' },
        { key: 'about', icon: Info, to: '/app/about' }
    ];
    const instructionOptions = [
        { value: 'follow_ui', label: t('settings.instructionLang.followApp') },
        ...(i18n.language === 'ps'
            ? [
                { value: 'ps', label: t('settings.instructionLang.pashto') },
                { value: 'fa', label: t('settings.instructionLang.dari') }
            ]
            : [
                { value: 'fa', label: t('settings.instructionLang.dari') },
                { value: 'ps', label: t('settings.instructionLang.pashto') }
            ])
    ];

    return (
        <section className="mx-auto max-w-5xl">
            <div className="mb-7">
                <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">{t('appShell.settings.title')}</h1>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <button type="button" onClick={() => setShowPasswordModal(true)} className={destinationClass}>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#CAF0F8] text-[#0077B6] dark:bg-[#00B4D8]/10 dark:text-[#00B4D8]">
                        <CircleUserRound size={22} aria-hidden="true" />
                    </div>
                    <div>
                        <div className="font-semibold text-slate-800 dark:text-white">{t('settings.editProfile')}</div>
                        <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('settings.editProfileSub')}</div>
                    </div>
                </button>

                {destinations.map(({ key, icon: Icon, to }) => (
                    <Link key={key} to={to} className={destinationClass}>
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#CAF0F8] text-[#0077B6] dark:bg-[#00B4D8]/10 dark:text-[#00B4D8]">
                            <Icon size={22} aria-hidden="true" />
                        </div>
                        <span className="font-semibold text-slate-800 dark:text-white">{t(`appShell.settings.sections.${key}`)}</span>
                    </Link>
                ))}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <div className="doctorya-card p-6">
                    <div className="mb-4 flex items-center gap-3">
                        <Languages className="text-[#0077B6] dark:text-[#00B4D8]" aria-hidden="true" />
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('settings.instructionLanguage')}</h2>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                        {instructionOptions.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => changeInstructionLanguage(option.value)}
                                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${instructionLanguage === option.value ? 'bg-[#00B4D8] text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-[#00B4D8]/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-[#00B4D8]/10'}`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="doctorya-card p-6">
                    <div className="mb-4 flex items-center gap-3">
                        <Image className="text-[#0077B6] dark:text-[#00B4D8]" aria-hidden="true" />
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{t('brand.sponsoredBy')}</h2>
                    </div>
                    {user?.sponsorLogoDataUrl ? (
                        <div className="space-y-3">
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                                <img src={user.sponsorLogoDataUrl} alt="Sponsor Logo" className="mx-auto max-h-20 object-contain" />
                            </div>
                            <button type="button" onClick={handleRemoveSponsorLogo} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-300">
                                <X size={18} aria-hidden="true" />
                                {t('settings.removeLogo')}
                            </button>
                        </div>
                    ) : (
                        <button type="button" onClick={() => sponsorLogoInputRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-4 font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50 dark:border-white/20 dark:text-slate-200 dark:hover:bg-blue-400/10">
                            <Image size={18} aria-hidden="true" />
                            {t('settings.uploadSponsorLogo')}
                        </button>
                    )}
                    <input
                        ref={sponsorLogoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/jpg,image/webp"
                        onChange={handleSponsorLogoUpload}
                        className="hidden"
                    />
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{t('settings.sponsorLogoHelp')}</p>
                </div>
            </div>

            <ConfirmPasswordModal
                isOpen={showPasswordModal}
                onClose={() => setShowPasswordModal(false)}
                onConfirm={() => navigate('/signup?mode=edit')}
            />
        </section>
    );
};

export default SettingsPage;
