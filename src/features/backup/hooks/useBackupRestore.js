import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../context/AuthContext';
import { BackupService } from '../../../services/BackupService';

export const getBackupErrorMessage = (error, t) => {
    switch (error?.code) {
        case 'BACKUP_FILE_REQUIRED':
        case 'INVALID_BACKUP':
            return t('appShell.backup.invalidBackup');
        case 'UNSUPPORTED_BACKUP_VERSION':
            return t('appShell.backup.unsupportedBackup');
        case 'BACKUP_OWNER_AMBIGUOUS':
            return t('appShell.backup.ownerMismatch');
        case 'LEGACY_PASSWORD_REQUIRED':
            return t('appShell.backup.legacyPasswordRequired');
        case 'LEGACY_DECRYPT_FAILED':
            return t('appShell.backup.wrongLegacyPassword');
        case 'RESTORE_WRITE_FAILED':
            return t('appShell.backup.restoreFailedUnchanged');
        case 'BACKUP_SAVE_FAILED':
            return t('appShell.backup.saveFailed');
        default:
            return t('appShell.backup.operationFailed');
    }
};

const useBackupRestore = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [file, setFileState] = useState(null);
    const [fileKind, setFileKind] = useState(null);
    const [legacyPassword, setLegacyPasswordState] = useState('');
    const [showLegacyPassword, setShowLegacyPassword] = useState(false);
    const [error, setError] = useState('');
    const [loadingAction, setLoadingAction] = useState(null);

    const clearRestoreSelection = useCallback(() => {
        setFileState(null);
        setFileKind(null);
        setLegacyPasswordState('');
        setShowLegacyPassword(false);
        setError('');
    }, []);

    const selectFile = useCallback(async (nextFile) => {
        clearRestoreSelection();
        if (!nextFile) return false;
        setLoadingAction('inspect');
        try {
            const inspection = await BackupService.inspectBackupFile(nextFile);
            setFileState(nextFile);
            setFileKind(inspection.kind);
            return true;
        } catch (inspectionError) {
            setError(getBackupErrorMessage(inspectionError, t));
            return false;
        } finally {
            setLoadingAction(null);
        }
    }, [clearRestoreSelection, t]);

    const setLegacyPassword = useCallback((value) => {
        setLegacyPasswordState(value);
        setError('');
    }, []);

    const createBackup = useCallback(async () => {
        if (!user?.id) return false;
        setLoadingAction('export');
        setError('');
        try {
            const result = await BackupService.exportData({ doctorId: user.id });
            if (result.cancelled) return false;
            alert(t('appShell.backup.backupSaved'));
            return true;
        } catch (operationError) {
            setError(getBackupErrorMessage(operationError, t));
            return false;
        } finally {
            setLoadingAction(null);
        }
    }, [t, user?.id]);

    const restoreBackup = useCallback(async () => {
        if (!user?.id || !file) {
            setError(t('appShell.backup.selectBackupFile'));
            return false;
        }
        if (fileKind === 'legacyEncrypted' && !legacyPassword) {
            setError(t('appShell.backup.legacyPasswordRequired'));
            return false;
        }
        if (!window.confirm(t('appShell.backup.replaceConfirm'))) return false;

        setLoadingAction('restore');
        setError('');
        try {
            await BackupService.importData(file, {
                doctorId: user.id,
                password: fileKind === 'legacyEncrypted' ? legacyPassword : ''
            });
            alert(t('appShell.backup.restoreSuccess'));
            window.location.reload();
            return true;
        } catch (operationError) {
            setError(getBackupErrorMessage(operationError, t));
            return false;
        } finally {
            setLoadingAction(null);
        }
    }, [file, fileKind, legacyPassword, t, user?.id]);

    return {
        file,
        fileKind,
        selectFile,
        clearRestoreSelection,
        legacyPassword,
        setLegacyPassword,
        showLegacyPassword,
        toggleLegacyPassword: () => setShowLegacyPassword((current) => !current),
        error,
        loadingAction,
        createBackup,
        restoreBackup
    };
};

export default useBackupRestore;
