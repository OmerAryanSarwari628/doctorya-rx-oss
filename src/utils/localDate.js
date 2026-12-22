const pad = (value) => String(value).padStart(2, '0');

const TIME_ONLY_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

const toDisplayDate = (value) => {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'string') {
        const match = value.trim().match(TIME_ONLY_PATTERN);
        if (match) {
            const hour = Number(match[1]);
            const minute = Number(match[2]);
            const second = Number(match[3] || 0);
            if (hour > 23 || minute > 59 || second > 59) return null;
            return new Date(2000, 0, 1, hour, minute, second, 0);
        }
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

export const formatTime12Hour = (value, locale, { fallback = '—' } = {}) => {
    const date = toDisplayDate(value);
    if (!date) return fallback;
    return new Intl.DateTimeFormat(locale, {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    }).format(date);
};

export const formatDateTime12Hour = (
    value,
    locale,
    { dateOptions = { year: 'numeric', month: 'numeric', day: 'numeric' }, fallback = '—' } = {}
) => {
    const date = toDisplayDate(value);
    if (!date) return fallback;
    const options = dateOptions.dateStyle
        ? { dateStyle: dateOptions.dateStyle, timeStyle: 'short', hour12: true }
        : { ...dateOptions, hour: 'numeric', minute: '2-digit', hour12: true };
    return new Intl.DateTimeFormat(locale, options).format(date);
};

export const getLocalDateKey = (value) => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const getLocalDayBounds = (dateKey) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || ''));
    if (!match) return null;
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    const day = Number(match[3]);
    const start = new Date(year, monthIndex, day);
    if (
        start.getFullYear() !== year
        || start.getMonth() !== monthIndex
        || start.getDate() !== day
    ) return null;
    return {
        start,
        endExclusive: new Date(year, monthIndex, day + 1)
    };
};

export const isSameLocalDay = (value, reference = new Date()) => (
    getLocalDateKey(value) === getLocalDateKey(reference)
);
