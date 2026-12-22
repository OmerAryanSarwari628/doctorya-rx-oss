import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    A4_PRINT_FRAGMENT_HEIGHT_PX,
    PRINT_FRAGMENT_TOLERANCE_PX
} from './print-geometry-browser.mjs';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const assertIncludes = (source, value, message) => assert.ok(source.includes(value), message);
const assertExcludes = (source, value, message) => assert.ok(!source.includes(value), message);

const constants = read('src/features/prescription/constants.js');
const prescriptionPage = read('src/pages/PrescriptionPage.jsx');
const printSettings = read('src/pages/PrintSettingsPage.jsx');
const foundation = read('src/components/print/PrintTemplateFoundation.jsx');
const styles = read('src/index.css');
const i18n = read('src/i18n.js');
const clinical = read('src/components/ClinicalPrintTemplate.jsx');
const printSettingsHook = read('src/features/prescription/hooks/usePrescriptionPrintSettings.js');
const formUtils = read('src/features/prescription/utils/formUtils.js');
const standardTemplate = read('src/components/PrescriptionPrintTemplate.jsx');
const classicTemplate = read('src/components/ClassicPrintTemplate.jsx');
const modernTemplate = read('src/components/ModernPrintTemplate.jsx');
const prePrintedTemplate = read('src/components/PrePrintedPrintTemplate.jsx');

assert.ok(Math.abs(A4_PRINT_FRAGMENT_HEIGHT_PX - 1122.519685) < 0.000001, 'A4 browser geometry must use the 297 mm CSS-pixel budget.');
assert.equal(PRINT_FRAGMENT_TOLERANCE_PX, 0.5, 'Physical-fragment tolerance must remain limited to sub-pixel rounding.');

const templateDefinitions = [
    ['standard', 'src/components/PrescriptionPrintTemplate.jsx', 'PrescriptionPrintTemplate'],
    ['classic', 'src/components/ClassicPrintTemplate.jsx', 'ClassicPrintTemplate'],
    ['modern', 'src/components/ModernPrintTemplate.jsx', 'ModernPrintTemplate'],
    ['clinical', 'src/components/ClinicalPrintTemplate.jsx', 'ClinicalPrintTemplate'],
    ['signature', 'src/components/SignaturePrintTemplate.jsx', 'SignaturePrintTemplate'],
    ['pulse', 'src/components/PulsePrintTemplate.jsx', 'PulsePrintTemplate']
];

for (const [id] of templateDefinitions) {
    assertIncludes(constants, `'${id}'`, `Allowed print themes must include ${id}.`);
    assertIncludes(prescriptionPage, `${id}:`, `PrescriptionPage must map ${id}.`);
}

assertIncludes(constants, "VISIBLE_DESIGN_THEMES = ['standard', 'classic', 'modern']", 'Only Standard, Classic, and Modern may be visible in the current release.');
assertIncludes(constants, "CURRENT_SUPPORTED_PAPER_SIZE = 'A4'", 'The current release paper size must be centralized as A4.');
assertIncludes(printSettings, 'VISIBLE_DESIGN_THEMES.map', 'The template gallery must derive its cards from the visible capability list.');
assertIncludes(formUtils, 'VISIBLE_DESIGN_THEMES.includes(value)', 'Stored template IDs must be normalized against visible themes.');
assertIncludes(formUtils, "? value : 'standard'", 'Hidden or invalid stored themes must fall back to Standard.');
assertIncludes(printSettingsHook, 'getCurrentPrintProfile(profiles, storedPageSize)', 'Runtime print settings must safely select a current-release profile.');
assertIncludes(printSettingsHook, 'normalizeCurrentPaperSize()', 'Runtime print settings must normalize stored paper size to A4.');

