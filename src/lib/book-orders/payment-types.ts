import type { WhishSnapshot } from "./whish-config";
import type { BankAudiSnapshot } from "./bank-audi-config";
import type { WhishState } from "./whish-policy";
export type PaymentSummary = {
  whishCheckout?: boolean; liveWhish?: boolean;
  cardCheckout?: boolean; liveCard?: boolean; reference: string; method?: "WHISH" | "BANK_AUDI"; state: WhishState; orderStatus: string; amountCents: number; currency: string;
  contributionCents?: number; deliveryFeeCents?: number;
  bookCount: number; fulfillmentMethod: string; expiresAt: string; submittedAt: string | null;
  customerNote: string | null; submittedReference: string | null; supportPhone: string;
  instructions: (WhishSnapshot & Partial<BankAudiSnapshot>) | null;
  selectionMode?: string;
  books?: { id: string; title: string; titleAr: string | null; author: string | null; authorAr: string | null; editionLabel: string | null; editionYear: number | null; coverImageUrl: string | null; isFreeExtra: boolean }[];
};
export type AdminWhishPayment = {
  id: string; state: WhishState; updatedAt: string; expiresAt: string;
  submittedReference: string | null; senderPhone: string | null; submittedAt: string | null;
  verifiedReference: string | null; customerNote: string | null; reviewedBy: string | null; reviewedAt: string | null;
  snapshot: WhishSnapshot & Partial<BankAudiSnapshot>;
  events: { id: string; action: string; actor: string; createdAt: string; details: Record<string, unknown> }[];
};
