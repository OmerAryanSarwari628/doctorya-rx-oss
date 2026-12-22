import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const vite = await createServer({
    root,
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true }
});

try {
    const constants = await vite.ssrLoadModule('/src/features/prescription/constants.js');
    const formUtils = await vite.ssrLoadModule('/src/features/prescription/utils/formUtils.js');

    assert.deepEqual(constants.ALLOWED_DESIGN_THEMES, [
        'standard', 'modern', 'classic', 'clinical', 'signature', 'pulse'
    ], 'All six implemented themes must remain internally allowed.');
    assert.deepEqual(constants.VISIBLE_DESIGN_THEMES, [
        'standard', 'classic', 'modern'
    ], 'Only the three established themes may be visible.');
    assert.equal(constants.CURRENT_SUPPORTED_PAPER_SIZE, 'A4');

    for (const theme of constants.VISIBLE_DESIGN_THEMES) {
        assert.equal(formUtils.normalizeDesignTheme(theme), theme, `${theme} must remain selectable.`);
    }
    for (const theme of ['clinical', 'signature', 'pulse', 'unknown', '', null]) {
        assert.equal(formUtils.normalizeDesignTheme(theme), 'standard', `${String(theme)} must fall back to Standard.`);
    }

    assert.equal(formUtils.normalizeCurrentPaperSize('A5'), 'A4', 'Persisted A5 must have an effective A4 runtime size.');
    assert.equal(formUtils.normalizePageSize('A5'), 'A5', 'Internal A5 normalization must remain available for future restoration.');

    const a4Profile = { id: 'a4-profile' };
    const a5Profile = { id: 'a5-profile' };
    assert.equal(
        formUtils.getCurrentPrintProfile({ A4: a4Profile, A5: a5Profile }, 'A5'),
        a5Profile,
        'The stored profile must supply unrelated settings while its effective page size becomes A4.'
    );
    assert.equal(
        formUtils.getCurrentPrintProfile({ A5: a5Profile }, 'A5'),
        a5Profile,
        'A stored A5 profile must supply unrelated settings when no A4 profile exists.'
    );
    assert.equal(
        formUtils.getCurrentPrintProfile({ A4: a4Profile }, 'A5'),
        a4Profile,
        'A4 must be the safe fallback when the stored profile is missing.'
    );

    for (const path of [
        'src/components/ClinicalPrintTemplate.jsx',
        'src/components/SignaturePrintTemplate.jsx',
        'src/components/PulsePrintTemplate.jsx'
    ]) {
        await access(resolve(root, path));
    }

    const printSettings = await readFile(resolve(root, 'src/pages/PrintSettingsPage.jsx'), 'utf8');
    const prescriptionPage = await readFile(resolve(root, 'src/pages/PrescriptionPage.jsx'), 'utf8');
    assert.ok(printSettings.includes('VISIBLE_DESIGN_THEMES.map'), 'The settings gallery must use the visible theme capability.');
    assert.ok(!printSettings.includes('id="page-print-paper-size"'), 'The paper-size selector must be absent.');
    assert.ok(!printSettings.includes('<option value="A5">'), 'A5 must not be selectable in the current UI.');
    assert.ok(prescriptionPage.includes('pageSize={CURRENT_SUPPORTED_PAPER_SIZE}'), 'Designed printing must use fixed A4.');
    assert.ok(prescriptionPage.includes('clinical: ClinicalPrintTemplate'), 'Clinical rendering support must remain registered.');
    assert.ok(prescriptionPage.includes('signature: SignaturePrintTemplate'), 'Signature rendering support must remain registered.');
    assert.ok(prescriptionPage.includes('pulse: PulsePrintTemplate'), 'Pulse rendering support must remain registered.');
} finally {
    await vite.close();
}

console.log('Print release scope verification passed: 3 visible templates, hidden-theme fallback, fixed A4, and preserved future code.');
