import React, { useRef } from 'react';
import { X } from 'lucide-react';
import AutocompleteInput from '../../../components/AutocompleteInput';
import MedicineTypeDropdown from '../../../components/MedicineTypeDropdown';
import InstructionDropdown from '../../../components/InstructionDropdown';
import DosagePicker, { DOSAGE_PICKER_PATTERN } from '../../../components/DosagePicker';
import { toTitleCase } from '../../../utils/normalizeText';
import { RX_QTY_MAX_LENGTH, RX_TEXT_MAX_LENGTH } from '../constants';
import { clampRxText, sanitizeQty } from '../utils/formUtils';
import { getSingleLineTextDirection } from '../../../utils/singleLineTextDirection';
import useSingleLineCaretVisibility from '../../../hooks/useSingleLineCaretVisibility';

const MedicineEditDialog = ({
    isEditOpen, editDraft, setEditDraft, closeEdit, saveEdit, t,
    isEditMedicineTypeOther, editTypeRef, setEditDuplicateError,
    medicineTypeOptions, medicineTypeSelectableValues, getMedicineTypeOptionLabel,
    accountId, isCustomMedicineTypeOption, handleDeleteCustomMedicineType,
    editDuplicateError, editQtyRef, isEditCustomInstruction,
    setIsEditCustomInstruction, instructionOptions, isCustomInstructionOption,
    handleDeleteCustomInstruction, searchMedicines, onAddNewMedicine
}) => {
    const editInstructionRef = useRef(null);
    useSingleLineCaretVisibility(editTypeRef, editDraft?.type);
    useSingleLineCaretVisibility(editInstructionRef, editDraft?.instructions);

    return (
    <>
            {isEditOpen && editDraft && (
                <div
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[120] animate-fadeIn print:hidden"
                    onClick={closeEdit}
                >
                    <form
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => {
                            e.preventDefault();
                            saveEdit();
                        }}
                        className="w-full max-w-4xl bg-white/90 dark:bg-gray-800/90 backdrop-blur-xl rounded-2xl border border-white/50 dark:border-gray-700 shadow-2xl p-4 md:p-5"
                    >
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Edit</h3>
                            <button
                                type="button"
                                onClick={closeEdit}
                                className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="grid grid-cols-12 gap-3 md:gap-4 lg:gap-3 w-full min-w-0 mb-4 bg-blue-50/80 dark:bg-white/5 backdrop-blur-sm shadow-md rounded-xl border border-blue-100 dark:border-white/10 p-3 overflow-visible lg:flex lg:items-center">
                            <div className="col-span-3 lg:w-[100px] lg:flex-shrink-0">
                                {isEditMedicineTypeOther ? (
                                    <input
                                        ref={editTypeRef}
                                        type="text"
                                        dir={getSingleLineTextDirection(editDraft.type)}
                                        value={editDraft.type}
                                        onChange={(e) => {
                                            setEditDraft((prev) => ({ ...prev, type: clampRxText(e.target.value) }));
                                            setEditDuplicateError(false);
                                        }}
                                        onBlur={() => {
                                            const trimmed = editDraft.type.trim();
                                            setEditDraft((prev) => ({ ...prev, type: trimmed || 'Tab' }));
                                        }}
                                        placeholder={t('prescription.customType')}
                                        className="w-full border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                        maxLength={RX_TEXT_MAX_LENGTH}
                                    />
                                ) : (
                                    <MedicineTypeDropdown
                                        triggerRef={editTypeRef}
                                        options={medicineTypeOptions}
                                        value={medicineTypeSelectableValues.includes(editDraft.type) ? editDraft.type : 'Other'}
                                        onChange={(val) => {
                                            if (val === '') {
                                                setEditDraft((prev) => ({ ...prev, type: '' }));
                                            } else {
                                                setEditDraft((prev) => ({ ...prev, type: clampRxText(val) }));
                                            }
                                            setEditDuplicateError(false);
                                        }}
                                        otherLabel={t('prescription.other')}
                                        getOptionLabel={getMedicineTypeOptionLabel}
                                        className="w-full border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                        accountId={accountId}
                                        category="medicineType"
                                        canDeleteOption={isCustomMedicineTypeOption}
                                        onDeleteOption={handleDeleteCustomMedicineType}
                                    />
                                )}
                            </div>

                            <div className="col-span-9 lg:flex-1 lg:min-w-0 lg:basis-0">
                                <AutocompleteInput
                                    value={editDraft.name}
                                    onChange={(val) => {
                                        setEditDraft((prev) => ({ ...prev, name: clampRxText(val) }));
                                        setEditDuplicateError(false);
                                    }}
                                    onSelect={(med) => {
                                        setEditDraft((prev) => ({
                                            ...prev,
                                            name: clampRxText(toTitleCase(med.name)),
                                            type: clampRxText(med.type || prev.type),
                                            frequency: med.defaultFrequency || prev.frequency
                                        }));
                                        setEditDuplicateError(false);
                                    }}
                                    onAddNew={onAddNewMedicine}
                                    searchService={searchMedicines}
                                    placeholder={t('prescription.medicineName')}
                                    className="w-full min-w-0 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 dark:bg-white/10 dark:text-gray-100 dark:placeholder-gray-400"
                                    onBlur={() => {
                                        const formatted = toTitleCase(editDraft.name);
                                        if (formatted !== editDraft.name) {
                                            setEditDraft((prev) => ({ ...prev, name: formatted }));
                                        }
                                    }}
                                    accountId={accountId}
                                    category="medicineName"
                                />
                                {editDuplicateError && (
                                    <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{t('prescription.duplicateMedicine')}</p>
                                )}
                            </div>

                            <div className="col-span-3 lg:w-[72px] lg:flex-shrink-0">
                                <input
                                    ref={editQtyRef}
                                    type="text"
                                    className="w-full min-w-0 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 dark:bg-white/10 dark:text-gray-100 dark:placeholder-gray-400"
                                    placeholder={t('prescription.qty')}
                                    value={editDraft.quantity}
                                    inputMode="numeric"
                                    maxLength={RX_QTY_MAX_LENGTH}
                                    onChange={(e) => setEditDraft((prev) => ({ ...prev, quantity: sanitizeQty(e.target.value) }))}
                                />
                            </div>

                            <div className="col-span-3 lg:w-[100px] lg:flex-shrink-0">
                                {DOSAGE_PICKER_PATTERN.test(editDraft.frequency) ? (
                                    <DosagePicker
                                        value={editDraft.frequency}
                                        onChange={(nextString) => setEditDraft((prev) => ({ ...prev, frequency: nextString }))}
                                    />
                                ) : (
                                    <select
                                        className="w-full border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                        value={editDraft.frequency}
                                        onChange={(e) => setEditDraft((prev) => ({ ...prev, frequency: e.target.value }))}
                                    >
                                        <option>1-0-1</option>
                                        <option>1-0-0</option>
                                        <option>0-0-1</option>
                                        <option>OD</option>
                                        <option>BID</option>
                                        <option>TID</option>
                                        <option>QID</option>
                                        <option>SOS</option>
                                    </select>
                                )}
                            </div>

                            <div className="col-span-4 lg:w-[120px] lg:flex-shrink-0">
                                {isEditCustomInstruction ? (
                                    <input
                                        ref={editInstructionRef}
                                        type="text"
                                        dir={getSingleLineTextDirection(editDraft.instructions)}
                                        className="w-full min-w-0 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 dark:bg-white/10 dark:text-gray-100 dark:placeholder-gray-400"
                                        placeholder={t('prescription.timing')}
                                        value={editDraft.instructions}
                                        onChange={(e) => setEditDraft((prev) => ({ ...prev, instructions: clampRxText(e.target.value) }))}
                                        onBlur={() => !editDraft.instructions && setIsEditCustomInstruction(false)}
                                        maxLength={RX_TEXT_MAX_LENGTH}
                                    />
                                ) : (
                                    <InstructionDropdown
                                        options={instructionOptions}
                                        value={instructionOptions.some((o) => o.value === editDraft.instructions) ? editDraft.instructions : 'After Meal'}
                                        onChange={(val) => {
                                            if (val === 'Other') {
                                                setIsEditCustomInstruction(true);
                                                setEditDraft((prev) => ({ ...prev, instructions: '' }));
                                            } else {
                                                setEditDraft((prev) => ({ ...prev, instructions: clampRxText(val) }));
                                            }
                                        }}
                                        otherLabel={t('prescription.other') + '...'}
                                        className="w-full min-w-0 border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                        accountId={accountId}
                                        category="instruction"
                                        canDeleteOption={isCustomInstructionOption}
                                        onDeleteOption={handleDeleteCustomInstruction}
                                    />
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={closeEdit}
                                className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 font-semibold hover:bg-gray-200 dark:hover:bg-white/20 transition-colors"
                            >
                                {t('btn.cancel')}
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
                            >
                                {t('btn.saveChanges')}
                            </button>
                        </div>
                    </form>
                </div>
            )}


    </>
    );
};

export default MedicineEditDialog;
