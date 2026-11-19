// Amounts are integer USD cents throughout checkout, storage and payments.
export const MAX_CONTRIBUTION_CENTS = 100_000;
export const SUGGESTED_CONTRIBUTIONS_CENTS = [200, 500, 1000] as const;

export const contributionCopy = {
  en: {
    title: 'Support the Phoenix book initiative',
    description: 'You can add an optional contribution to your order. Every book starts at $5; contributing extra is entirely your choice.',
    none: 'No extra', custom: 'Other amount', label: 'Extra contribution (USD)',
    line: 'Optional contribution', books: 'Books', delivery: 'Delivery', total: 'Total',
    hint: 'Enter up to $1,000, with no more than two decimal places.',
    error: 'Enter an amount from $0 to $1,000, with up to two decimal places.',
    refund: 'If your order is cancelled before fulfilment, your extra contribution will be refunded with your purchase.',
  },
  ar: {
    title: 'ادعم مبادرة فينيكس للكتب',
    description: 'يمكنك إضافة مساهمة اختيارية إلى طلبك. يبدأ سعر كل كتاب من ٥ دولارات، والمساهمة الإضافية اختيارك بالكامل.',
    none: 'بدون إضافة', custom: 'مبلغ آخر', label: 'المساهمة الإضافية (دولار أمريكي)',
    line: 'مساهمة اختيارية', books: 'الكتب', delivery: 'التوصيل', total: 'الإجمالي',
    hint: 'أدخل مبلغًا حتى ١٬٠٠٠ دولار، بمنزلتين عشريتين كحد أقصى.',
    error: 'أدخل مبلغًا بين ٠ و١٬٠٠٠ دولار، بمنزلتين عشريتين كحد أقصى.',
    refund: 'إذا أُلغي طلبك قبل تنفيذه، تُعاد مساهمتك الإضافية مع مبلغ الشراء.',
  },
} as const;

// Accept Arabic digits and decimal separator without accepting signs, exponents,
// thousands separators or silently rounding a customer's money.
export function parseContribution(value: string): number | null {
  const normalized = value.trim().replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776)).replace('٫', '.');
  if (!normalized) return 0;
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= MAX_CONTRIBUTION_CENTS ? cents : null;
}

export type SavedBookPricing = { priceCents: number; deliveryFeeCents?: number; contributionCents?: number };
export function bookPriceLines(order: SavedBookPricing, locale: string) {
  const t = contributionCopy[locale === 'ar' ? 'ar' : 'en'];
  const extra = order.contributionCents ?? 0, delivery = order.deliveryFeeCents ?? 0;
  const money = (cents: number) => `${(cents / 100).toFixed(2)} USD`;
  return [
    { label: t.books, value: money(order.priceCents - delivery - extra) },
    { label: t.delivery, value: money(delivery) },
    { label: t.line, value: money(extra) },
    { label: t.total, value: money(order.priceCents) },
  ];
}
