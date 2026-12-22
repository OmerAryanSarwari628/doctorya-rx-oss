import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { createServer } from 'vite';

// Use the browser's actual print stylesheet and text layout. Element bounds
// alone miss the original defect: the boxes stayed still while the text moved.
function measureName(html, language) {
    const fixture = document.createElement('div');
    fixture.lang = language;
    fixture.innerHTML = html;
    document.body.appendChild(fixture);
    try {
        const group = fixture.querySelector('[data-preprinted-field="name"]');
        const page = fixture.querySelector('.print-page').getBoundingClientRect();
        const name = group.firstElementChild;
        const id = group.querySelector('[data-preprinted-patient-id]');
        const age = fixture.querySelector('[data-preprinted-field="age"]').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(name);
        const lines = [...range.getClientRects()];
        return {
            xMm: (Math.min(...lines.map(line => line.left)) - page.left) * 25.4 / 96,
            nameRight: Math.max(...lines.map(line => line.right)),
            ageLeft: age.left,
            lineCount: lines.length,
            idBelowName: id.getBoundingClientRect().top >= name.getBoundingClientRect().bottom - 0.1
        };
    } finally {
        fixture.remove();
    }
}

export async function verifyPreprintedPatientRow(evaluateInPrintBrowser) {
    const vite = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null } });
    try {
        const { default: Template } = await vite.ssrLoadModule('/src/components/PrePrintedPrintTemplate.jsx');
        for (const language of ['en', 'fa']) {
            const i18n = createInstance();
            await i18n.init({ lng: language, resources: { [language]: { translation: {} } } });
            for (const ageXmm of [63, 29]) {
                const props = {
                    user: {}, patient: { name: 'مریض آزمایشی با نام بلند', age: '35' },
                    printPatientRow: true, patientNumberDisplay: '000001',
                    layoutConfig: { pageSize: 'A4', patientRow: { nameXmm: 12, ageXmm, rowYmm: 24 } }
                };
                const html = renderToStaticMarkup(React.createElement(I18nextProvider, { i18n }, React.createElement(Template, props)));
                const size = await evaluateInPrintBrowser(`(${measureName.toString()})(${JSON.stringify(html)}, ${JSON.stringify(language)})`);
                assert.ok(Math.abs(size.xMm - 12) < 0.4, 'Dari text must print at the calibrated physical X.');
                assert.ok(size.nameRight <= size.ageLeft, 'Printed name must end before the age slot.');
                assert.ok(size.idBelowName, 'The ID must stay below every printed line of the name.');
                if (ageXmm === 29) assert.ok(size.lineCount > 1, 'A long name must wrap in a narrow slot.');
            }
        }
    } finally {
        await vite.close();
    }
}
