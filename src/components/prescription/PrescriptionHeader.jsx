import React from 'react';
import {
    getTypographyTargetClass,
    getTypographyTargetStyle
} from '../../features/prescription/utils/typographyPreferences';

const clampScale = (value) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return 0;
    return Math.max(-2, Math.min(5, Math.trunc(numeric)));
};

const normalizeDistinctFields = (enRaw, localRaw, baseRaw) => {
    const enValue = (enRaw || '').trim();
    const localValue = (localRaw || '').trim();
    const baseValue = (baseRaw || '').trim();
    let en = enValue || (!localValue ? baseValue : '');
    let local = localValue;
    if (en && local && en.toLowerCase() === local.toLowerCase()) {
        local = '';
    }
    return { en, local };
};

const TYPOGRAPHY_TOUCH_DOUBLE_TAP_MS = 360;

const PrescriptionHeader = ({ user, typographyTargetScales, typographyTargetStyles = {}, activeTypographyTarget, setActiveTypographyTarget, onActivateTypographyTarget }) => {
    const clinic = normalizeDistinctFields(user?.clinicNameEn, user?.clinicNameLocal, user?.clinicName);
    const doctor = normalizeDistinctFields(user?.doctorNameEn, user?.doctorNameLocal, user?.doctorName);
    const specialty = normalizeDistinctFields(user?.specialtyEn, user?.specialtyLocal, user?.specialty);
    const infoEn = (user?.additionalInfoEn || '').trim();
    const infoLocal = (user?.additionalInfoLocal || '').trim();
    const logoUrl = user?.clinicLogoDataUrl && user.clinicLogoDataUrl.trim() !== '' ? user.clinicLogoDataUrl : null;

    const clinicEn = clinic.en;
    const clinicLocal = clinic.local;
    const doctorEn = doctor.en;
    const doctorLocal = doctor.local;
    const specialtyEn = specialty.en;
    const specialtyLocal = specialty.local;

    const hasClinic = !!(clinicEn || clinicLocal);
    const hasDoctor = !!(doctorEn || doctorLocal);
    const hasSpecialty = !!(specialtyEn || specialtyLocal);
    const hasInfo = !!(infoEn || infoLocal);
    const hasLogo = !!logoUrl;
    const topLevel = hasClinic ? 'clinic' : hasDoctor ? 'doctor' : hasSpecialty ? 'specialty' : hasInfo ? 'info' : 'none';

    const typographyByScale = {
        '-2': {
            clinicH1: 'text-xl font-bold',
            clinicLocalH1: 'text-lg font-bold',
            doctorH2: 'text-sm font-semibold',
            specialtyH1: 'text-lg font-bold',
            specialtyH2: 'text-sm font-semibold',
            specialtyH3: 'text-xs font-medium',
            infoPrimary: 'text-base font-semibold',
            infoSecondary: 'text-sm font-medium',
            infoTertiary: 'text-xs font-medium'
        },
        '-1': {
            clinicH1: 'text-xl font-bold',
            clinicLocalH1: 'text-lg font-bold',
            doctorH2: 'text-sm font-semibold',
            specialtyH1: 'text-lg font-bold',
            specialtyH2: 'text-sm font-semibold',
            specialtyH3: 'text-sm font-medium',
            infoPrimary: 'text-base font-semibold',
            infoSecondary: 'text-sm font-medium',
            infoTertiary: 'text-sm font-medium'
        },
        '0': {
            clinicH1: 'text-2xl font-bold',
            clinicLocalH1: 'text-xl font-bold',
            doctorH2: 'text-base font-semibold',
            specialtyH1: 'text-xl font-bold',
            specialtyH2: 'text-base font-semibold',
            specialtyH3: 'text-sm font-medium',
            infoPrimary: 'text-lg font-semibold',
            infoSecondary: 'text-base font-medium',
            infoTertiary: 'text-sm font-medium'
        },
        '1': {
            clinicH1: 'text-3xl font-bold',
            clinicLocalH1: 'text-2xl font-bold',
            doctorH2: 'text-lg font-semibold',
            specialtyH1: 'text-2xl font-bold',
            specialtyH2: 'text-lg font-semibold',
            specialtyH3: 'text-base font-medium',
            infoPrimary: 'text-xl font-semibold',
            infoSecondary: 'text-lg font-medium',
            infoTertiary: 'text-base font-medium'
        },
        '2': {
            clinicH1: 'text-4xl font-bold',
            clinicLocalH1: 'text-3xl font-bold',
            doctorH2: 'text-xl font-semibold',
            specialtyH1: 'text-3xl font-bold',
            specialtyH2: 'text-xl font-semibold',
            specialtyH3: 'text-lg font-medium',
            infoPrimary: 'text-2xl font-semibold',
            infoSecondary: 'text-xl font-medium',
            infoTertiary: 'text-lg font-medium'
        },
        '3': {
            clinicH1: 'text-5xl font-bold',
            clinicLocalH1: 'text-4xl font-bold',
            doctorH2: 'text-2xl font-semibold',
            specialtyH1: 'text-4xl font-bold',
            specialtyH2: 'text-2xl font-semibold',
            specialtyH3: 'text-xl font-medium',
            infoPrimary: 'text-3xl font-semibold',
            infoSecondary: 'text-2xl font-medium',
            infoTertiary: 'text-xl font-medium'
        },
        '4': {
            clinicH1: 'text-6xl font-bold',
            clinicLocalH1: 'text-5xl font-bold',
            doctorH2: 'text-3xl font-semibold',
            specialtyH1: 'text-5xl font-bold',
            specialtyH2: 'text-3xl font-semibold',
            specialtyH3: 'text-2xl font-medium',
            infoPrimary: 'text-4xl font-semibold',
            infoSecondary: 'text-3xl font-medium',
            infoTertiary: 'text-2xl font-medium'
        },
        '5': {
            clinicH1: 'text-7xl font-bold',
            clinicLocalH1: 'text-6xl font-bold',
            doctorH2: 'text-4xl font-semibold',
            specialtyH1: 'text-6xl font-bold',
            specialtyH2: 'text-4xl font-semibold',
            specialtyH3: 'text-3xl font-medium',
            infoPrimary: 'text-5xl font-semibold',
            infoSecondary: 'text-4xl font-medium',
            infoTertiary: 'text-3xl font-medium'
        }
    };

    const getScaleForTarget = (target) => clampScale(typographyTargetScales?.[target] || 0);
    const getTypographyForTarget = (target) => typographyByScale[String(getScaleForTarget(target))] || typographyByScale['0'];
    const getActiveClass = (target) => activeTypographyTarget === target ? 'ring-2 ring-blue-400/40 rounded-sm' : '';
    const getTargetBaseClass = () => 'cursor-pointer select-none inline-block';
    const getInfoTargetBaseClass = () => 'cursor-pointer select-none block w-full min-w-0';
    const getCustomClass = (target) => getTypographyTargetClass(typographyTargetStyles, target);
    const getCustomStyle = (target) => getTypographyTargetStyle(typographyTargetStyles, target);
    const touchTrackerRef = React.useRef({});
    const activateTarget = (target, currentTarget) => {
        if (typeof onActivateTypographyTarget === 'function') {
            onActivateTypographyTarget(target, currentTarget);
            return;
        }
        setActiveTypographyTarget(target);
    };
    const handleSelectTarget = (target) => (e) => {
        e.preventDefault();
        e.stopPropagation();
        activateTarget(target, e.currentTarget);
    };
    const handleTouchTarget = (target) => (e) => {
        const now = Date.now();
        const lastTap = touchTrackerRef.current[target] || 0;
        touchTrackerRef.current[target] = now;
        if ((now - lastTap) > TYPOGRAPHY_TOUCH_DOUBLE_TAP_MS) return;
        e.preventDefault();
        e.stopPropagation();
        activateTarget(target, e.currentTarget);
    };

    const clinicEnTypography = getTypographyForTarget('clinicEn');
    const clinicLocalTypography = getTypographyForTarget('clinicLocal');
    const doctorEnTypography = getTypographyForTarget('doctorEn');
    const doctorLocalTypography = getTypographyForTarget('doctorLocal');
    const specialtyEnTypography = getTypographyForTarget('specialtyEn');
    const specialtyLocalTypography = getTypographyForTarget('specialtyLocal');
    const infoEnTypography = getTypographyForTarget('infoEn');
    const infoLocalTypography = getTypographyForTarget('infoLocal');

    const clinicEnClass = clinicEnTypography.clinicH1;
    const clinicLocalClass = clinicLocalTypography.clinicLocalH1;
    const doctorEnClass = hasClinic ? doctorEnTypography.doctorH2 : doctorEnTypography.clinicH1;
    const doctorLocalClass = hasClinic ? doctorLocalTypography.doctorH2 : doctorLocalTypography.clinicLocalH1;
    const specialtyEnClass = hasClinic ? specialtyEnTypography.specialtyH3 : hasDoctor ? specialtyEnTypography.specialtyH2 : specialtyEnTypography.specialtyH1;
    const specialtyLocalClass = hasClinic ? specialtyLocalTypography.specialtyH3 : hasDoctor ? specialtyLocalTypography.specialtyH2 : specialtyLocalTypography.specialtyH1;
    const infoEnClass = topLevel === 'info' ? infoEnTypography.infoPrimary : topLevel === 'specialty' ? infoEnTypography.infoSecondary : topLevel === 'doctor' ? infoEnTypography.specialtyH3 : infoEnTypography.infoTertiary;
    const infoLocalClass = topLevel === 'info' ? infoLocalTypography.infoPrimary : topLevel === 'specialty' ? infoLocalTypography.infoSecondary : topLevel === 'doctor' ? infoLocalTypography.specialtyH3 : infoLocalTypography.infoTertiary;

    const isLongInfo = (infoEn.length + infoLocal.length) > 60;
    const enSideCount = (clinicEn ? 1 : 0) + ((doctorEn || specialtyEn) ? 1 : 0) + (infoEn ? 1 : 0);
    const localSideCount = (clinicLocal ? 1 : 0) + ((doctorLocal || specialtyLocal) ? 1 : 0) + (infoLocal ? 1 : 0);
    const hasBilingualIdentity = !!(
        (clinicEn && clinicLocal) ||
        (doctorEn && doctorLocal) ||
        (specialtyEn && specialtyLocal) ||
        (infoEn && infoLocal)
    );
    const forceSplit = hasBilingualIdentity && enSideCount >= 2 && localSideCount >= 2 && (isLongInfo || ((clinicEn || clinicLocal) && (doctorEn || doctorLocal) && (infoEn || infoLocal)));
    const centeredWidthClass = hasLogo ? (enSideCount > 0 && localSideCount > 0 ? 'max-w-[86%] mx-auto' : 'mx-auto') : '';

    const RenderTextBlock = ({ title, doctorValue, specialtyValue, infoValue, align, titleTarget, doctorTarget, specialtyTarget, infoTarget, titleClass, doctorClass, specialtyClass, infoClass }) => (
        <div className={`flex-1 ${align === 'right' ? 'text-right' : 'text-left'}`} dir={align === 'right' ? 'rtl' : 'ltr'}>
            {title && (
                <h1 style={getCustomStyle(titleTarget)} data-typography-target={titleTarget} onDoubleClick={handleSelectTarget(titleTarget)} onTouchEnd={handleTouchTarget(titleTarget)} className={`${titleClass} ${getActiveClass(titleTarget)} ${getTargetBaseClass()} ${getCustomClass(titleTarget)} text-black dark:text-gray-100 print:!text-slate-900 mb-2 leading-tight tracking-tight`}>
                    {title}
                </h1>
            )}
            {(doctorValue || specialtyValue) && (
                <div className={`flex flex-wrap items-baseline gap-x-2.5 ${doctorValue ? doctorClass : specialtyClass} text-gray-800 dark:text-gray-200 print:!text-slate-800 mb-2 ${align === 'right' ? 'justify-start' : ''}`}>
                    {doctorValue && <span style={getCustomStyle(doctorTarget)} data-typography-target={doctorTarget} onDoubleClick={handleSelectTarget(doctorTarget)} onTouchEnd={handleTouchTarget(doctorTarget)} className={`${getActiveClass(doctorTarget)} ${getTargetBaseClass()} ${getCustomClass(doctorTarget)}`}>{doctorValue}</span>}
                    {doctorValue && specialtyValue && (
                        <span className="text-gray-300 dark:text-white/30 print:!text-slate-400 text-base font-light">
                            <span className="mx-1">|</span>
                        </span>
                    )}
                    {specialtyValue && (
                        <span style={getCustomStyle(specialtyTarget)} data-typography-target={specialtyTarget} onDoubleClick={handleSelectTarget(specialtyTarget)} onTouchEnd={handleTouchTarget(specialtyTarget)} className={`${getActiveClass(specialtyTarget)} ${getTargetBaseClass()} ${getCustomClass(specialtyTarget)} text-gray-600 dark:text-gray-300 print:!text-slate-600 uppercase tracking-wide ${specialtyClass}`}>
                            {specialtyValue}
                        </span>
                    )}
                </div>
            )}
            {infoValue && (
                <p style={getCustomStyle(infoTarget)} data-typography-target={infoTarget} onDoubleClick={handleSelectTarget(infoTarget)} onTouchEnd={handleTouchTarget(infoTarget)} className={`${infoClass} ${getActiveClass(infoTarget)} ${getInfoTargetBaseClass()} ${getCustomClass(infoTarget)} text-gray-500 dark:text-gray-300 print:!text-slate-600 uppercase tracking-widest leading-snug whitespace-normal break-words [overflow-wrap:anywhere]`}>
                    {infoValue}
                </p>
            )}
        </div>
    );

    if (!forceSplit) {
        return (
            <header className="prescription-smart-header mb-8 border-b-[3px] border-black dark:border-gray-500 pb-4">
                <div className={`relative ${hasLogo ? 'min-h-[84px]' : ''}`}>
                    {hasLogo && (
                        <div className="absolute left-2 top-1 w-20 h-20 flex items-center justify-center">
                            <img
                                src={logoUrl}
                                alt="Clinic Logo"
                                className="standard-header-logo h-20 w-20 object-contain"
                                style={{ filter: 'none', WebkitFilter: 'none', opacity: 1, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                            />
                        </div>
                    )}
                    <div className={`flex flex-col items-center text-center gap-3 py-2 ${centeredWidthClass}`}>
                        {hasClinic && (
                            <div className="flex flex-col items-center leading-none">
                                {clinicEn && <h1 style={getCustomStyle('clinicEn')} data-typography-target="clinicEn" onDoubleClick={handleSelectTarget('clinicEn')} onTouchEnd={handleTouchTarget('clinicEn')} className={`${clinicEnClass} ${getActiveClass('clinicEn')} ${getTargetBaseClass()} ${getCustomClass('clinicEn')} text-black dark:text-gray-100 print:!text-slate-900 tracking-tight mb-1.5`}>{clinicEn}</h1>}
                                {clinicLocal && <h1 style={getCustomStyle('clinicLocal')} data-typography-target="clinicLocal" onDoubleClick={handleSelectTarget('clinicLocal')} onTouchEnd={handleTouchTarget('clinicLocal')} className={`${clinicLocalClass} ${getActiveClass('clinicLocal')} ${getTargetBaseClass()} ${getCustomClass('clinicLocal')} text-black dark:text-gray-100 print:!text-slate-900 tracking-tight`} dir="rtl">{clinicLocal}</h1>}
                            </div>
                        )}
                        {(hasDoctor || hasSpecialty) && (
                            <div className="flex flex-col items-center gap-1.5 mt-2">
                                {(doctorEn || specialtyEn) && (
                                    <div className={`flex items-center gap-3 text-gray-800 dark:text-gray-200 print:!text-slate-800 leading-none ${doctorEn ? doctorEnClass : specialtyEnClass}`}>
                                        {doctorEn && <span style={getCustomStyle('doctorEn')} data-typography-target="doctorEn" onDoubleClick={handleSelectTarget('doctorEn')} onTouchEnd={handleTouchTarget('doctorEn')} className={`${getActiveClass('doctorEn')} ${getTargetBaseClass()} ${getCustomClass('doctorEn')}`}>{doctorEn}</span>}
                                        {doctorEn && specialtyEn && <span className="text-gray-300 dark:text-white/30 print:!text-slate-400 font-light text-base">|</span>}
                                        {specialtyEn && <span style={getCustomStyle('specialtyEn')} data-typography-target="specialtyEn" onDoubleClick={handleSelectTarget('specialtyEn')} onTouchEnd={handleTouchTarget('specialtyEn')} className={`${getActiveClass('specialtyEn')} ${getTargetBaseClass()} ${getCustomClass('specialtyEn')} text-gray-600 dark:text-gray-300 print:!text-slate-600 uppercase tracking-wide ${specialtyEnClass}`}>{specialtyEn}</span>}
                                    </div>
                                )}
                                {(doctorLocal || specialtyLocal) && (
                                    <div className={`flex items-center gap-3 text-gray-800 dark:text-gray-200 print:!text-slate-800 leading-none ${doctorLocal ? doctorLocalClass : specialtyLocalClass}`} dir="rtl">
                                        {doctorLocal && <span style={getCustomStyle('doctorLocal')} data-typography-target="doctorLocal" onDoubleClick={handleSelectTarget('doctorLocal')} onTouchEnd={handleTouchTarget('doctorLocal')} className={`${getActiveClass('doctorLocal')} ${getTargetBaseClass()} ${getCustomClass('doctorLocal')}`}>{doctorLocal}</span>}
                                        {doctorLocal && specialtyLocal && <span className="text-gray-300 dark:text-white/30 print:!text-slate-400 font-light text-base">|</span>}
                                        {specialtyLocal && <span style={getCustomStyle('specialtyLocal')} data-typography-target="specialtyLocal" onDoubleClick={handleSelectTarget('specialtyLocal')} onTouchEnd={handleTouchTarget('specialtyLocal')} className={`${getActiveClass('specialtyLocal')} ${getTargetBaseClass()} ${getCustomClass('specialtyLocal')} text-gray-600 dark:text-gray-300 print:!text-slate-600 uppercase tracking-wide ${specialtyLocalClass}`}>{specialtyLocal}</span>}
                                    </div>
                                )}
                            </div>
                        )}
                        {hasInfo && (
                            <div className="flex flex-col items-center gap-1.5 mt-3 border-t border-gray-200 dark:border-white/20 pt-2.5 w-3/4 min-w-0">
                                {infoEn && <p style={getCustomStyle('infoEn')} data-typography-target="infoEn" onDoubleClick={handleSelectTarget('infoEn')} onTouchEnd={handleTouchTarget('infoEn')} className={`${infoEnClass} ${getActiveClass('infoEn')} ${getInfoTargetBaseClass()} ${getCustomClass('infoEn')} text-gray-500 dark:text-gray-300 print:!text-slate-600 uppercase tracking-widest leading-snug whitespace-normal break-words [overflow-wrap:anywhere]`}>{infoEn}</p>}
                                {infoLocal && <p style={getCustomStyle('infoLocal')} data-typography-target="infoLocal" onDoubleClick={handleSelectTarget('infoLocal')} onTouchEnd={handleTouchTarget('infoLocal')} className={`${infoLocalClass} ${getActiveClass('infoLocal')} ${getInfoTargetBaseClass()} ${getCustomClass('infoLocal')} text-gray-500 dark:text-gray-300 print:!text-slate-600 uppercase tracking-widest leading-snug whitespace-normal break-words [overflow-wrap:anywhere]`} dir="rtl">{infoLocal}</p>}
                            </div>
                        )}
                    </div>
                </div>
            </header>
        );
    }

    if (logoUrl) {
        return (
            <header className="prescription-smart-header mb-8 border-b-[3px] border-black dark:border-gray-500 pb-4">
                <div className="flex flex-wrap justify-between items-start gap-6">
                    <RenderTextBlock
                        title={clinicEn}
                        doctorValue={doctorEn}
                        specialtyValue={specialtyEn}
                        infoValue={infoEn}
                        align="left"
                        titleTarget="clinicEn"
                        doctorTarget="doctorEn"
                        specialtyTarget="specialtyEn"
                        infoTarget="infoEn"
                        titleClass={clinicEnClass}
                        doctorClass={doctorEnClass}
                        specialtyClass={specialtyEnClass}
                        infoClass={infoEnClass}
                    />
                    <div className="flex-shrink-0 w-20 h-20 flex items-center justify-center -mt-1">
                        <img
                            src={logoUrl}
                            alt="Clinic Logo"
                            className="standard-header-logo h-20 w-20 object-contain"
                            style={{ filter: 'none', WebkitFilter: 'none', opacity: 1, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                        />
                    </div>
                    <RenderTextBlock
                        title={clinicLocal}
                        doctorValue={doctorLocal}
                        specialtyValue={specialtyLocal}
                        infoValue={infoLocal}
                        align="right"
                        titleTarget="clinicLocal"
                        doctorTarget="doctorLocal"
                        specialtyTarget="specialtyLocal"
                        infoTarget="infoLocal"
                        titleClass={clinicLocalClass}
                        doctorClass={doctorLocalClass}
                        specialtyClass={specialtyLocalClass}
                        infoClass={infoLocalClass}
                    />
                </div>
            </header>
        );
    }

    return (
        <header className="prescription-smart-header mb-8 border-b-[3px] border-black dark:border-gray-500 pb-4">
            <div className="flex flex-wrap justify-between items-start gap-8">
                <RenderTextBlock
                    title={clinicEn}
                    doctorValue={doctorEn}
                    specialtyValue={specialtyEn}
                    infoValue={infoEn}
                    align="left"
                    titleTarget="clinicEn"
                    doctorTarget="doctorEn"
                    specialtyTarget="specialtyEn"
                    infoTarget="infoEn"
                    titleClass={clinicEnClass}
                    doctorClass={doctorEnClass}
                    specialtyClass={specialtyEnClass}
                    infoClass={infoEnClass}
                />
                {(clinicEn && clinicLocal) && (
                    <div className="hidden sm:block w-px bg-gray-300 dark:bg-white/30 self-stretch my-1"></div>
                )}
                <RenderTextBlock
                    title={clinicLocal}
                    doctorValue={doctorLocal}
                    specialtyValue={specialtyLocal}
                    infoValue={infoLocal}
                    align="right"
                    titleTarget="clinicLocal"
                    doctorTarget="doctorLocal"
                    specialtyTarget="specialtyLocal"
                    infoTarget="infoLocal"
                    titleClass={clinicLocalClass}
                    doctorClass={doctorLocalClass}
                    specialtyClass={specialtyLocalClass}
                    infoClass={infoLocalClass}
                />
            </div>
        </header>
    );
};

export default PrescriptionHeader;
