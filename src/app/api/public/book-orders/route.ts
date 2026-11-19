import { bookPriceLines } from "@/lib/book-orders/contribution";
import { liveWhishEnabled } from '@/lib/whish-pay/client';
import { createLiveWhishBookOrder } from '@/lib/whish-pay/live-book-order';
import { getPaymentMethods, methodAllowed } from '@/lib/payment-methods';
import { whishCustomerAccess } from '@/lib/whish-pay/customer-config';
import { whishSnapshot } from '@/lib/whish-pay/policy';
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { renderNotification, sendNotificationEmail } from "@/lib/email";
import { sendWhishOrderEmail } from "@/lib/book-orders/whish-email";
import { formatBookOrderSummary, sendBookOrderCustomerEmail } from "@/lib/book-orders/customer-email";
import { BOOK_PACKAGES, deliveryFeeCents, type BookPackageKey, isFreeExtraIndex } from "@/lib/book-orders/config";
import { bookOrderSchema } from "@/lib/book-orders/validation";
import { makeSnapshot } from "@/lib/book-orders/whish-config";
import { cardSnapshot, customerTestAccess } from "@/lib/cybersource/customer-config";
import { expireWhishPayments, getWhishConfig, tokenHash, requestHash, paymentPath, privateJson } from "@/lib/book-orders/whish-server";

import { liveCustomerEnabled } from '@/lib/cybersource/live-config';
import { createLiveBookOrder } from '@/lib/cybersource/live-book-order';
import { boundedJson, InputTooLarge } from '@/lib/cybersource/bounded-input';
import { limited } from '@/lib/ebooks/server';
function orderReference() { return "LEE-BK-" + new Date().getFullYear() + "-" + crypto.randomUUID().slice(0, 8).toUpperCase(); }

