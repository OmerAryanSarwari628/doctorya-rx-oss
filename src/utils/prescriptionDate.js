const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const PERSIAN_DATE_FORMATTER = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC'
});

const toCanonicalDateObject = (value) => {
    const trimmed = String(value || '').trim();
    if (!ISO_DATE_PATTERN.test(trimmed)) return null;
    const utcDate = new Date(`${trimmed}T00:00:00Z`);
    return Number.isNaN(utcDate.getTime()) ? null : utcDate;
};

export const formatGregorianPrescriptionDate = (value) => {
    const trimmed = String(value || '').trim();
    if (!trimmed) return '';
    return ISO_DATE_PATTERN.test(trimmed) ? trimmed : trimmed;
};

export const formatSolarHijriPrescriptionDate = (value) => {
    const dateObject = toCanonicalDateObject(value);
    if (!dateObject) return '';
    const parts = PERSIAN_DATE_FORMATTER.formatToParts(dateObject);
    const year = parts.find((part) => part.type === 'year')?.value || '';
    const monthRaw = parts.find((part) => part.type === 'month')?.value || '';
    const dayRaw = parts.find((part) => part.type === 'day')?.value || '';
    if (!year || !monthRaw || !dayRaw) return '';
    const month = monthRaw.padStart(2, '0');
    const day = dayRaw.padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const getDualPrescriptionDateDisplay = (value) => {
    const gregorian = formatGregorianPrescriptionDate(value);
    const solarHijri = formatSolarHijriPrescriptionDate(value);
    return {
        gregorian,
        solarHijri,
        combined: solarHijri && gregorian ? `${solarHijri} / ${gregorian}` : solarHijri || gregorian
    };
};
