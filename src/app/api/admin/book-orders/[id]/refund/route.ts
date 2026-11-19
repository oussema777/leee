import { NextRequest } from 'next/server';
import { db } from '@/lib/db';
import { privateJson, withPaymentAdmin } from '@/lib/book-orders/whish-server';
import { bookRefundSchema, recordBookRefund } from '@/lib/book-orders/refund';
import { sendWhishOrderEmail } from '@/lib/book-orders/whish-email';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await withPaymentAdmin(request);
  if ('error' in auth) return auth.error!;
  const input = bookRefundSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return privateJson({ error: 'Confirm the completed full refund and enter its reference.' }, 400);
  try {
    const { order, recorded } = await recordBookRefund(db, (await params).id, input.data, auth.session.userId);
    if (recorded && order.customerEmail) await sendWhishOrderEmail({ to: order.customerEmail, locale: order.locale,
      reference: order.reference, amountCents: order.priceCents, contributionCents: order.contributionCents,
      deliveryFeeCents: order.deliveryFeeCents, kind: 'REFUND', note: `Refund reference: ${input.data.reference}`,
    });
    return privateJson({ success: true });
  } catch (error) {
    const allowed = ['Order not found.', 'Use the payment provider review for this order.', 'Refund the full saved total, including delivery and the optional contribution.', 'A refund is already recorded. Reload this order.', 'This order changed. Reload it before recording a refund.', 'Only a paid order can be recorded as refunded.', 'Arrange and record the physical return before refunding a fulfilled order.'];
    return privateJson({ error: error instanceof Error && allowed.includes(error.message) ? error.message : 'Could not record the refund. Reload the order and check its status.' }, 409);
  }
}
