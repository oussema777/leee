import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { SignJWT } from 'jose';
import { createPrismaAdapter } from '../src/lib/prisma-adapter.mjs';
const origin = process.env.CONTRIBUTION_PREVIEW_ORIGIN || 'http://localhost:3021';
if (!/^http:\/\/localhost:302[12]$/.test(origin)) throw Error('Local preview origin required');
const url = process.env.BOOK_CONTRIBUTION_TEST_DATABASE_URL;
if (url !== 'postgresql://postgres@127.0.0.1:55443/contributions_test') throw Error('Dedicated local contribution database required');
const db = new PrismaClient({ adapter: createPrismaAdapter(url) });
const source = await readFile('src/components/sections/books/BookDetailExperience.tsx', 'utf8');
const label = (key, locale) => [...source.matchAll(new RegExp(`\\b${key}: "([^"]+)"`, 'g'))][locale === 'ar' ? 1 : 0][1];
await mkdir('.impeccable/contributions', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
try {
  for (const locale of ['en', 'ar']) for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(`${origin}/${locale}/books?search=A%20new%20chapter`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    const catalogueBook = page.getByRole('article').filter({ has: page.locator(`a[href="/${locale}/books/contribution-preview-1"]`) });
    const price = new Intl.NumberFormat(locale === 'ar' ? 'ar-LB' : 'en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(5);
    await expect(catalogueBook.locator('dd').last()).toHaveText(price);
    await catalogueBook.locator(`a[href="/${locale}/books/contribution-preview-1"]`).last().click();
    const order = page.getByRole('button', { name: label('order', locale), exact: true });
    await expect(order).toBeVisible({ timeout: 60000 });
    await page.waitForFunction(text => [...document.querySelectorAll('button')].some(button => button.textContent.trim() === text && Object.keys(button).some(key => key.startsWith('__reactProps'))), label('order', locale), { timeout: 60000 });
    await order.click();
    const dialog = page.getByRole('dialog');
    for (const price of ['$5', '$25', '$50', '$100']) assert((await dialog.innerText()).includes(price));
    await dialog.getByRole('button', { name: label('continue', locale), exact: true }).click();
    await dialog.getByRole('button', { name: new RegExp(label('selfTitle', locale)) }).click();
    await dialog.getByRole('button', { name: label('continue', locale), exact: true }).click();
    await expect(dialog.locator('form')).toBeVisible();
    await expect(dialog.getByTestId('checkout-total')).toHaveText('$9.00');
    const none = dialog.getByRole('radio', { name: locale === 'ar' ? 'بدون إضافة' : 'No extra', exact: true });
    await expect(none).toBeChecked();
    await dialog.getByRole('button', { name: label('pickup', locale), exact: true }).click();
    await expect(dialog.getByTestId('checkout-total')).toHaveText('$5.00');
    await dialog.getByRole('radio', { name: '+$5', exact: true }).locator('..').click();
    await expect(dialog.getByTestId('checkout-total')).toHaveText('$10.00');
    await none.locator('..').click();
    await expect(dialog.getByTestId('checkout-total')).toHaveText('$5.00');
    await dialog.getByRole('radio', { name: locale === 'ar' ? 'مبلغ آخر' : 'Other amount', exact: true }).locator('..').click();
    const custom = dialog.locator('input[name="contributionAmount"]');
    await expect(custom).toBeFocused();
    for (const invalid of ['-1', '1.234', '1000.01', '1e2']) {
      await custom.fill(invalid);
      await expect(custom).toHaveAttribute('aria-invalid', 'true');
      await expect(dialog.locator('button[type="submit"]')).toBeDisabled();
      await expect(dialog.getByTestId('checkout-total')).toHaveText('—');
    }
    await custom.fill(locale === 'ar' ? '٥٫٢٥' : '5.25');
    await expect(custom).toHaveAttribute('aria-invalid', 'false');
    await expect(dialog.getByTestId('checkout-total')).toHaveText('$10.25');
    await dialog.locator('input[name="customerName"]').fill('Browser review purchaser');
    await dialog.locator('input[name="customerPhone"]').fill('70123456');
    // Go back and return: keep entered details and the explicit extra.
    await dialog.getByRole('button', { name: label('change', locale), exact: true }).click();
    await expect(dialog.getByRole('heading', { name: label('packageTitle', locale), exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: label('continue', locale), exact: true }).click();
    await expect(dialog.getByRole('heading', { name: label('purposeTitle', locale), exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: label('continue', locale), exact: true }).click();
    await expect(dialog.locator('input[name="customerName"]')).toHaveValue('Browser review purchaser');
    await expect(dialog.getByTestId('checkout-total')).toHaveText('$10.25');
    await expect(dialog.locator('form').locator('..')).toHaveCSS('opacity', '1');
    await dialog.locator('input[name="contributionAmount"]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `.impeccable/contributions/${locale}-${width}-contribution.png` });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Page overflows horizontally');
    assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'Dialog overflows horizontally');
    await dialog.locator('input[type="checkbox"]').last().check();
    const submit = dialog.locator('button[type="submit"]');
    await expect(submit).toContainText('$10.25');
    await submit.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `.impeccable/contributions/${locale}-${width}-submit.png` });
    await expect(submit).toBeEnabled({ timeout: 30000 });
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === `${origin}/api/public/book-orders` && r.request().method() === 'POST', { timeout: 120000 }),
      submit.click(),
    ]);
    assert.equal(response.status(), 201, await response.text());
    const result = await response.json();
    await expect(dialog).toContainText(result.reference);
    const saved = await db.bookOrder.findUniqueOrThrow({ where: { id: result.id } });
    assert.equal(saved.priceCents, 1025); assert.equal(saved.contributionCents, 525); assert.equal(saved.deliveryFeeCents, 0);
    assert.equal(saved.paymentMethod, 'CASH_ON_DELIVERY');
    const token = await new SignJWT({ userId: 'contribution-preview-admin', email: 'contribution-admin@example.invalid', role: 'ADMIN' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode('local-contribution-preview-only-not-a-production-secret'));
    await page.context().addCookies([{ name: 'admin-token', value: token, url: origin }]);
    await page.goto(`${origin}/admin/book-orders/${result.id}`, { waitUntil: 'networkidle', timeout: 120000 });
    await expect(page.getByTestId('book-price-breakdown')).toContainText('5.25 USD', { timeout: 60000 });
    await expect(page.getByTestId('book-price-breakdown')).toContainText('10.25 USD');
    await page.screenshot({ path: `.impeccable/contributions/${locale}-${width}-admin.png`, fullPage: true });
    console.log(JSON.stringify({ locale, width, orderId: result.id, savedTotal: 1025, savedContribution: 525, browserErrors: errors.length }));
    await page.close();
  }
  assert.deepEqual(errors, [], 'Browser runtime errors');
  assert.equal((await db.ebook.findUniqueOrThrow({ where: { slug: 'manal-366-days' } })).priceCents, 999);
} catch (error) {
  for (const context of browser.contexts()) for (const page of context.pages()) {
    await page.screenshot({ path: '.impeccable/contributions/failure.png', fullPage: true }).catch(() => {});
    console.error('Page:', page.url(), 'Runtime errors:', errors);
  }
  throw error;
} finally { await browser.close(); await db.$disconnect(); }
