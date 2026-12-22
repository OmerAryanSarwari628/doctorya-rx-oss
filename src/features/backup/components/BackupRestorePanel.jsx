import React, { useRef } from 'react';
import { Download, Eye, EyeOff, FileJson, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import useBackupRestore from '../hooks/useBackupRestore';

const BackupRestorePanel = () => {
    const { t } = useTranslation();
    const fileInputRef = useRef(null);
    const {
        file,
        fileKind,
        selectFile,
        clearRestoreSelection,
        legacyPassword,
        setLegacyPassword,
        showLegacyPassword,
        toggleLegacyPassword,
        error,
        loadingAction,
        createBackup,
        restoreBackup
    } = useBackupRestore();
    const isBusy = Boolean(loadingAction);

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-8">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300">
                    <Download size={23} aria-hidden="true" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('appShell.backup.createTitle')}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{t('appShell.backup.createHelp')}</p>
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={createBackup}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-lg shadow-blue-600/20 transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <Download size={19} aria-hidden="true" />
                    {loadingAction === 'export' ? t('license.processing') : t('appShell.backup.createAction')}
                </button>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-8">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
                    <Upload size={23} aria-hidden="true" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t('appShell.backup.restoreTitle')}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{t('appShell.backup.restoreHelp')}</p>
                <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
                    {t('appShell.backup.replaceWarning')}
                </p>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={async (event) => {
                        const selectedFile = event.target.files?.[0] || null;
                        event.target.value = '';
                        await selectFile(selectedFile);
                    }}
                />
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-5 flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-300 px-4 py-4 text-start text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50 disabled:opacity-60 dark:border-white/20 dark:text-slate-200 dark:hover:bg-blue-400/10"
                >
                    <FileJson className="shrink-0 text-orange-500" aria-hidden="true" />
                    <span className="min-w-0 truncate font-medium">{file?.name || t('appShell.backup.selectBackupFile')}</span>
                </button>

                {fileKind === 'legacyEncrypted' && (
                    <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-400/20 dark:bg-blue-400/5">
                        <p className="text-sm font-semibold text-blue-900 dark:text-blue-200">{t('appShell.backup.legacyTitle')}</p>
                        <p className="mt-1 text-xs leading-5 text-blue-800 dark:text-blue-300">{t('appShell.backup.legacyHelp')}</p>
                        <label htmlFor="legacy-backup-password" className="mt-4 block text-sm font-semibold text-slate-700 dark:text-slate-200">
                            {t('appShell.backup.legacyPasswordLabel')}
                        </label>
                        <div className="relative mt-2">
                            <input
                                id="legacy-backup-password"
                                type={showLegacyPassword ? 'text' : 'password'}
                                value={legacyPassword}
                                disabled={isBusy}
                                onChange={(event) => setLegacyPassword(event.target.value)}
                                autoComplete="off"
                                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 pe-12 text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-white/20 dark:bg-white/5 dark:text-white"
                            />
                            <button
                                type="button"
                                onClick={toggleLegacyPassword}
                                disabled={isBusy}
                                aria-label={showLegacyPassword ? t('appShell.backup.hidePassword') : t('appShell.backup.showPassword')}
                                className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                            >
                                {showLegacyPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                            </button>
                        </div>
                        <button type="button" disabled={isBusy} onClick={clearRestoreSelection} className="mt-3 text-sm font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white">
                            {t('btn.cancel')}
                        </button>
                    </div>
                )}

                {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</p>}

                <button
                    type="button"
                    disabled={isBusy || !file}
                    onClick={restoreBackup}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 font-semibold text-white shadow-lg shadow-amber-600/20 transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <Upload size={19} aria-hidden="true" />
                    {loadingAction === 'restore' ? t('license.processing') : t('appShell.backup.restoreAction')}
                </button>
            </section>
        </div>
    );
};

export default BackupRestorePanel;
