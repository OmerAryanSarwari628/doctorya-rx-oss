import React from 'react';

const DialogFrame = ({ onClose, children }) => (
    <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[120] animate-fadeIn print:hidden"
        onClick={onClose}
        onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
        }}
    >
        <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl rounded-2xl border border-white/50 dark:border-gray-700 shadow-2xl p-5"
        >
            {children}
        </div>
    </div>
);

export const PatientInfoRequiredDialog = ({ isOpen, onClose, t }) => {
    if (!isOpen) return null;
    return (
        <DialogFrame onClose={onClose}>
            <p className="text-sm text-gray-800 dark:text-gray-100 mb-5">{t('prescription.enterPatientNameAndAge')}</p>
            <div className="flex justify-end gap-3">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 font-semibold hover:bg-gray-200 dark:hover:bg-white/20 transition-colors">
                    {t('prescription.ok')}
                </button>
            </div>
        </DialogFrame>
    );
};

export const NewPrescriptionDialog = ({ isOpen, onClose, onConfirm, noButtonRef, yesButtonRef, onArrowNav, t }) => {
    if (!isOpen) return null;
    return (
        <DialogFrame onClose={onClose}>
            <p className="text-sm text-gray-800 dark:text-gray-100 mb-5">{t('prescription.discardConfirm')}</p>
            <div className="flex justify-end gap-3">
                <button type="button" ref={noButtonRef} onClick={onClose} onKeyDown={(e) => onArrowNav(e, noButtonRef, yesButtonRef)} className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 font-semibold hover:bg-gray-200 dark:hover:bg-white/20 transition-colors">
                    {t('prescription.no')}
                </button>
                <button type="button" ref={yesButtonRef} onClick={onConfirm} onKeyDown={(e) => onArrowNav(e, noButtonRef, yesButtonRef)} className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors">
                    {t('prescription.yes')}
                </button>
            </div>
        </DialogFrame>
    );
};

export const DeleteMedicineDialog = ({ medicine, onClose, onConfirm, noButtonRef, yesButtonRef, onArrowNav, t }) => {
    if (!medicine) return null;
    return (
        <DialogFrame onClose={onClose}>
            <p className="text-sm text-gray-800 dark:text-gray-100 mb-5">{t('prescription.deleteMedicineConfirm', { name: medicine?.name || '' })}</p>
            <div className="flex justify-end gap-3">
                <button type="button" ref={noButtonRef} onClick={onClose} onKeyDown={(e) => onArrowNav(e, noButtonRef, yesButtonRef)} className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 font-semibold hover:bg-gray-200 dark:hover:bg-white/20 transition-colors">
                    {t('prescription.no')}
                </button>
                <button type="button" ref={yesButtonRef} onClick={onConfirm} onKeyDown={(e) => onArrowNav(e, noButtonRef, yesButtonRef)} className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors">
                    {t('prescription.yes')}
                </button>
            </div>
        </DialogFrame>
    );
};

export const PatientIntentDialog = ({ conflict, onContinue, onStartFresh, onCancel, t }) => {
    if (!conflict) return null;
    const isEdit = conflict === 'edit';
    const isSame = conflict === 'same';
    return <DialogFrame onClose={onCancel}><h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">{t('appShell.patients.newPrescription')}</h2><p className="mb-5 text-sm text-gray-700 dark:text-gray-200">{t(`appShell.patients.${isEdit ? 'editConflictMessage' : isSame ? 'sameDraftMessage' : 'otherDraftMessage'}`)}</p><div className="flex flex-col gap-2"><button type="button" autoFocus onClick={onContinue} className="rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white hover:bg-blue-700">{t(isEdit ? 'appShell.patients.continueEditing' : 'appShell.patients.continueDraft')}</button>{!isEdit && <button type="button" onClick={onStartFresh} className="rounded-lg border border-red-200 px-4 py-2.5 font-semibold text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30">{t(isSame ? 'appShell.patients.startFresh' : 'appShell.patients.discardDraft')}</button>}<button type="button" onClick={onCancel} className="rounded-lg px-4 py-2.5 font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10">{t('btn.cancel')}</button></div></DialogFrame>;
};
