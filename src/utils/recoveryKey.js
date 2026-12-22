const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const normalizeRecoveryKey = (value) => (value || '').toString().trim().toUpperCase();

const toHex = (bytes) =>
    Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');

const hashValue = async (value) => {
    const normalized = normalizeRecoveryKey(value);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
    return toHex(new Uint8Array(digest));
};

export const generateRecoveryKey = () => {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]);
    return `${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}-${chars.slice(12, 16).join('')}`;
};

export const hashRecoveryKey = async (key) => hashValue(key);

export const verifyRecoveryKey = async (key, storedHash) => {
    if (!storedHash) return false;
    const currentHash = await hashValue(key);
    if (currentHash.length !== storedHash.length) return false;
    let difference = 0;
    for (let index = 0; index < currentHash.length; index += 1) {
        difference |= currentHash.charCodeAt(index) ^ storedHash.charCodeAt(index);
    }
    return difference === 0;
};
