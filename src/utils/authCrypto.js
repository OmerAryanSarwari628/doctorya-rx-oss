const PASSWORD_HASH_SCHEME = 'pbkdf2-sha256';
export const PASSWORD_HASH_ITERATIONS = 600_000;
const PASSWORD_SALT_BYTES = 16;
const PASSWORD_HASH_BYTES = 32;
const LEGACY_SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const MAX_ACCEPTED_ITERATIONS = 1_200_000;

const getCrypto = () => {
    if (typeof crypto === 'undefined') throw new Error('Crypto API is not available');
    return crypto;
};

const bytesToBase64 = (bytes) => {
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
};

const base64ToBytes = (value) => {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

const constantTimeEqual = (left, right) => {
    if (!(left instanceof Uint8Array) || !(right instanceof Uint8Array)) return false;
    const length = Math.max(left.length, right.length);
    let difference = left.length ^ right.length;
    for (let index = 0; index < length; index += 1) {
        difference |= (left[index] || 0) ^ (right[index] || 0);
    }
    return difference === 0;
};

const legacyHashPassword = async (password) => {
    const cryptoInstance = getCrypto();
    if (!cryptoInstance.subtle) throw new Error('Crypto subtle API is not available');
    const data = new TextEncoder().encode(password);
    const hashBuffer = await cryptoInstance.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

const derivePasswordHash = async (password, salt, iterations) => {
    const cryptoInstance = getCrypto();
    if (!cryptoInstance.subtle) throw new Error('Crypto subtle API is not available');
    const keyMaterial = await cryptoInstance.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
    );
    const derivedBits = await cryptoInstance.subtle.deriveBits(
        { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
        keyMaterial,
        PASSWORD_HASH_BYTES * 8
    );
    return new Uint8Array(derivedBits);
};

const parsePasswordHash = (storedHash) => {
    if (typeof storedHash !== 'string') return null;
    const parts = storedHash.split('$');
    if (parts.length !== 4 || parts[0] !== PASSWORD_HASH_SCHEME) return null;
    const iterations = Number(parts[1]);
    if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > MAX_ACCEPTED_ITERATIONS) return null;
    try {
        const salt = base64ToBytes(parts[2]);
        const hash = base64ToBytes(parts[3]);
        if (salt.length < PASSWORD_SALT_BYTES || hash.length !== PASSWORD_HASH_BYTES) return null;
        return { iterations, salt, hash };
    } catch {
        return null;
    }
};

export async function hashPassword(password, options = {}) {
    if (typeof password !== 'string') throw new TypeError('Password must be a string');
    const iterations = options.iterations || PASSWORD_HASH_ITERATIONS;
    if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > MAX_ACCEPTED_ITERATIONS) {
        throw new Error('Invalid password hashing work factor');
    }
    const cryptoInstance = getCrypto();
    if (!cryptoInstance.getRandomValues) throw new Error('Crypto getRandomValues API is not available');
    const salt = cryptoInstance.getRandomValues(new Uint8Array(PASSWORD_SALT_BYTES));
    const derivedHash = await derivePasswordHash(password, salt, iterations);
    return `${PASSWORD_HASH_SCHEME}$${iterations}$${bytesToBase64(salt)}$${bytesToBase64(derivedHash)}`;
}

export async function verifyPasswordHash(password, storedHash) {
    if (typeof password !== 'string' || typeof storedHash !== 'string') {
        return { valid: false, needsRehash: false };
    }
    if (LEGACY_SHA256_PATTERN.test(storedHash)) {
        const candidate = await legacyHashPassword(password);
        const valid = constantTimeEqual(
            new TextEncoder().encode(candidate.toLowerCase()),
            new TextEncoder().encode(storedHash.toLowerCase())
        );
        return { valid, needsRehash: valid };
    }
    const parsed = parsePasswordHash(storedHash);
    if (!parsed) return { valid: false, needsRehash: false };
    const candidate = await derivePasswordHash(password, parsed.salt, parsed.iterations);
    const valid = constantTimeEqual(candidate, parsed.hash);
    return { valid, needsRehash: valid && parsed.iterations < PASSWORD_HASH_ITERATIONS };
}

export const isLegacyPasswordHash = (storedHash) => (
    typeof storedHash === 'string' && LEGACY_SHA256_PATTERN.test(storedHash)
);

const toUuidString = (bytes) => {
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-');
};

export function uuid() {
    const cryptoInstance = getCrypto();
    if (cryptoInstance.randomUUID) return cryptoInstance.randomUUID();
    if (!cryptoInstance.getRandomValues) throw new Error('Crypto getRandomValues API is not available');
    const bytes = new Uint8Array(16);
    cryptoInstance.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    return toUuidString(bytes);
}
