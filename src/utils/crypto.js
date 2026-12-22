// Import a PEM encoded public key
export const importPublicKey = async (pem) => {
    const binaryDerString = window.atob(pem.replace(/-----BEGIN PUBLIC KEY-----|\n|-----END PUBLIC KEY-----/g, ''));
    const binaryDer = new Uint8Array(binaryDerString.length);
    for (let i = 0; i < binaryDerString.length; i++) {
        binaryDer[i] = binaryDerString.charCodeAt(i);
    }

    return await crypto.subtle.importKey(
        "spki",
        binaryDer.buffer,
        {
            name: "RSA-PSS",
            hash: "SHA-256",
        },
        true,
        ["verify"]
    );
};

// Verify a signature
export const verifyLicense = async (publicKey, signatureHex, data) => {
    try {
        const signature = new Uint8Array(signatureHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
        const encoder = new TextEncoder();
        const dataBuffer = encoder.encode(data);

        return await crypto.subtle.verify(
            {
                name: "RSA-PSS",
                saltLength: 32,
            },
            publicKey,
            signature,
            dataBuffer
        );
    } catch (e) {
        console.error("Verification failed", e);
        return false;
    }
};

const toBase64 = (buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
};

const fromBase64 = (base64) => {
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
};

const deriveKey = async (password, salt, iterations) => {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
    );
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
};

export const encryptJson = async (payload, password, options = {}) => {
    const iterations = options.iterations || 100000;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt, iterations);
    const encoder = new TextEncoder();
    const data = encoder.encode(JSON.stringify(payload));
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
    return {
        kdf: 'PBKDF2',
        algorithm: 'AES-GCM',
        iterations,
        salt: toBase64(salt),
        iv: toBase64(iv),
        ciphertext: toBase64(encrypted)
    };
};

export const decryptJson = async (bundle, password) => {
    const { salt, iv, iterations, ciphertext } = bundle || {};
    if (!salt || !iv || !iterations || !ciphertext) {
        throw new Error('Invalid encrypted payload');
    }
    const saltBytes = new Uint8Array(fromBase64(salt));
    const ivBytes = new Uint8Array(fromBase64(iv));
    const key = await deriveKey(password, saltBytes, iterations);
    const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: ivBytes },
        key,
        fromBase64(ciphertext)
    );
    const decoder = new TextDecoder();
    return JSON.parse(decoder.decode(decrypted));
};
