import { db } from '../db/dexie';
import { getDeviceFingerprint } from '../utils/fingerprint';
import { verifyLicense, importPublicKey } from '../utils/crypto';
import { PUBLIC_KEY } from '../config/keys';

const WARNING_DAYS = 30;
const DEVICE_SCOPE_ID = '__DEVICE__';
const DEVICE_LICENSE_ID = `license:${DEVICE_SCOPE_ID}`;
const LICENSE_STATE = {
    MISSING: 'MISSING',
    NOT_YET_ACTIVE: 'NOT_YET_ACTIVE',
    ACTIVE: 'ACTIVE',
    WARNING: 'WARNING',
    EXPIRED: 'EXPIRED',
    INVALID_SIGNATURE: 'INVALID_SIGNATURE',
    FINGERPRINT_MISMATCH: 'FINGERPRINT_MISMATCH'
};
const ACCESS_STATUS = {
    ACTIVE: 'ACTIVE',
    EXPIRED: 'EXPIRED',
    INVALID: 'INVALID',
    UNKNOWN: 'UNKNOWN',
    LOADING: 'LOADING'
};

const getCurrentDoctorId = async () => {
    const session = await db.session.get('current');
    if (session?.doctorId) return session.doctorId;
    const firstDoctor = await db.doctors.toCollection().first();
    return firstDoctor?.id || null;
};

const parseLicensePayload = (payload) => {
    try {
        if (!payload) return null;
        if (typeof payload === 'string') return JSON.parse(payload);
        return payload;
    } catch {
        return null;
    }
};

const parseJsonValue = (value) => {
    try {
        if (typeof value === 'string') return JSON.parse(value);
        return value || null;
    } catch {
        return null;
    }
};

const parseIsoDate = (value) => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const getWindowStatus = (licenseData) => {
    const now = new Date();
    const activationDate = parseIsoDate(licenseData?.activationDate);
    const expiryDate = parseIsoDate(licenseData?.expiryDate);
    const expiryDateRaw = licenseData?.expiryDate;
    const activationDateRaw = licenseData?.activationDate;

    if (activationDate && now.getTime() < activationDate.getTime()) {
        return {
            licenseState: LICENSE_STATE.NOT_YET_ACTIVE,
            status: 'inactive',
            activationDate: activationDateRaw,
            expiryDate: expiryDateRaw
        };
    }

    if (expiryDate) {
        const diffMs = expiryDate.getTime() - now.getTime();
        const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        if (diffMs < 0) {
            return {
                licenseState: LICENSE_STATE.EXPIRED,
                status: 'expired',
                activationDate: activationDateRaw,
                expiryDate: expiryDateRaw,
                daysLeft: 0
            };
        }
        if (daysLeft <= WARNING_DAYS) {
            return {
                licenseState: LICENSE_STATE.WARNING,
                status: 'warning',
                activationDate: activationDateRaw,
                expiryDate: expiryDateRaw,
                daysLeft
            };
        }
        return {
            licenseState: LICENSE_STATE.ACTIVE,
            status: 'active',
            activationDate: activationDateRaw,
            expiryDate: expiryDateRaw,
            daysLeft
        };
    }

    return {
        licenseState: LICENSE_STATE.ACTIVE,
        status: 'active',
        activationDate: activationDateRaw,
        expiryDate: expiryDateRaw
    };
};

const buildFullStatus = (windowStatus) => ({
    type: 'full',
    licensed: windowStatus.licenseState === LICENSE_STATE.ACTIVE || windowStatus.licenseState === LICENSE_STATE.WARNING,
    licenseState: windowStatus.licenseState,
    status: windowStatus.status,
    accessStatus: windowStatus.licenseState === LICENSE_STATE.EXPIRED ? ACCESS_STATUS.EXPIRED : ACCESS_STATUS.ACTIVE,
    activationDate: windowStatus.activationDate,
    expiryDate: windowStatus.expiryDate,
    daysLeft: windowStatus.daysLeft
});

const buildUnlicensedStatus = (licenseState = LICENSE_STATE.MISSING, context = {}) => ({
    type: 'unlicensed',
    licensed: false,
    licenseState,
    status: 'unlicensed',
    accessStatus: ACCESS_STATUS.INVALID,
    ...context
});

