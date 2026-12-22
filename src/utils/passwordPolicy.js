export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const LOGIN_PASSWORD_MAX_LENGTH = 1024;

export const validateNewPassword = (password) => {
    if (typeof password !== 'string' || password.length === 0) return { valid: false, code: 'PASSWORD_REQUIRED' };
    if (password.length < PASSWORD_MIN_LENGTH) return { valid: false, code: 'PASSWORD_TOO_SHORT' };
    if (password.length > PASSWORD_MAX_LENGTH) return { valid: false, code: 'PASSWORD_TOO_LONG' };
    return { valid: true };
};
