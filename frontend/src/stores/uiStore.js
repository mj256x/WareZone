import { create } from 'zustand';
function readPreference(key, fallback, valid) {
    try {
        const value = localStorage.getItem(key);
        return valid.includes(value) ? value : fallback;
    }
    catch {
        return fallback;
    }
}
const initialLocale = readPreference('erp.locale', 'en', ['en', 'ar']);
const initialTheme = readPreference('erp.theme', 'dark', ['dark', 'light']);
function applyPreferences(locale, theme) {
    if (typeof document === 'undefined')
        return;
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = theme;
}
applyPreferences(initialLocale, initialTheme);
/** Cross-fade colours on theme change (CSS: html.theme-switching). Skipped for reduced motion. */
function animateThemeChange() {
    if (typeof document === 'undefined' || typeof window.matchMedia !== 'function')
        return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        return;
    const root = document.documentElement;
    root.classList.add('theme-switching');
    window.setTimeout(() => root.classList.remove('theme-switching'), 450);
}
export const useUiStore = create()((set, get) => ({
    sidebarOpen: false,
    locale: initialLocale,
    direction: initialLocale === 'ar' ? 'rtl' : 'ltr',
    theme: initialTheme,
    toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    closeSidebar: () => set({ sidebarOpen: false }),
    setLocale: (locale) => {
        try {
            localStorage.setItem('erp.locale', locale);
        }
        catch { /* session-only preference */ }
        applyPreferences(locale, get().theme);
        set({ locale, direction: locale === 'ar' ? 'rtl' : 'ltr' });
    },
    setDirection: (direction) => get().setLocale(direction === 'rtl' ? 'ar' : 'en'),
    toggleLocale: () => get().setLocale(get().locale === 'en' ? 'ar' : 'en'),
    setTheme: (theme) => {
        try {
            localStorage.setItem('erp.theme', theme);
        }
        catch { /* session-only preference */ }
        animateThemeChange();
        applyPreferences(get().locale, theme);
        set({ theme });
    },
    toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
}));