assertIncludes(foundation, "A4: { widthMm: 210, heightMm: 297 }", 'A4 dimensions must be explicit.');
assertIncludes(foundation, "A5: { widthMm: 148, heightMm: 210 }", 'A5 dimensions must remain available internally.');
assertIncludes(prescriptionPage, 'pageSize={CURRENT_SUPPORTED_PAPER_SIZE}', 'Designed templates must receive the current fixed A4 size.');
assertIncludes(prescriptionPage, 'layoutConfig={effectivePrintLayoutConfig}', 'Pre-printed output must receive the current effective A4 layout.');
assertExcludes(printSettings, 'id="page-print-paper-size"', 'Print settings must not expose a paper-size selector.');
assertExcludes(printSettings, '<option value="A4">', 'Print settings must not expose an A4 choice.');
assertExcludes(printSettings, '<option value="A5">', 'Print settings must not expose an A5 choice.');
assertIncludes(prePrintedTemplate, 'dir="ltr"', 'Pre-printed physical coordinates must not mirror with the UI language.');
assertIncludes(prePrintedTemplate, "textAlign: 'left'", 'Pre-printed physical content must not inherit RTL text alignment.');
assertIncludes(prePrintedTemplate, 'data-preprinted-patient-id="true"', 'Pre-printed patient ID must have a dedicated position below the patient name.');
assertIncludes(prePrintedTemplate, 'left: `${patientRowConfig.nameXmm}mm`', 'Patient ID must share the patient-name X coordinate.');
assertIncludes(printSettings, '<div className="space-y-6 text-left" dir="ltr">', 'Pre-printed calibration controls must keep stable physical positions in RTL locales.');
assertIncludes(printSettings, 'const CalibrationNumberInput', 'Calibration fields must preserve editable numeric drafts.');
assertIncludes(printSettings, 'parseCalibrationNumberDraft', 'Calibration fields must parse partial and localized numeric drafts safely.');

assertIncludes(standardTemplate, 'className="print-footer-block flex-none"', 'Standard must retain its proven normal-flow footer semantics.');
for (const [name, source] of [['Classic', classicTemplate], ['Modern', modernTemplate]]) {
    assertIncludes(source, 'className="print-footer-block flex-none"', `${name} must keep its real footer in normal flex flow.`);
    assertExcludes(source, 'className="mt-auto print-footer-block"', `${name} must not use an auto-margin footer in a fragmenting page shell.`);
    assertIncludes(source, 'const RenderPatientInfoRow = () => (', `${name} must share the real patient row with its measurement shell.`);
    assert.equal(
        (source.match(/<RenderPatientInfoRow \/>/g) || []).length,
        2,
        `${name} must render the same patient row in both the physical page and measurement shell.`
    );
    assertIncludes(source, 'const RenderLeftNotesBlock = () => hasNotes ? (', `${name} must provide the preferred left-column Notes structure.`);
    assertIncludes(source, 'const RenderBottomNotesBlock = () => hasNotes ? (', `${name} must provide the bottom fallback Notes structure.`);
    assertIncludes(source, 'element.scrollHeight <= element.clientHeight + 1', `${name} must measure whether Notes fit in the left clinical column.`);
    assertIncludes(source, 'isLastPage && !notesFitLeft && <RenderBottomNotesBlock />', `${name} must place overflowing Notes after medicines on the last page.`);
    assertExcludes(source, 'isFirstPage && <RenderNotesBlock />', `${name} must never place Notes above the medicine list.`);
    assert.equal(
        (source.match(/<RenderLeftNotesBlock \/>/g) || []).length,
        2,
        `${name} must use the same left Notes block in both the physical page and measurement shell.`
    );
    assert.equal(
        (source.match(/<RenderBottomNotesBlock \/>/g) || []).length,
        2,
        `${name} must use the same bottom Notes block in both the physical page and measurement shell.`
    );
}

