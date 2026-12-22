import { db } from '../db/dexie';

const DEBOUNCE_MS = 800;
const debounceTimers = new Map();

function cancelPendingSave(doctorId) {
    const pending = debounceTimers.get(doctorId);
    clearTimeout(pending?.timerId);
    debounceTimers.delete(doctorId);
    return pending?.data;
}

// A printed visit can be reopened and parked repeatedly. Its prescription ID
// identifies the same waiting entry across those operations and page reloads.
function printedWaitingKey(doctorId, draft) {
    const id = draft?.editor?.session?.id;
    return id ? `waiting:${doctorId}:rx-${id}` : null;
}

async function putWaitingDraft(doctorId, data) {
    const key = printedWaitingKey(doctorId, data) || `waiting:${doctorId}:${crypto.randomUUID()}`;
    const updatedAt = new Date().toISOString();
    await db.drafts.put({ key, doctorId, data, version: 1, updatedAt });
}

export const DraftService = {
    async keepPrintedWaiting(doctorId, draft) {
        if (!doctorId || draft?.userId !== doctorId || !printedWaitingKey(doctorId, draft)) {
            throw new Error('Invalid printed draft');
        }
        await db.transaction('rw', db.doctors, db.drafts, async () => {
            if (!await db.doctors.get(doctorId)) throw new Error('Draft account unavailable');
            await putWaitingDraft(doctorId, draft);
        });
    },

    async listWaiting(doctorId) {
        if (!doctorId) return [];
        const rows = await db.drafts.where('doctorId').equals(doctorId).toArray();
        return rows.filter(row => row.key.startsWith('waiting:' + doctorId + ':'))
            .sort((a, b) => String(a.updatedAt || '').localeCompare(String(b.updatedAt || '')));
    },

    async switchDraft(doctorId, outgoing, waitingKey = null) {
        if (!doctorId || (!outgoing && !waitingKey)) throw new Error('Invalid draft switch');
        const incomingDraft = await db.transaction('rw', db.doctors, db.drafts, async () => {
            if (!await db.doctors.get(doctorId)) throw new Error('Draft account unavailable');
            const currentKey = 'current:' + doctorId;
            const incoming = waitingKey ? await db.drafts.get(waitingKey) : null;
            if (waitingKey && (incoming?.doctorId !== doctorId || !waitingKey.startsWith('waiting:' + doctorId + ':'))) {
                throw new Error('Waiting draft unavailable');
            }
            const updatedAt = new Date().toISOString();
            if (outgoing) {
                await putWaitingDraft(doctorId, outgoing);
            }
            if (incoming) {
                await db.drafts.put({ ...incoming, key: currentKey, updatedAt });
                await db.drafts.delete(waitingKey);
            } else {
                await db.drafts.delete(currentKey);
            }
            return incoming?.data ?? null;
        });
        // A failed switch leaves the current form active, including its queued save.
        cancelPendingSave(doctorId);
        return incomingDraft;
    },

    /**
     * Save draft with debounce per doctorId
     * @param {string} doctorId 
     * @param {object} draftData 
     */
    async saveDraft(doctorId, draftData) {
        if (!doctorId) return;

        // Clear existing timer for this doctor
        cancelPendingSave(doctorId);

        // Set new debounce timer
        const timerId = setTimeout(async () => {
            try {
                const key = `current:${doctorId}`;
                const record = {
                    key,
                    doctorId,
                    data: draftData,
                    version: 1,
                    updatedAt: new Date().toISOString()
                };

                await db.transaction('rw', db.doctors, db.drafts, async () => {
                    // Check account ownership in the same transaction as the write,
                    // including when the account was deleted in another tab.
                    if (!await db.doctors.get(doctorId)) return;
                    if (debounceTimers.get(doctorId)?.timerId !== timerId) return;
                    await db.drafts.put(record);
                    const waitingKey = printedWaitingKey(doctorId, draftData);
                    if (waitingKey) await db.drafts.update(waitingKey, { data: draftData });
                });
            } catch {
                console.error('DraftService: Failed to save draft');
            } finally {
                if (debounceTimers.get(doctorId)?.timerId === timerId) debounceTimers.delete(doctorId);
            }
        }, DEBOUNCE_MS);

        debounceTimers.set(doctorId, { timerId, data: draftData });
    },

    /**
     * Load draft for a specific doctor
     * @param {string} doctorId 
     * @returns {Promise<object|null>}
     */
    async loadDraft(doctorId) {
        if (!doctorId) return null;

        try {
            const key = `current:${doctorId}`;
            const record = await db.drafts.get(key);
            
            if (record?.doctorId !== doctorId) return null;
            
            // Return record.data as requested
            return record.data;
        } catch {
            console.error('DraftService: Failed to load draft');
            return null;
        }
    },

    /**
     * Clear draft for a specific doctor
     * @param {string} doctorId 
     */
    async clearDraft(doctorId) {
        if (!doctorId) return;

        try {
            const pending = cancelPendingSave(doctorId);
            await db.transaction('rw', db.drafts, async () => {
                // A new/printed form can clear the current draft before autosave fires.
                const waitingKey = printedWaitingKey(doctorId, pending);
                if (waitingKey) await db.drafts.update(waitingKey, { data: pending });
                await db.drafts.delete(`current:${doctorId}`);
            });
        } catch (error) {
            console.error('DraftService: Failed to clear draft', error);
        }
    }
};
