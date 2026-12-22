import { spawnSync } from 'node:child_process';

const checks = [
    ['authentication', 'scripts/verify-auth-security.mjs'],
    ['database migration', 'scripts/verify-migration-compatibility.mjs'],
    ['backup safety', 'scripts/verify-backup-safety.mjs'],
    ['licensing', 'scripts/verify-license-security.mjs'],
    ['starter seed', 'scripts/verify-starter-seed.mjs'],
    ['time formatting', 'scripts/verify-time-formatting.mjs'],
    ['prescription input', 'scripts/verify-prescription-input.mjs'],
    ['waiting prescriptions', 'scripts/verify-waiting-drafts.mjs'],
    ['patient address', 'scripts/verify-patient-address.mjs'],
    ['typography preferences', 'scripts/verify-typography-preferences.mjs'],
    ['next patient after print', 'scripts/verify-after-print.mjs'],
    ['print calibration', 'scripts/verify-print-calibration.mjs'],
    ['print templates', 'scripts/verify-print-templates.mjs'],
    ['print rendering', 'scripts/verify-print-rendering.mjs'],
    ['clinical print', 'scripts/verify-clinical-print.mjs'],
    ['print release scope', 'scripts/verify-print-release-scope.mjs'],
    ['repository safety', 'scripts/verify-repository-safety.mjs']
];

for (const [name, script] of checks) {
    process.stdout.write(`\n[verification] ${name}\n`);
    const result = spawnSync(process.execPath, [script], {
        cwd: process.cwd(),
        env: process.env,
        stdio: 'inherit'
    });
    if (result.status !== 0) process.exit(result.status || 1);
}

process.stdout.write(`\nAll ${checks.length} focused verification groups passed.\n`);
