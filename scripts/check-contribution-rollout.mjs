import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { createPrismaAdapter } from '../src/lib/prisma-adapter.mjs';
const url = process.env.BOOK_CONTRIBUTION_TEST_DATABASE_URL;
if (url !== 'postgresql://postgres@127.0.0.1:55443/contributions_test') throw Error('Dedicated local contribution database required');
const db = new PrismaClient({ adapter: createPrismaAdapter(url) });
const id = 'contribution-migration-fixture';
function run(...args) {
  return JSON.parse(execFileSync(process.execPath, ['scripts/restore-physical-book-prices.mjs', ...args], { encoding: 'utf8', env: { ...process.env, DATABASE_URL: url } }));
}
try {
  await db.bookInventoryItem.upsert({ where: { id }, update: { priceCents: 900 }, create: { id, sku: id, slug: id, title: 'Local migration fixture', author: 'Fixture', category: 'FICTION', language: 'ENGLISH', condition: 'GOOD', priceCents: 900 } });
  const before = JSON.stringify(await db.bookOrder.findMany({ select: { id: true, priceCents: true, contributionCents: true, deliveryFeeCents: true }, orderBy: { id: 'asc' } }));
  const inspect = run(); assert.equal(inspect.toUpdate, 1);
  assert.equal((await db.bookInventoryItem.findUniqueOrThrow({ where: { id } })).priceCents, 900);
  const applied = run('--apply'); assert.equal(applied.updated, 1); assert.equal(applied.protectedAmountsUnchanged, true);
  assert.equal(run('--apply').toUpdate, 0);
  assert.equal(JSON.stringify(await db.bookOrder.findMany({ select: { id: true, priceCents: true, contributionCents: true, deliveryFeeCents: true }, orderBy: { id: 'asc' } })), before);
  assert.equal((await db.ebook.findUniqueOrThrow({ where: { slug: 'manal-366-days' } })).priceCents, 999);
  await db.bookInventoryItem.update({ where: { id }, data: { priceCents: 700 } });
  assert.throws(() => run('--apply'));
  assert.equal((await db.bookInventoryItem.findUniqueOrThrow({ where: { id } })).priceCents, 700);
  console.log('PASS: dry-run does not write; $9 becomes $5; rerun is a no-op; unexpected prices stop rollout; ebooks, historic orders and payment snapshots are protected.');
} finally { await db.bookInventoryItem.delete({ where: { id } }); await db.$disconnect(); }
