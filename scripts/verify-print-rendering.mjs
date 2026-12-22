import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

const templateModules = [
    ['standard', 'src/components/PrescriptionPrintTemplate.jsx'],
    ['classic', 'src/components/ClassicPrintTemplate.jsx'],
    ['modern', 'src/components/ModernPrintTemplate.jsx'],
    ['clinical', 'src/components/ClinicalPrintTemplate.jsx'],
    ['signature', 'src/components/SignaturePrintTemplate.jsx'],
    ['pulse', 'src/components/PulsePrintTemplate.jsx']
];

const syntheticUser = {
    clinicNameEn: 'Northstar Fictional Clinic',
    clinicNameLocal: 'کلینیک آزمایشی نورستار',
    doctorNameEn: 'Dr. Ada Example',
    doctorNameLocal: 'داکتر آدا نمونه',
    specialtyEn: 'Synthetic Internal Medicine',
    specialtyLocal: 'داخله آزمایشی',
    additionalInfoEn: 'Training and layout verification only',
    additionalInfoLocal: 'فقط برای آزمایش چیدمان',
    address: '101 Example Avenue, Demo District',
    phone: '+000 555 0101',
    whatsapp: '+000 555 0102',
    footerMessage: 'Fictional prescription — not for clinical use.',
    clinicLogoDataUrl: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E%3Crect width=%2232%22 height=%2232%22 fill=%22%230b5d6b%22/%3E%3C/svg%3E',
    sponsorLogoDataUrl: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 80 24%22%3E%3Crect width=%2280%22 height=%2224%22 fill=%22%23dbeafe%22/%3E%3C/svg%3E'
};
const syntheticPatient = {
    name: 'Test Patient Alpha — مریض آزمایشی',
    address: '12 Fictional Lane, Example District — کوچهٔ آزمایشی',
    age: '42',
    gender: 'Male',
    date: '2026-08-10'
};
const syntheticVitals = {
    bp: '120/80',
    hr: '72',
    pr: '72',
    rr: '16',
    temp: '37.0',
    weight: '70',
    spo2: '98%'
};
const syntheticVitalLayoutItems = [
    { key: 'bp', label: 'BP', enabled: true },
    { key: 'hr', label: 'HR', enabled: true },
    { key: 'pr', label: 'PR', enabled: true },
    { key: 'rr', label: 'RR', enabled: true },
    { key: 'temp', label: 'Temp', enabled: true },
    { key: 'weight', label: 'Weight', enabled: true },
    { key: 'spo2', label: 'SpO₂', enabled: true }
];
const syntheticMedicines = Array.from({ length: 24 }, (_, index) => ({
    id: `synthetic-medicine-${index + 1}`,
    type: index % 3 === 0 ? 'Cap' : 'Tab',
    name: `Fictional Medicine ${String(index + 1).padStart(2, '0')} 500 mg Extended Demonstration Name`,
    quantity: String(10 + index),
    frequency: index % 2 === 0 ? '1-0-1' : '0-1-1',
    instructions: index % 2 === 0 ? 'After Meal' : 'With Water'
}));
const syntheticFindings = Array.from({ length: 10 }, (_, index) => `Synthetic finding ${index + 1} with deliberately extended wrapping text`);
const syntheticDiagnosis = Array.from({ length: 8 }, (_, index) => `Fictional assessment ${index + 1} for layout verification only`);
const syntheticNotes = Array.from(
    { length: 18 },
    (_, index) => `Synthetic advice line ${index + 1}: this is fictional content used only to verify complete wrapping and multi-page output.`
).join('\n');

const scenarios = [
    { language: 'en', pageSize: 'A4', direction: 'ltr' },
    { language: 'fa', pageSize: 'A5', direction: 'rtl' }
];

