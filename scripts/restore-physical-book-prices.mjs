// Inspect by default. Apply only as part of the coordinated $5 rollout.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { createPrismaAdapter } from '../src/lib/prisma-adapter.mjs';
const args = process.argv.slice(2), envIndex = args.indexOf('--env');
if (envIndex >= 0) {
  if (!args[envIndex + 1]) throw Error('--env requires a file');
  if (dotenv.config({ path: args[envIndex + 1], override: true, quiet: true }).error) throw Error('Cannot load environment file');
}
const db = new PrismaClient({ adapter: createPrismaAdapter() });
const signature = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function protectedAmounts(tx) {
  return signature({
    ebooks: await tx.ebook.findMany({ select: { id: true, priceCents: true }, orderBy: { id: 'asc' } }),
    bookOrders: await tx.bookOrder.findMany({ select: { id: true, priceCents: true, deliveryFeeCents: true, contributionCents: true, currency: true }, orderBy: { id: 'asc' } }),
    ebookOrders: await tx.ebookOrder.findMany({ select: { id: true, priceCents: true }, orderBy: { id: 'asc' } }),
    payments: await tx.bookWhishPayment.findMany({ select: { id: true, snapshot: true, requestHash: true }, orderBy: { id: 'asc' } }),
    cardAttempts: await tx.cybersourceLiveAttempt.findMany({ select: { id: true, amountCents: true }, orderBy: { id: 'asc' } }),
  });
}
try {
  const result = await db.$transaction(async tx => {
    const inventory = await tx.bookInventoryItem.findMany({ select: { id: true, priceCents: true, currency: true }, orderBy: { id: 'asc' } });
    if (inventory.some(row => row.currency !== 'USD' || ![500, 900].includes(row.priceCents))) throw Error('Unexpected inventory price/currency; review before rollout');
    const targets = inventory.filter(row => row.priceCents === 900);
    const before = await protectedAmounts(tx);
    const report = { mode: args.includes('--apply') ? 'apply' : 'inspect', inventoryCount: inventory.length, toUpdate: targets.length, alreadyFiveDollars: inventory.length - targets.length, oldPriceCents: 900, newPriceCents: 500 };
    if (!args.includes('--apply') || !targets.length) return report;
    const directory = resolve('.price-change-backups');
    await mkdir(directory, { recursive: true });
    const backup = resolve(directory, `restore-five-${new Date().toISOString().replaceAll(':', '-')}.json`);
    await writeFile(backup, JSON.stringify({ createdAt: new Date().toISOString(), targets, protectedAmountsSignature: before }, null, 2), { flag: 'wx' });
    const updated = await tx.bookInventoryItem.updateMany({ where: { id: { in: targets.map(row => row.id) }, priceCents: 900, currency: 'USD' }, data: { priceCents: 500 } });
    if (updated.count !== targets.length || await tx.bookInventoryItem.count({ where: { OR: [{ currency: { not: 'USD' } }, { priceCents: { not: 500 } }] } })) throw Error('Inventory changed during rollout; rolled back');
    if (await protectedAmounts(tx) !== before) throw Error('Protected amounts changed; rolled back');
    return { ...report, updated: updated.count, protectedAmountsUnchanged: true, backup };
  }, { isolationLevel: 'Serializable', maxWait: 10000, timeout: 30000 });
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Price restore stopped:', error.code || error.name, String(error.message).split('\n').at(-1));
  process.exitCode = 1;
} finally { await db.$disconnect(); }
