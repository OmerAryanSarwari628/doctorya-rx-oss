import assert from 'node:assert/strict';
import { nextPatientSettingKey, shouldOpenNextPatient, openPrintDialog } from '../src/features/prescription/utils/afterPrint.js';

const values = new Map();
const storage = { getItem: key => values.get(key) };
const enabled = (doctor = 'synthetic-a', edit = null, saved = 'saved') => shouldOpenNextPatient(doctor, edit, saved, storage);
assert.equal(enabled(), true);
values.set(nextPatientSettingKey('synthetic-a'), 'false');
assert.equal(enabled(), false);
assert.equal(enabled('synthetic-b'), true);
values.set(nextPatientSettingKey('synthetic-a'), 'true');
assert.equal(enabled(), true);
assert.equal(enabled('synthetic-a', 'history'), false);
assert.equal(enabled('synthetic-a', null, null), false);

const dialog = new EventTarget();
const actions = [];
dialog.print = () => actions.push('preview');
const open = () => openPrintDialog(dialog, () => actions.push('cleanup'), () => actions.push('next'));
open();
assert.deepEqual(actions, ['preview']);
dialog.dispatchEvent(new Event('afterprint'));
dialog.dispatchEvent(new Event('afterprint'));
assert.deepEqual(actions, ['preview', 'cleanup', 'next']);
actions.length = 0;
dialog.print = () => { throw new Error('Unavailable'); };
assert.throws(open, /Unavailable/);
dialog.dispatchEvent(new Event('afterprint'));
assert.deepEqual(actions, ['cleanup']);
