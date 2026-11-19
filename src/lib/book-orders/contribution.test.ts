import { describe, expect, it } from 'vitest';
import { parseContribution, bookPriceLines, MAX_CONTRIBUTION_CENTS } from './contribution';
import { bookOrderSchema } from './validation';

describe('optional contribution money input', () => {
  it.each([['', 0], ['0', 0], ['2', 200], ['5.25', 525], [' 10.01 ', 1001], ['0.01', 1], ['1000.00', 100000], ['٥٫٢٥', 525], ['۱۲.۵۰', 1250]])('parses %s without rounding', (input, cents) => {
    expect(parseContribution(input)).toBe(cents);
  });
  it.each(['-1', '+2', '1e2', '1.234', '1,000', 'Infinity', 'NaN', '1000.01', '999999999999999999999', '.25', '5.', '2.3.4'])('rejects ambiguous or invalid money %s', input => {
    expect(parseContribution(input)).toBeNull();
  });
  it('keeps historical saved prices instead of recalculating using the new package price', () => {
    expect(bookPriceLines({ priceCents: 1300, deliveryFeeCents: 400 }, 'en').map(l => l.value)).toEqual(['9.00 USD', '4.00 USD', '0.00 USD', '13.00 USD']);
    expect(bookPriceLines({ priceCents: 1425, deliveryFeeCents: 400, contributionCents: 525 }, 'ar').map(l => l.value)).toEqual(['5.00 USD', '4.00 USD', '5.25 USD', '14.25 USD']);
  });
});

const input = { locale: 'en', package: 'SINGLE', purpose: 'SELF', selectionMode: 'CUSTOM', selectedBookIds: ['book'], selectedEditions: [{ bookId: 'book', editionId: 'edition' }], customerName: 'Buyer Test', customerPhone: '70123456', fulfillmentMethod: 'PICKUP', paymentMethod: 'CASH_ON_DELIVERY', termsAccepted: true };
describe('server contribution validation', () => {
  it.each([-1, 0.5, '500', null, true, MAX_CONTRIBUTION_CENTS + 1, Number.MAX_SAFE_INTEGER, Infinity, NaN])('rejects invalid cents %s', contributionCents => {
    expect(bookOrderSchema.safeParse({ ...input, contributionCents }).success).toBe(false);
  });
  it('preserves the omitted key in historic request fingerprints', () => {
    expect(bookOrderSchema.parse(input)).not.toHaveProperty('contributionCents');
    expect(bookOrderSchema.parse({ ...input, contributionCents: 0 })).toHaveProperty('contributionCents', 0);
  });
  it.each([0, 1, 525, MAX_CONTRIBUTION_CENTS])('accepts exact cents %s', contributionCents => {
    expect(bookOrderSchema.parse({ ...input, contributionCents }).contributionCents).toBe(contributionCents);
  });
});
