import { randomBytes, randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
// All data access in this suite must use the explicitly injected local client.
vi.mock('@/lib/db', () => ({ db: {} }));
import { createPrismaAdapter } from '../prisma-adapter.mjs';
import { createLiveBookOrder } from '../cybersource/live-book-order';
import { createLiveWhishBookOrder } from '../whish-pay/live-book-order';
import { finalizeLiveCapture } from '../cybersource/live-finalize';
import { prepareCardMail } from '../cybersource/live-mail';
import { bookOrderSchema } from './validation';
import { requestHash } from './whish-server';
import { recordBookRefund } from './refund';
import { shippingCollection } from '../aramex/preparation';

const url = process.env.BOOK_CONTRIBUTION_TEST_DATABASE_URL;
if (url && url !== 'postgresql://postgres@127.0.0.1:55443/contributions_test') throw Error('Dedicated local contribution DB required');
const db = new PrismaClient({ adapter: createPrismaAdapter(url || 'postgresql://postgres@127.0.0.1:55443/contributions_test') });
const env = { CYBERSOURCE_LIVE_ORDER_CREATION_ENABLED: 'true', CYBERSOURCE_LIVE_MERCHANT_ID: 'local-only', WHISH_PAY_LIVE_ENABLED: 'true', WHISH_PAY_LIVE_CHANNEL: 'local-only', WHISH_PAY_LIVE_SECRET: 'fixture', WHISH_PAY_LIVE_WEBSITE_URL: 'theleeexperience.com', WHISH_PAY_LIVE_PUBLIC_ORIGIN: 'https://www.theleeexperience.com' };
const ids: string[] = [];
const token = () => randomBytes(32).toString('hex');
function input(method: 'BANK_AUDI' | 'WHISH', extra?: number) {
  return { locale: 'en', package: 'SINGLE', purpose: 'SELF', selectionMode: 'CUSTOM', selectedBookIds: ['contribution-preview-1'], selectedEditions: [{ bookId: 'contribution-preview-1', editionId: 'contribution-preview-1-edition' }], customerName: 'Integration purchaser', customerEmail: 'buyer@example.invalid', customerPhone: '70123456', fulfillmentMethod: 'DELIVERY', governorate: 'BEIRUT', area: 'Beirut', detailedAddress: 'Local fixture', paymentMethod: method, termsAccepted: true, paymentAccessToken: token(), ...(extra === undefined ? {} : { contributionCents: extra }) };
}
async function save(method: 'BANK_AUDI' | 'WHISH', raw: unknown) {
  const result = await (method === 'BANK_AUDI' ? createLiveBookOrder : createLiveWhishBookOrder)(db, raw, env);
  if (!ids.includes(result.id)) ids.push(result.id);
  return result;
}
describe.skipIf(!url)('contributions through real PostgreSQL transactions', () => {
  beforeAll(() => {
    vi.stubGlobal('fetch', vi.fn(() => { throw Error('Network calls forbidden in contribution integration tests'); }));
    vi.stubEnv('CYBERSOURCE_LIVE_FULFILLMENT_ENABLED', 'true');
  });
  afterAll(async () => { await db.$disconnect(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  for (const method of ['BANK_AUDI', 'WHISH'] as const) {
    it(`${method}: double-click saves one charge, includes the extra and reserves once`, async () => {
      const before = await db.bookInventoryEdition.findUniqueOrThrow({ where: { id: 'contribution-preview-1-edition' } });
      const raw = input(method, 525);
      const [a, b] = await Promise.all([save(method, raw), save(method, raw)]);
      expect(a).toEqual(b); expect(a.amountCents).toBe(1425);
      const order = await db.bookOrder.findUniqueOrThrow({ where: { id: a.id }, include: { whishPayment: true } });
      expect(order).toMatchObject({ priceCents: 1425, contributionCents: 525, deliveryFeeCents: 400 });
      expect(order.whishPayment?.snapshot).toMatchObject({ amountCents: 1425 });
      expect((await db.bookInventoryEdition.findUniqueOrThrow({ where: { id: before.id } })).stockQuantity).toBe(before.stockQuantity - 1);
      await expect(save(method, { ...raw, contributionCents: 200 })).rejects.toThrow('REPLAY_MISMATCH');
      if (method === 'BANK_AUDI') expect((await db.cybersourceLiveAttempt.findFirstOrThrow({ where: { bookOrderId: a.id } })).amountCents).toBe(1425);
    });
    it(`${method}: historic request without the new key resumes its saved $13 total`, async () => {
      const raw = input(method), a = await save(method, raw);
      const payment = await db.bookWhishPayment.findUniqueOrThrow({ where: { orderId: a.id } });
      expect(payment.requestHash).toBe(requestHash(bookOrderSchema.parse(raw)));
      expect(bookOrderSchema.parse(raw)).not.toHaveProperty('contributionCents');
      await db.bookOrder.update({ where: { id: a.id }, data: { priceCents: 1300 } });
      await db.bookWhishPayment.update({ where: { orderId: a.id }, data: { snapshot: { ...(payment.snapshot as object), amountCents: 1300 } } });
      await db.cybersourceLiveAttempt.updateMany({ where: { bookOrderId: a.id }, data: { amountCents: 1300 } });
      expect(await save(method, raw)).toMatchObject({ id: a.id, amountCents: 1300 });
    });
    it.each([['FIVE', 5, 2500], ['TEN_PLUS_ONE', 11, 5000], ['TWENTY_PLUS_TWO', 22, 10000]])(`${method}: curated %s bundle retains free books and adds only the chosen extra`, async (pack, count, base) => {
      const result = await save(method, { ...input(method, 200), package: pack, purpose: 'DONATION', selectionMode: 'LEE_CHOICE', selectedBookIds: [], selectedEditions: [], fulfillmentMethod: 'LEE_DISTRIBUTION' });
      const order = await db.bookOrder.findUniqueOrThrow({ where: { id: result.id } });
      expect(order).toMatchObject({ requestedBookCount: count, contributionCents: 200, deliveryFeeCents: 0, priceCents: Number(base) + 200 });
    });
    it(`${method}: invalid amounts do not create or reserve`, async () => {
      const before = await db.bookOrder.count();
      for (const contributionCents of [-1, 1.5, '500', 100001]) await expect(save(method, { ...input(method), contributionCents })).rejects.toThrow();
      expect(await db.bookOrder.count()).toBe(before);
    });
  }
  it('verified card capture, repeated callback and receipt preserve the exact contribution total', async () => {
    const order = await save('BANK_AUDI', input('BANK_AUDI', 525));
    const attempt = await db.cybersourceLiveAttempt.findFirstOrThrow({ where: { bookOrderId: order.id } });
    await db.cybersourceLiveAttempt.update({ where: { id: attempt.id }, data: { state: 'VERIFIED_CAPTURE', transactionId: randomUUID(), verifiedAt: new Date() } });
    expect(await finalizeLiveCapture(db, attempt.id)).toEqual({ state: 'APPLIED' });
    expect(await finalizeLiveCapture(db, attempt.id)).toEqual({ state: 'APPLIED' });
    expect(await db.bookOrder.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({ paymentStatus: 'PAID', priceCents: 1425, contributionCents: 525 });
    const mail = await prepareCardMail(db, { id: 'local', attemptId: attempt.id, event: 'PAYMENT_CONFIRMED' });
    expect(mail?.html).toContain('5.25 USD'); expect(mail?.html).toContain('14.25 USD');
    expect(mail?.html).toContain('Optional contribution');
  });
  it('database rejects a contribution larger than the saved total', async () => {
    await expect(db.bookOrder.update({ where: { id: ids[0] }, data: { contributionCents: 100000 } })).rejects.toThrow();
  });
  it('records only a full, confirmed external card refund and restores stock exactly once', async () => {
    const created = await save('BANK_AUDI', input('BANK_AUDI', 525));
    const order = await db.bookOrder.update({ where: { id: created.id }, data: { paymentStatus: 'PAID', status: 'CONFIRMED' } });
    await db.bookWhishPayment.update({ where: { orderId: order.id }, data: { state: 'VERIFIED' } });
    const qty = (await db.bookInventoryEdition.findUniqueOrThrow({ where: { id: 'contribution-preview-1-edition' } })).stockQuantity;
    const refund = { expectedUpdatedAt: order.updatedAt.toISOString(), amountCents: 1425, reference: 'LOCAL-REFUND-' + randomUUID(), confirmed: true };
    await expect(recordBookRefund(db, order.id, { ...refund, amountCents: 900 }, 'local-admin')).rejects.toThrow('full saved total');
    await expect(recordBookRefund(db, order.id, { ...refund, confirmed: false }, 'local-admin')).rejects.toThrow();
    await expect(recordBookRefund(db, order.id, { ...refund, expectedUpdatedAt: new Date(0).toISOString() }, 'local-admin')).rejects.toThrow('changed');
    const [a, b] = await Promise.all([recordBookRefund(db, order.id, refund, 'local-admin'), recordBookRefund(db, order.id, refund, 'local-admin')]);
    expect([a.recorded, b.recorded].sort()).toEqual([false, true]);
    expect(a.order).toMatchObject({ paymentStatus: 'REFUNDED', status: 'CANCELLED', contributionCents: 525, priceCents: 1425 });
    expect((await db.bookInventoryEdition.findUniqueOrThrow({ where: { id: 'contribution-preview-1-edition' } })).stockQuantity).toBe(qty + 1);
    expect((await db.bookWhishSettings.findUniqueOrThrow({ where: { id: 'book-completed-refund:' + order.id } })).config).toMatchObject({ amountCents: 1425, contributionCents: 525, reference: refund.reference, actor: 'local-admin' });
  });
  it('does not record provider-managed Whish, unpaid or fulfilled orders as refunded', async () => {
    const whish = await save('WHISH', input('WHISH', 200));
    const card = await save('BANK_AUDI', input('BANK_AUDI', 200));
    for (const [created, paymentStatus, status, message] of [[whish, 'PAID', 'CONFIRMED', 'provider review'], [card, 'PENDING', 'NEW', 'Only a paid'], [card, 'PAID', 'DISPATCHED', 'physical return']] as const) {
      const order = await db.bookOrder.update({ where: { id: created.id }, data: { paymentStatus, status } });
      await expect(recordBookRefund(db, order.id, { expectedUpdatedAt: order.updatedAt.toISOString(), amountCents: order.priceCents, reference: 'TEST-REFUND', confirmed: true }, 'admin')).rejects.toThrow(message);
    }
  });
  it('cash delivery collects the saved total including the contribution; prepaid delivery collects nothing', async () => {
    const created = await save('BANK_AUDI', input('BANK_AUDI', 525));
    const order = await db.bookOrder.findUniqueOrThrow({ where: { id: created.id }, include: { whishPayment: true } });
    expect(shippingCollection({ ...order, status: 'CONFIRMED', paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'PENDING' }).amountCents).toBe(1425);
    expect(shippingCollection({ ...order, status: 'CONFIRMED', paymentStatus: 'PAID', whishPayment: { state: 'VERIFIED' } }).amountCents).toBe(0);
  });
});