const buildUnknownStatus = (context = {}) => ({
    type: 'unlicensed',
    licensed: false,
    licenseState: 'UNKNOWN',
    status: 'unknown',
    accessStatus: ACCESS_STATUS.UNKNOWN,
    ...context
});

const buildLoadingStatus = () => ({
    type: 'unlicensed',
    licensed: false,
    licenseState: 'LOADING',
    status: 'loading',
    accessStatus: ACCESS_STATUS.LOADING
});

const ensureDbReady = async () => {
    if (db.isOpen()) return;
    await db.open();
};

const readLicenseRecord = async (resolvedDoctorId) => {
    let license = await db.licenses.get(DEVICE_LICENSE_ID);
    if (license) return license;

    if (!resolvedDoctorId) return null;
    license = await db.licenses.get(`license:${resolvedDoctorId}`);
    return license || null;
};

const evaluateLicenseRecord = async (license) => {
    if (!license || license.status !== 'active') {
        return buildUnlicensedStatus(LICENSE_STATE.MISSING);
    }

    const payload = parseLicensePayload(license.licensePayload);
    const licenseData = parseJsonValue(payload?.data);
    const dataStr = typeof payload?.data === 'string'
        ? payload.data
        : (payload?.data ? JSON.stringify(payload.data) : '');
    const signature = payload?.signature;

    if (!licenseData || !dataStr || !signature) {
        return buildUnlicensedStatus(LICENSE_STATE.INVALID_SIGNATURE);
    }

    try {
        const publicKey = await importPublicKey(PUBLIC_KEY);
        const isSigValid = await verifyLicense(publicKey, signature, dataStr);
        if (!isSigValid) {
            return buildUnlicensedStatus(LICENSE_STATE.INVALID_SIGNATURE);
        }

        const currentFingerprint = await getDeviceFingerprint();
        if (licenseData.fingerprint !== currentFingerprint) {
            return buildUnlicensedStatus(LICENSE_STATE.FINGERPRINT_MISMATCH);
        }

        const windowStatus = getWindowStatus(licenseData);
        if (windowStatus.licenseState === LICENSE_STATE.NOT_YET_ACTIVE) {
            return buildUnlicensedStatus(LICENSE_STATE.NOT_YET_ACTIVE, {
                activationDate: windowStatus.activationDate,
                expiryDate: windowStatus.expiryDate
            });
        }

        return buildFullStatus(windowStatus);
    } catch (error) {
        console.error('License revalidation failed:', error);
        return buildUnlicensedStatus(LICENSE_STATE.INVALID_SIGNATURE);
    }
};

const promoteToDeviceLicenseIfMissing = async (license) => {
    if (!license || license.status !== 'active') return;
    const existingDevice = await db.licenses.get(DEVICE_LICENSE_ID);
    if (existingDevice) return;

    const now = new Date().toISOString();
    await db.licenses.put({
        ...license,
        id: DEVICE_LICENSE_ID,
        doctorId: DEVICE_SCOPE_ID,
        activatedAt: license.activatedAt || now,
        updatedAt: now
    });
};

const findBestFallbackLicense = async (resolvedDoctorId) => {
    const allLicenses = await db.licenses.toArray();
    const perUserLicenses = allLicenses.filter((row) => row?.id !== DEVICE_LICENSE_ID);
    const prioritized = [];

    if (resolvedDoctorId) {
        const byDoctor = perUserLicenses.find((row) => row?.doctorId === resolvedDoctorId || row?.id === `license:${resolvedDoctorId}`);
        if (byDoctor) prioritized.push(byDoctor);
    }
    for (const row of perUserLicenses) {
        if (!row || prioritized.some((existing) => existing.id === row.id)) continue;
        prioritized.push(row);
    }

    let firstExpiredStatus = null;
    for (const candidate of prioritized) {
        const evaluated = await evaluateLicenseRecord(candidate);
        if (evaluated.accessStatus === ACCESS_STATUS.ACTIVE) {
            return { license: candidate, status: evaluated };
        }
        if (!firstExpiredStatus && evaluated.accessStatus === ACCESS_STATUS.EXPIRED) {
            firstExpiredStatus = { license: candidate, status: evaluated };
        }
    }

    return firstExpiredStatus;
};

