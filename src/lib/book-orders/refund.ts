import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import { isLiveCardSnapshot } from '@/lib/cybersource/live-config';
import { lockOrder, releaseOrderStock } from './whish-server';

export const bookRefundSchema = z.object({
  expectedUpdatedAt: z.string().datetime(),
  amountCents: z.number().int().positive(),
  reference: z.string().trim().min(3).max(100),
  confirmed: z.literal(true),
}).strict();

// Records an already completed external refund. Never initiates a provider charge
// or refund, and never treats cancellation as proof that money was returned.
export async function recordBookRefund(db: Pick<PrismaClient, '$transaction'>, id: string, raw: unknown, actor: string) {
  const input = bookRefundSchema.parse(raw);
  return db.$transaction(async tx => {
    await lockOrder(tx, id);
    const order = await tx.bookOrder.findUnique({ where: { id }, include: { whishPayment: true } });
    if (!order) throw Error('Order not found.');
    if (order.currency !== 'USD' || order.reference.startsWith('LEE-TEST-') || order.paymentMethod === 'WHISH'
      || order.paymentMethod === 'BANK_AUDI' && !isLiveCardSnapshot(order.whishPayment?.snapshot)) throw Error('Use the payment provider review for this order.');
    if (input.amountCents !== order.priceCents) throw Error('Refund the full saved total, including delivery and the optional contribution.');
    const auditId = 'book-completed-refund:' + id;
    const previous = await tx.bookWhishSettings.findUnique({ where: { id: auditId } });
    if (previous) {
      const audit = previous.config as { reference: string; amountCents: number };
      if (order.paymentStatus === 'REFUNDED' && audit.reference === input.reference && audit.amountCents === input.amountCents) return { order, recorded: false };
      throw Error('A refund is already recorded. Reload this order.');
    }
    if (order.updatedAt.toISOString() !== input.expectedUpdatedAt) throw Error('This order changed. Reload it before recording a refund.');
    if (order.paymentStatus !== 'PAID') throw Error('Only a paid order can be recorded as refunded.');
    if (['DISPATCHED', 'COMPLETED'].includes(order.status)) throw Error('Arrange and record the physical return before refunding a fulfilled order.');
    const audit = { reference: input.reference, amountCents: order.priceCents, contributionCents: order.contributionCents, deliveryFeeCents: order.deliveryFeeCents, currency: order.currency, actor, recordedAt: new Date().toISOString(), source: 'STAFF_CONFIRMED_EXTERNAL_REFUND' };
    await tx.bookWhishSettings.create({ data: { id: auditId, updatedBy: actor, config: audit } });
    if (order.status !== 'CANCELLED') await releaseOrderStock(tx, order);
    if (order.whishPayment) await tx.bookWhishPayment.update({ where: { orderId: id }, data: {
      state: 'REFUNDED', reviewedAt: new Date(), reviewedBy: actor,
      customerNote: 'LEE recorded a completed refund of the full order total, including the optional contribution.',
      events: { create: { action: 'REFUND', actor, details: audit } },
    } });
    const updated = await tx.bookOrder.update({ where: { id }, data: {
      paymentStatus: 'REFUNDED', status: 'CANCELLED', reviewedAt: new Date(),
      adminNotes: [order.adminNotes, `Completed refund: ${input.reference}; ${(order.priceCents / 100).toFixed(2)} USD including ${(order.contributionCents / 100).toFixed(2)} USD optional contribution.`].filter(Boolean).join('\n'),
    } });
    return { order: updated, recorded: true };
  });
}
