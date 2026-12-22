import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const vite = await createServer({
    root,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true }
});

const syntheticUser = {
    clinicNameEn: 'Northstar Fictional Clinic',
    clinicNameLocal: 'کلینیک آزمایشی نورستار',
    doctorNameEn: 'Dr. Ada Example',
    doctorNameLocal: 'داکتر آدا نمونه',
    specialtyEn: 'Synthetic Internal Medicine',
    specialtyLocal: 'داخله آزمایشی',
    additionalInfoEn: 'Training and layout verification only',
    address: '101 Example Avenue, Demo District',
    phone: '+000 555 0101',
    footerMessage: 'Fictional prescription — not for clinical use.'
};

const syntheticPatient = {
    name: 'Test Patient Alpha — مریض آزمایشی',
    age: '42',
    gender: 'Male',
    date: '2026-08-10'
};

const syntheticVitals = { bp: '120/80', hr: '72', pr: '72', rr: '16', temp: '37.0', weight: '70' };
const syntheticFindings = ['Synthetic finding one', 'Synthetic finding two'];
const syntheticDiagnosis = ['Fictional assessment one', 'Fictional assessment two'];
const syntheticNotes = 'Synthetic advice only. This content is not for clinical use.';

const medicines = (count) => Array.from({ length: count }, (_, index) => ({
    id: `synthetic-medicine-${index + 1}`,
    type: index % 2 === 0 ? 'Tab' : 'Cap',
    name: `Fictional Medicine ${String(index + 1).padStart(2, '0')} 500 mg`,
    quantity: String(10 + index),
    frequency: index % 2 === 0 ? '1-0-1' : '0-1-1',
    instructions: index % 2 === 0 ? 'After Meal' : 'With Water'
}));

const countMatches = (value, pattern) => (value.match(pattern) || []).length;

try {
    const {
        default: ClinicalPrintTemplate,
        CLINICAL_MEDICINE_CAPACITY,
        paginateClinicalMedicines
    } = await vite.ssrLoadModule('/src/components/ClinicalPrintTemplate.jsx');

    assert.deepEqual(CLINICAL_MEDICINE_CAPACITY, { A4: 9, A5: 2 });
    assert.deepEqual(paginateClinicalMedicines(medicines(9), 'A4').map((page) => page.medicines.length), [9]);
    assert.deepEqual(paginateClinicalMedicines(medicines(10), 'A4').map((page) => page.medicines.length), [9, 1]);
    assert.deepEqual(paginateClinicalMedicines(medicines(24), 'A4').map((page) => page.medicines.length), [9, 9, 6]);
    assert.deepEqual(paginateClinicalMedicines(medicines(2), 'A5').map((page) => page.medicines.length), [2]);
    assert.deepEqual(paginateClinicalMedicines(medicines(5), 'A5').map((page) => page.medicines.length), [2, 2, 1]);

    const renderScenario = async ({ count, language, pageSize }) => {
        const i18n = createInstance();
        await i18n.use(initReactI18next).init({
            lng: language,
            fallbackLng: false,
            interpolation: { escapeValue: false },
            resources: {
                en: { translation: { appShell: { dashboard: { medicines: 'Medicines' } } } },
                fa: { translation: { appShell: { dashboard: { medicines: 'ادویه' } } } }
            }
        });

        return renderToStaticMarkup(
            React.createElement(
                I18nextProvider,
                { i18n },
                React.createElement(ClinicalPrintTemplate, {
                    user: syntheticUser,
                    patient: syntheticPatient,
                    patientNumberDisplay: 'TEST-000001',
                    vitals: syntheticVitals,
                    medicines: medicines(count),
                    findings: syntheticFindings,
                    diagnosis: syntheticDiagnosis,
                    notes: syntheticNotes,
                    instructionLangSetting: language,
                    headerTypographyTargetScales: {},
                    pageSize
                })
            )
        );
    };

    const a4Nine = await renderScenario({ count: 9, language: 'en', pageSize: 'A4' });
    assert.equal(countMatches(a4Nine, /data-clinical-page-index=/g), 1, 'Nine A4 medicines must stay on one designed page.');
    assert.equal(countMatches(a4Nine, /flow-print-footer/g), 1, 'The final footer must appear exactly once.');
    assert.ok(a4Nine.includes('Fictional Medicine 09'), 'The ninth A4 medicine must be retained.');
    assert.ok(a4Nine.includes('Medicines'), 'The localized medicine heading must be rendered.');

    const a4Ten = await renderScenario({ count: 10, language: 'en', pageSize: 'A4' });
    assert.equal(countMatches(a4Ten, /data-clinical-page-index=/g), 2, 'Ten A4 medicines must produce a second designed page.');
    assert.ok(a4Ten.includes('data-clinical-medicine-count="9"'), 'The first A4 page must contain nine medicines.');
    assert.ok(a4Ten.includes('data-clinical-medicine-count="1"'), 'The second A4 page must contain the remaining medicine.');
    assert.equal(countMatches(a4Ten, /flow-print-footer/g), 1, 'Multi-page output must contain one final footer.');
    assert.equal(countMatches(a4Ten, /Synthetic advice only/g), 1, 'Notes must appear only on the final page.');
    assert.ok(a4Ten.includes('Fictional Medicine 10'), 'The final A4 medicine must be retained.');

    const a5Rtl = await renderScenario({ count: 5, language: 'fa', pageSize: 'A5' });
    assert.equal(countMatches(a5Rtl, /data-clinical-page-index=/g), 3, 'Five A5 medicines must paginate across three designed pages.');
    assert.ok(a5Rtl.includes('print-size-a5'), 'A5 output must expose its paper-size class.');
    assert.ok(a5Rtl.includes('dir="rtl"'), 'Dari output must expose RTL direction.');
    assert.ok(a5Rtl.includes('ادویه'), 'Dari output must use the localized medicine heading.');
    assert.ok(a5Rtl.includes('Fictional Medicine 05'), 'The final A5 medicine must be retained.');

    for (const html of [a4Nine, a4Ten, a5Rtl]) {
        assert.ok(!html.includes('clinical-rx-mark'), 'Clinical output must not render the former header Rx mark.');
        assert.ok(!/>\s*Rx\s*</.test(html), 'Clinical output must not render an Rx heading.');
        assert.ok(!html.includes('line-clamp'), 'Clinical output must not clamp content.');
        assert.ok(!html.includes('text-ellipsis'), 'Clinical output must not ellipsize content.');
        assert.ok(html.includes('Synthetic finding two'), 'Clinical findings must be retained.');
        assert.ok(html.includes('Fictional assessment two'), 'Diagnoses must be retained.');
    }
} finally {
    await vite.close();
}

console.log('Clinical print verification passed: A4 9/10-row pagination, A5 RTL pagination, localized heading, and single final footer.');
