import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { formatDateTime12Hour, formatTime12Hour } from '../src/utils/localDate.js';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

const englishCases = [
    ['00:00', '12:00 AM'],
    ['00:30', '12:30 AM'],
    ['01:00', '1:00 AM'],
    ['09:05', '9:05 AM'],
    ['11:59', '11:59 AM'],
    ['12:00', '12:00 PM'],
    ['12:30', '12:30 PM'],
    ['13:00', '1:00 PM'],
    ['16:30', '4:30 PM'],
    ['23:59', '11:59 PM']
];

for (const [input, expected] of englishCases) {
    assert.equal(formatTime12Hour(input, 'en-US'), expected, `${input} must render as ${expected}.`);
}

for (const locale of ['fa-AF', 'ps-AF']) {
    const expected = new Intl.DateTimeFormat(locale, {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    }).format(new Date(2000, 0, 1, 16, 30));
    assert.equal(formatTime12Hour('16:30', locale), expected, `${locale} must retain native locale conventions with a 12-hour clock.`);
}

assert.equal(formatTime12Hour(null, 'en-US'), '—', 'Missing time values must use the safe fallback.');
assert.equal(formatTime12Hour('not-a-time', 'en-US'), '—', 'Invalid time values must use the safe fallback.');
assert.equal(formatTime12Hour('24:00', 'en-US'), '—', 'Out-of-range time-only values must be rejected.');

const localDate = new Date(2026, 7, 10, 16, 30, 0, 0);
const originalTimestamp = localDate.getTime();
const dateTimeText = formatDateTime12Hour(localDate, 'en-US', { dateOptions: { year: 'numeric', month: 'short', day: 'numeric' } });
assert.ok(dateTimeText.includes('Aug 10, 2026'), 'Combined display must preserve the configured date format.');
assert.ok(dateTimeText.includes('4:30 PM'), 'Combined display must use the shared 12-hour time format.');
assert.equal(localDate.getTime(), originalTimestamp, 'Display formatting must not mutate the Date value.');

const header = read('src/layout/AppHeader.jsx');
const dashboard = read('src/features/dashboard/components/RecentPrescriptionsCard.jsx');
const historyCard = read('src/features/history/components/PrescriptionHistoryCard.jsx');
const historyList = read('src/features/history/components/HistoryList.jsx');
const historyPage = read('src/pages/HistoryPage.jsx');
const backupService = read('src/services/BackupService.js');
const dexie = read('src/db/dexie.js');
const timeGuard = read('src/utils/timeGuard.js');

assert.ok(header.includes('formatTime12Hour(now, locale)'), 'Header clock must use the shared 12-hour formatter.');
assert.ok(header.includes('window.setInterval(() => setNow(new Date()), 1000)'), 'Header clock must retain its existing update timer.');
assert.ok(dashboard.includes('formatDateTime12Hour(prescription.createdAt, locale'), 'Dashboard recents must use the shared formatter.');
assert.ok(historyCard.includes('formatTime12Hour(createdAt, locale)'), 'History cards must use the shared formatter.');
assert.ok(historyList.includes('formatDateTime12Hour(date, locale'), 'History list rows must use the shared formatter.');

for (const path of [
    'src/components/PrescriptionPrintTemplate.jsx',
    'src/components/ClassicPrintTemplate.jsx',
    'src/components/ModernPrintTemplate.jsx',
    'src/components/ClinicalPrintTemplate.jsx',
    'src/components/SignaturePrintTemplate.jsx',
    'src/components/PulsePrintTemplate.jsx',
    'src/pages/PrescriptionPage.jsx'
]) {
    const source = read(path);
    assert.ok(source.includes('formatDateTime12Hour'), `${path} must use the shared formatter for its visible timestamp.`);
    assert.ok(!source.includes('toLocaleString()'), `${path} must not retain a default 24-hour date/time renderer.`);
}

assert.ok(historyPage.includes('new Date(b.createdAt) - new Date(a.createdAt)'), 'History sorting must remain timestamp-based.');

const verifyDashboardOrdering = async () => {
    const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
    try {
        const [{ PrescriptionService }, { db }] = await Promise.all([
            server.ssrLoadModule('/src/services/PrescriptionService.js'),
            server.ssrLoadModule('/src/db/dexie.js')
        ]);
        const querySteps = [];
        const records = [
            { id: 'old-a', doctorId: 'doctor-a', createdAt: '2025-12-31T23:59:59.000Z', data: { medicines: [] } },
            { id: 'new-b', doctorId: 'doctor-b', createdAt: '2026-08-18T23:30:00.000Z', data: { medicines: [] } },
            { id: 'mid-a', doctorId: 'doctor-a', createdAt: '2026-01-15T08:00:00.000Z', data: { medicines: [] } },
            { id: 'newest-a', doctorId: 'doctor-a', createdAt: '2026-08-19T00:15:00.000Z', data: { medicines: [{}, {}] } },
            { id: 'middle-b', doctorId: 'doctor-b', createdAt: '2026-06-01T12:00:00.000Z', data: { medicines: [] } },
            { id: 'second-a', doctorId: 'doctor-a', createdAt: '2026-08-18T22:45:00.000Z', data: { medicines: [{}] } }
        ];

        class SyntheticCollection {
            constructor(rows) {
                this.rows = rows;
            }

            reverse() {
                querySteps.push('reverse');
                this.rows.reverse();
                return this;
            }

            filter(predicate) {
                querySteps.push('filter');
                this.rows = this.rows.filter(predicate);
                return this;
            }

            limit(value) {
                querySteps.push(`limit:${value}`);
                this.rows = this.rows.slice(0, value);
                return this;
            }

            async toArray() {
                querySteps.push('toArray');
                return this.rows;
            }
        }

        const originalPrescriptions = db.prescriptions;
        Object.defineProperty(db, 'prescriptions', {
            configurable: true,
            value: {
                orderBy(field) {
                    querySteps.push(`orderBy:${field}`);
                    const ordered = [...records].sort((a, b) => a[field].localeCompare(b[field]));
                    return new SyntheticCollection(ordered);
                }
            }
        });

        try {
            const recent = await PrescriptionService.getRecentSummariesByDoctor('doctor-a', 2);
            assert.deepEqual(
                querySteps,
                ['orderBy:createdAt', 'reverse', 'filter', 'limit:2', 'toArray'],
                'Dashboard recents must filter by doctor before limiting a newest-first createdAt query.'
            );
            assert.deepEqual(
                recent.map((record) => record.id),
                ['newest-a', 'second-a'],
                'Dashboard recents must be newest-first regardless of insertion order or other doctors.'
            );
            assert.deepEqual(recent.map((record) => record.medicineCount), [2, 1], 'Dashboard summaries must remain intact.');
        } finally {
            Object.defineProperty(db, 'prescriptions', { configurable: true, value: originalPrescriptions });
        }
    } finally {
        await server.close();
    }
};

await verifyDashboardOrdering();
assert.ok(backupService.includes('pad(date.getHours())'), 'Machine-readable backup filename time must remain 24-hour based.');
assert.ok(!backupService.includes('formatTime12Hour'), 'Backup serialization must not use display formatting.');
assert.ok(!dexie.includes('formatTime12Hour'), 'Database code must not use display formatting.');
assert.ok(!timeGuard.includes('formatTime12Hour'), 'Time Guard must not use display formatting.');

console.log('12-hour display verification passed: boundary times, locales, UI routing, and protected timestamp contracts.');
