export const getDeviceFingerprint = async () => {
    // Stability Improvement:
    // We strictly use low-volatility signals to prevent fingerprint changes on:
    // - Monitor/Resolution changes (removed screen.*)
    // - Minor browser updates (removed userAgent, using platform/vendor instead)
    // - Timezone/Language changes (removed)
    // This ensures licenses remain valid across normal environmental shifts.
    
    const getStableValue = (val, fallback = 'unknown') => {
        return val ? String(val).trim().toLowerCase() : fallback;
    };

    const components = [
        // 1. Platform (e.g., "win32", "macintel") - Stable across updates
        getStableValue(navigator.platform),
        
        // 2. CPU Cores - Hardware characteristic, very stable
        getStableValue(navigator.hardwareConcurrency, '0'),
        
        // 3. Device Memory - Hardware characteristic, very stable (approximate GB)
        getStableValue(navigator.deviceMemory, '0'),
        
        // 4. Vendor (e.g., "google inc.") - Stable across minor browser versions
        getStableValue(navigator.vendor)
    ];

    const data = components.join('|');
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    
    // Use SHA-256 for a collision-resistant, fixed-length ID
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    return hashHex;
};