try {
    for (const [theme, modulePath] of templateModules) {
        const { default: Template } = await vite.ssrLoadModule(`/${modulePath}`);
        for (const scenario of scenarios) {
            const i18n = createInstance();
            await i18n.use(initReactI18next).init({
                lng: scenario.language,
                fallbackLng: false,
                interpolation: { escapeValue: false },
                resources: {
                    en: { translation: { prescription: { patientAddress: 'Patient Address' } } },
                    fa: { translation: { prescription: { patientAddress: 'آدرس مریض' } } }
                }
            });
            const templateProps = {
                user: syntheticUser,
                patient: syntheticPatient,
                patientNumberDisplay: 'TEST-000001',
                vitals: syntheticVitals,
                medicines: syntheticMedicines,
                findings: syntheticFindings,
                diagnosis: syntheticDiagnosis,
                notes: syntheticNotes,
                instructionLangSetting: scenario.language,
                headerTypographyTargetScales: {},
                typographyTargetStyles: {
                    clinicEn: { color: '#1e3a8a', bold: true },
                    footerAddress: { color: '#7f1d1d', bold: true }
                },
                vitalLayoutItems: syntheticVitalLayoutItems,
                pageSize: scenario.pageSize
            };
            const html = renderToStaticMarkup(
                React.createElement(
                    I18nextProvider,
                    { i18n },
                    React.createElement(Template, templateProps)
                )
            );

            assert.ok(html.includes(`print-size-${scenario.pageSize.toLowerCase()}`), `${theme}/${scenario.pageSize} must expose the paper-size class.`);
            assert.ok(html.includes('Test Patient Alpha'), `${theme}/${scenario.pageSize} must render the synthetic patient.`);
            assert.ok(html.includes('Fictional Medicine 24'), `${theme}/${scenario.pageSize} must retain the final medicine in a long list.`);
            assert.ok(html.includes('Synthetic advice line 18'), `${theme}/${scenario.pageSize} must retain the final note line.`);
            assert.ok(html.includes('Synthetic finding 10'), `${theme}/${scenario.pageSize} must retain the final finding.`);
            assert.ok(html.includes('Fictional assessment 8'), `${theme}/${scenario.pageSize} must retain the final diagnosis.`);
            assert.ok(html.includes('Sponsored By'), `${theme}/${scenario.pageSize} must retain sponsor content.`);
            assert.ok(!html.includes('line-clamp'), `${theme}/${scenario.pageSize} must not emit clamped content.`);
            assert.ok(!html.includes('text-ellipsis'), `${theme}/${scenario.pageSize} must not emit ellipsis truncation.`);
            if (['standard', 'classic', 'modern'].includes(theme)) {
                assert.ok(html.includes(syntheticPatient.address), `${theme}/${scenario.pageSize} must print the synthetic patient address.`);
                assert.match(html, /class="print-patient-address [^"]*"/, `${theme}/${scenario.pageSize} must use the dedicated address row.`);
                assert.match(html, new RegExp(`dir="${scenario.direction}" class="print-patient-address [^"]*text-\\[13px\\][^"]*"`), `${theme}/${scenario.pageSize} must align the address row with the print language.`);
                const addressLabel = scenario.language === 'fa' ? 'آدرس مریض' : 'Patient Address';
                assert.ok(html.includes(`${addressLabel}: </span><bdi dir="auto" class="font-bold">${syntheticPatient.address}</bdi>`), `${theme}/${scenario.pageSize} must keep the label and address together in reading order.`);
                const withoutAddressHtml = renderToStaticMarkup(
                    React.createElement(I18nextProvider, { i18n }, React.createElement(Template, {
                        ...templateProps,
                        patient: { ...syntheticPatient, address: '' }
                    }))
                );
                assert.ok(!withoutAddressHtml.includes('print-patient-address'), `${theme}/${scenario.pageSize} must omit the empty patient address row.`);
                assert.ok(html.includes('SpO₂'), `${theme}/${scenario.pageSize} must print configured additional vital labels.`);
                assert.ok(html.includes('98%'), `${theme}/${scenario.pageSize} must print configured additional vital values.`);
                const noVitalsHtml = renderToStaticMarkup(
                    React.createElement(
                        I18nextProvider,
                        { i18n },
                        React.createElement(Template, {
                            ...templateProps,
                            vitalLayoutItems: syntheticVitalLayoutItems.map((item) => ({ ...item, enabled: false }))
                        })
                    )
                );
                assert.ok(!noVitalsHtml.includes('prescription.vitals'), `${theme}/${scenario.pageSize} must hide the Vitals heading when every vital is disabled.`);
                assert.ok(html.includes('--rx-typography-color:#1e3a8a'), `${theme}/${scenario.pageSize} must render the selected header color.`);
                assert.ok(html.includes('--rx-typography-color:#7f1d1d'), `${theme}/${scenario.pageSize} must render the selected footer color.`);
                assert.ok(html.includes('rx-typography-bold'), `${theme}/${scenario.pageSize} must render selected bold text.`);
            }
        }
    }

    for (const templatePath of ['src/components/ClassicPrintTemplate.jsx', 'src/components/ModernPrintTemplate.jsx']) {
        const templateSource = readFileSync(resolve(root, templatePath), 'utf8');
        assert.match(templateSource, /data-print-notes-placement="left"/, `${templatePath} must prefer the left clinical column for advice/notes.`);
        assert.match(templateSource, /element\.scrollHeight <= element\.clientHeight \+ 1/, `${templatePath} must measure whether advice/notes fit in the left column.`);
        assert.match(templateSource, /isLastPage && !notesFitLeft && <RenderBottomNotesBlock/, `${templatePath} must move overflowing advice/notes below the medicines on the last page.`);
        assert.doesNotMatch(templateSource, /isFirstPage && <RenderNotesBlock/, `${templatePath} must never place advice/notes above the medicine list.`);
    }

    const {
        default: PrePrintedPrintTemplate,
        normalizeLayoutConfig
    } = await vite.ssrLoadModule('/src/components/PrePrintedPrintTemplate.jsx');
    const renderPrePrinted = async (language, patient = syntheticPatient, layoutConfig = null, vitals = syntheticVitals, options = {}) => {
        const i18n = createInstance();
        await i18n.use(initReactI18next).init({
            lng: language,
            fallbackLng: false,
            interpolation: { escapeValue: false },
            resources: { en: { translation: {} }, fa: { translation: {} } }
        });
        return renderToStaticMarkup(
            React.createElement(
                I18nextProvider,
                { i18n },
                React.createElement(PrePrintedPrintTemplate, {
                    user: syntheticUser,
                    patient,
                    patientNumberDisplay: 'TEST-000001',
                    vitals,
                    medicines: syntheticMedicines.slice(0, 2),
                    findings: syntheticFindings.slice(0, 2),
                    diagnosis: syntheticDiagnosis.slice(0, 1),
                    notes: 'Synthetic pre-printed note.',
                    instructionLangSetting: language,
                    printPatientRow: true,
                    topMm: 12.5,
                    leftMm: 6.5,
                    preview: true,
                    ...options,
                    layoutConfig: layoutConfig || {
                        pageSize: 'A4',
                        patientRow: { startXmm: 3, rowYmm: 4, nameXmm: 5, ageXmm: 80, genderXmm: 110, dateXmm: 140 },
                        leftColumn: {
                            startTopMm: 14,
                            vitalsOffsetXMm: 7.5,
                            vitalsOffsetYMm: 8.5,
                            lowerSectionsOffsetXMm: -9.5,
                            lowerSectionsOffsetYMm: 10.5,
                            vitalsRowGapMm: 11,
                            printVitalLabels: true
                        },
                        medicineBlock: { rowGapMm: 3 }
                    }
                })
            )
        );
    };
    const [prePrintedEnglish, prePrintedDari, prePrintedRtlPatient] = await Promise.all([
        renderPrePrinted('en'),
        renderPrePrinted('fa'),
        renderPrePrinted('fa', { ...syntheticPatient, name: 'مریض آزمایشی' })
    ]);
    const physicalTransforms = (html) => [...html.matchAll(/transform:translate\(([^)]*)\)/g)].map((match) => match[1]);
    assert.ok(prePrintedEnglish.includes('dir="ltr"'), 'Pre-printed output must establish a physical LTR coordinate system.');
    const fieldStyle = (html, field) => html.match(new RegExp(`data-preprinted-field="${field}"[^>]*style="([^"]*)"`))?.[1];
    assert.equal(fieldStyle(prePrintedDari, 'name'), fieldStyle(prePrintedEnglish, 'name'));
    assert.match(prePrintedRtlPatient, /data-preprinted-patient-id="true" dir="rtl"/);

    // Customer calibration: the old 72 mm right-aligned name reached X=84
    // and printed over the age at X=63. Exercise actual and calibration paths.
    const compactRow = { startXmm: 0, rowYmm: 24, nameXmm: 12, ageXmm: 63, genderXmm: 110, dateXmm: 142 };
    const compactLayout = { pageSize: 'A4', patientRow: compactRow };
    const syntheticName = 'مریض آزمایشی';
    const namedPatient = { ...syntheticPatient, name: syntheticName };
    for (const lang of ['en', 'fa', 'ps']) {
        for (const name of [syntheticName, 'Sample Patient', 'مریض Test']) {
            const output = await renderPrePrinted(lang, { ...namedPatient, name }, compactLayout, {}, { preview: false });
            assert.match(fieldStyle(output, 'name'), /grid-row:1;left:12mm;width:50mm/);
            assert.match(fieldStyle(output, 'age'), /left:63mm;width:24mm/);
            assert.ok(output.includes(`text-align:left">${name}</div><div data-preprinted-patient-id=`),
                'The full name must start at its physical left anchor, followed in flow by its ID.');
        }
        for (const preview of [true, false]) {
            for (const [sampleNameLanguage, name] of [['en', 'Sample Patient'], ['fa', syntheticName]]) {
                const sample = await renderPrePrinted(lang, namedPatient, compactLayout, {}, { testMode: true, preview, sampleNameLanguage });
                assert.ok(sample.includes(`text-align:left">${name}</div>`));
                assert.match(fieldStyle(sample, 'name'), /grid-row:1;left:12mm;width:50mm/);
            }
        }
    }
    const withoutAge = await renderPrePrinted('fa', namedPatient, compactLayout, {}, { patientRowFields: { age: false } });
    assert.match(fieldStyle(withoutAge, 'name'), /width:72mm/);
    assert.equal(fieldStyle(withoutAge, 'age'), undefined);
    const sameX = await renderPrePrinted('fa', namedPatient, { patientRow: { ...compactRow, dateXmm: 12 } });
    assert.match(fieldStyle(sameX, 'name'), /grid-row:2;left:12mm;width:72mm/);
    const reordered = await renderPrePrinted('en', namedPatient, { patientRow: { ...compactRow, genderXmm: 42 } });
    assert.match(fieldStyle(reordered, 'name'), /grid-row:1;left:12mm;width:29mm/);
    const rightmost = await renderPrePrinted('fa', namedPatient, { patientRow: { ...compactRow, startXmm: 5, nameXmm: 193 } });
    assert.match(fieldStyle(rightmost, 'name'), /grid-row:1;left:193mm;width:12mm/);
    assert.deepEqual(
        physicalTransforms(prePrintedDari),
        physicalTransforms(prePrintedEnglish),
        'Pre-printed offsets must remain physically identical when the UI changes between English and Dari.'
    );

    const migratedLayout = normalizeLayoutConfig({ leftColumn: { vitalsRowGapMm: 7.5, printVitalLabels: true } });
    assert.equal(migratedLayout.leftColumn.autoAppendVitalUnits, true, 'Legacy profiles must default automatic vital units to enabled.');
    assert.deepEqual(
        migratedLayout.leftColumn.vitalItems.map((item) => item.key),
        ['bp', 'hr', 'pr', 'rr', 'temp', 'weight'],
        'Legacy profiles must migrate to the six original vital rows in their established order.'
    );
    assert.ok(migratedLayout.leftColumn.vitalItems.every((item) => item.enabled && item.gapAfterMm === 7.5), 'Legacy vital visibility and spacing must be preserved.');
    assert.equal(
        normalizeLayoutConfig({ leftColumn: { autoAppendVitalUnits: false } }).leftColumn.autoAppendVitalUnits,
        false,
        'Doctors must be able to disable automatic vital units.'
    );

    const configurableVitalsLayout = {
        pageSize: 'A4',
        leftColumn: {
            printVitalLabels: true,
            vitalItems: [
                { key: 'weight', enabled: true, xOffsetMm: 1.5, gapAfterMm: 2 },
                { key: 'hr', enabled: false, xOffsetMm: 0, gapAfterMm: 3 },
                { key: 'spo2', enabled: true, xOffsetMm: -2, gapAfterMm: 4 },
                { key: 'custom-synthetic-0001', label: 'Pain', unit: '/10', enabled: true, xOffsetMm: 0, gapAfterMm: 5 }
            ]
        }
    };
    const configurableVitalsHtml = await renderPrePrinted(
        'en',
        syntheticPatient,
        configurableVitalsLayout,
        { ...syntheticVitals, spo2: '98%', 'custom-synthetic-0001': '3/10' }
    );
    assert.ok(configurableVitalsHtml.indexOf('Weight: 70') < configurableVitalsHtml.indexOf('SpO₂: 98%'), 'Configured vital order must control print order.');
    assert.ok(configurableVitalsHtml.indexOf('SpO₂: 98%') < configurableVitalsHtml.indexOf('Pain: 3/10'), 'Custom vital rows must print in configured order.');
    assert.ok(!configurableVitalsHtml.includes('HR: 72'), 'Disabled vital rows must not print.');
    assert.ok(configurableVitalsHtml.includes('translateX(1.5mm)'), 'Per-row horizontal adjustment must render.');
    assert.ok(configurableVitalsHtml.includes('margin-bottom:2mm'), 'Per-row spacing must render.');
} finally {
    await vite.close();
}

console.log('Synthetic print rendering passed: 6 templates × A4/LTR and A5/RTL with 24 medicines and long content.');
