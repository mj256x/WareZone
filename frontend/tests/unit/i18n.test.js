import { describe, expect, it } from 'vitest';
import { translateVisibleText } from '@/i18n';
describe('feature-page localization', () => {
    it.each([
        ['All types', 'كل الأنواع'],
        ['All warehouses', 'كل المخازن'],
        ['MAIN - Main warehouse (default)', 'MAIN - المخزن الرئيسي (افتراضي)'],
        ['Search SKU or name', 'ابحث برمز المنتج أو اسمه'],
        ['Available = on hand - reserved for released production orders', 'المتاح = الرصيد الفعلي - الكمية المحجوزة لأوامر الإنتاج الصادرة'],
        ['New inspection', 'فحص جودة جديد'],
        ['No production orders', 'لا توجد أوامر إنتاج'],
        ['Approve & post', 'اعتماد وترحيل للمخزون'],
    ])('translates "%s" into Arabic', (source, expected) => {
        expect(translateVisibleText(source, 'ar')).toBe(expected);
    });
    it('preserves the original English label when English is selected', () => {
        expect(translateVisibleText('All warehouses', 'en')).toBe('All warehouses');
    });
    it('does not translate user-entered names that are not in the UI dictionary', () => {
        expect(translateVisibleText('Ahmed Motor Company', 'ar')).toBe('Ahmed Motor Company');
    });
});
