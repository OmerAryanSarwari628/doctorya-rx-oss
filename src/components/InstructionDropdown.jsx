import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import { usageStore } from '../utils/usageStore';
import FullTextOptionLabel from './FullTextOptionLabel';

const TYPED_BUFFER_MS = 600;

/**
 * Lightweight dropdown for timing/instruction: single-line trigger, panel with ~3-4 visible rows + scroll.
 * options: [{ value, label }], value: string, onChange(val). When option value is 'Other', parent handles custom input.
 */
const InstructionDropdown = ({
    options,
    value,
    onChange,
    otherLabel = 'Other...',
    className,
    triggerRef,
    onKeyDown,
    accountId,
    category,
    canDeleteOption,
    onDeleteOption
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [tooltipIndex, setTooltipIndex] = useState(-1);
    const wrapperRef = useRef(null);
    const triggerButtonRef = useRef(null);
    const panelRef = useRef(null);
    const optionRefs = useRef([]);
    const typedRef = useRef('');
    const typedTimerRef = useRef(null);
    const wasOpenRef = useRef(false);

    // Cycling state
    const lastKeyRef = useRef('');
    const lastTimeRef = useRef(0);
    const cycleIndexRef = useRef(0);

    // Sort options based on usage
    const sortedOptions = useMemo(() => {
        if (!accountId || !category) return options;
        
        return usageStore.rankList(
            accountId,
            category,
            options,
            (opt) => opt.value
        );
    }, [options, accountId, category, isOpen]); // Re-rank on open to reflect latest usage

    const valueIndex = sortedOptions.findIndex((o) => o.value === value);
    const effectiveHighlight = highlightedIndex >= 0 ? highlightedIndex : (valueIndex >= 0 ? valueIndex : 0);
    const displayLabel = options.find((o) => o.value === value)?.label ?? (value === 'Other' ? otherLabel : value);

    const getOptionText = (opt) => (typeof opt === 'string' ? opt : (opt?.label ?? opt?.value ?? ''));

    useEffect(() => {
        return () => {
            if (typedTimerRef.current) clearTimeout(typedTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (!isOpen) return;
        const handle = (e) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
                setIsOpen(false);
                setTooltipIndex(-1);
            }
        };
        document.addEventListener('mousedown', handle);
        return () => document.removeEventListener('mousedown', handle);
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && !wasOpenRef.current) {
            const idx = sortedOptions.findIndex((o) => o.value === value);
            setHighlightedIndex(idx >= 0 ? idx : 0);
        }
        wasOpenRef.current = isOpen;
    }, [isOpen, value, sortedOptions]);

    // Keep highlighted option visible when navigating with arrows (no smooth — instant for fast key repeat)
    useEffect(() => {
        if (!isOpen) return;
        const idx = effectiveHighlight;
        if (idx < 0) return;
        const el = optionRefs.current[idx];
        if (el) el.scrollIntoView({ block: 'nearest' });
    }, [isOpen, effectiveHighlight]);

    const focusCurrentInput = () => {
        const el = triggerRef?.current || triggerButtonRef.current;
        if (!el || typeof el.focus !== 'function') return;
        el.focus();
        if (typeof el.setSelectionRange === 'function') {
            const len = el.value?.length ?? 0;
            el.setSelectionRange(len, len);
        }
    };

    const restoreFocusAfterOther = () => {
        requestAnimationFrame(() => {
            focusCurrentInput();
            setTimeout(() => {
                focusCurrentInput();
            }, 0);
        });
    };

    const selectOption = (opt) => {
        const isOther = opt?.value === 'Other';
        onChange(opt.value);
        // Track usage
        if (accountId && category && opt.value) {
            usageStore.bump(accountId, category, opt.value);
        }
        setIsOpen(false);
        setTooltipIndex(-1);
        if (isOther) {
            restoreFocusAfterOther();
        }
    };

    const handleTypeToSelect = (key) => {
        if (!/^[a-zA-Z]$/.test(key)) return false;

        const now = Date.now();
        const lowerKey = key.toLowerCase();
        const isSameKey = lowerKey === lastKeyRef.current;
        const isRecent = now - lastTimeRef.current <= 1000;

        const isCycling = isSameKey && isRecent && typedRef.current.length <= 1;

        if (isCycling) {
            const matches = sortedOptions.filter((opt) =>
                (getOptionText(opt) || '').toLowerCase().startsWith(lowerKey)
            );

            if (matches.length > 0) {
                cycleIndexRef.current = (cycleIndexRef.current + 1) % matches.length;
                const nextMatch = matches[cycleIndexRef.current];
                
                const matchIndex = sortedOptions.indexOf(nextMatch);
                if (matchIndex >= 0) {
                    setHighlightedIndex(matchIndex);
                    if (!isOpen) selectOption(nextMatch);
                }

                typedRef.current = lowerKey;
                if (typedTimerRef.current) clearTimeout(typedTimerRef.current);
                typedTimerRef.current = setTimeout(() => { 
                    typedRef.current = ''; 
                    typedTimerRef.current = null; 
                    lastKeyRef.current = '';
                    cycleIndexRef.current = 0;
                }, TYPED_BUFFER_MS);
                
                lastTimeRef.current = now;
                return true;
            }
        }

        // Normal typing
        typedRef.current = (typedRef.current + lowerKey).toLowerCase();
        if (typedTimerRef.current) clearTimeout(typedTimerRef.current);
        typedTimerRef.current = setTimeout(() => { 
            typedRef.current = ''; 
            typedTimerRef.current = null; 
            lastKeyRef.current = '';
            cycleIndexRef.current = 0;
        }, TYPED_BUFFER_MS);

        const idx = sortedOptions.findIndex((opt) =>
            (getOptionText(opt) || '').toLowerCase().startsWith(typedRef.current)
        );
        if (idx >= 0) {
            setHighlightedIndex(idx);
            if (!isOpen) {
                selectOption(sortedOptions[idx]);
            }

            if (typedRef.current.length === 1) {
                const matches = sortedOptions.filter(opt => 
                    (getOptionText(opt) || '').toLowerCase().startsWith(lowerKey)
                );
                const matchInSubset = matches.indexOf(sortedOptions[idx]);
                cycleIndexRef.current = matchInSubset >= 0 ? matchInSubset : 0;
            } else {
                cycleIndexRef.current = 0;
            }

            lastKeyRef.current = lowerKey;
            lastTimeRef.current = now;
            return true;
        }

        lastKeyRef.current = lowerKey;
        lastTimeRef.current = now;
        return false;
    };

    const handleTriggerKeyDown = (e) => {
        const key = e.key;
        if (handleTypeToSelect(key)) {
            e.preventDefault();
            return;
        }

        if (key === 'Tab' || key === 'Escape') {
            if (isOpen) {
                setIsOpen(false);
                if (key === 'Escape') e.preventDefault();
            }
            if (onKeyDown) onKeyDown(e);
            return;
        }
        if (isOpen) {
            if (key === 'ArrowDown') {
                e.preventDefault();
                setHighlightedIndex((prev) => { const next = prev < sortedOptions.length - 1 ? prev + 1 : prev; setTooltipIndex(next); return next; });
                return;
            }
            if (key === 'ArrowUp') {
                e.preventDefault();
                setHighlightedIndex((prev) => { const next = prev > 0 ? prev - 1 : 0; setTooltipIndex(next); return next; });
                return;
            }
            if (key === 'Enter') {
                e.preventDefault();
                const opt = sortedOptions[effectiveHighlight];
                if (opt) selectOption(opt);
                return;
            }
        } else {
            if (key === 'Enter') {
                e.preventDefault();
                if (onKeyDown) onKeyDown(e);
                return;
            }
            if (key === ' ') {
                e.preventDefault();
                setIsOpen(true);
                return;
            }
            if (key === 'ArrowDown' || key === 'ArrowUp') {
                e.preventDefault();
                setIsOpen(true);
                setTooltipIndex(valueIndex >= 0 ? valueIndex : 0);
                return;
            }
        }
        if (onKeyDown) onKeyDown(e);
    };

    return (
        <div ref={wrapperRef} className="relative z-[50] w-full min-w-0">
            <button
                ref={(el) => {
                    triggerButtonRef.current = el;
                    if (typeof triggerRef === 'function') {
                        triggerRef(el);
                    } else if (triggerRef) {
                        triggerRef.current = el;
                    }
                }}
                type="button"
                tabIndex={0}
                role="combobox"
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                className={`${className} relative flex items-center justify-between text-left w-full min-w-0 overflow-hidden`}
                onClick={() => setIsOpen((o) => !o)}
                onKeyDown={handleTriggerKeyDown}
            >
                <span className="block min-w-0 truncate flex-1">{displayLabel}</span>
                <ChevronDown size={14} className="shrink-0 opacity-70 ml-1" />
            </button>
            {isOpen && (
                <div
                    ref={panelRef}
                    className="absolute left-0 top-full z-[9999] mt-1 w-full max-h-[140px] overflow-y-auto rounded-lg border border-gray-300 bg-white py-1 shadow-lg dark:border-gray-600 dark:bg-gray-800"
                    role="listbox"
                >
                    {sortedOptions.map((opt, idx) => (
                        <div
                            key={opt.value}
                            ref={(el) => { optionRefs.current[idx] = el; }}
                            role="option"
                            aria-selected={idx === effectiveHighlight}
                            onMouseDown={(e) => {
                                if (opt.value === 'Other') {
                                    e.preventDefault();
                                }
                                selectOption(opt);
                            }}
                            onMouseEnter={() => { setHighlightedIndex(idx); setTooltipIndex(idx); }}
                            onMouseLeave={() => setTooltipIndex((current) => current === idx ? -1 : current)}
                            className={`cursor-pointer px-3 py-2 text-sm flex items-center justify-between gap-2 ${
                                idx === effectiveHighlight
                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200'
                                    : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700'
                            }`}
                        >
                            <FullTextOptionLabel text={opt.value === 'Other' ? otherLabel : opt.label} visible={tooltipIndex === idx} />
                            {canDeleteOption?.(opt) && (
                                <button
                                    type="button"
                                    onMouseDown={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                    }}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        onDeleteOption?.(opt);
                                    }}
                                    className="shrink-0 text-red-500 hover:text-red-700 font-bold leading-none px-1"
                                    aria-label={`Delete ${opt?.label ?? opt?.value ?? ''}`}
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default InstructionDropdown;
