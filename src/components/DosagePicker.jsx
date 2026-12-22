import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const PATTERN = /^(\d{1,2})-(\d{1,2})-(\d{1,2})$/;
const MIN = 0;
const MAX = 30;

const parseValue = (value) => {
    if (!value || typeof value !== 'string') return [1, 0, 1];
    const m = value.trim().match(PATTERN);
    if (!m) return [1, 0, 1];
    const a = Math.min(MAX, Math.max(MIN, parseInt(m[1], 10)));
    const b = Math.min(MAX, Math.max(MIN, parseInt(m[2], 10)));
    const c = Math.min(MAX, Math.max(MIN, parseInt(m[3], 10)));
    return [a, b, c];
};

const formatValue = (arr) => `${arr[0]}-${arr[1]}-${arr[2]}`;

const DosagePicker = React.forwardRef(({ value, onChange, onEnter, onPrev, onNext, className = '' }, ref) => {
    const { t } = useTranslation();
    const [activeIndex, setActiveIndex] = useState(0);
    const [isFocused, setIsFocused] = useState(false);
    const [isTouchTablet, setIsTouchTablet] = useState(false);
    const raw = parseValue(value);
    const digits = [raw[0] ?? 0, raw[1] ?? 0, raw[2] ?? 0];
    const inputRefs = useRef([]);
    const wrapperRef = useRef(null);
    const pressTimerRef = useRef(null);
    const longPressRef = useRef(false);
    const [draftValues, setDraftValues] = useState(() => digits.map((digit) => String(digit)));

    const setRef = useCallback(
        (el) => {
            wrapperRef.current = el;
            if (ref) {
                if (typeof ref === 'function') ref(el);
                else ref.current = el;
            }
        },
        [ref]
    );

    const commit = useCallback(
        (nextDigits) => {
            onChange(formatValue(nextDigits));
        },
        [onChange]
    );

    const handleWrapperFocus = () => {
        setIsFocused(true);
        inputRefs.current[activeIndex]?.focus();
    };

    const handleBlur = (e) => {
        if (!wrapperRef.current?.contains(e.relatedTarget)) {
            setIsFocused(false);
        }
    };

    // When activeIndex changes (e.g. from Enter or Arrow L/R), focus that input
    useEffect(() => {
        if (isFocused) {
            inputRefs.current[activeIndex]?.focus();
        }
    }, [activeIndex, isFocused]);

    useEffect(() => {
        setDraftValues(digits.map((digit) => String(digit)));
    }, [digits[0], digits[1], digits[2]]);

    useEffect(() => {
        const computeTouchTablet = () => {
            if (typeof window === 'undefined' || typeof navigator === 'undefined') {
                setIsTouchTablet(false);
                return;
            }
            if (typeof window.matchMedia !== 'function' || typeof navigator.maxTouchPoints !== 'number') {
                setIsTouchTablet(false);
                return;
            }
            const isCoarse = window.matchMedia('(pointer: coarse)').matches;
            const noHover = window.matchMedia('(hover: none)').matches;
            const touchPoints = navigator.maxTouchPoints >= 2;
            setIsTouchTablet(isCoarse && noHover && touchPoints);
        };
        computeTouchTablet();
        window.addEventListener('resize', computeTouchTablet);
        window.addEventListener('orientationchange', computeTouchTablet);
        return () => {
            window.removeEventListener('resize', computeTouchTablet);
            window.removeEventListener('orientationchange', computeTouchTablet);
        };
    }, []);

    const handleKeyDown = (e) => {
        const key = e.key;
        if (key === 'Tab') return; // do not trap Tab

        if (key === 'Enter') {
            e.preventDefault();
            if (activeIndex === 0) {
                setActiveIndex(1);
            } else if (activeIndex === 1) {
                setActiveIndex(2);
            } else {
                onEnter?.();
            }
            return;
        }
        if (key === 'ArrowLeft') {
            e.preventDefault();
            const newIndex = activeIndex - 1;
            if (newIndex >= 0 && newIndex <= 2) {
                setActiveIndex(newIndex);
            } else {
                onPrev?.();
            }
            return;
        }
        if (key === 'ArrowRight') {
            e.preventDefault();
            const newIndex = activeIndex + 1;
            if (newIndex >= 0 && newIndex <= 2) {
                setActiveIndex(newIndex);
            } else {
                onNext?.();
            }
            return;
        }
        if (key === 'ArrowUp') {
            e.preventDefault();
            const next = [...digits];
            next[activeIndex] = Math.min(MAX, next[activeIndex] + 1);
            commit(next);
            return;
        }
        if (key === 'ArrowDown') {
            e.preventDefault();
            const next = [...digits];
            next[activeIndex] = Math.max(MIN, next[activeIndex] - 1);
            commit(next);
            return;
        }
    };

    const handleInputChange = (index, nextValue) => {
        if (nextValue === '') {
            setDraftValues((prev) => {
                const next = [...prev];
                next[index] = '';
                return next;
            });
            return;
        }
        if (!/^\d{1,2}$/.test(nextValue)) return;
        const parsed = Number.parseInt(nextValue, 10);
        if (!Number.isFinite(parsed)) return;
        const clamped = Math.max(MIN, Math.min(MAX, parsed));
        const nextDigits = [...digits];
        nextDigits[index] = clamped;
        commit(nextDigits);
        setDraftValues((prev) => {
            const next = [...prev];
            next[index] = String(clamped);
            return next;
        });
    };

    const handleInputBlur = (e, index) => {
        if (e.target.value === '') {
            setDraftValues((prev) => {
                const next = [...prev];
                next[index] = String(digits[index] ?? MIN);
                return next;
            });
        }
        handleBlur(e);
    };

    const adjustDigit = (index, delta) => {
        const next = [...digits];
        next[index] = Math.max(MIN, Math.min(MAX, next[index] + delta));
        commit(next);
        setActiveIndex(index);
    };

    const clearPressTimer = () => {
        if (pressTimerRef.current) {
            clearTimeout(pressTimerRef.current);
            pressTimerRef.current = null;
        }
    };

    const onTouchPointerDown = (e, index) => {
        if (!isTouchTablet) return;
        e.preventDefault();
        setActiveIndex(index);
        longPressRef.current = false;
        clearPressTimer();
        pressTimerRef.current = setTimeout(() => {
            adjustDigit(index, -1);
            longPressRef.current = true;
            pressTimerRef.current = null;
        }, 550);
    };

    const onTouchPointerUp = (e, index) => {
        if (!isTouchTablet) return;
        e.preventDefault();
        clearPressTimer();
        if (!longPressRef.current) {
            adjustDigit(index, 1);
        }
        longPressRef.current = false;
    };

    const onTouchPointerCancel = () => {
        clearPressTimer();
        longPressRef.current = false;
    };

    useEffect(() => {
        return () => {
            clearPressTimer();
        };
    }, []);

    const labels = [t('common.morningDose'), t('common.noonDose'), t('common.nightDose')];

    return (
        <div
            ref={setRef}
            tabIndex={0}
            role="group"
            aria-label="Dosage morning noon night"
            className={`flex items-center justify-center gap-1 border border-gray-300 dark:border-white/10 rounded-lg h-[36px] md:h-[48px] lg:h-[36px] bg-white dark:bg-gray-800 outline-none transition-all w-full min-w-0 overflow-hidden ${className}`}
            onFocus={handleWrapperFocus}
        >
            {[0, 1, 2].map((index) => (
                <div key={index} className="flex-1 min-w-0 h-[32px] md:h-[44px] lg:h-[32px] flex items-center gap-0.5">
                    <input
                        ref={(el) => { inputRefs.current[index] = el; }}
                        type="text"
                        inputMode="numeric"
                        tabIndex={0}
                        aria-label={labels[index]}
                        aria-valuenow={digits[index]}
                        aria-valuemin={MIN}
                        aria-valuemax={MAX}
                        value={draftValues[index]}
                        className={`flex-1 min-w-0 h-full text-center border rounded text-xs font-semibold bg-transparent outline-none transition-colors ${
                            activeIndex === index && isFocused
                                ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:border-blue-400 dark:text-blue-200 ring-2 ring-blue-400'
                                : 'border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 text-gray-800 dark:text-gray-200'
                        } ${isTouchTablet ? 'select-none' : ''}`}
                        style={isTouchTablet ? { userSelect: 'none', WebkitUserSelect: 'none' } : undefined}
                        onClick={!isTouchTablet ? () => setActiveIndex(index) : undefined}
                        onFocus={() => setIsFocused(true)}
                        onBlur={(e) => handleInputBlur(e, index)}
                        onKeyDown={handleKeyDown}
                        onChange={(e) => handleInputChange(index, e.target.value)}
                        onPointerDown={isTouchTablet ? (e) => onTouchPointerDown(e, index) : undefined}
                        onPointerUp={isTouchTablet ? (e) => onTouchPointerUp(e, index) : undefined}
                        onPointerCancel={isTouchTablet ? onTouchPointerCancel : undefined}
                        onPointerLeave={isTouchTablet ? onTouchPointerCancel : undefined}
                    />
                </div>
            ))}
        </div>
    );
});

DosagePicker.displayName = 'DosagePicker';

export default DosagePicker;
export { PATTERN as DOSAGE_PICKER_PATTERN };
