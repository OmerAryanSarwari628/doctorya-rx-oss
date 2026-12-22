import assert from 'node:assert/strict';
import {
    isCalibrationNumberDraft,
    normalizeCalibrationNumberText,
    parseCalibrationNumberDraft
} from '../src/utils/calibrationNumber.js';

assert.equal(normalizeCalibrationNumberText('۱۲٫۵'), '12.5');
assert.equal(normalizeCalibrationNumberText('−۹.۵'), '-9.5');
assert.equal(normalizeCalibrationNumberText('١٠,٢'), '10.2');
assert.equal(isCalibrationNumberDraft(''), true);
assert.equal(isCalibrationNumberDraft('-'), true);
assert.equal(isCalibrationNumberDraft('۰.'), true);
assert.equal(parseCalibrationNumberDraft(''), null);
assert.equal(parseCalibrationNumberDraft('-'), null);
assert.equal(parseCalibrationNumberDraft('۱۲٫۵'), 12.5);
assert.equal(parseCalibrationNumberDraft('-9.5'), -9.5);
assert.equal(isCalibrationNumberDraft('12x'), false);

console.log('Pre-printed calibration input verification passed: Latin, Persian, Arabic, negative, decimal, and partial drafts.');
