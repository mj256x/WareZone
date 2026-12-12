// Returns the user's name in the site language.
// 1) a name the admin typed in that language, 2) otherwise an automatic transliteration.
const ARABIC = /[\u0600-\u06FF]/;

const NAMES = {
  'أحمد': 'Ahmed', 'محمد': 'Mohamed', 'محمود': 'Mahmoud', 'مصطفى': 'Mostafa', 'علي': 'Ali', 'عمر': 'Omar',
  'عمرو': 'Amr', 'خالد': 'Khaled', 'كريم': 'Karim', 'يوسف': 'Youssef', 'إبراهيم': 'Ibrahim', 'حسن': 'Hassan',
  'حسين': 'Hussein', 'طارق': 'Tarek', 'سامي': 'Samy', 'هشام': 'Hisham', 'ياسر': 'Yasser', 'وليد': 'Walid',
  'عبدالله': 'Abdullah', 'مريم': 'Mariam', 'فاطمة': 'Fatma', 'سارة': 'Sara', 'منى': 'Mona', 'نور': 'Nour',
  'هبة': 'Heba', 'ياسمين': 'Yasmin', 'آية': 'Aya', 'سلمى': 'Salma', 'دينا': 'Dina', 'رنا': 'Rana',
  'المدير': 'Manager', 'مدير': 'Manager', 'النظام': 'System', 'المخزون': 'Inventory', 'المشتريات': 'Procurement',
  'الإنتاج': 'Production', 'الجودة': 'Quality', 'مفتش': 'Inspector', 'مسؤول': 'Officer', 'مشغل': 'Operator',
};

const AR_TO_EN = {
  ا: 'a', أ: 'a', إ: 'e', آ: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'g', ح: 'h', خ: 'kh', د: 'd', ذ: 'z',
  ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'k',
  ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', ة: 'a', و: 'w', ي: 'y', ى: 'a', ء: '', ئ: 'e', ؤ: 'o',
};

const EN_TO_AR = {
  sh: 'ش', kh: 'خ', th: 'ث', gh: 'غ', ou: 'و', oo: 'و', ee: 'ي',
  a: 'ا', b: 'ب', c: 'ك', d: 'د', e: '', f: 'ف', g: 'ج', h: 'ه', i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م',
  n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز',
};

const EN_NAMES = Object.fromEntries(Object.entries(NAMES).map(([ar, en]) => [en.toLowerCase(), ar]));

function toEnglish(word) {
  if (NAMES[word]) return NAMES[word];
  const latin = [...word.replace(/^ال/, 'Al')].map((ch) => AR_TO_EN[ch] ?? ch).join('');
  return latin.charAt(0).toUpperCase() + latin.slice(1);
}

function toArabic(word) {
  const lower = word.toLowerCase();
  if (EN_NAMES[lower]) return EN_NAMES[lower];
  const arabic = lower.replace(/sh|kh|th|gh|ou|oo|ee|[a-z]/g, (part) => EN_TO_AR[part]);
  return /^[aeio]/.test(lower) ? `أ${arabic.replace(/^[اوي]/, '')}` : arabic;
}

export function displayName(user, locale) {
  const names = [user?.fullName, user?.fullNameAlt].filter(Boolean);
  const wantArabic = locale === 'ar';
  const match = names.find((name) => ARABIC.test(name) === wantArabic);
  if (match) return match;
  const convert = wantArabic ? toArabic : toEnglish;
  return (names[0] ?? '').trim().split(/\s+/).map(convert).join(' ');
}
