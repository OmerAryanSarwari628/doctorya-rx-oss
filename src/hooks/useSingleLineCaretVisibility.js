import { useLayoutEffect } from 'react';

const useSingleLineCaretVisibility = (inputRef, value) => {
    useLayoutEffect(() => {
        const input = inputRef.current;
        if (
            !input
            || document.activeElement !== input
            || window.getComputedStyle(input).direction !== 'rtl'
            || input.selectionStart !== input.selectionEnd
            || input.selectionEnd !== String(value || '').length
            || input.scrollWidth <= input.clientWidth
        ) return;

        input.scrollLeft = -input.scrollWidth;
        if (input.scrollLeft === 0) input.scrollLeft = input.scrollWidth;
    }, [inputRef, value]);
};

export default useSingleLineCaretVisibility;
