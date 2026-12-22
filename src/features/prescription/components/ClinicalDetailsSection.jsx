import React, { useRef } from 'react';
import AutocompleteInput from '../../../components/AutocompleteInput';
import { VITAL_MAX_LENGTH } from '../constants';
import { clampVitalInput, normalizeBpVitalValue, normalizeHeartRateVitalValue, normalizeRespRateVitalValue, normalizeTempVitalValue, normalizeWeightVitalValue } from '../utils/formUtils';

const DEFAULT_VITAL_ITEMS = [
    { key: 'bp', label: 'BP', enabled: true },
    { key: 'hr', label: 'HR', enabled: true },
    { key: 'pr', label: 'PR', enabled: true },
    { key: 'rr', label: 'RR', enabled: true },
    { key: 'temp', label: 'Temp', enabled: true },
    { key: 'weight', label: 'Weight', enabled: true }
];

const normalizeAdditionalVitalValue = (value, unit) => {
    const trimmed = String(value || '').trim();
    const normalizedUnit = String(unit || '').trim();
    if (!trimmed || !normalizedUnit || trimmed.toLowerCase().endsWith(normalizedUnit.toLowerCase())) return trimmed;
    const withUnit = `${trimmed} ${normalizedUnit}`;
    return withUnit.length <= VITAL_MAX_LENGTH ? withUnit : trimmed;
};

const normalizeVitalValue = (value, normalizer, autoAppendVitalUnits) => (
    autoAppendVitalUnits ? normalizer(value) : String(value || '').trim()
);