export async function POST(request: NextRequest) {
  if (!rateLimit("book-order:" + clientIp(request), 10, 3600000)) return privateJson({ error: "Too many order attempts. Please try again later." }, 429);
  try {
    const parsed = bookOrderSchema.safeParse(await boundedJson(request));
    if (!parsed.success) return privateJson({ error: parsed.error.issues[0]?.message || "Please check your order details." }, 400);
    const input = parsed.data;
    if (input.website) return NextResponse.json({ reference: orderReference() }, { status: 201 });
    const isWhishLive = input.paymentMethod === 'WHISH' && liveWhishEnabled();
    const isWhishTest = !isWhishLive && input.paymentMethod === 'WHISH' && await whishCustomerAccess(request);
    if (!isWhishTest && !methodAllowed(await getPaymentMethods(), input.paymentMethod)) return privateJson({ error: 'This payment method is currently unavailable. Refresh checkout and choose another method.' }, 409);
    if (isWhishLive) {
      if (request.headers.get('origin') !== 'https://www.theleeexperience.com') return privateJson({ error: 'Open checkout on the LEE website.' }, 403);
      if (!await limited('whish-live-create:' + tokenHash(clientIp(request)), 10, 3600)) return privateJson({ error: 'Too many orders. Try again later.' }, 429);
      const live = await createLiveWhishBookOrder(db, input);
      return privateJson({ id: live.id, reference: live.reference, paymentUrl: paymentPath(input.locale, live.reference, input.paymentAccessToken!) }, 201);
    }
    if (input.paymentMethod === 'BANK_AUDI' && liveCustomerEnabled()) {
      if (request.headers.get('origin') !== 'https://www.theleeexperience.com') return privateJson({ error: 'Open checkout on the LEE website.' }, 403);
      if (!await limited('live-book-create:' + tokenHash(clientIp(request)), 10, 3600)) return privateJson({ error: 'Too many order attempts. Please try again later.' }, 429);
      const live = await createLiveBookOrder(db, input);
      return privateJson({ id: live.id, reference: live.reference, paymentUrl: paymentPath(input.locale, live.reference, input.paymentAccessToken!) }, 201);
    }
    const isCardTest = input.paymentMethod === "BANK_AUDI";
    const isSandbox = isCardTest || isWhishTest;
    if (isCardTest && !(await customerTestAccess(request))) return privateJson({ error: "Card testing is available only to signed-in payment administrators." }, 403);
    const manual = input.paymentMethod === "WHISH" || input.paymentMethod === "BANK_AUDI";
    const hash = manual ? tokenHash(input.paymentAccessToken!) : null;
    const fingerprint = requestHash(input);
    const replay = async () => {
      if (!hash) return null;
      const p = await db.bookWhishPayment.findUnique({ where: { accessTokenHash: hash }, include: { order: { select: { id: true, reference: true, locale: true } } } });
      if (!p) return null;
      if (p.requestHash !== fingerprint) return privateJson({ error: "This payment session belongs to another order. Start a new checkout." }, 409);
      return privateJson({ id: p.order.id, reference: p.order.reference, paymentUrl: paymentPath(p.order.locale, p.order.reference, input.paymentAccessToken!) });
    };
    const existing = await replay();
    if (existing) return existing;
    const packageKey = input.package as BookPackageKey;
    const pack = BOOK_PACKAGES[packageKey];
    const delivery = deliveryFeeCents(packageKey, input.fulfillmentMethod);
    const total = pack.priceCents + delivery + (input.contributionCents ?? 0);
    const config = input.paymentMethod === "WHISH" ? await getWhishConfig() : null;
    const snapshot = isWhishTest ? whishSnapshot(total) : config ? makeSnapshot(config, total) : isCardTest ? cardSnapshot(total) : null;
    if (manual && !snapshot) return privateJson({ error: "This payment method is currently unavailable. Please choose cash or try again later." }, 409);
    if (!isSandbox) await expireWhishPayments().catch(() => console.error("Book reservation cleanup unavailable"));
    let order;
    let selectedTitles: string[] = [];
    try {
      order = await db.$transaction(async tx => {
        const selected = input.selectedBookIds.length ? await tx.bookInventoryItem.findMany({
          where: { id: { in: input.selectedBookIds }, isPublished: true },
          select: { id: true, title: true, titleAr: true, status: true, stockQuantity: true },
        }) : [];
        if (selected.length !== input.selectedBookIds.length || selected.some(b => b.status !== "AVAILABLE" || b.stockQuantity < 1)) throw Error("BOOK_UNAVAILABLE");
        const selectedEditions = input.selectedEditions.length ? await tx.bookInventoryEdition.findMany({
          where: { id: { in: input.selectedEditions.map((item) => item.editionId) }, active: true },
          select: { id: true, inventoryItemId: true, label: true, publicationYear: true, stockQuantity: true },
        }) : [];
        if (input.selectionMode === "CUSTOM" && (selectedEditions.length !== input.selectedEditions.length || selectedEditions.some((edition) => edition.stockQuantity < 1 || !input.selectedEditions.some((choice) => choice.bookId === edition.inventoryItemId && choice.editionId === edition.id)))) throw Error("BOOK_UNAVAILABLE");
        selectedTitles = selected.map(book => {
          const edition = selectedEditions.find((item) => item.inventoryItemId === book.id);
          const title = input.locale === "ar" ? book.titleAr || book.title : book.title;
          return edition ? `${title} — ${edition.label || (input.locale === "ar" ? "الطبعة القياسية" : "Standard edition")}${edition.publicationYear ? ` (${edition.publicationYear})` : ""}` : title;
        });
        const donorAllocationIds = new Map<string, string>();
        if (input.selectionMode === "CUSTOM" && !isSandbox) {
          for (const choice of [...input.selectedEditions].sort((a, b) => a.editionId.localeCompare(b.editionId))) {
            const editionReserved = await tx.bookInventoryEdition.updateMany({ where: { id: choice.editionId, inventoryItemId: choice.bookId, active: true, stockQuantity: { gt: 0 } }, data: { stockQuantity: { decrement: 1 } } });
            if (editionReserved.count !== 1) throw Error("BOOK_UNAVAILABLE");
            const reserved = await tx.bookInventoryItem.updateMany({
              where: { id: choice.bookId, isPublished: true, status: "AVAILABLE", stockQuantity: { gt: 0 } },
              data: { stockQuantity: { decrement: 1 } },
            });
            if (reserved.count !== 1) throw Error("BOOK_UNAVAILABLE");
            const allocation = await tx.bookInventoryDonorAllocation.findFirst({
              where: { inventoryItemId: choice.bookId, stockQuantity: { gt: 0 } },
              orderBy: { createdAt: "asc" },
              select: { id: true },
            });
            if (allocation) {
              const allocationReserved = await tx.bookInventoryDonorAllocation.updateMany({ where: { id: allocation.id, stockQuantity: { gt: 0 } }, data: { stockQuantity: { decrement: 1 } } });
              if (allocationReserved.count !== 1) throw Error("BOOK_UNAVAILABLE");
              donorAllocationIds.set(choice.bookId, allocation.id);
            }
            await tx.bookInventoryItem.updateMany({ where: { id: choice.bookId, stockQuantity: 0 }, data: { status: "RESERVED" } });
          }
        }
        return tx.bookOrder.create({
          data: {
            reference: isSandbox ? (isWhishTest ? 'LEE-TEST-WHISH-' : 'LEE-TEST-') + crypto.randomUUID().replaceAll("-", "").toUpperCase() : orderReference(), locale: input.locale, package: packageKey, purpose: input.purpose,
            selectionMode: input.selectionMode, requestedBookCount: pack.totalBooks,
            priceCents: total, deliveryFeeCents: delivery, contributionCents: input.contributionCents ?? 0, currency: "USD",
            customerName: input.customerName, customerPhone: input.customerPhone, customerEmail: input.customerEmail || null,
            fulfillmentMethod: input.fulfillmentMethod, governorate: input.governorate || null,
            area: input.area || null, detailedAddress: input.detailedAddress || null,
            recipientName: input.recipientName || null, recipientPhone: input.recipientPhone || null,
            giftMessage: input.giftMessage || null, showSenderName: input.showSenderName,
            paymentMethod: input.paymentMethod, termsAccepted: input.termsAccepted, consentTextVersion: "book-order-v3-contribution",
            items: input.selectedBookIds.length ? { create: input.selectedBookIds.map((inventoryItemId, i) => ({ inventoryItemId, editionId: input.selectedEditions.find((item) => item.bookId === inventoryItemId)?.editionId, donorAllocationId: donorAllocationIds.get(inventoryItemId), isFreeExtra: isFreeExtraIndex(packageKey, i) })) } : undefined,
            ...(snapshot && hash ? { whishPayment: { create: {
              accessTokenHash: hash, requestHash: fingerprint, snapshot: snapshot as unknown as Prisma.InputJsonValue,
              expiresAt: new Date(Date.now() + (isSandbox ? 24 : config!.holdHours) * 3600000),
              events: { create: { action: "CREATED", actor: "customer", details: { amountCents: total, currency: "USD", method: input.paymentMethod } } },
            } } } : {}),
          },
          select: { id: true, reference: true },
        });
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && manual) {
        const response = await replay();
        if (response) return response;
      }
      throw e;
    }
    const privatePath = manual ? paymentPath(input.locale, order.reference, input.paymentAccessToken!) : null;
    if (!isSandbox) await Promise.all([sendNotificationEmail({
      subject: "New book order " + order.reference, replyTo: input.customerEmail,
      html: renderNotification("New book order", manual ? `Awaiting the purchaser's ${input.paymentMethod === "BANK_AUDI" ? "Bank Audi transfer" : "Whish payment"}. Do not mark paid until receipt is verified.` : "A new cash order is ready for review.", [
        { label: "Reference", value: order.reference }, { label: "Customer", value: input.customerName },
        { label: "Phone", value: input.customerPhone }, { label: "Email", value: input.customerEmail },
        { label: "Purpose", value: input.purpose },
        { label: "Book selection", value: input.selectionMode === "LEE_CHOICE" ? "LEE chooses suitable books" : selectedTitles.join(", ") },
        { label: "Recipient", value: input.recipientName }, { label: "Recipient phone", value: input.recipientPhone },
        { label: "Delivery address", value: [input.governorate, input.area, input.detailedAddress].filter(Boolean).join(", ") },
        { label: "Gift message", value: input.giftMessage }, { label: "Show sender name", value: input.showSenderName ? "Yes" : "No" },
        { label: "Books", value: String(pack.totalBooks) }, ...bookPriceLines({ priceCents: total, contributionCents: input.contributionCents ?? 0, deliveryFeeCents: delivery }, "en"),
        { label: "Payment", value: input.paymentMethod }, { label: "Fulfilment", value: input.fulfillmentMethod },
      ]),
    }), ...(input.customerEmail ? [privatePath
      ? sendWhishOrderEmail({
          to: input.customerEmail, locale: input.locale, reference: order.reference,
          amountCents: total, contributionCents: input.contributionCents ?? 0, deliveryFeeCents: delivery, kind: "CREATED", privatePath, method: input.paymentMethod === "BANK_AUDI" ? "BANK_AUDI" : "WHISH",
          bookSummary: formatBookOrderSummary({
            locale: input.locale, selectionMode: input.selectionMode,
            requestedBookCount: pack.totalBooks, bookTitles: selectedTitles,
          }),
        })
      : sendBookOrderCustomerEmail({
          to: input.customerEmail, locale: input.locale, reference: order.reference,
          amountCents: total, contributionCents: input.contributionCents ?? 0, deliveryFeeCents: delivery, fulfillmentMethod: input.fulfillmentMethod,
          selectionMode: input.selectionMode, requestedBookCount: pack.totalBooks,
          bookTitles: selectedTitles,
        })] : [])]);
    return privateJson({
      id: order.id, reference: order.reference,
      ...(privatePath ? { paymentUrl: privatePath } : {}),
    }, 201);
  } catch (e) {
    if (e instanceof InputTooLarge) return privateJson({ error: 'Request too large.' }, 413);
    if (e instanceof SyntaxError) return privateJson({ error: 'Invalid JSON.' }, 400);
    if (e instanceof Error && e.message === "BOOK_UNAVAILABLE") return privateJson({ error: "One of the selected books is no longer available. Please choose another." }, 409);
    console.error("Book order creation failed");
    return privateJson({ error: "We could not place your order. Please try again." }, 500);
  }
}
