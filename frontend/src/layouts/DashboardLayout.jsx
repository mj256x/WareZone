import { useBrandName } from '@/hooks/useBrandName';
import { displayName } from '@/utils/displayName';
import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useNavigation } from 'react-router';
import { useAuthStore, hasPermission } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { authService } from '@/services/authService';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { BrandMark, Icon } from '@/components/ui/Icon';
import { humanize } from '@/utils/format';
import { NAVIGATION } from './navigation';
import { t, translateVisibleText } from '@/i18n';
// Preserve original English UI strings while translating the rendered legacy pages.
// This avoids lossy Arabic→English reverse dictionaries when several labels share a translation.
const originalText = new WeakMap();
const translatedText = new WeakMap();
const originalAttributes = new WeakMap();
const translatedAttributes = new WeakMap();
const TRANSLATABLE_ATTRIBUTES = ['placeholder', 'title', 'aria-label'];
function initials(name) {
    return name
        .split(/\s+/)
        .map((part) => part[0] ?? '')
        .join('')
        .slice(0, 2)
        .toUpperCase();
}
export function DashboardLayout() {
    const user = useAuthStore((state) => state.user);
    const sidebarOpen = useUiStore((state) => state.sidebarOpen);
    const toggleSidebar = useUiStore((state) => state.toggleSidebar);
    const closeSidebar = useUiStore((state) => state.closeSidebar);
    const locale = useUiStore((state) => state.locale);
    const theme = useUiStore((state) => state.theme);
    const toggleLocale = useUiStore((state) => state.toggleLocale);
    const toggleTheme = useUiStore((state) => state.toggleTheme);
    const navigate = useNavigate();
    const brandName = useBrandName();
    const location = useLocation();
    const navigation = useNavigation();
    useEffect(() => {
        closeSidebar();
    }, [location.pathname, closeSidebar]);
    // Translate every rendered feature page, including native <select>/<option> labels.
    // Original values are retained so switching back to English restores exact source text.
    useEffect(() => {
        const target = document.getElementById('main-content');
        if (!target)
            return;
        const translateText = (node) => {
            const current = node.textContent ?? '';
            const previousTranslation = translatedText.get(node);
            let source = originalText.get(node);
            if (source === undefined || current !== previousTranslation) {
                source = current;
                originalText.set(node, source);
            }
            const next = translateVisibleText(source, locale);
            if (next !== current) {
                translatedText.set(node, next);
                node.textContent = next;
            }
            else {
                translatedText.set(node, current);
            }
        };
        const translateAttributes = (element) => {
            let originals = originalAttributes.get(element);
            if (!originals) {
                originals = new Map();
                originalAttributes.set(element, originals);
            }
            let translated = translatedAttributes.get(element);
            if (!translated) {
                translated = new Map();
                translatedAttributes.set(element, translated);
            }
            for (const attribute of TRANSLATABLE_ATTRIBUTES) {
                const current = element.getAttribute(attribute);
                if (current === null)
                    continue;
                const previousTranslation = translated.get(attribute);
                let source = originals.get(attribute);
                if (source === undefined || current !== previousTranslation) {
                    source = current;
                    originals.set(attribute, source);
                }
                const next = translateVisibleText(source, locale);
                if (next !== current)
                    element.setAttribute(attribute, next);
                translated.set(attribute, next);
            }
        };
        const visit = (node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                translateText(node);
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE)
                return;
            const element = node;
            translateAttributes(element);
            node.childNodes.forEach(visit);
        };
        visit(target);
        const observer = new MutationObserver((records) => {
            for (const record of records) {
                if (record.type === 'characterData' && record.target.nodeType === Node.TEXT_NODE) {
                    translateText(record.target);
                }
                record.addedNodes.forEach(visit);
                if (record.type === 'attributes' && record.target.nodeType === Node.ELEMENT_NODE) {
                    translateAttributes(record.target);
                }
            }
        });
        observer.observe(target, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: [...TRANSLATABLE_ATTRIBUTES],
        });
        return () => observer.disconnect();
    }, [locale, location.pathname]);
    const logout = async () => {
        await authService.logout();
        navigate('/login', { replace: true });
    };
    const sections = NAVIGATION.map((section) => ({
        ...section,
        items: section.items.filter((item) => hasPermission(user, item.permission)),
    })).filter((section) => section.items.length > 0);
    return (<div className={sidebarOpen ? 'app-shell sidebar-open' : 'app-shell'}>
      <div className={navigation.state === 'loading' ? 'nav-progress nav-progress--active' : 'nav-progress'} aria-hidden="true"/>
      <aside className="sidebar" aria-label={locale === 'ar' ? 'التنقل الرئيسي' : 'Main navigation'}>
        <div className="sidebar__brand">
          <span className="sidebar__brand-logo" aria-hidden="true">
            <BrandMark />
          </span>
          <span className="sidebar__brand-name">{brandName}</span>
        </div>
        {sections.map((section) => (<div key={section.title}>
            <div className="sidebar__section-title">{t(section.title, locale)}</div>
            <nav className="sidebar__nav">
              {section.items.map((item) => (<NavLink key={item.to} to={item.to} end={item.end} className="sidebar__link">
                  <span className="sidebar__icon" aria-hidden="true">
                    <Icon name={item.icon}/>
                  </span>
                  <span className="sidebar__label">{t(item.label, locale)}</span>
                </NavLink>))}
            </nav>
          </div>))}
      </aside>
      <div className="sidebar-backdrop" onClick={closeSidebar} aria-hidden="true"/>
      <div className="main">
        <header className="topbar">
          <Button variant="ghost" className="topbar__menu-button btn--icon" onClick={toggleSidebar} aria-label={locale === 'ar' ? 'فتح أو إغلاق القائمة الجانبية' : 'Toggle sidebar'} aria-expanded={sidebarOpen} title={locale === 'ar' ? 'القائمة الجانبية' : 'Sidebar'}>
            <Icon name="menu"/>
          </Button>
          <div className="topbar__spacer"/>
          <Button size="sm" variant="ghost" icon={<Icon name="globe" size={16}/>} onClick={toggleLocale} aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}>{locale === 'ar' ? 'English' : 'العربية'}</Button>
          <Button size="sm" variant="ghost" icon={<Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16}/>} onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>{locale === 'ar' ? (theme === 'dark' ? 'فاتح' : 'داكن') : (theme === 'dark' ? 'Light' : 'Dark')}</Button>
          {user ? (<div className="topbar__user">
              <div className="avatar" aria-hidden="true">
                {initials(displayName(user, locale))}
              </div>
              <div className="stack-sm" style={{ gap: 0, alignItems: 'flex-start' }}>
                <strong data-testid="current-user-name">{displayName(user, locale)}</strong>
                <Badge tone="primary">{locale === 'ar' ? ({ ADMIN: 'مدير النظام', STOREKEEPER: 'أمين المخزن', PRODUCTION: 'الإنتاج', QC: 'مراقبة الجودة' }[user.role] ?? humanize(user.role)) : humanize(user.role)}</Badge>
              </div>
              <Button size="sm" icon={<Icon name="logout" size={16}/>} onClick={() => void logout()}>
                {t('Sign out', locale)}
              </Button>
            </div>) : null}
        </header>
        <main className="content" id="main-content">
          <div key={location.pathname} className="page-transition">
            <Outlet />
          </div>
        </main>
      </div>
    </div>);
}
