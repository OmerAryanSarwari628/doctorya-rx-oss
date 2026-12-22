import { DEV_AUTO_LOGIN, MAX_DOCTORS } from '../config';
import { db } from '../db/dexie';
import { hashPassword, verifyPasswordHash, uuid } from '../utils/authCrypto';
import { LOGIN_PASSWORD_MAX_LENGTH, validateNewPassword } from '../utils/passwordPolicy';
import { verifyRecoveryKey as verifyRecoveryKeyUtil } from '../utils/recoveryKey';
import { consumeRecoveryGrant, issueRecoveryGrant, revokeRecoveryGrant } from '../utils/recoveryGrant';

const USERNAME_MAX_LENGTH = 100;
const RECOVERY_STORAGE_PREFIX = 'recovery_hash:';
const LEGACY_RECOVERY_STORAGE_PREFIX = 'recovery_hash_';
const PROFILE_UPDATE_FIELDS = [
    'clinicNameEn', 'clinicNameLocal', 'doctorNameEn', 'doctorNameLocal',
    'specialtyEn', 'specialtyLocal', 'additionalInfoEn', 'additionalInfoLocal',
    'address', 'phone', 'whatsapp', 'footerMessage', 'clinicLogoDataUrl', 'sponsorLogoDataUrl'
];

const getPasswordPolicyFailure = (password) => {
    const result = validateNewPassword(password);
    if (result.valid) return null;
    return { success: false, code: result.code, message: 'Password does not meet security requirements' };
};

const verifyDoctorPassword = async (doctor, password, { upgrade = true } = {}) => {
    const verification = await verifyPasswordHash(password, doctor?.passwordHash);
    if (!verification.valid) return false;
    if (upgrade && verification.needsRehash) {
        const upgradedHash = await hashPassword(password);
        await db.doctors.update(doctor.id, {
            passwordHash: upgradedHash,
            updatedAt: new Date().toISOString()
        });
        doctor.passwordHash = upgradedHash;
    }
    return true;
};

const mapDoctorToSession = (doctor, loginTime) => ({
    id: doctor.id,
    username: doctor.username,
    clinicNameEn: doctor.clinicNameEn,
    clinicNameLocal: doctor.clinicNameLocal,
    doctorNameEn: doctor.doctorNameEn,
    doctorNameLocal: doctor.doctorNameLocal,
    specialtyEn: doctor.specialtyEn,
    specialtyLocal: doctor.specialtyLocal,
    additionalInfoEn: doctor.additionalInfoEn,
    additionalInfoLocal: doctor.additionalInfoLocal,
    address: doctor.address,
    phone: doctor.phone,
    whatsapp: doctor.whatsapp,
    footerMessage: doctor.footerMessage,
    clinicLogoDataUrl: doctor.clinicLogoDataUrl || '',
    sponsorLogoDataUrl: doctor.sponsorLogoDataUrl || '',
    clinicName: doctor.clinicNameEn || doctor.clinicName,
    doctorName: doctor.doctorNameEn || doctor.doctorName,
    specialty: doctor.specialtyEn || doctor.specialty,
    contactNumber: doctor.phone || doctor.contactNumber,
    role: 'doctor',
    loginTime
});

