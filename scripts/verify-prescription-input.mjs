import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vite = await createServer({
    root,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true }
});

try {
    const {
        getPatientAgeNumber,
        normalizePatientAgeDigits,
        sanitizePatientAgeInput
    } = await vite.ssrLoadModule('/src/features/prescription/utils/formUtils.js');
    const { default: ClinicalDetailsSection } = await vite.ssrLoadModule('/src/features/prescription/components/ClinicalDetailsSection.jsx');
    const { PATIENT_ADDRESS_MAX_LENGTH, clampPatientAddressInput, normalizePatientAddress } = await vite.ssrLoadModule('/src/features/patients/utils/patientAddress.js');
    const { default: PatientInfoSection } = await vite.ssrLoadModule('/src/features/prescription/components/PatientInfoSection.jsx');

    assert.equal(normalizePatientAddress('  12 Fictional Lane  '), '12 Fictional Lane');
    assert.equal(clampPatientAddressInput('X'.repeat(PATIENT_ADDRESS_MAX_LENGTH + 5)).length, PATIENT_ADDRESS_MAX_LENGTH);

    assert.equal(normalizePatientAgeDigits('۵۶'), '56');
    assert.equal(normalizePatientAgeDigits('٥٦'), '56');
    assert.equal(sanitizePatientAgeInput('۵۶'), '56');
    assert.equal(sanitizePatientAgeInput('٥٦ Y'), '56 Y');
    assert.equal(sanitizePatientAgeInput('56'), '56');
    assert.equal(getPatientAgeNumber('۵۶'), 56);

    const prescriptionPage = fs.readFileSync(path.join(root, 'src/pages/PrescriptionPage.jsx'), 'utf8');
    const patientInfoSection = fs.readFileSync(path.join(root, 'src/features/prescription/components/PatientInfoSection.jsx'), 'utf8');
    const clinicalDetailsSection = fs.readFileSync(path.join(root, 'src/features/prescription/components/ClinicalDetailsSection.jsx'), 'utf8');
    const printSettingsPage = fs.readFileSync(path.join(root, 'src/pages/PrintSettingsPage.jsx'), 'utf8');
    assert.doesNotMatch(
        prescriptionPage,
        /Auto-focus Patient Name on load|patientNameRef\.current\.focus\(\)/,
        'returning to the prescription page must not force focus or reopen patient creation suggestions'
    );
    assert.ok((patientInfoSection.match(/font-black/g) || []).length >= 9, 'Patient name, age, gender, and date labels and values must use weight 900 on screen.');
    assert.ok((patientInfoSection.match(/rx-patient-demographics-emphasis/g) || []).length >= 9, 'Screen demographics must use the script-safe emphasis class.');
    assert.match(clinicalDetailsSection, /activeVitals\.map\(\(item, index\)[\s\S]*?onKeyDown=\{\(event\) => handleFieldNavKeyDown\(/, 'Configured vital inputs must preserve order and participate in Enter and arrow-key navigation.');
    assert.match(clinicalDetailsSection, /autoAppendVitalUnits[\s\S]*?normalizeAdditionalVitalValue/, 'Additional vital units must respect the doctor-level automatic-unit preference.');
    assert.match(clinicalDetailsSection, /\{activeVitals\.length > 0 && \([\s\S]*?prescription\.vitals/, 'The on-screen Vitals section must be hidden when every configured vital is disabled.');
    assert.doesNotMatch(printSettingsPage, /<details[^>]*\sopen(?:\s|>)/, 'Advanced vital settings must be collapsed by default.');

    const ref = () => ({ current: null });
    const patientInfoHtml = renderToStaticMarkup(React.createElement(PatientInfoSection, {
        t: (key) => key,
        isRtl: true,
        patient: { name: 'Fictional Patient', address: '12 Fictional Lane', age: '42', gender: 'Male', date: '2026-08-10' },
        patientNumber: 1,
        setPatient: () => {},
        nameRef: ref(), ageRef: ref(), genderRef: ref(), dateRef: ref(), addressRef: ref(), typeRef: ref(),
        nameMaxLength: 100,
        onNameChange: () => {}, onNameFocus: () => {}, onNameBlur: () => {}, onDemographicsCommit: () => {}, onKeyDown: () => {},
        suggestionsOpen: false, suggestions: [], onSelectPatient: () => {}, onCloseSuggestions: () => {},
        hasExactPatientMatch: () => false, onCreatePatient: () => {}, dualDateDisplay: {}
    }));
    assert.match(patientInfoHtml, /id="prescription-patient-address"[^>]*value="12 Fictional Lane"/);
    assert.match(patientInfoHtml, /prescription\.patientAddress/);
    assert.doesNotMatch(patientInfoHtml, /placeholder="prescription\.addressPlaceholder"/);
    const clinicalProps = {
        t: (key) => key,
        vitals: { bp: '120/80', hr: '72 bpm', spo2: '98%' },
        setVitals: () => {},
        bpRef: ref(), hrRef: ref(), prRef: ref(), rrRef: ref(), tempRef: ref(), wtRef: ref(),
        dateRef: ref(), findingRef: ref(), diagnosisRef: ref(), notesRef: ref(),
        handleFieldNavKeyDown: () => {},
        findings: [], setFindings: () => {}, findingInput: '', setFindingInput: () => {}, handleAddFinding: () => {},
        diagnosis: [], setDiagnosis: () => {}, diagnosisInput: '', setDiagnosisInput: () => {}, handleAddDiagnosis: () => {},
        searchFindings: async () => [], searchDiagnoses: async () => [],
        notes: '', setNotes: () => {}, accountId: 'synthetic-doctor', sponsorLogoDataUrl: ''
    };
    const orderedVitalsHtml = renderToStaticMarkup(React.createElement(ClinicalDetailsSection, {
        ...clinicalProps,
        vitalLayoutItems: [
            { key: 'spo2', label: 'SpO₂', unit: '%', enabled: true },
            { key: 'bp', label: 'BP', enabled: false },
            { key: 'hr', label: 'HR', enabled: true }
        ]
    }));
    assert.ok(!orderedVitalsHtml.includes('prescription.bp'), 'Disabled vital inputs must not render on screen.');
    assert.ok(orderedVitalsHtml.indexOf('SpO₂') < orderedVitalsHtml.indexOf('prescription.hr'), 'On-screen vital inputs must follow the configured order.');
    const noVitalsHtml = renderToStaticMarkup(React.createElement(ClinicalDetailsSection, {
        ...clinicalProps,
        vitalLayoutItems: [{ key: 'bp', label: 'BP', enabled: false }]
    }));
    assert.ok(!noVitalsHtml.includes('prescription.vitals'), 'The on-screen Vitals heading must be hidden when every vital is disabled.');

    for (const templatePath of [
        'src/components/PrescriptionPrintTemplate.jsx',
        'src/components/ClassicPrintTemplate.jsx',
        'src/components/ModernPrintTemplate.jsx'
    ]) {
        const template = fs.readFileSync(path.join(root, templatePath), 'utf8');
        assert.ok((template.match(/font-black/g) || []).length >= 8, `${templatePath} must use weight 900 for patient name, age, gender, and date labels and values.`);
        assert.ok((template.match(/rx-patient-demographics-emphasis/g) || []).length >= 8, `${templatePath} must use the script-safe demographics emphasis class.`);
    }

    const typographyStyles = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
    assert.match(typographyStyles, /\.rx-patient-demographics-emphasis\s*\{[\s\S]*?font-weight:\s*900\s*!important;/, 'Demographics emphasis must enforce weight 900.');
    assert.match(typographyStyles, /\[dir="rtl"\]\s+\.rx-patient-demographics-emphasis\s*\{[\s\S]*?-webkit-text-stroke:/, 'Dari and Pashto demographics must receive RTL font reinforcement.');
} finally {
    await vite.close();
}

console.log('Prescription input verification passed: Dari/Arabic age digits normalize to ASCII, demographic fields use weight 900, and page entry does not force patient-name focus.');
