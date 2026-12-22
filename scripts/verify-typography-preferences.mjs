import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
    buildTypographyPreferencesStorageKey,
    getTypographyColorContrastRatio,
    getTypographyTargetClass,
    normalizeTypographyColor,
    normalizeTypographyPreferences,
    normalizeTypographyTargetStyles
} from '../src/features/prescription/utils/typographyPreferences.js';
import { TYPOGRAPHY_PREFERENCES_KEY } from '../src/features/prescription/constants.js';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

assert.equal(normalizeTypographyColor('#1E3A8A'), '#1e3a8a');
for (const unsafe of ['', 'red', '#fff', '#12345678', 'url(javascript:alert(1))', 'var(--secret)']) {
    assert.equal(normalizeTypographyColor(unsafe), null, `Unsafe or unsupported color must be rejected: ${unsafe}`);
}

assert.deepEqual(normalizeTypographyTargetStyles({
    clinicEn: { color: '#1E3A8A', bold: true, fontFamily: 'serif' },
    footerMessage: { bold: false },
    patientName: { color: '#000000', bold: true },
    doctorLocal: '<style>bad</style>'
}), {
    clinicEn: { color: '#1e3a8a', bold: true }
});

const normalized = normalizeTypographyPreferences({
    version: 999,
    scales: { clinicEn: 99, patientName: 4 },
    styles: { footerPhone: { color: '#000000', bold: true } }
});
assert.deepEqual(normalized, {
    version: 1,
    scales: { clinicEn: 5 },
    styles: { footerPhone: { color: '#000000', bold: true } }
});
assert.equal(getTypographyTargetClass(normalized.styles, 'footerPhone'), 'rx-typography-color rx-typography-bold');
assert.equal(getTypographyColorContrastRatio('#000000'), 21);
assert.ok(getTypographyColorContrastRatio('#ffffff') < 1.01);

const doctorAKey = buildTypographyPreferencesStorageKey(TYPOGRAPHY_PREFERENCES_KEY, 'doctor/a');
const doctorBKey = buildTypographyPreferencesStorageKey(TYPOGRAPHY_PREFERENCES_KEY, 'doctor/b');
assert.notEqual(doctorAKey, doctorBKey);
assert.equal(doctorAKey, `${TYPOGRAPHY_PREFERENCES_KEY}:doctor%2Fa`);
assert.equal(buildTypographyPreferencesStorageKey(TYPOGRAPHY_PREFERENCES_KEY, ''), null);

const page = read('src/pages/PrescriptionPage.jsx');
const preferenceHook = read('src/features/prescription/hooks/usePrescriptionTypographyPreferences.js');
const styles = read('src/index.css');
assert.ok(page.includes('usePrescriptionTypographyPreferences({ doctorId: user?.id })'), 'Typography preferences must be scoped to the signed-in doctor.');
assert.ok(page.includes('typographyTargetStyles={typographyTargetStyles}'), 'Print output must receive typography styles.');
assert.ok(preferenceHook.includes('loadedStorageKey !== storageKey'), 'Persistence must wait until the correct doctor preferences are loaded.');
assert.ok(styles.includes('#standard-prescription-print-template .rx-typography-color.rx-typography-color'), 'Doctor-selected colors must override legacy print contrast rules.');
assert.ok(styles.includes('#standard-prescription-print-template .rx-typography-bold.rx-typography-bold'), 'Doctor-selected bold weight must override legacy print weight rules.');
assert.ok(styles.includes('font-weight: 800 !important;'), 'Bold must visibly strengthen headings that already use weight 700.');

for (const path of [
    'src/components/PrescriptionPrintTemplate.jsx',
    'src/components/ClassicPrintTemplate.jsx',
    'src/components/ModernPrintTemplate.jsx'
]) {
    const source = read(path);
    assert.ok(source.includes('typographyTargetStyles = {}'), `${path} must accept safe typography styles.`);
    assert.ok(source.includes("getCustomStyle('footerAddress')"), `${path} must apply footer styles to print output.`);
    assert.ok(source.includes('typographyTargetStyles={typographyTargetStyles}'), `${path} must apply header styles to print output.`);
}

console.log('Typography preference verification passed: validated colors, allowlisted targets, doctor isolation, migration guard, and visible print templates.');
