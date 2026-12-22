import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Search, Upload, Download, Trash2 } from 'lucide-react';
import { MedicineService } from '../services/MedicineService';
import { DiagnosisService, FindingsService } from '../services/DataService';
import { SeedImportService } from '../services/SeedImportService';
import { StarterSeedService } from '../services/StarterSeedService';
import { AuthService } from '../services/AuthService';

const DatabaseManagerPage = () => {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const isRtl = i18n.language === 'fa' || i18n.language === 'ps';
    const rtlClass = isRtl ? 'rtlText' : '';

    const [activeTab, setActiveTab] = useState('medicines');
    const [dbSearch, setDbSearch] = useState({ medicines: '', findings: '', diagnoses: '' });
    const [dbLists, setDbLists] = useState({ medicines: [], findings: [], diagnoses: [] });
    const [dbLoading, setDbLoading] = useState({ medicines: false, findings: false, diagnoses: false });
    const [clearAllConfirmType, setClearAllConfirmType] = useState(null);
    const [clearAllPassword, setClearAllPassword] = useState('');
    const [clearAllError, setClearAllError] = useState('');
    const [clearAllVerifying, setClearAllVerifying] = useState(false);
    const [pendingItemDelete, setPendingItemDelete] = useState(null);
    const medicinesImportRef = useRef(null);
    const findingsImportRef = useRef(null);
    const diagnosesImportRef = useRef(null);
    const clearAllPasswordRef = useRef(null);

    const services = {
        medicines: MedicineService,
        findings: FindingsService,
        diagnoses: DiagnosisService
    };

    const importRefs = {
        medicines: medicinesImportRef,
        findings: findingsImportRef,
        diagnoses: diagnosesImportRef
    };

    const tabs = useMemo(() => ([
        { id: 'medicines', label: t('database.medicinesTab') },
        { id: 'findings', label: t('database.findingsTab') },
        { id: 'diagnoses', label: t('database.diagnosesTab') }
    ]), [t]);

    const fetchDbLists = async () => {
        try {
            await StarterSeedService.init();
        } catch (error) {
            console.warn('DatabaseManagerPage: Starter seed check failed', error);
        }
        const [meds, finds, invs] = await Promise.all([
            MedicineService.getAll(),
            FindingsService.getAll(),
            DiagnosisService.getAll()
        ]);
        setDbLists({ medicines: meds, findings: finds, diagnoses: invs });
    };

    useEffect(() => {
        fetchDbLists();
    }, []);

    const normalizeDbItemName = (value) => String(value || '').trim().replace(/\s+/g, ' ');
    const normalizeDbItemNameForCompare = (value) => normalizeDbItemName(value).toLowerCase();

    const handleBack = () => {
        navigate('/app/settings', { replace: true });
    };

    const handleAdd = async (type) => {
        const raw = dbSearch[type];
        const name = normalizeDbItemName(raw);
        if (!name) return;
        const exists = (dbLists[type] || []).some((item) => (
            normalizeDbItemNameForCompare(item.name) === normalizeDbItemNameForCompare(name)
        ));
        if (exists) return;
        setDbLoading(prev => ({ ...prev, [type]: true }));
        await services[type].add({ name });
        setDbSearch(prev => ({ ...prev, [type]: '' }));
        await fetchDbLists();
        setDbLoading(prev => ({ ...prev, [type]: false }));
    };

    const openItemDeleteConfirm = (type, item) => {
        setPendingItemDelete({ type, id: item?.id, name: item?.name || '' });
    };

    const closeItemDeleteConfirm = () => {
        setPendingItemDelete(null);
    };

    const confirmItemDelete = async () => {
        if (!pendingItemDelete?.type || !pendingItemDelete?.id) {
            closeItemDeleteConfirm();
            return;
        }
        await services[pendingItemDelete.type].remove(pendingItemDelete.id);
        closeItemDeleteConfirm();
        await fetchDbLists();
    };

    const executeClearAll = async (type) => {
        setDbLoading(prev => ({ ...prev, [type]: true }));
        await services[type].clearAll();
        await fetchDbLists();
        setDbLoading(prev => ({ ...prev, [type]: false }));
    };

    const openClearAllConfirm = (type) => {
        setClearAllConfirmType(type);
        setClearAllPassword('');
        setClearAllError('');
        setClearAllVerifying(false);
    };

    const closeClearAllConfirm = () => {
        setClearAllConfirmType(null);
        setClearAllPassword('');
        setClearAllError('');
        setClearAllVerifying(false);
    };

    const confirmClearAllWithPassword = async () => {
        if (!clearAllConfirmType) return;
        if (!clearAllPassword) {
            setClearAllError(t('database.passwordRequired'));
            return;
        }
        setClearAllVerifying(true);
        setClearAllError('');
        const result = await AuthService.verifyPassword(clearAllPassword);
        if (!result.success) {
            setClearAllVerifying(false);
            setClearAllError(t('database.passwordIncorrect'));
            clearAllPasswordRef.current?.select();
            return;
        }
        closeClearAllConfirm();
        await executeClearAll(clearAllConfirmType);
    };

    useEffect(() => {
        if (!clearAllConfirmType) return;
        const timer = setTimeout(() => clearAllPasswordRef.current?.focus(), 0);
        return () => clearTimeout(timer);
    }, [clearAllConfirmType]);

    const handleExport = async (type) => {
        const data = await services[type].exportJson();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `doctorya_${type}_export.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleImport = async (type, e) => {
        const file = e.target.files[0];
        if (!file) return;
        setDbLoading(prev => ({ ...prev, [type]: true }));
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const json = JSON.parse(event.target.result);
                let result;
                if (type === 'medicines') result = await SeedImportService.importMedicinesFromJson(json);
                else if (type === 'findings') result = await SeedImportService.importFindingsFromJson(json);
                else result = await SeedImportService.importDiagnosesFromJson(json);

                if (result.success) {
                    alert(t('settings.importResult', { imported: result.report.imported, skipped: result.report.skipped }));
                    await fetchDbLists();
                } else {
                    alert(t('settings.importFailed', { error: result.error }));
                }
            } catch (err) {
                alert(t('settings.importFailed', { error: 'Invalid JSON' }));
            } finally {
                e.target.value = '';
                setDbLoading(prev => ({ ...prev, [type]: false }));
            }
        };
        reader.readAsText(file);
    };

    const filteredList = useMemo(() => {
        const list = dbLists[activeTab] || [];
        const term = dbSearch[activeTab].toLowerCase();
        return list.filter(item => item.name.toLowerCase().includes(term));
    }, [dbLists, dbSearch, activeTab]);

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 p-4">
            <div className="max-w-4xl mx-auto">
                {/* Deterministic RTL/LTR Header using CSS Grid */}
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4 mb-6">
                    {/* Left Slot: Back Button for LTR */}
                    {!isRtl && (
                        <button onClick={handleBack} aria-label={t('database.back')} className="flex items-center justify-center p-2 bg-white dark:bg-gray-800 rounded-full shadow hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300">
                            <ArrowLeft size={18} />
                        </button>
                    )}

                    {/* Center Slot: Title (Start-aligned for LTR, End-aligned for RTL) */}
                    <div className={`col-start-2 w-full ${isRtl ? 'text-right' : 'text-left'}`}>
                        <h1 className={`text-2xl font-bold text-gray-800 dark:text-white ${rtlClass}`}>{t('database.title')}</h1>
                    </div>

                    {/* Right Slot: Back Button for RTL */}
                    {isRtl && (
                        <button onClick={handleBack} aria-label={t('database.back')} className="col-start-3 flex items-center justify-center p-2 bg-white dark:bg-gray-800 rounded-full shadow hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300">
                            <ArrowLeft size={18} className="rotate-180" />
                        </button>
                    )}
                </div>

                <div className="bg-white dark:bg-white/5 rounded-2xl shadow-xl border dark:border-white/10 p-4">
                    <div className="flex flex-wrap justify-center items-center gap-3 mb-5">
                        {tabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${activeTab === tab.id ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/20'}`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="bg-gray-50 dark:bg-white/5 rounded-2xl border border-gray-200 dark:border-white/10 p-4 space-y-4">
                        <div className="flex justify-between items-center">
                            <h2 className="font-bold text-sm text-gray-800 dark:text-gray-200">
                                {tabs.find(t => t.id === activeTab)?.label}
                            </h2>
                            <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-full text-[10px] font-bold">
                                {dbLists[activeTab]?.length || 0}
                            </span>
                        </div>

                        <div className="space-y-2">
                            <div className="relative flex gap-2">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    value={dbSearch[activeTab]}
                                    onChange={(e) => setDbSearch(prev => ({ ...prev, [activeTab]: e.target.value }))}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleAdd(activeTab);
                                        }
                                    }}
                                    placeholder={activeTab === 'diagnoses' ? t('database.searchDiagnoses') : t('settings.search')}
                                    className="flex-1 pl-9 pr-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-white/10 rounded-lg focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                                />
                                <button
                                    onClick={() => handleAdd(activeTab)}
                                    disabled={dbLoading[activeTab]}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                                >
                                    {dbLoading[activeTab] ? '...' : activeTab === 'diagnoses' ? t('database.addDiagnosis') : t('settings.add')}
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            <button
                                onClick={() => importRefs[activeTab].current?.click()}
                                disabled={dbLoading[activeTab]}
                                className="flex items-center justify-center gap-2 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-white/10 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                            >
                                <Upload size={14} className="text-orange-500" />
                                {activeTab === 'diagnoses' ? t('database.importDiagnoses') : t('settings.importJson')}
                            </button>
                            <button
                                onClick={() => handleExport(activeTab)}
                                className="flex items-center justify-center gap-2 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-white/10 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-all"
                            >
                                <Download size={14} className="text-blue-500" />
                                {activeTab === 'diagnoses' ? t('database.exportDiagnoses') : t('settings.exportJson')}
                            </button>
                            <button
                                onClick={() => openClearAllConfirm(activeTab)}
                                disabled={dbLoading[activeTab]}
                                className="flex items-center justify-center gap-2 py-2 bg-white dark:bg-gray-800 border border-red-100 dark:border-red-900/30 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all disabled:opacity-50"
                            >
                                <Trash2 size={14} />
                                {t('settings.clearAll')}
                            </button>
                            <input
                                type="file"
                                ref={importRefs[activeTab]}
                                onChange={(e) => handleImport(activeTab, e)}
                                accept=".json"
                                className="hidden"
                            />
                        </div>

                        <div className="max-h-80 overflow-y-auto border border-gray-100 dark:border-white/5 rounded-lg bg-white/50 dark:bg-black/20">
                            {filteredList.length === 0 && activeTab === 'diagnoses' && <p className="px-3 py-6 text-center text-sm text-gray-500 dark:text-gray-400">{t('database.noDiagnosesFound')}</p>}
                            {filteredList.map((item) => (
                                <div key={item.id} className="flex justify-between items-center px-3 py-2 border-b border-gray-50 dark:border-white/5 last:border-0 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                                    <span className="text-sm text-gray-700 dark:text-gray-300 truncate mr-2">{item.name}</span>
                                    <button
                                        onClick={() => openItemDeleteConfirm(activeTab, item)}
                                        aria-label={activeTab === 'diagnoses' ? `${t('database.deleteDiagnosis')}: ${item.name}` : undefined}
                                        className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            {pendingItemDelete && (
                <div
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[120] animate-fadeIn"
                    onClick={closeItemDeleteConfirm}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl rounded-2xl border border-white/50 dark:border-gray-700 shadow-2xl p-5"
                    >
                        <p className={`text-sm text-gray-700 dark:text-gray-200 mb-4 ${rtlClass}`}>
                            {t('database.deleteItemConfirm', { name: pendingItemDelete.name })}
                        </p>
                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={closeItemDeleteConfirm}
                                className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 font-semibold hover:bg-gray-200 dark:hover:bg-white/20 transition-colors"
                            >
                                {t('prescription.no')}
                            </button>
                            <button
                                type="button"
                                onClick={confirmItemDelete}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors"
                            >
                                {t('prescription.yes')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {clearAllConfirmType && (
                <div
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[120] animate-fadeIn"
                    onClick={closeClearAllConfirm}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl rounded-2xl border border-white/50 dark:border-gray-700 shadow-2xl p-5"
                    >
                        <h3 className={`text-base font-bold text-gray-900 dark:text-gray-100 mb-2 ${rtlClass}`}>{t('database.clearAllWarningTitle')}</h3>
                        <p className={`text-sm text-gray-700 dark:text-gray-200 mb-4 ${rtlClass}`}>
                            {t('database.clearAllWarningMessage', { tab: tabs.find((tab) => tab.id === clearAllConfirmType)?.label || '' })}
                        </p>
                        <label className={`block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-2 ${rtlClass}`}>{t('database.passwordLabel')}</label>
                        <input
                            ref={clearAllPasswordRef}
                            type="password"
                            value={clearAllPassword}
                            onChange={(e) => {
                                setClearAllPassword(e.target.value);
                                setClearAllError('');
                            }}
                            placeholder={t('database.passwordPlaceholder')}
                            className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-white/10 rounded-lg focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    confirmClearAllWithPassword();
                                } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    closeClearAllConfirm();
                                }
                            }}
                        />
                        {clearAllError && (
                            <p className={`mt-2 text-xs text-red-600 dark:text-red-400 ${rtlClass}`}>{clearAllError}</p>
                        )}
                        <div className="flex justify-end gap-3 mt-5">
                            <button
                                type="button"
                                onClick={closeClearAllConfirm}
                                className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 font-semibold hover:bg-gray-200 dark:hover:bg-white/20 transition-colors"
                            >
                                {t('btn.cancel')}
                            </button>
                            <button
                                type="button"
                                onClick={confirmClearAllWithPassword}
                                disabled={clearAllVerifying}
                                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors disabled:opacity-60"
                            >
                                {clearAllVerifying ? '...' : t('settings.clearAll')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DatabaseManagerPage;
