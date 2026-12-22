const STORAGE_KEY = 'doctorya_time_last_seen_ms';
const RECOVERY_STORAGE_KEY = 'doctorya_time_recovery_v1';
const TOLERANCE_MS = 2 * 60 * 60 * 1000;
const EXTREME_ROLLBACK_GAP_MS = 24 * 60 * 60 * 1000;
const RECOVERY_PROGRESS_MS = 5 * 60 * 1000;

const readLastSeen = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        const value = Number(raw);
        return Number.isFinite(value) ? value : null;
    } catch {
        return null;
    }
};

const writeLastSeen = (value) => {
    try {
        localStorage.setItem(STORAGE_KEY, String(value));
        return true;
    } catch {
        return false;
    }
};

const readRecoveryState = () => {
    try {
        const raw = localStorage.getItem(RECOVERY_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const baselineLastSeenMs = Number(parsed?.baselineLastSeenMs);
        const startedAtMs = Number(parsed?.startedAtMs);
        const lastObservedMs = Number(parsed?.lastObservedMs);
        if (!Number.isFinite(baselineLastSeenMs) || !Number.isFinite(startedAtMs) || !Number.isFinite(lastObservedMs)) {
            return null;
        }
        return { baselineLastSeenMs, startedAtMs, lastObservedMs };
    } catch {
        return null;
    }
};

const writeRecoveryState = (state) => {
    try {
        localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(state));
        return true;
    } catch {
        return false;
    }
};

const clearRecoveryState = () => {
    try {
        localStorage.removeItem(RECOVERY_STORAGE_KEY);
    } catch {
        return;
    }
};

export const checkAndUpdateTimeGuard = () => {
    const nowMs = Date.now();
    const lastSeenTimeMs = readLastSeen();
    if (lastSeenTimeMs === null) {
        clearRecoveryState();
        writeLastSeen(nowMs);
        return { ok: true, lastSeenTimeMs: nowMs, nowMs };
    }
    if (nowMs < lastSeenTimeMs - TOLERANCE_MS) {
        const rollbackGapMs = lastSeenTimeMs - nowMs;
        if (rollbackGapMs > EXTREME_ROLLBACK_GAP_MS) {
            const existingRecovery = readRecoveryState();
            const hasMatchingRecovery = existingRecovery && existingRecovery.baselineLastSeenMs === lastSeenTimeMs;
            if (!hasMatchingRecovery || nowMs < existingRecovery.lastObservedMs) {
                const nextRecovery = {
                    baselineLastSeenMs: lastSeenTimeMs,
                    startedAtMs: nowMs,
                    lastObservedMs: nowMs
                };
                writeRecoveryState(nextRecovery);
                return {
                    ok: false,
                    reason: 'rollback',
                    recoveryPending: true,
                    rollbackGapMs,
                    recoveryProgressMs: 0,
                    recoveryRequiredMs: RECOVERY_PROGRESS_MS,
                    lastSeenTimeMs,
                    nowMs,
                    toleranceMs: TOLERANCE_MS
                };
            }
            const recoveryProgressMs = Math.max(0, nowMs - existingRecovery.startedAtMs);
            if (recoveryProgressMs >= RECOVERY_PROGRESS_MS) {
                clearRecoveryState();
                writeLastSeen(nowMs);
                return { ok: true, recovered: true, lastSeenTimeMs: nowMs, nowMs };
            }
            const nextRecovery = {
                ...existingRecovery,
                lastObservedMs: Math.max(existingRecovery.lastObservedMs, nowMs)
            };
            writeRecoveryState(nextRecovery);
            return {
                ok: false,
                reason: 'rollback',
                recoveryPending: true,
                rollbackGapMs,
                recoveryProgressMs,
                recoveryRequiredMs: RECOVERY_PROGRESS_MS,
                lastSeenTimeMs,
                nowMs,
                toleranceMs: TOLERANCE_MS
            };
        }
        clearRecoveryState();
        return { ok: false, reason: 'rollback', lastSeenTimeMs, nowMs, toleranceMs: TOLERANCE_MS };
    }
    clearRecoveryState();
    const nextLastSeen = Math.max(lastSeenTimeMs, nowMs);
    writeLastSeen(nextLastSeen);
    return { ok: true, lastSeenTimeMs: nextLastSeen, nowMs };
};

export const getTimeGuardToleranceMs = () => TOLERANCE_MS;
