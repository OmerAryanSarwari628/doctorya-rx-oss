const RECOVERY_GRANT_TTL_MS = 5 * 60 * 1000;
const recoveryGrants = new Map();

const normalizeUsername = (username) => String(username || '').trim();

const randomToken = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
};

export const issueRecoveryGrant = (username, now = Date.now()) => {
    const normalizedUsername = normalizeUsername(username);
    if (!normalizedUsername) throw new Error('Username is required');
    const token = randomToken();
    recoveryGrants.set(normalizedUsername, { token, expiresAt: now + RECOVERY_GRANT_TTL_MS });
    return token;
};

export const consumeRecoveryGrant = (username, token, now = Date.now()) => {
    const normalizedUsername = normalizeUsername(username);
    const grant = recoveryGrants.get(normalizedUsername);
    recoveryGrants.delete(normalizedUsername);
    if (!grant || typeof token !== 'string' || grant.expiresAt < now) return false;
    if (grant.token.length !== token.length) return false;
    let difference = 0;
    for (let index = 0; index < token.length; index += 1) {
        difference |= grant.token.charCodeAt(index) ^ token.charCodeAt(index);
    }
    return difference === 0;
};

export const revokeRecoveryGrant = (username) => {
    recoveryGrants.delete(normalizeUsername(username));
};

export const RECOVERY_GRANT_LIFETIME_MS = RECOVERY_GRANT_TTL_MS;
