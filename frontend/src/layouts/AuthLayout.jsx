import { useBrandName } from '@/hooks/useBrandName';
import { Outlet } from 'react-router';
import { useUiStore } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { BrandMark, Icon } from '@/components/ui/Icon';
export function AuthLayout() {
    const brandName = useBrandName();
    const locale = useUiStore((state) => state.locale);
    const theme = useUiStore((state) => state.theme);
    const toggleLocale = useUiStore((state) => state.toggleLocale);
    const toggleTheme = useUiStore((state) => state.toggleTheme);
    return (
    <div className="auth-layout">
      <section className="auth-layout__panel">
        <div>
          <div className="sidebar__brand" style={{ padding: 0 }}>
            <span className="sidebar__brand-logo" aria-hidden="true">
              <BrandMark />
            </span>
            <span className="sidebar__brand-name">{brandName}</span>
          </div>
        </div>
        <div className="stack">
          <h1>{locale === 'ar' ? 'خطط وأنتج وسلّم بثقة.' : 'Plan, produce and deliver with confidence.'}</h1>
          <p>{locale === 'ar' ? 'المخزون والمشتريات وقوائم المواد والإنتاج ومراقبة الجودة في مكان واحد.' : 'Inventory, procurement, bills of materials, production and quality control in one place.'}</p>
        </div>
        <small>{locale === 'ar' ? 'مشروع تخرج' : 'Graduation project'}</small>
      </section>
      <section className="auth-layout__form" style={{ position: 'relative' }}>
        <div style={{ position: 'absolute', insetBlockStart: 16, insetInlineEnd: 16, display: 'flex', gap: 8 }}>
          <Button size="sm" variant="ghost" icon={<Icon name="globe" size={16}/>} onClick={toggleLocale}>{locale === 'ar' ? 'English' : 'العربية'}</Button>
          <Button size="sm" variant="ghost" icon={<Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16}/>} onClick={toggleTheme}>{locale === 'ar' ? (theme === 'dark' ? 'فاتح' : 'داكن') : (theme === 'dark' ? 'Light' : 'Dark')}</Button>
        </div>
        <Outlet />
      </section>
    </div>);
}
