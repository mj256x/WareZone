import { useUiStore } from '@/stores/uiStore';
/** Locale-aware formatting. The currency always comes from company settings, never hardcoded. */
const locale = () => useUiStore.getState().locale;
export function formatQuantity(value, maximumFractionDigits = 4) {
    if (value === null || value === undefined || Number.isNaN(value))
        return '-';
    return new Intl.NumberFormat(locale(), { maximumFractionDigits }).format(value);
}
export function formatMoney(value, currencyCode) {
    if (value === null || value === undefined || Number.isNaN(value))
        return '-';
    if (!currencyCode)
        return formatQuantity(value, 2);
    try {
        return new Intl.NumberFormat(locale(), { style: 'currency', currency: currencyCode, maximumFractionDigits: 2 }).format(value);
    }
    catch {
        return `${formatQuantity(value, 2)} ${currencyCode}`;
    }
}
export function formatPercent(value) {
    if (value === null || value === undefined)
        return '-';
    return `${formatQuantity(value, 1)}%`;
}
export function formatDate(value) {
    if (!value)
        return '-';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
    return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(date);
}
export function formatDateTime(value) {
    if (!value)
        return '-';
    return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
/** 'PARTIALLY_RECEIVED' -> 'Partially received' */
export function humanize(value) {
    if (!value)
        return '-';
    const text = value.replace(/_/g, ' ').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
}
export function todayIso() {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60_000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
