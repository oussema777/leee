import { bookPriceLines, type SavedBookPricing } from '@/lib/book-orders/contribution';

export function BookPriceBreakdown({ order, locale }: { order: SavedBookPricing; locale: string }) {
  return <dl dir={locale === 'ar' ? 'rtl' : 'ltr'} className="space-y-3 text-sm" data-testid="book-price-breakdown">
    {bookPriceLines(order, locale).map((line, index) => <div key={line.label} className={`flex items-baseline justify-between gap-4 ${index === 3 ? 'border-t border-current/15 pt-3 font-bold' : ''}`}>
      <dt>{line.label}</dt><dd className="shrink-0 tabular-nums"><bdi>{line.value}</bdi></dd>
    </div>)}
  </dl>;
}