export const LicenseService = {
    async init() {
        return;
    },

    async getCanonicalStatus(doctorId) {
        try {
            await ensureDbReady();
        } catch (error) {
            console.error('License DB is not ready:', error);
            return buildUnknownStatus({ message: 'LICENSE_DB_UNAVAILABLE' });
        }

        const resolvedDoctorId = doctorId || await getCurrentDoctorId();

        try {
            const deviceLicense = await db.licenses.get(DEVICE_LICENSE_ID);
            if (deviceLicense) {
                return await evaluateLicenseRecord(deviceLicense);
            }

            const scopedLicense = await readLicenseRecord(resolvedDoctorId);
            if (scopedLicense) {
                const scopedStatus = await evaluateLicenseRecord(scopedLicense);
                if (scopedStatus.accessStatus === ACCESS_STATUS.ACTIVE) {
                    await promoteToDeviceLicenseIfMissing(scopedLicense);
                    return scopedStatus;
                }
                if (scopedStatus.accessStatus === ACCESS_STATUS.EXPIRED) {
                    return scopedStatus;
                }
            }

            const fallback = await findBestFallbackLicense(resolvedDoctorId);
            if (fallback?.status?.accessStatus === ACCESS_STATUS.ACTIVE) {
                await promoteToDeviceLicenseIfMissing(fallback.license);
                return fallback.status;
            }
            if (fallback?.status?.accessStatus === ACCESS_STATUS.EXPIRED) {
                return fallback.status;
            }

            return buildUnlicensedStatus(LICENSE_STATE.MISSING);
        } catch (error) {
            console.error('License read failed:', error);
            return buildUnknownStatus({ message: 'LICENSE_READ_FAILED' });
        }
    },

    async getStatus(doctorId) {
        if (!db.isOpen()) {
            try {
                await db.open();
            } catch (error) {
                console.error('License DB open failed:', error);
                return buildUnknownStatus({ message: 'LICENSE_DB_OPEN_FAILED' });
            }
        }
        return this.getCanonicalStatus(doctorId);
    },

    async activate(licenseKey, { preserveExistingActive = false } = {}) {
        try {
            if (preserveExistingActive) {
                const currentStatus = await this.getCanonicalStatus();
                if (currentStatus.accessStatus !== ACCESS_STATUS.ACTIVE) {
                    return { success: false, message: 'LICENSE_MANAGEMENT_REQUIRES_ACTIVE_LICENSE' };
                }
            }

            const decoded = atob(licenseKey);
            const { data, signature } = JSON.parse(decoded);
            const licenseData = JSON.parse(data);
            const { fingerprint } = licenseData;
            const currentFingerprint = await getDeviceFingerprint();
            if (fingerprint !== currentFingerprint) {
                return { success: false, message: 'Invalid Device Fingerprint' };
            }

            const publicKey = await importPublicKey(PUBLIC_KEY);
            const isValid = await verifyLicense(publicKey, signature, data);
            if (!isValid) {
                return { success: false, message: 'Invalid License Signature' };
            }

            if (preserveExistingActive) {
                const candidateStatus = getWindowStatus(licenseData);
                if (candidateStatus.licenseState !== LICENSE_STATE.ACTIVE && candidateStatus.licenseState !== LICENSE_STATE.WARNING) {
                    return { success: false, message: 'REPLACEMENT_LICENSE_NOT_ACTIVE' };
                }
            }

            const now = new Date().toISOString();
            const doctorId = await getCurrentDoctorId();
            const records = [{
                id: `license:${DEVICE_SCOPE_ID}`,
                doctorId: DEVICE_SCOPE_ID,
                status: 'active',
                licensePayload: JSON.stringify({ data, signature }),
                activatedAt: now,
                updatedAt: now
            }];

            if (doctorId) {
                records.push({
                    id: `license:${doctorId}`,
                    doctorId,
                    status: 'active',
                    licensePayload: JSON.stringify({ data, signature }),
                    activatedAt: now,
                    updatedAt: now
                });
            }

            await db.transaction('rw', db.licenses, async () => {
                await db.licenses.bulkPut(records);
            });

            return { success: true, message: 'License activated' };
        } catch (e) {
            console.error(e);
            return { success: false, message: 'Invalid License Key Format' };
        }
    },

    async getFingerprint() {
        return await getDeviceFingerprint();
    },

    async isLicensed(doctorId) {
        const status = await this.getCanonicalStatus(doctorId);
        return status.licensed === true;
    }
};
