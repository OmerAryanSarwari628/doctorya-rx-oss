import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString('utf8').split('\0').filter(Boolean);
const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], { cwd: root }).toString('utf8').split('\0').filter(Boolean);
const files = [...new Set([...tracked, ...untracked])];

const forbiddenPath = /^(?:backups?|exports?|uploads?|logs?|runtime|recovery-material|signing-material)(\/|$)|(^|\/)(?:recovery-material|signing-material)(\/|$)|\.(?:db3?|sqlite3?|sql|dump|bak|backup|log|pem|key|p8|p12|pfx|jks|keystore)$/i;
const forbiddenNames = files.filter((file) => forbiddenPath.test(file));
assert.deepEqual(forbiddenNames, [], `sensitive/runtime artifacts are present: ${forbiddenNames.join(', ')}`);

const textExtensions = /\.(?:c?js|mjs|jsx|ts|tsx|json|md|ya?ml|txt|html|css|env|example)$/i;
const secretPatterns = [
    ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
    ['GitHub token', /\b(?:github_pat_[A-Za-z0-9_]{20,}|gh[pousr]_[A-Za-z0-9]{20,})\b/],
    ['Vercel token assignment', /\bVERCEL_TOKEN\s*=\s*["']?[A-Za-z0-9_-]{16,}/],
    ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
    ['live Stripe key', /\bsk_live_[A-Za-z0-9]{16,}\b/]
];
const findings = [];
for (const file of files.filter((name) => textExtensions.test(name))) {
    const value = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [label, pattern] of secretPatterns) if (pattern.test(value)) findings.push(`${file}: ${label}`);
}
assert.deepEqual(findings, [], `possible secrets found:\n${findings.join('\n')}`);

const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
for (const required of ['.vercel/', '*.db', '*.backup', 'backups/', 'exports/', 'uploads/', 'logs/', '*.pem', '*.key']) {
    assert.ok(gitignore.includes(required), `.gitignore must protect ${required}`);
}

console.log(`Repository safety verification passed: ${files.length} source paths checked; no forbidden artifact or secret signature found.`);
