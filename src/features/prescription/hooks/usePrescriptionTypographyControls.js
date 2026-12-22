import { useEffect } from 'react';
import {
    FOOTER_TYPOGRAPHY_CLASS_MAP,
    FOOTER_TYPOGRAPHY_PX_MAP,
    HEADER_TYPOGRAPHY_PX_MAP,
    TYPOGRAPHY_CONTROL_HEIGHT,
    TYPOGRAPHY_CONTROL_WIDTH,
    TYPOGRAPHY_TOUCH_DOUBLE_TAP_MS
} from '../constants';
import { clampHeaderTypographyScale } from '../utils/formUtils';

const usePrescriptionTypographyControls = ({
    printTemplateMode,
    user,
    typographyTargetScales,
    setTypographyTargetScales,
    typographyTargetStyles,
    setTypographyTargetStyles,
    activeTypographyTarget,
    setActiveTypographyTarget,
    setTypographyControlPosition,
    typographyTouchTrackerRef
}) => {
    const getTypographyTargetScale = (target) => clampHeaderTypographyScale(typographyTargetScales?.[target] || 0);
    const getFooterTypographyClass = (target, type = 'contact') => {
        const scale = getTypographyTargetScale(target);
        const typeKey = type === 'message' ? 'message' : type === 'timestamp' ? 'timestamp' : 'contact';
        return FOOTER_TYPOGRAPHY_CLASS_MAP[typeKey]?.[String(scale)] || FOOTER_TYPOGRAPHY_CLASS_MAP[typeKey]?.['0'] || 'text-[11px]';
    };
    const getGlobalActiveClass = (target) => activeTypographyTarget === target ? 'ring-2 ring-blue-400/40 rounded-sm' : '';
    const getGlobalTargetBaseClass = () => 'cursor-pointer select-none inline-block';
    const getTypographyControlPositionForElement = (element) => {
        if (!(element instanceof HTMLElement)) return null;
        const rect = element.getBoundingClientRect();
        const left = Math.max(12, Math.min(window.innerWidth - TYPOGRAPHY_CONTROL_WIDTH - 12, rect.left + (rect.width / 2) - (TYPOGRAPHY_CONTROL_WIDTH / 2)));
        const top = rect.top > TYPOGRAPHY_CONTROL_HEIGHT + 16
            ? rect.top - TYPOGRAPHY_CONTROL_HEIGHT - 8
            : Math.min(window.innerHeight - TYPOGRAPHY_CONTROL_HEIGHT - 12, rect.bottom + 8);
        return {
            top: Math.round(top),
            left: Math.round(left)
        };
    };
    const activateTypographyTarget = (target, element = null) => {
        setActiveTypographyTarget(target);
        if (element instanceof HTMLElement) {
            setTypographyControlPosition(getTypographyControlPositionForElement(element));
        }
    };
    const handleActivateTypographyTarget = (target) => (event) => {
        event.preventDefault();
        event.stopPropagation();
        activateTypographyTarget(target, event.currentTarget);
    };
    const handleActivateTypographyTargetTouch = (target) => (event) => {
        const now = Date.now();
        const lastTap = typographyTouchTrackerRef.current[target] || 0;
        typographyTouchTrackerRef.current[target] = now;
        if ((now - lastTap) > TYPOGRAPHY_TOUCH_DOUBLE_TAP_MS) return;
        event.preventDefault();
        event.stopPropagation();
        activateTypographyTarget(target, event.currentTarget);
    };
    const adjustTypographyTargetScale = (target, delta) => {
        if (!target) return;
        setTypographyTargetScales((prev) => ({
            ...prev,
            [target]: clampHeaderTypographyScale((prev?.[target] || 0) + delta)
        }));
    };
    const resetTypographyTargetScale = (target) => {
        if (!target) return;
        setTypographyTargetScales((prev) => ({
            ...prev,
            [target]: 0
        }));
    };
    const setTypographyTargetColor = (target, color) => {
        if (!target) return;
        setTypographyTargetStyles((prev) => ({
            ...prev,
            [target]: { ...prev?.[target], color }
        }));
    };
    const toggleTypographyTargetBold = (target) => {
        if (!target) return;
        setTypographyTargetStyles((prev) => ({
            ...prev,
            [target]: { ...prev?.[target], bold: !prev?.[target]?.bold }
        }));
    };
    const resetTypographyTargetFormatting = (target) => {
        if (!target) return;
        resetTypographyTargetScale(target);
        setTypographyTargetStyles((prev) => {
            const next = { ...prev };
            delete next[target];
            return next;
        });
    };
    const getTypographyTargetDisplayPx = (target) => {
        if (!target) return null;
        const scaleKey = String(getTypographyTargetScale(target));
        if (target === 'footerAddress' || target === 'footerPhone' || target === 'footerWhatsapp') {
            return FOOTER_TYPOGRAPHY_PX_MAP.contact[scaleKey] || FOOTER_TYPOGRAPHY_PX_MAP.contact['0'];
        }
        if (target === 'footerMessage') {
            return FOOTER_TYPOGRAPHY_PX_MAP.message[scaleKey] || FOOTER_TYPOGRAPHY_PX_MAP.message['0'];
        }
        if (target === 'footerTimestamp') {
            return FOOTER_TYPOGRAPHY_PX_MAP.timestamp[scaleKey] || FOOTER_TYPOGRAPHY_PX_MAP.timestamp['0'];
        }

        const clinicEn = String(user?.clinicNameEn || user?.clinicName || '').trim();
        const clinicLocal = String(user?.clinicNameLocal || '').trim();
        const doctorEn = String(user?.doctorNameEn || user?.doctorName || '').trim();
        const doctorLocal = String(user?.doctorNameLocal || '').trim();
        const specialtyEn = String(user?.specialtyEn || user?.specialty || '').trim();
        const specialtyLocal = String(user?.specialtyLocal || '').trim();
        const infoEn = String(user?.additionalInfoEn || '').trim();
        const infoLocal = String(user?.additionalInfoLocal || '').trim();
        const hasClinic = !!(clinicEn || clinicLocal);
        const hasDoctor = !!(doctorEn || doctorLocal);
        const hasSpecialty = !!(specialtyEn || specialtyLocal);
        const hasInfo = !!(infoEn || infoLocal);
        const topLevel = hasClinic ? 'clinic' : hasDoctor ? 'doctor' : hasSpecialty ? 'specialty' : hasInfo ? 'info' : 'info';

        let role = null;
        switch (target) {
            case 'clinicEn':
                role = 'clinicH1';
                break;
            case 'clinicLocal':
                role = 'clinicLocalH1';
                break;
            case 'doctorEn':
                role = hasClinic ? 'doctorH2' : 'clinicH1';
                break;
            case 'doctorLocal':
                role = hasClinic ? 'doctorH2' : 'clinicLocalH1';
                break;
            case 'specialtyEn':
                role = hasClinic ? 'specialtyH3' : hasDoctor ? 'specialtyH2' : 'specialtyH1';
                break;
            case 'specialtyLocal':
                role = hasClinic ? 'specialtyH3' : hasDoctor ? 'specialtyH2' : 'specialtyH1';
                break;
            case 'infoEn':
            case 'infoLocal':
                role = topLevel === 'info'
                    ? 'infoPrimary'
                    : topLevel === 'specialty'
                        ? 'infoSecondary'
                        : topLevel === 'doctor'
                            ? 'specialtyH3'
                            : 'infoTertiary';
                break;
            default:
                break;
        }

        return role ? (HEADER_TYPOGRAPHY_PX_MAP[role]?.[scaleKey] || HEADER_TYPOGRAPHY_PX_MAP[role]?.['0'] || null) : null;
    };

    useEffect(() => {
        const handleHeaderScaleShortcut = (event) => {
            if (!event.altKey) return;
            if (printTemplateMode !== 'standard') return;
            if (!activeTypographyTarget) return;
            const target = event.target;
            if (target instanceof HTMLElement) {
                const isEditable = target.isContentEditable || !!target.closest('input, textarea, select, [contenteditable="true"]');
                if (isEditable) return;
            }
            const isIncreaseShortcut =
                event.code === 'Equal' ||
                event.code === 'NumpadAdd' ||
                event.key === '=' ||
                event.key === '+';
            const isDecreaseShortcut =
                event.code === 'Minus' ||
                event.code === 'NumpadSubtract' ||
                event.key === '-' ||
                event.key === '_';
            if (isIncreaseShortcut) {
                event.preventDefault();
                adjustTypographyTargetScale(activeTypographyTarget, 1);
                return;
            }
            if (isDecreaseShortcut) {
                event.preventDefault();
                adjustTypographyTargetScale(activeTypographyTarget, -1);
                return;
            }
            if (event.key === '0') {
                event.preventDefault();
                resetTypographyTargetScale(activeTypographyTarget);
            }
        };
        window.addEventListener('keydown', handleHeaderScaleShortcut, true);
        return () => window.removeEventListener('keydown', handleHeaderScaleShortcut, true);
    }, [printTemplateMode, activeTypographyTarget]);

    useEffect(() => {
        if (!activeTypographyTarget) {
            setTypographyControlPosition(null);
            return;
        }
        const handleTypographySelectionClear = (event) => {
            const target = event.target;
            if (!(target instanceof HTMLElement)) return;
            if (target.closest('[data-typography-target]')) return;
            if (target.closest('[data-typography-control]')) return;
            setActiveTypographyTarget(null);
        };
        document.addEventListener('mousedown', handleTypographySelectionClear, true);
        document.addEventListener('touchstart', handleTypographySelectionClear, true);
        return () => {
            document.removeEventListener('mousedown', handleTypographySelectionClear, true);
            document.removeEventListener('touchstart', handleTypographySelectionClear, true);
        };
    }, [activeTypographyTarget]);

    useEffect(() => {
        if (!activeTypographyTarget) return;
        const updateControlPosition = () => {
            const activeElement = document.querySelector(`[data-typography-target="${activeTypographyTarget}"]`);
            if (activeElement instanceof HTMLElement) {
                setTypographyControlPosition(getTypographyControlPositionForElement(activeElement));
            }
        };
        const rafId = window.requestAnimationFrame(updateControlPosition);
        window.addEventListener('resize', updateControlPosition);
        window.addEventListener('scroll', updateControlPosition, true);
        return () => {
            window.cancelAnimationFrame(rafId);
            window.removeEventListener('resize', updateControlPosition);
            window.removeEventListener('scroll', updateControlPosition, true);
        };
    }, [activeTypographyTarget, typographyTargetScales]);

    useEffect(() => {
        const handleBeforePrint = () => {
            setActiveTypographyTarget(null);
            setTypographyControlPosition(null);
        };
        window.addEventListener('beforeprint', handleBeforePrint);
        return () => window.removeEventListener('beforeprint', handleBeforePrint);
    }, []);

    return {
        getTypographyTargetScale,
        getFooterTypographyClass,
        getGlobalActiveClass,
        getGlobalTargetBaseClass,
        activateTypographyTarget,
        handleActivateTypographyTarget,
        handleActivateTypographyTargetTouch,
        adjustTypographyTargetScale,
        resetTypographyTargetScale,
        setTypographyTargetColor,
        toggleTypographyTargetBold,
        resetTypographyTargetFormatting,
        getTypographyTargetDisplayPx
    };
};

export default usePrescriptionTypographyControls;
