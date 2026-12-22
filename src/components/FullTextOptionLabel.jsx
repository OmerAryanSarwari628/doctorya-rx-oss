import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const VIEWPORT_GAP = 8;
const TOOLTIP_GAP = 6;

const FullTextOptionLabel = ({ text, visible }) => {
    const anchorRef = useRef(null);
    const [position, setPosition] = useState(null);

    useLayoutEffect(() => {
        if (!visible || !text || !anchorRef.current) {
            setPosition(null);
            return undefined;
        }
        const updatePosition = () => {
            const rect = anchorRef.current?.getBoundingClientRect();
            if (!rect) return;
            const maxWidth = Math.min(360, Math.max(80, window.innerWidth - VIEWPORT_GAP * 2));
            const left = Math.min(Math.max(VIEWPORT_GAP, rect.left), Math.max(VIEWPORT_GAP, window.innerWidth - maxWidth - VIEWPORT_GAP));
            const placeAbove = rect.top > 72;
            setPosition({ left, maxWidth, top: placeAbove ? rect.top - TOOLTIP_GAP : rect.bottom + TOOLTIP_GAP, transform: placeAbove ? 'translateY(-100%)' : 'none' });
        };
        updatePosition();
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);
        return () => {
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
        };
    }, [text, visible]);

    return <>
        <span ref={anchorRef} className="block min-w-0 flex-1 truncate">{text}</span>
        {visible && position && typeof document !== 'undefined' && createPortal(
            <div role="tooltip" aria-hidden="true" className="pointer-events-none fixed z-[10000] whitespace-normal break-words rounded border border-slate-300/70 bg-white/95 px-2 py-1 text-sm font-normal leading-normal text-slate-900 shadow-sm backdrop-blur-[1px] dark:border-white/15 dark:bg-slate-800/90 dark:text-slate-100" style={position} dir="auto">{text}</div>,
            document.body
        )}
    </>;
};

export default FullTextOptionLabel;