for (const [id, path, componentName] of templateDefinitions) {
    const source = read(path);
    assertIncludes(source, "pageSize = 'A4'", `${componentName} must default safely to A4.`);
    assertIncludes(source, '<PrintPageSetup pageSize={pageSize} />', `${componentName} must configure the browser page size.`);
    assertIncludes(source, 'getPrintRootProps(pageSize)', `${componentName} must expose paper dimensions to print CSS.`);
    assertExcludes(source, 'line-clamp', `${componentName} must not truncate print content with line clamping.`);
    assertExcludes(source, 'text-ellipsis', `${componentName} must not truncate print content with ellipsis.`);
    const localeKey = `${id}Design:`;
    const localeMatches = i18n.match(new RegExp(localeKey, 'g')) || [];
    assert.equal(localeMatches.length, 3, `English, Dari, and Pashto must include the ${id} selector label.`);
}

const flowTemplates = templateDefinitions.slice(3);
for (const [, path, componentName] of flowTemplates) {
    const source = read(path);
    for (const token of ['patientNumberDisplay', 'vitals', 'medicines', 'findings', 'diagnosis', 'notes', 'ClinicLogo', 'SponsorLogo', 'ContactItems']) {
        assertIncludes(source, token, `${componentName} must render the ${token} data contract.`);
    }
    assertIncludes(source, 'flow-print-sheet', `${componentName} must use the normal-flow print foundation.`);
    assertIncludes(source, 'flow-print-medicine', `${componentName} must protect medicine rows from splitting.`);
    assertIncludes(source, 'flow-print-footer', `${componentName} must keep its footer together.`);
    assertExcludes(source, 'overflow-hidden', `${componentName} must not hide overflowing clinical content.`);
}

assertIncludes(foundation, 'max-h-14 w-full max-w-[150px] object-contain', 'Sponsor logos must be bounded without cropping.');
assertIncludes(styles, 'height: auto !important;', 'Legacy designed pages must be allowed to grow.');
assertIncludes(styles, 'max-height: none !important;', 'Legacy designed pages must not cap content height.');
assertIncludes(styles, '#standard-prescription-print-template .print-main-grid', 'Legacy grid overflow overrides must be scoped to designed print output.');
assertIncludes(styles, 'overflow: visible !important;', 'Designed print content must remain visible when it grows.');
assertIncludes(styles, '.print-size-a5 .print-medicine-details', 'Legacy medicine metadata must reflow on A5.');
assertIncludes(styles, '.print-size-a5 .clinical-header-grid', 'Clinical must have an A5 layout.');
assertIncludes(styles, '.print-size-a5 .signature-header-grid', 'Signature must have an A5 layout.');
assertIncludes(styles, '.print-size-a5 .pulse-header-grid', 'Pulse must have an A5 layout.');
assertIncludes(styles, '.pulse-cross-pattern', 'Pulse decorative pattern styles must be defined.');

assertIncludes(clinical, 'A4: 9, A5: 2', 'Clinical must define focused medicine capacity for both paper sizes.');
assertIncludes(clinical, 'page.medicines.map', 'Clinical must render the medicine slice assigned to each page.');
assertIncludes(clinical, 'clinical-print-page:not(:last-child)', 'Clinical must explicitly separate designed pages in print.');
assertIncludes(clinical, "view.t('appShell.dashboard.medicines')", 'Clinical must use the localized medicines heading.');
assertExcludes(clinical, 'clinical-rx-mark', 'Clinical must not render the former header Rx mark.');
assertExcludes(clinical, '>Rx<', 'Clinical must not render an Rx medicine heading.');

const distinctFingerprints = ['clinical-print-sheet', 'signature-print-sheet', 'pulse-print-sheet'];
assert.equal(new Set(distinctFingerprints).size, distinctFingerprints.length, 'New template fingerprints must be distinct.');
for (const fingerprint of distinctFingerprints) {
    const matches = flowTemplates.filter(([, path]) => read(path).includes(fingerprint));
    assert.equal(matches.length, 1, `${fingerprint} must belong to exactly one template.`);
}

console.log('Print template verification passed: 3 visible A4 themes, 6 internal themes, retained A5 code, and anti-clipping rules.');
