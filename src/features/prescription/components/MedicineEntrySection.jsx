import React from 'react';
import { Plus } from 'lucide-react';
import AutocompleteInput from '../../../components/AutocompleteInput';
import MedicineTypeDropdown from '../../../components/MedicineTypeDropdown';
import InstructionDropdown from '../../../components/InstructionDropdown';
import DosagePicker, { DOSAGE_PICKER_PATTERN } from '../../../components/DosagePicker';
import { toTitleCase } from '../../../utils/normalizeText';
import { RX_QTY_MAX_LENGTH, RX_TEXT_MAX_LENGTH } from '../constants';
import { clampRxText, normalizeCustomOptionValue, sanitizeQty } from '../utils/formUtils';
import { getSingleLineTextDirection } from '../../../utils/singleLineTextDirection';
import useSingleLineCaretVisibility from '../../../hooks/useSingleLineCaretVisibility';

const MedicineEntrySection = ({
    t, isMedicineTypeOther, typeRef, currentMed, setCurrentMed,
    setShowMedicineTypeSaveSuggestion, setRxDuplicateError, setRxFieldErrors,
    nameRef, canSaveCustomMedicineType, saveCustomMedicineTypeValue,
    saveToDatabaseLabel, medicineTypeOptions, medicineTypeSelectableValues,
    getMedicineTypeOptionLabel, handleRxArrowNav, accountId,
    isCustomMedicineTypeOption, handleDeleteCustomMedicineType,
    handleMedicineSelect, handleAddNewMedicine, searchMedicines, applyMedicineNameTitleCase,
    rxFieldErrors, rxDuplicateError, qtyRef, freqRef, instructionRef,
    addBtnRef, isCustomInstruction, setIsCustomInstruction,
    setShowInstructionSaveSuggestion, canSaveCustomInstruction,
    saveCustomInstructionValue, instructionOptions, isCustomInstructionOption,
    handleDeleteCustomInstruction, handleAddMedicine
}) => {
    useSingleLineCaretVisibility(typeRef, currentMed.type);
    useSingleLineCaretVisibility(instructionRef, currentMed.instructions);

    return (
    <>
                {/* Rx Symbol & Input Row (Moved Up) - relative z-[30] so dropdown overlays main grid/Vitals */}
                <div className="relative z-[30] mb-6 overflow-visible w-full min-w-0">
                    <div className="text-3xl font-serif font-bold text-gray-800 dark:text-gray-200 mb-2 ml-2">Rx</div>

                    {/* Medicine Entry Row (Hidden in Print) - relative z-[30] so dropdown overlays Vitals */}
                    <div className="relative z-[30] grid grid-cols-12 gap-3 md:gap-4 lg:gap-3 w-full min-w-0 mb-4 bg-blue-50/80 dark:bg-white/5 backdrop-blur-sm shadow-md rounded-xl border border-blue-100 dark:border-white/10 p-3 print:hidden transition-all duration-200 hover:shadow-lg overflow-visible lg:flex lg:items-center">
                        <div className="col-span-3 lg:w-[100px] lg:flex-shrink-0">
                        {/* Medicine type: select (predefined) or inline input when "Other" */}
                        {isMedicineTypeOther ? (
                            <>
                                <input
                                    ref={typeRef}
                                    type="text"
                                    dir={getSingleLineTextDirection(currentMed.type)}
                                    value={currentMed.type}
                                    onFocus={() => setShowMedicineTypeSaveSuggestion(true)}
                                    onChange={e => {
                                        setShowMedicineTypeSaveSuggestion(true);
                                        const nextType = clampRxText(e.target.value);
                                        setCurrentMed({ ...currentMed, type: nextType });
                                        setRxDuplicateError(false);
                                        if (nextType.trim()) {
                                            setRxFieldErrors((prev) => ({ ...prev, type: false }));
                                        }
                                    }}
                                    onBlur={() => {
                                        setShowMedicineTypeSaveSuggestion(false);
                                        setCurrentMed((prev) => {
                                            const nextType = clampRxText(normalizeCustomOptionValue(prev.type));
                                            if (nextType.trim()) {
                                                setRxFieldErrors((current) => ({ ...current, type: false }));
                                            }
                                            return { ...prev, type: nextType || '' };
                                        });
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            setShowMedicineTypeSaveSuggestion(false);
                                            setCurrentMed((prev) => ({ ...prev, type: clampRxText(normalizeCustomOptionValue(prev.type)) }));
                                            nameRef.current?.focus();
                                        } else {
                                            handleRxArrowNav(e, null, nameRef);
                                        }
                                    }}
                                    placeholder={t('prescription.customType')}
                                    className="w-full border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                    maxLength={RX_TEXT_MAX_LENGTH}
                                />
                                {canSaveCustomMedicineType && (
                                    <button
                                        type="button"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={saveCustomMedicineTypeValue}
                                        className="mt-1 w-full px-2 py-1 hover:bg-blue-50 dark:hover:bg-gray-700 cursor-pointer text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1 rounded"
                                    >
                                        <Plus size={12} /> {saveToDatabaseLabel}
                                    </button>
                                )}
                            </>
                        ) : (
                            <MedicineTypeDropdown
                                triggerRef={typeRef}
                                options={medicineTypeOptions}
                                value={medicineTypeSelectableValues.includes(currentMed.type) ? currentMed.type : 'Other'}
                                onChange={(val) => {
                                    if (val === '') {
                                        setCurrentMed({ ...currentMed, type: '' });
                                    } else {
                                        setCurrentMed({ ...currentMed, type: clampRxText(val) });
                                    }
                                    setRxDuplicateError(false);
                                    if ((val || '').trim()) {
                                        setRxFieldErrors((prev) => ({ ...prev, type: false }));
                                    }
                                }}
                                otherLabel={t('prescription.other')}
                                getOptionLabel={getMedicineTypeOptionLabel}
                                className="w-full border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                onKeyDown={(e) => handleRxArrowNav(e, null, nameRef)}
                                accountId={accountId}
                                category="medicineType"
                                canDeleteOption={isCustomMedicineTypeOption}
                                onDeleteOption={handleDeleteCustomMedicineType}
                            />
                        )}
                        {rxFieldErrors.type && (
                            <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{t('validation.required')}</p>
                        )}
                        </div>

                        <div className="col-span-9 lg:flex-1 lg:min-w-0 lg:basis-0">
                            <AutocompleteInput
                                inputRef={nameRef}
                                value={currentMed.name}
                                onChange={(val) => {
                                    const nextName = clampRxText(val);
                                    setCurrentMed({ ...currentMed, name: nextName });
                                    setRxDuplicateError(false);
                                    if (toTitleCase(nextName).trim()) {
                                        setRxFieldErrors((prev) => ({ ...prev, name: false }));
                                    }
                                }}
                                onSelect={handleMedicineSelect}
                                onAddNew={handleAddNewMedicine}
                                searchService={searchMedicines}
                                placeholder={t('prescription.medicineName')}
                                className="w-full min-w-0 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 dark:bg-white/10 dark:text-gray-100 dark:placeholder-gray-400"
                                onBlur={applyMedicineNameTitleCase}
                                onKeyDown={(e) => handleRxArrowNav(e, typeRef, qtyRef)}
                                accountId={accountId}
                                category="medicineName"
                            />
                            {rxFieldErrors.name && (
                                <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{t('validation.required')}</p>
                            )}
                            {rxDuplicateError && (
                                <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{t('prescription.duplicateMedicine')}</p>
                            )}
                        </div>

                        <div className="col-span-3 lg:w-[72px] lg:flex-shrink-0">
                        <input
                            ref={qtyRef}
                            type="text"
                            className="w-full min-w-0 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 dark:bg-white/10 dark:text-gray-100 dark:placeholder-gray-400"
                            placeholder={t('prescription.qty')}
                            value={currentMed.quantity}
                            inputMode="numeric"
                            maxLength={RX_QTY_MAX_LENGTH}
                            onChange={e => {
                                const nextQty = sanitizeQty(e.target.value);
                                setCurrentMed({ ...currentMed, quantity: nextQty });
                                if (nextQty) {
                                    setRxFieldErrors((prev) => ({ ...prev, quantity: false }));
                                }
                            }}
                            onKeyDown={(e) => handleRxArrowNav(e, nameRef, freqRef)}
                        />
                        {rxFieldErrors.quantity && (
                            <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{t('validation.required')}</p>
                        )}
                        </div>

                        <div className="col-span-3 lg:w-[100px] lg:flex-shrink-0">
                            {DOSAGE_PICKER_PATTERN.test(currentMed.frequency) ? (
                                <DosagePicker
                                    ref={freqRef}
                                    value={currentMed.frequency}
                                    onChange={(nextString) => setCurrentMed({ ...currentMed, frequency: nextString })}
                                    onEnter={() => instructionRef.current?.focus()}
                                    onPrev={() => qtyRef.current?.focus()}
                                    onNext={() => instructionRef.current?.focus()}
                                />
                            ) : (
                                <select
                                    ref={freqRef}
                                    className="w-full border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                    value={currentMed.frequency}
                                    onChange={e => setCurrentMed({ ...currentMed, frequency: e.target.value })}
                                    onKeyDown={(e) => handleRxArrowNav(e, qtyRef, instructionRef)}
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

                        {/* Instructions Dropdown/Input */}
                        <div className="col-span-4 lg:w-[120px] lg:flex-shrink-0">
                        {isCustomInstruction ? (
                            <>
                                <input
                                    ref={instructionRef}
                                    type="text"
                                    dir={getSingleLineTextDirection(currentMed.instructions)}
                                    className="w-full min-w-0 border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm h-[42px] md:h-[48px] lg:h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 dark:bg-white/10 dark:text-gray-100 dark:placeholder-gray-400"
                                    placeholder={t('prescription.timing')}
                                    value={currentMed.instructions}
                                    onFocus={() => setShowInstructionSaveSuggestion(true)}
                                    onChange={e => {
                                        setShowInstructionSaveSuggestion(true);
                                        setCurrentMed({ ...currentMed, instructions: clampRxText(e.target.value) });
                                    }}
                                    onBlur={() => {
                                        setShowInstructionSaveSuggestion(false);
                                        setCurrentMed((prev) => {
                                            const nextInstructions = clampRxText(normalizeCustomOptionValue(prev.instructions));
                                            if (!nextInstructions) {
                                                setIsCustomInstruction(false);
                                            }
                                            return { ...prev, instructions: nextInstructions };
                                        });
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            setShowInstructionSaveSuggestion(false);
                                            handleAddMedicine();
                                        } else {
                                            handleRxArrowNav(e, freqRef, addBtnRef);
                                        }
                                    }}
                                    maxLength={RX_TEXT_MAX_LENGTH}
                                />
                                {canSaveCustomInstruction && (
                                    <button
                                        type="button"
                                        onMouseDown={(e) => e.preventDefault()}
                                        onClick={saveCustomInstructionValue}
                                        className="mt-1 w-full px-2 py-1 hover:bg-blue-50 dark:hover:bg-gray-700 cursor-pointer text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1 rounded"
                                    >
                                        <Plus size={12} /> {saveToDatabaseLabel}
                                    </button>
                                )}
                            </>
                        ) : (
                            <InstructionDropdown
                                triggerRef={instructionRef}
                                options={instructionOptions}
                                value={instructionOptions.some((o) => o.value === currentMed.instructions) ? currentMed.instructions : 'After Meal'}
                                onChange={(val) => {
                                    if (val === 'Other') {
                                        setShowInstructionSaveSuggestion(true);
                                        setIsCustomInstruction(true);
                                        setCurrentMed({ ...currentMed, instructions: '' });
                                    } else {
                                        setShowInstructionSaveSuggestion(false);
                                        setCurrentMed({ ...currentMed, instructions: clampRxText(val) });
                                    }
                                }}
                                otherLabel={t('prescription.other') + '...'}
                                className="w-full min-w-0 border border-gray-300 dark:border-white/10 rounded-lg p-2 text-sm h-[42px] focus:ring-2 focus:ring-blue-400 focus:border-transparent focus:shadow-sm outline-none transition-all duration-200 bg-white dark:bg-gray-800 dark:text-gray-200"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddMedicine();
                                    } else {
                                        handleRxArrowNav(e, freqRef, addBtnRef);
                                    }
                                }}
                                accountId={accountId}
                                category="instruction"
                                canDeleteOption={isCustomInstructionOption}
                                onDeleteOption={handleDeleteCustomInstruction}
                            />
                        )}
                        </div>

                        <div className="col-span-2 lg:w-[56px] lg:flex-shrink-0">
                        <button
                            ref={addBtnRef}
                            onClick={handleAddMedicine}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddMedicine();
                                } else {
                                    handleRxArrowNav(e, instructionRef, null);
                                }
                            }}
                            className="w-full bg-blue-600 text-white rounded-lg hover:bg-blue-700 h-[42px] md:h-[48px] lg:h-[42px] flex items-center justify-center shadow-sm hover:shadow-lg transition-all duration-200 transform hover:scale-105 active:scale-95"
                            title="Add to prescription (Press Enter)"
                        >
                            <Plus size={20} />
                        </button>
                        </div>
                    </div>
                </div >
    </>
    );
};

export default MedicineEntrySection;
