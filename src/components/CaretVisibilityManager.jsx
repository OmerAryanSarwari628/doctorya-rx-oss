import { useEffect } from 'react';

const supportsTextSelection = (element) => element instanceof HTMLInputElement && ['text', 'search', 'tel', 'url', 'password'].includes(element.type);

const CaretVisibilityManager = () => {
    useEffect(() => {
        const pendingFrames = new WeakMap();
        const composingInputs = new WeakSet();
        const revealSelection = (input) => {
            if (!supportsTextSelection(input) || composingInputs.has(input) || document.activeElement !== input) return;
            const start = input.selectionStart;
            const end = input.selectionEnd;
            const direction = input.selectionDirection;
            if (start === null || end === null) return;
            const pending = pendingFrames.get(input);
            if (pending) cancelAnimationFrame(pending);
            pendingFrames.set(input, requestAnimationFrame(() => {
                pendingFrames.delete(input);
                if (document.activeElement !== input || composingInputs.has(input)) return;
                if (input.selectionStart !== start || input.selectionEnd !== end) return;

                // Chromium does not reliably restore an RTL input's internal viewport
                // when direction is recalculated during each value update. Custom RTL
                // inputs use a stable explicit direction, so retain native caret-follow.
                if (window.getComputedStyle(input).direction === 'rtl') return;

                // Some browsers treat restoring an unchanged selection as a no-op and
                // leave a controlled input's horizontal viewport stale. Briefly use a
                // different native selection before restoring the exact one so the
                // browser reveals the active caret/selection itself. Both calls happen
                // in the same animation frame, so the user-visible selection never moves.
                if (input.scrollWidth > input.clientWidth) {
                    const alternate = start === 0 ? input.value.length : 0;
                    input.setSelectionRange(alternate, alternate, 'none');
                }
                input.setSelectionRange(start, end, direction || 'none');
            }));
        };
        const handleInteraction = (event) => revealSelection(event.target);
        const handleCompositionStart = (event) => { if (supportsTextSelection(event.target)) composingInputs.add(event.target); };
        const handleCompositionEnd = (event) => { if (supportsTextSelection(event.target)) { composingInputs.delete(event.target); revealSelection(event.target); } };
        document.addEventListener('input', handleInteraction, true);
        document.addEventListener('keyup', handleInteraction, true);
        document.addEventListener('click', handleInteraction, true);
        document.addEventListener('pointerup', handleInteraction, true);
        document.addEventListener('compositionstart', handleCompositionStart, true);
        document.addEventListener('compositionend', handleCompositionEnd, true);
        return () => {
            document.removeEventListener('input', handleInteraction, true);
            document.removeEventListener('keyup', handleInteraction, true);
            document.removeEventListener('click', handleInteraction, true);
            document.removeEventListener('pointerup', handleInteraction, true);
            document.removeEventListener('compositionstart', handleCompositionStart, true);
            document.removeEventListener('compositionend', handleCompositionEnd, true);
        };
    }, []);
    return null;
};

export default CaretVisibilityManager;