export const AuthService = {
    async hashPassword(password) {
        return hashPassword(password);
    },

    async register(userData) {
        try {
            const username = userData.username?.trim();
            if (!username) {
                return { success: false, message: 'Username is required' };
            }
            if (Array.from(username).length > USERNAME_MAX_LENGTH) {
                return { success: false, message: 'Username is too long' };
            }

            const passwordFailure = getPasswordPolicyFailure(userData.password);
            if (passwordFailure) return passwordFailure;

            const passwordHashValue = await hashPassword(userData.password);
            const now = new Date().toISOString();

            const doctorRecord = {
                id: uuid(),
                username,
                passwordHash: passwordHashValue,
                clinicNameEn: userData.clinicNameEn || '',
                clinicNameLocal: userData.clinicNameLocal || '',
                doctorNameEn: userData.doctorNameEn || '',
                doctorNameLocal: userData.doctorNameLocal || '',
                specialtyEn: userData.specialtyEn || '',
                specialtyLocal: userData.specialtyLocal || '',
                additionalInfoEn: userData.additionalInfoEn || '',
                additionalInfoLocal: userData.additionalInfoLocal || '',
                address: userData.address || '',
                phone: userData.phone || '',
                whatsapp: userData.whatsapp || '',
                footerMessage: userData.footerMessage || '',
                clinicLogoDataUrl: userData.clinicLogoDataUrl || '',
                sponsorLogoDataUrl: userData.sponsorLogoDataUrl || '',
                createdAt: now,
                updatedAt: now
            };

            return await db.transaction('rw', db.doctors, async () => {
                const count = await db.doctors.count();
                if (count >= MAX_DOCTORS) {
                    throw { code: 'MAX_DOCTORS_REACHED' };
                }

                const existingUser = await db.doctors.where('username').equals(username).first();
                if (existingUser) {
                    return { success: false, message: 'Username already exists' };
                }

                await db.doctors.add(doctorRecord);
                return { success: true };
            });
        } catch (error) {
            if (error && typeof error === 'object' && error.code === 'MAX_DOCTORS_REACHED') {
                return { success: false, code: error.code };
            }
            return { success: false, message: error?.message };
        }
    },

    async login(username, password) {
        try {
            const trimmedUsername = username?.trim();
            if (!trimmedUsername) {
                return { success: false, message: 'Invalid username or password' };
            }
            if (typeof password !== 'string' || password.length === 0 || password.length > LOGIN_PASSWORD_MAX_LENGTH) {
                return { success: false, message: 'Invalid username or password' };
            }

            const doctor = await db.doctors.where('username').equals(trimmedUsername).first();
            if (!doctor) {
                return { success: false, message: 'Invalid username or password' };
            }

            if (!await verifyDoctorPassword(doctor, password)) {
                return { success: false, message: 'Invalid username or password' };
            }

            const createdAt = new Date().toISOString();
            await db.session.put({ key: 'current', doctorId: doctor.id, createdAt });

            const sessionUser = mapDoctorToSession(doctor, createdAt);
            window.dispatchEvent(new CustomEvent('user_session_updated', { detail: sessionUser }));
            return { success: true, user: sessionUser };
        } catch (error) {
            return { success: false, message: error.message };
        }
    },

    async autoLogin() {
        if (!DEV_AUTO_LOGIN) return { success: false };

        const currentSession = await this.getCurrentUserAsync();
        if (currentSession && currentSession.id) {
            return { success: true, user: currentSession };
        }

        const doctorCount = await db.doctors.count();
        if (doctorCount !== 1) {
            return { success: false };
        }

        const doctor = await db.doctors.toCollection().first();
        if (!doctor) return { success: false };

        const createdAt = new Date().toISOString();
        await db.session.put({ key: 'current', doctorId: doctor.id, createdAt });
        const sessionUser = mapDoctorToSession(doctor, createdAt);
        window.dispatchEvent(new CustomEvent('user_session_updated', { detail: sessionUser }));
        return { success: true, user: sessionUser };
    },

    async logout() {
        await db.session.delete('current');
    },

    async listAccounts() {
        try {
            const doctors = await db.doctors.toArray();
            return doctors.map(d => ({
                id: d.id,
                username: d.username,
                clinicNameEn: d.clinicNameEn,
                clinicNameLocal: d.clinicNameLocal,
                doctorNameEn: d.doctorNameEn,
                doctorNameLocal: d.doctorNameLocal,
                updatedAt: d.updatedAt
            })).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        } catch (error) {
            console.error('AuthService: Failed to list accounts', error);
            return [];
        }
    },

    async deleteAccountWithPassword(doctorId, password) {
        try {
            const doctor = await db.doctors.get(doctorId);
            if (!doctor) return { success: false, message: 'Account not found' };

            if (typeof password !== 'string' || password.length === 0 || password.length > LOGIN_PASSWORD_MAX_LENGTH) {
                return { success: false, message: 'Invalid password' };
            }
            if (!await verifyDoctorPassword(doctor, password, { upgrade: false })) {
                return { success: false, message: 'Invalid password' };
            }

            // Perform cascade delete
            await db.transaction('rw', [db.doctors, db.session, db.prescriptions, db.drafts], async () => {
                await db.doctors.delete(doctorId);
                
                // Clear session if it's the current one
                const currentSession = await db.session.get('current');
                if (currentSession?.doctorId === doctorId) {
                    await db.session.delete('current');
                }

                // Delete all prescriptions
                await db.prescriptions.where('doctorId').equals(doctorId).delete();

                // Delete all drafts
                await db.drafts.where('doctorId').equals(doctorId).delete();
            });

            try {
                localStorage.removeItem(`${RECOVERY_STORAGE_PREFIX}${doctor.username}`);
                localStorage.removeItem(`${LEGACY_RECOVERY_STORAGE_PREFIX}${doctor.username}`);
            } catch {
                // Account deletion is already complete; storage cleanup is best-effort.
            }
            revokeRecoveryGrant(doctor.username);

            return { success: true };
        } catch (error) {
            console.error('AuthService: Failed to delete account', error);
            return { success: false, message: error.message };
        }
    },

    getCurrentUser() {
        return null;
    },

    async getDoctorCount() {
        return await db.doctors.count();
    },

    async getCurrentUserAsync() {
        const session = await db.session.get('current');
        if (!session) return null;

        const doctor = await db.doctors.get(session.doctorId);
        if (!doctor) return null;

        return mapDoctorToSession(doctor, session.createdAt);
    },

    async updateSponsorLogo(sponsorLogoDataUrl) {
        try {
            const session = await db.session.get('current');
            if (!session) {
                return { success: false, error: 'No user logged in' };
            }

            const doctor = await db.doctors.get(session.doctorId);
            if (!doctor) {
                return { success: false, error: 'User not found' };
            }

            const updatedDoctor = {
                ...doctor,
                sponsorLogoDataUrl,
                updatedAt: new Date().toISOString()
            };

            await db.doctors.put(updatedDoctor);
            const sessionUser = mapDoctorToSession(updatedDoctor, session.createdAt);
            window.dispatchEvent(new CustomEvent('user_session_updated', { detail: sessionUser }));
            return { success: true, user: sessionUser };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },

    async verifyPassword(password) {
        try {
            const session = await db.session.get('current');
            if (!session) return { success: false, message: 'No user logged in' };

            const doctor = await db.doctors.get(session.doctorId);
            if (!doctor) return { success: false, message: 'User not found' };

            if (typeof password !== 'string' || password.length === 0 || password.length > LOGIN_PASSWORD_MAX_LENGTH) {
                return { success: false, message: 'Incorrect password' };
            }
            if (!await verifyDoctorPassword(doctor, password)) {
                return { success: false, message: 'Incorrect password' };
            }

            return { success: true };
        } catch (error) {
            return { success: false, message: error.message };
        }
    },

    async updateProfile(updatedData) {
        try {
            const session = await db.session.get('current');
            if (!session) return { success: false, message: 'No user logged in' };

            const doctor = await db.doctors.get(session.doctorId);
            if (!doctor) return { success: false, message: 'User not found' };

            if (updatedData.username && updatedData.username !== doctor.username) {
                return { success: false, message: 'Username cannot be changed' };
            }

            const sanitizedUpdates = Object.fromEntries(
                PROFILE_UPDATE_FIELDS
                    .filter((field) => Object.hasOwn(updatedData, field))
                    .map((field) => [field, updatedData[field]])
            );

            const updatedDoctor = {
                ...doctor,
                ...sanitizedUpdates,
                username: doctor.username,
                updatedAt: new Date().toISOString()
            };

            if (updatedData.password) {
                const passwordFailure = getPasswordPolicyFailure(updatedData.password);
                if (passwordFailure) return passwordFailure;
                updatedDoctor.passwordHash = await hashPassword(updatedData.password);
            } else {
                updatedDoctor.passwordHash = doctor.passwordHash;
            }

            await db.doctors.put(updatedDoctor);
            const sessionUser = mapDoctorToSession(updatedDoctor, session.createdAt);
            window.dispatchEvent(new CustomEvent('user_session_updated', { detail: sessionUser }));
            return { success: true, user: sessionUser };
        } catch (error) {
            return { success: false, message: error.message };
        }
    },

    async storeRecoveryHash(username, hash) {
        if (!username || !hash) return false;
        try {
            const trimmedUsername = username.trim();
            const key = `${RECOVERY_STORAGE_PREFIX}${trimmedUsername}`;
            localStorage.setItem(key, hash);
            localStorage.removeItem(`${LEGACY_RECOVERY_STORAGE_PREFIX}${trimmedUsername}`);
            return true;
        } catch (e) {
            console.error('Failed to store recovery hash', e);
            return false;
        }
    },

    async verifyRecoveryKey(username, key) {
         if (!username || !key) return { success: false, message: 'Missing username or key' };
         try {
             const trimmedUsername = username.trim();
             const currentStorageKey = `${RECOVERY_STORAGE_PREFIX}${trimmedUsername}`;
             const legacyStorageKey = `${LEGACY_RECOVERY_STORAGE_PREFIX}${trimmedUsername}`;
             const currentHash = localStorage.getItem(currentStorageKey);
             const legacyHash = localStorage.getItem(legacyStorageKey);
             const storedHash = currentHash || legacyHash;
             if (!storedHash) return { success: false, message: 'No recovery key found for this user' };
             
             const isValid = await verifyRecoveryKeyUtil(key, storedHash);
             if (isValid) {
                 if (!currentHash && legacyHash) {
                     localStorage.setItem(currentStorageKey, legacyHash);
                     localStorage.removeItem(legacyStorageKey);
                 }
                 return {
                     success: true,
                     message: 'Key verified',
                     recoveryToken: issueRecoveryGrant(trimmedUsername)
                 };
             } else {
                 return { success: false, message: 'Invalid recovery key' };
             }
         } catch (e) {
             return { success: false, message: e.message };
         }
    },

    async resetPassword(username, newPassword, recoveryToken) {
        try {
            const trimmedUsername = username?.trim();
            if (!trimmedUsername) return { success: false, message: 'Username required' };

            const passwordFailure = getPasswordPolicyFailure(newPassword);
            if (passwordFailure) return passwordFailure;

            const doctor = await db.doctors.where('username').equals(trimmedUsername).first();
            if (!doctor) return { success: false, message: 'Password reset authorization failed' };

            if (!consumeRecoveryGrant(trimmedUsername, recoveryToken)) {
                return { success: false, code: 'RECOVERY_AUTH_REQUIRED', message: 'Password reset authorization failed' };
            }

            const passwordHashValue = await hashPassword(newPassword);
            
            await db.transaction('rw', [db.doctors, db.session], async () => {
                await db.doctors.update(doctor.id, {
                    passwordHash: passwordHashValue,
                    updatedAt: new Date().toISOString()
                });
                const currentSession = await db.session.get('current');
                if (currentSession?.doctorId === doctor.id) await db.session.delete('current');
            });
            window.dispatchEvent(new CustomEvent('user_session_updated', { detail: null }));
            return { success: true };
        } catch (error) {
            return { success: false, message: error.message };
        }
    },

    revokeRecoveryGrant(username) {
        revokeRecoveryGrant(username);
    }
};
