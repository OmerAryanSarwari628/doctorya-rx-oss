import React, { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { PATIENT_AGE_INPUT_MAX_LENGTH } from '../constants';
import { sanitizePatientAgeInput } from '../utils/formUtils';
import { formatPatientNumber } from '../../patients/utils/patientIdentity';
import { PATIENT_ADDRESS_MAX_LENGTH, clampPatientAddressInput } from '../../patients/utils/patientAddress';

const PatientInfoSection = ({ t, isRtl, patient, patientNumber, setPatient, nameRef, ageRef, genderRef, dateRef, addressRef, typeRef, nameMaxLength, onNameChange, onNameFocus, onNameBlur, onDemographicsCommit, onKeyDown, suggestionsOpen, suggestions, onSelectPatient, onCloseSuggestions, hasExactPatientMatch, onCreatePatient, dualDateDisplay }) => {
    const hasExactMatch = hasExactPatientMatch(patient.name, suggestions);
    const [highlightedSuggestionIndex, setHighlightedSuggestionIndex] = useState(-1);
    const highlightedSuggestionIndexRef = useRef(-1);

    useEffect(() => {
        highlightedSuggestionIndexRef.current = -1;
        setHighlightedSuggestionIndex(-1);
    }, [patient.name]);

    const setSuggestionHighlight = (index) => {
        highlightedSuggestionIndexRef.current = index;
        setHighlightedSuggestionIndex(index);
    };

    const handleNameKeyDown = (event) => {
        if (suggestionsOpen && suggestions.length > 0) {
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                const nextIndex = Math.min(highlightedSuggestionIndexRef.current + 1, suggestions.length - 1);
                setSuggestionHighlight(nextIndex);
                return;
            }
            if (event.key === 'ArrowUp') {
                event.preventDefault();
                const currentIndex = highlightedSuggestionIndexRef.current;
                setSuggestionHighlight(currentIndex <= 0 ? suggestions.length - 1 : currentIndex - 1);
                return;
            }
            if (event.key === 'Enter' && highlightedSuggestionIndexRef.current >= 0) {
                event.preventDefault();
                onSelectPatient(suggestions[highlightedSuggestionIndexRef.current]);
                return;
            }
        }
        if (event.key === 'Escape' && suggestionsOpen) {
            event.preventDefault();
            onCloseSuggestions();
            setSuggestionHighlight(-1);
            return;
        }
        onKeyDown(event, ageRef);
    };

    return (
        <div className="mb-6 border-b border-gray-200 pb-2">
            <div dir={isRtl ? 'rtl' : 'ltr'} className="grid grid-cols-12 gap-4 w-full lg:flex lg:gap-6 lg:items-end">
                <div className="col-span-12 lg:flex-1">
                    <label className="rx-patient-demographics-emphasis block text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wide font-black">{t('prescription.patientName')}</label>
                    <div className="relative z-[60]">
                        <input ref={nameRef} type="text" value={patient.name} maxLength={nameMaxLength} onChange={(event) => onNameChange(event.target.value)} onFocus={onNameFocus} onBlur={onNameBlur} className="rx-patient-demographics-emphasis w-full border-b border-gray-300 dark:border-gray-600 focus:border-blue-500 outline-none py-1 md:py-2.5 lg:py-1 bg-transparent font-black dark:text-gray-100 transition-colors" placeholder={t('prescription.namePlaceholder')} onKeyDown={handleNameKeyDown} aria-expanded={suggestionsOpen} aria-controls="patient-suggestions-list" aria-activedescendant={highlightedSuggestionIndex >= 0 ? `patient-suggestion-${highlightedSuggestionIndex}` : undefined} aria-autocomplete="list" />
                        {suggestionsOpen && (suggestions.length > 0 || patient.name.trim()) && (
                            <div id="patient-suggestions-list" role="listbox" className="absolute top-full left-0 w-full mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/10 rounded-lg shadow-xl z-[100] overflow-hidden print:hidden max-h-60 overflow-y-auto">
                                {suggestions.map((item, index) => (
                                    <button key={item.id} id={`patient-suggestion-${index}`} role="option" aria-selected={index === highlightedSuggestionIndex} type="button" onPointerDown={(event) => { event.preventDefault(); onSelectPatient(item); }} onMouseEnter={() => setSuggestionHighlight(index)} className={`w-full text-left px-4 py-3 border-b border-gray-50 dark:border-white/5 last:border-none hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group ${index === highlightedSuggestionIndex ? 'bg-gray-50 dark:bg-white/5' : ''}`}>
                                        <div className="flex flex-col gap-0.5"><span className="font-medium text-sm text-gray-900 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">{item.name}</span><span className="text-xs text-gray-500 dark:text-gray-400">{t('appShell.patients.patientId')}: {formatPatientNumber(item.patientNumber)}{item.age ? ` • ${item.age}` : ''}{item.gender ? ` • ${item.gender}` : ''}</span></div>
                                    </button>
                                ))}
                                {patient.name.trim() && <button type="button" onPointerDown={(event) => { event.preventDefault(); onCreatePatient(patient.name.trim(), hasExactMatch); }} className="w-full text-left px-4 py-3 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 border-t border-gray-100 dark:border-gray-700 transition-colors flex items-center gap-2"><Plus size={16} /><span>{hasExactMatch ? t('appShell.patients.createDifferentPatient') : t('appShell.patients.addNewPatient', { name: patient.name.trim() })}</span></button>}
                            </div>
                        )}
                    </div>
                </div>
                <div className="col-span-3 lg:w-24"><label className="block text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wide font-semibold">{t('appShell.patients.patientId')}</label><div className="border-b border-gray-300 py-1 font-mono font-semibold text-gray-700 dark:border-gray-600 dark:text-gray-200 md:py-2.5 lg:py-1">{formatPatientNumber(patientNumber)}</div></div>
                <div className="col-span-3 lg:w-20"><label className="rx-patient-demographics-emphasis block text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wide font-black">{t('prescription.age')}</label><input ref={ageRef} type="text" value={patient.age} maxLength={PATIENT_AGE_INPUT_MAX_LENGTH} onChange={(event) => setPatient({ ...patient, age: sanitizePatientAgeInput(event.target.value) })} onBlur={onDemographicsCommit} className="rx-patient-demographics-emphasis w-full border-b border-gray-300 dark:border-gray-600 focus:border-blue-500 outline-none py-1 md:py-2.5 lg:py-1 bg-transparent font-black dark:text-white" placeholder={t('prescription.agePlaceholder')} onKeyDown={(event) => onKeyDown(event, genderRef)} /></div>
                <div className="col-span-4 lg:w-24"><label className="rx-patient-demographics-emphasis block text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wide font-black">{t('prescription.gender')}</label><select ref={genderRef} value={patient.gender} onChange={(event) => setPatient({ ...patient, gender: event.target.value })} onBlur={onDemographicsCommit} className="rx-patient-demographics-emphasis w-full border-b border-gray-300 dark:border-gray-600 focus:border-blue-500 outline-none py-1 md:py-2.5 lg:py-1 bg-transparent font-black dark:bg-gray-800 dark:text-gray-200 rounded-sm print:appearance-none" onKeyDown={(event) => onKeyDown(event, dateRef)}><option value="Male">{t('prescription.male')}</option><option value="Female">{t('prescription.female')}</option><option value="Child">{t('prescription.child')}</option></select></div>
                <div className="col-span-5 lg:w-32"><label className="rx-patient-demographics-emphasis block text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wide font-black">{t('prescription.date')}</label><input ref={dateRef} type="date" value={patient.date} onChange={(event) => setPatient({ ...patient, date: event.target.value })} className="rx-patient-demographics-emphasis w-full border-b border-gray-300 dark:border-gray-600 focus:border-blue-500 outline-none py-1 md:py-2.5 lg:py-1 bg-transparent font-black dark:text-white" onKeyDown={(event) => onKeyDown(event, addressRef)} />{dualDateDisplay.solarHijri && <div className="rx-patient-demographics-emphasis mt-1 text-[10px] text-gray-600 dark:text-gray-300 font-mono font-black">{dualDateDisplay.solarHijri} / {dualDateDisplay.gregorian}</div>}</div>
            </div>
            <div dir={isRtl ? 'rtl' : 'ltr'} className="mt-3 w-full">
                <label htmlFor="prescription-patient-address" className="rx-patient-demographics-emphasis block text-[10px] text-gray-500 dark:text-gray-400 uppercase tracking-wide font-black">{t('prescription.patientAddress')}</label>
                <input id="prescription-patient-address" ref={addressRef} type="text" dir="auto" autoComplete="off" value={patient.address || ''} maxLength={PATIENT_ADDRESS_MAX_LENGTH} onChange={(event) => setPatient((current) => ({ ...current, address: clampPatientAddressInput(event.target.value) }))} onBlur={onDemographicsCommit} onKeyDown={(event) => onKeyDown(event, typeRef)} className="w-full border-b border-gray-300 dark:border-gray-600 focus:border-blue-500 outline-none py-1 md:py-2.5 lg:py-1 bg-transparent font-semibold text-gray-900 dark:text-white" />
            </div>
        </div>
    );
};

export default PatientInfoSection;
