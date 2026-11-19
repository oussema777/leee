import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { SignJWT } from 'jose';
import { createPrismaAdapter } from '../src/lib/prisma-adapter.mjs';
const origin = process.env.CONTRIBUTION_PREVIEW_ORIGIN || 'http://localhost:3021';
if (!/^http:\/\/localhost:302[12]$/.test(origin)) throw Error('Local origin required');
const url = process.env.BOOK_CONTRIBUTION_TEST_DATABASE_URL;
if (url !== 'postgresql://postgres@127.0.0.1:55443/contributions_test') throw Error('Dedicated local database required');
const db = new PrismaClient({ adapter: createPrismaAdapter(url) });
const source = await readFile('src/components/sections/books/BookDetailExperience.tsx', 'utf8');
const text = (key, locale) => [...source.matchAll(new RegExp(`\\b${key}: "([^"]+)"`, 'g'))][locale === 'ar' ? 1 : 0][1];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
await mkdir('.impeccable/contributions', { recursive: true });
async function open(locale, width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', extraHTTPHeaders: { 'x-forwarded-for': `192.0.2.${Math.floor(Math.random() * 200) + 1}` } });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`${origin}/${locale}/books/contribution-preview-1`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(label => [...document.querySelectorAll('button')].some(button => button.textContent.trim() === label && Object.keys(button).some(key => key.startsWith('__reactProps'))), text('order', locale), { timeout: 60000 });
  await page.getByRole('button', { name: text('order', locale), exact: true }).click();
  return page;
}
async function submit(page, total, extra) {
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('checkout-total')).toHaveText(`$${(total / 100).toFixed(2)}`);
  await dialog.locator('input[name="customerName"]').fill('Local scenario purchaser');
  await dialog.locator('input[name="customerPhone"]').fill('70123456');
  await dialog.locator('input[type="checkbox"]').last().check();
  const [response] = await Promise.all([page.waitForResponse(r => r.url() === `${origin}/api/public/book-orders` && r.request().method() === 'POST', { timeout: 120000 }), dialog.locator('button[type="submit"]').click()]);
  assert.equal(response.status(), 201, await response.text());
  const result = await response.json();
  await expect(dialog.getByTestId('book-price-breakdown')).toContainText(`${(total / 100).toFixed(2)} USD`, { timeout: 30000 });
  const saved = await db.bookOrder.findUniqueOrThrow({ where: { id: result.id } });
  assert.equal(saved.priceCents, total); assert.equal(saved.contributionCents, extra);
  return saved;
}
try {
  if (!process.argv.includes('--payments-only')) {
  // Keyboard boundaries and Escape restore focus to the opener.
  const keyboard = await open('en', 1440), modal = keyboard.getByRole('dialog');
  await modal.focus(); await keyboard.keyboard.press('Shift+Tab');
  assert(await modal.evaluate(el => el.contains(document.activeElement)));
  await keyboard.keyboard.press('Tab');
  await expect(modal.getByRole('button', { name: 'Close order', exact: true })).toBeFocused();
  await keyboard.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(keyboard.getByRole('button', { name: 'Order this book', exact: true })).toBeFocused();
  await keyboard.close();
  for (const [packLabel, count, base] of [['fiveBooks', 5, 2500], ['tenBooks', 11, 5000], ['twentyBooks', 22, 10000]]) {
    const locale = count === 11 ? 'ar' : 'en', page = await open(locale), dialog = page.getByRole('dialog');
    await dialog.getByRole('button').filter({ hasText: text(packLabel, locale) }).first().click();
    await dialog.getByRole('button', { name: text('continue', locale), exact: true }).click();
    await dialog.getByRole('button', { name: new RegExp(text('donateTitle', locale)) }).click();
    await dialog.getByRole('button', { name: new RegExp(text('leeChoose', locale)) }).click();
    await dialog.getByRole('button', { name: text('continue', locale), exact: true }).click();
    await expect(dialog.locator('form')).toBeVisible();
    await dialog.getByRole('radio', { name: '+$2', exact: true }).locator('..').click();
    const saved = await submit(page, base + 200, 200);
    assert.equal(saved.requestedBookCount, count); assert.equal(saved.deliveryFeeCents, 0); assert.equal(saved.fulfillmentMethod, 'LEE_DISTRIBUTION');
    console.log(`PASS: ${locale} curated ${count}-book bundle, optional extra, free delivery, saved order.`);
    await page.close();
  }
  const gift = await open('en'), dialog = gift.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click();
  await dialog.getByRole('button', { name: /Send as a gift/ }).click();
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(dialog.locator('form')).toBeVisible();
  await dialog.locator('[name="recipientName"]').fill('Gift recipient');
  await dialog.locator('[name="recipientPhone"]').fill('70123456');
  await dialog.locator('[name="governorate"]').selectOption('BEIRUT');
  await dialog.locator('[name="area"]').fill('Beirut');
  await dialog.locator('[name="detailedAddress"]').fill('Local fixture street, building 1');
  const giftOrder = await submit(gift, 900, 0);
  assert.equal(giftOrder.paymentMethod, 'CASH_ARRANGEMENT'); assert.equal(giftOrder.deliveryFeeCents, 400);
  assert.equal((await gift.request.post(`${origin}/api/admin/book-orders/${giftOrder.id}/refund`, { data: {} })).status(), 401);
  // Paid local fixture: exercise recording a completed refund through the actual admin UI.
  await db.bookOrder.update({ where: { id: giftOrder.id }, data: { paymentStatus: 'PAID', priceCents: 1425, contributionCents: 525 } });
  const adminToken = await new SignJWT({ userId: 'contribution-preview-admin', email: 'contribution-admin@example.invalid', role: 'ADMIN' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode('local-contribution-preview-only-not-a-production-secret'));
  await gift.context().addCookies([{ name: 'admin-token', value: adminToken, url: origin }]);
  const orderUrl = `${origin}/api/admin/book-orders/${giftOrder.id}`;
  const bypass = await gift.request.patch(orderUrl, { data: { status: 'CANCELLED', paymentStatus: 'REFUNDED' } });
  assert.equal(bypass.status(), 409); assert.match((await bypass.json()).error, /completed refund/);
  await db.bookOrder.update({ where: { id: giftOrder.id }, data: { status: 'DISPATCHED' } });
  const cancelShipped = await gift.request.patch(orderUrl, { data: { status: 'CANCELLED', paymentStatus: 'PAID' } });
  assert.equal(cancelShipped.status(), 409); assert.match((await cancelShipped.json()).error, /physical return/);
  await db.bookOrder.update({ where: { id: giftOrder.id }, data: { status: 'CONFIRMED' } });
  await gift.goto(`${origin}/admin/book-orders/${giftOrder.id}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await expect(gift.getByTestId('book-price-breakdown')).toBeVisible({ timeout: 60000 });
  await gift.locator('summary').filter({ hasText: 'Record a completed refund' }).click();
  await gift.getByLabel('Refund reference', { exact: true }).fill('LOCAL-REFUND-BROWSER');
  await gift.getByLabel('I verified that the full amount, including the optional contribution, was returned.', { exact: true }).check();
  const [refundResponse] = await Promise.all([gift.waitForResponse(r => r.url().endsWith(`/book-orders/${giftOrder.id}/refund`), { timeout: 60000 }), gift.getByRole('button', { name: 'Record completed refund', exact: true }).click()]);
  assert.equal(refundResponse.status(), 200, await refundResponse.text());
  const refunded = await db.bookOrder.findUniqueOrThrow({ where: { id: giftOrder.id } });
  assert.equal(refunded.paymentStatus, 'REFUNDED'); assert.equal(refunded.priceCents, 1425); assert.equal(refunded.contributionCents, 525);
  await expect(gift.getByRole('combobox', { name: 'Payment', exact: true })).toBeDisabled();
  const reversal = await gift.request.patch(orderUrl, { data: { status: 'CANCELLED', paymentStatus: 'PAID' } });
  assert.equal(reversal.status(), 409); assert.match((await reversal.json()).error, /cannot be changed/);
  await gift.screenshot({ path: '.impeccable/contributions/refund-admin-mobile.png', fullPage: true });
  await gift.close();
  console.log('PASS: gift delivery at $9 without extra; unauthenticated refund rejected; completed full cash refund recorded through admin UI.');
  }
  // Provider UI uses real saved orders and authenticated payment summaries.
  // Only the provider-status boundary is simulated; no external provider is contacted.
  for (const [method, locale] of [['WHISH', 'ar'], ['BANK_AUDI', 'en']]) {
    const access = randomBytes(32).toString('hex'), reference = 'LEE-BK-UI-' + randomUUID().replaceAll('-', '').toUpperCase();
    const snapshot = { provider: method === 'WHISH' ? 'WHISH_PAY' : 'CYBERSOURCE', environment: 'PRODUCTION', testMode: false, amountCents: 1425, currency: 'USD', supportPhone: '9613600747', channel: 'local-only', merchantId: 'local-only', stockReservation: 'NOT_REQUIRED' };
    await db.bookOrder.create({ data: { reference, locale, package: 'SINGLE', purpose: 'SELF', selectionMode: 'CUSTOM', requestedBookCount: 1, priceCents: 1425, deliveryFeeCents: 400, contributionCents: 525, customerName: 'Local payment UI', customerPhone: '70123456', fulfillmentMethod: 'DELIVERY', paymentMethod: method, whishPayment: { create: { accessTokenHash: createHash('sha256').update(access).digest('hex'), requestHash: 'local-fixture', expiresAt: new Date(Date.now() + 86400000), snapshot } } } });
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
    page.on('pageerror', e => errors.push(e.message));
    const endpoint = method === 'WHISH' ? '/whish-live' : '/live-card';
    let confirmed = false;
    await page.route(`**/api/public/book-orders/${reference}${endpoint}`, route => route.fulfill({ json: method === 'WHISH' ? { completed: confirmed, retryAllowed: false, attempt: confirmed ? { id: 'fixture', status: 'success', collectUrl: null, errorCode: null, uncertain: false } : null } : { completed: confirmed, review: false, pending: false, session: null, attempt: { id: 'fixture', state: confirmed ? 'APPLIED' : 'NOT_STARTED', transactionId: null, expiresAt: null } } }));
    await page.goto(`${origin}/${locale}/books/payment/${reference}#${access}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await expect(page.getByTestId('book-price-breakdown')).toContainText('14.25 USD', { timeout: 60000 });
    await expect(page.getByTestId('book-price-breakdown')).toContainText('5.25 USD');
    confirmed = true;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(method === 'WHISH' ? 'تم تأكيد الدفع' : 'Your order is confirmed', { timeout: 30000 });
    await expect(page.getByTestId('book-price-breakdown')).toContainText('14.25 USD');
    await page.screenshot({ path: `.impeccable/contributions/${method}-saved-payment-mobile.png`, fullPage: true });
    await page.close();
    console.log(`PASS: ${method} saved breakdown survives reload and simulated provider confirmation.`);
  }
  assert.deepEqual(errors, []);
} catch (error) {
  for (const context of browser.contexts()) for (const page of context.pages()) await page.screenshot({ path: '.impeccable/contributions/scenario-failure.png', fullPage: true }).catch(() => {});
  throw error;
} finally { await browser.close(); await db.$disconnect(); }