const ClinicalDetailsSection = ({
    t, vitals, setVitals, bpRef, hrRef, prRef, rrRef, tempRef, wtRef,
    vitalLayoutItems = [], autoAppendVitalUnits = true,
    dateRef, findingRef, diagnosisRef, notesRef, handleFieldNavKeyDown,
    findings, setFindings, findingInput, setFindingInput, handleAddFinding,
    diagnosis, setDiagnosis, diagnosisInput, setDiagnosisInput,
    handleAddDiagnosis, searchFindings, searchDiagnoses,
    notes, setNotes, accountId, sponsorLogoDataUrl
}) => {
    const dynamicVitalRefs = useRef(new Map());
    const coreVitalMeta = {
        bp: { label: t('prescription.bp'), ref: bpRef, normalizer: normalizeBpVitalValue },
        hr: { label: t('prescription.hr'), ref: hrRef, normalizer: normalizeHeartRateVitalValue },
        pr: { label: t('prescription.pr'), ref: prRef, normalizer: normalizeHeartRateVitalValue },
        rr: { label: t('prescription.rr'), ref: rrRef, normalizer: normalizeRespRateVitalValue },
        temp: { label: t('prescription.temp'), ref: tempRef, normalizer: normalizeTempVitalValue },
        weight: { label: t('prescription.wt'), ref: wtRef, normalizer: normalizeWeightVitalValue }
    };
    const configuredVitals = vitalLayoutItems.length > 0 ? vitalLayoutItems : DEFAULT_VITAL_ITEMS;
    const activeVitals = configuredVitals.filter((item) => item.enabled !== false);
    const getVitalRef = (item) => coreVitalMeta[item?.key]?.ref || {
        current: dynamicVitalRefs.current.get(item?.key) || null
    };
    const normalizeConfiguredVital = (item, value) => {
        if (!autoAppendVitalUnits) return String(value || '').trim();
        const coreNormalizer = coreVitalMeta[item.key]?.normalizer;
        return coreNormalizer
            ? normalizeVitalValue(value, coreNormalizer, true)
            : normalizeAdditionalVitalValue(value, item.unit);
    };
    return (
    <>
                    {/* Left Panel (Vitals & Findings) - z-10 so Rx dropdown (z-50) overlays above */}
                    <div className="relative z-10 w-full lg:w-[24%] min-w-0 bg-gray-50/80 dark:bg-white/5 backdrop-blur-sm rounded-xl border border-gray-200 dark:border-white/10 p-4 shadow-sm h-fit flex flex-col gap-6">

                        {/* Vitals - follows the doctor's configured visibility and order */}
                        {activeVitals.length > 0 && (
                            <div className="min-w-0">
                                <h4 className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-3 mt-1">{t('prescription.vitals')}</h4>
                                <div className="flex flex-col gap-1 text-sm min-w-0">
                                {activeVitals.map((item, index) => {
                                    const coreMeta = coreVitalMeta[item.key];
                                    return (
                                    <div key={item.key} className="flex justify-between items-center gap-2 min-w-0">
                                        <label title={coreMeta?.label || item.label} className="truncate text-[10px] text-gray-600 font-semibold w-12 shrink-0">{coreMeta?.label || item.label}</label>
                                        <input
                                            ref={coreMeta?.ref || ((element) => {
                                                if (element) dynamicVitalRefs.current.set(item.key, element);
                                                else dynamicVitalRefs.current.delete(item.key);
                                            })}
                                            maxLength={VITAL_MAX_LENGTH}
                                            onKeyDown={(event) => handleFieldNavKeyDown(
                                                event,
                                                index === 0 ? dateRef : getVitalRef(activeVitals[index - 1]),
                                                index === activeVitals.length - 1 ? findingRef : getVitalRef(activeVitals[index + 1])
                                            )}
                                            onBlur={() => setVitals((prev) => ({
                                                ...prev,
                                                [item.key]: normalizeConfiguredVital(item, prev[item.key])
                                            }))}
                                            type="text"
                                            className="flex-1 min-w-0 w-full border-b border-gray-300 dark:border-gray-600 bg-transparent px-1 py-0.5 focus:border-blue-500 outline-none text-left dark:text-white transition-colors"
                                            value={vitals[item.key] || ''}
                                            onChange={(event) => setVitals((prev) => ({ ...prev, [item.key]: clampVitalInput(event.target.value) }))}
                                            aria-label={`${item.label}${item.unit ? ` (${item.unit})` : ''}`}
                                        />
                                    </div>
                                    );
                                })}
                                </div>
                                <div className="border-b border-gray-300 my-4 w-full"></div>
                            </div>
                        )}

                        {/* Clinical Findings */}
                        < div >
                            <h4 className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-3 mt-1">{t('prescription.clinicalFindings')}</h4>
                            <div className="mb-2">
                                <AutocompleteInput
                                    inputRef={findingRef}
                                    onKeyDown={(e, closeSuggestions) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const text = findingInput.trim();
                                            if (text) {
                                                if (!findings.includes(text)) {
                                                    setFindings([...findings, text]);
                                                }
                                                setFindingInput('');
                                                closeSuggestions && closeSuggestions();
                                                requestAnimationFrame(() => findingRef.current?.focus());
                                            }
                                        }
                                    }}
                                    value={findingInput}
                                    onChange={setFindingInput}
                                    onSelect={(item) => {
                                        !findings.includes(item.name) && setFindings([...findings, item.name]);
                                        setFindingInput('');
                                        requestAnimationFrame(() => findingRef.current?.focus());
                                    }}
                                    onAddNew={(name) => {
                                        handleAddFinding(name);
                                        requestAnimationFrame(() => findingRef.current?.focus());
                                    }}
                                    searchService={searchFindings}
                                    placeholder={t('prescription.addFindingPlaceholder')}
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-400 focus:border-transparent outline-none dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400"
                                    accountId={accountId}
                                    category="finding"
                                />
                            </div>
                            <div className="h-32 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg p-2 bg-white dark:bg-gray-800">
                                <ul className="list-disc pl-4 text-sm text-gray-700 dark:text-gray-200 font-medium">
                                    {findings.map((finding, idx) => (
                                        <li key={idx} className="group flex justify-between items-center mb-1">
                                            <span>{finding}</span>
                                            <button
                                                onClick={() => setFindings(findings.filter((_, i) => i !== idx))}
                                                className="text-red-500 opacity-0 group-hover:opacity-100 ml-2 hover:bg-red-50 dark:hover:bg-gray-700 rounded-full p-0.5 transition-all"
                                            >
                                                &times;
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div >

                        {/* Diagnosis / Assessment */}
                        < div >
                            <h4 className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-3 mt-1">{t('prescription.diagnosisAssessment')}</h4>
                            <div className="mb-2">
                                <AutocompleteInput
                                    inputRef={diagnosisRef}
                                    onKeyDown={(e, closeSuggestions) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            const text = diagnosisInput.trim();
                                            if (text) {
                                                if (!diagnosis.some((item) => item.toLowerCase() === text.toLowerCase())) {
                                                    setDiagnosis([...diagnosis, text]);
                                                }
                                                setDiagnosisInput('');
                                                closeSuggestions && closeSuggestions();
                                                requestAnimationFrame(() => diagnosisRef.current?.focus());
                                            }
                                        }
                                    }}
                                    value={diagnosisInput}
                                    onChange={setDiagnosisInput}
                                    onSelect={(item) => {
                                        !diagnosis.some((value) => value.toLowerCase() === item.name.toLowerCase()) && setDiagnosis([...diagnosis, item.name]);
                                        setDiagnosisInput('');
                                        requestAnimationFrame(() => diagnosisRef.current?.focus());
                                    }}
                                    onAddNew={(name) => {
                                        handleAddDiagnosis(name);
                                        requestAnimationFrame(() => diagnosisRef.current?.focus());
                                    }}
                                    searchService={searchDiagnoses}
                                    placeholder={t('prescription.searchDiagnoses')}
                                    className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm md:min-h-[44px] lg:min-h-0 focus:ring-2 focus:ring-blue-400 focus:border-transparent outline-none dark:bg-gray-700 dark:text-gray-100 dark:placeholder-gray-400"
                                    accountId={accountId}
                                    category="diagnosis"
                                />
                            </div>
                            <div className="h-32 overflow-y-auto border border-gray-200 dark:border-gray-600 rounded-lg p-2 bg-white dark:bg-gray-800">
                                <ul className="list-disc pl-4 text-sm text-gray-700 dark:text-gray-200 font-medium">
                                    {diagnosis.map((item, idx) => (
                                        <li key={idx} className="group flex justify-between items-center mb-1">
                                            <span>{item}</span>
                                            <button
                                                onClick={() => setDiagnosis(diagnosis.filter((_, i) => i !== idx))}
                                                className="text-red-500 opacity-0 group-hover:opacity-100 ml-2 hover:bg-red-50 dark:hover:bg-gray-700 rounded-full p-0.5 transition-all"
                                            >
                                                &times;
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div >

                        {/* Doctor's Notes */}
                        < div className="mt-2 flex-1" >
                            <h4 className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-3 mt-1">{t('prescription.adviceNotes')}</h4>
                            <textarea
                                ref={notesRef}
                                onKeyDown={(e) => {
                                    if (e.key === 'ArrowUp') {
                                        e.preventDefault();
                                        diagnosisRef.current?.focus();
                                    }
                                }}
                                className="w-full h-32 p-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-400 focus:border-transparent outline-none text-sm font-medium bg-white dark:bg-white/10 dark:text-gray-100 dark:placeholder-gray-400 resize-none overflow-y-auto"
                                placeholder={t('prescription.addNotesPlaceholder')}
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                            ></textarea>
                        </div >

                        {/* Sponsored By Logo */}
                        {sponsorLogoDataUrl && sponsorLogoDataUrl.trim() !== '' && (
                            <div className="mt-4 p-3 bg-white dark:bg-white/5 rounded-lg border border-gray-200 dark:border-white/10">
                                <div className="flex items-center justify-center">
                                    <img
                                        src={sponsorLogoDataUrl}
                                        alt="Sponsored By"
                                        className="max-h-16 max-w-full object-contain"
                                    />
                                </div>
                            </div>
                        )}
                    </div >
    </>
    );
};

export default ClinicalDetailsSection;
