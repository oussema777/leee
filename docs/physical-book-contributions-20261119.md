# Physical books: $5 plus an optional contribution

Branch: `books-five-contributions-20261119`, based on the verified November 12 release `c9d4c31`. Do not deploy the independently modified `leee-experience` checkout.

## Progress checkpoint — paused November 19, 2026

The user reviewed the local UI and said it looks good, then requested saving progress to resume later. **Do not deploy or push anything.** This restriction remains in force when resuming until the user explicitly changes it. No production deployment, remote push, production data change, external payment or real refund has been performed.

Implementation and local verification are complete as described below. This is ready for gateway acceptance testing, not an unconditional production sign-off. The user has been told that browser gateway confirmations were simulated and that 164 environment-dependent tests were skipped.

Resume in `leee-books-contributions`, on the branch above. A local Git checkpoint preserves the implementation, tests, SQL patch, rollout script and this document. Local-only database files, fonts, screenshots, logs and `.env.local` remain ignored on disk; do not add them to Git.

At pause, the user-requested dev server is running at `http://localhost:3021`, with the dedicated PostgreSQL database on `127.0.0.1:55443`. The preview book is `/en/books/contribution-preview-1` (or `/ar/books/contribution-preview-1`). Its HTTP response was verified as 200. Check whether these services are still running before starting another instance. The production-build preview on port 3022 has been stopped.

Next work when the user resumes:

1. Verify local branch/worktree status and preserve any intervening user changes.
2. Arrange approved gateway sandbox access and verify actual Whish/Audi successful, declined, cancelled and retried payments, callback handling and refund behavior. Keep sandbox and production credentials/data separate. Do not represent the simulated browser checks as external gateway verification.
3. Resolve the pre-existing Next.js security advisory and run appropriate regression/build checks for that change.
4. Review the remaining environment-dependent integration suites and run those applicable to release acceptance once their dedicated environments are available.
5. Prepare a release review only after those checks. Deployment, pushing, production migration and production inventory price changes remain unauthorized.

Audi/cash refunds are recorded only after staff returns the money externally. The new admin form does not initiate a gateway refund. Hosted Whish retains its existing provider-managed refund flow and enablement gate.

## Accepted behavior

- Physical books: $5; one delivered book: $9; pickup: $5.
- Existing bundles: 5 books for $25, 10 + 1 free for $50, 20 + 2 free for $100, with free bundle delivery.
- Optional extra per order, initially zero. Owner-approved purpose: “Support the Phoenix book initiative.” Suggested extras: $2, $5 and $10; custom amount also available.
- Custom money supports English, Arabic and Persian digits and the Arabic decimal separator. Amounts are validated as integer cents on the server, from zero to $1,000. The technical upper bound is disclosed beside the custom field. No amounts are silently rounded.
- One total is saved and passed to cash, Whish or Audi payment creation. `BookOrder.priceCents` remains the complete total; `contributionCents` and `deliveryFeeCents` provide the breakdown. Book subtotal is derived from saved values, never from current package configuration.
- Manal's ebook remains $9.99. Existing order and payment amounts are not rewritten. The new request field is optional, not defaulted by the parser, preserving historical payment-request fingerprints.

## Refund operation

For cancellation before fulfilment, return the contribution with the purchase. Cancelling alone does not transfer money.

- Hosted Whish keeps its provider-managed full refund and confirmation flow. The expected amount is the saved full total, including the contribution. Its existing enablement gate remains in force.
- For paid cash and live Audi orders, the admin can record a refund already completed through the original payment method. The form requires the full saved amount, a refund reference and explicit confirmation. It never calls a payment provider.
- The server requires an authenticated finance admin, checks the saved total and current order version, rejects unpaid/fulfilled/test/unsupported orders, writes an audit record, and releases stock only once. Repeated identical requests are idempotent. The record includes contribution, delivery, total, reference, actor and time.
- Refunds of dispatched/completed orders remain subject to the existing physical-return process. Manual historical Audi transfers are not enabled by this change.
- The ordinary admin PATCH cannot mark an order refunded without the dedicated review, or reverse a recorded refund.

## Local verification

All submitted browser orders use the isolated database `contributions_test` on `127.0.0.1:55443`. No production database, payment credentials, email delivery or shipping service is needed.

1. Generate Prisma client, create the isolated schema, and apply `prisma/patches/20261119_book_contributions.sql`.
2. Set `BOOK_CONTRIBUTION_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:55443/contributions_test` and run `node scripts/seed-contribution-preview.mjs`.
3. Run Vitest. The dedicated contribution integration suite uses that explicit URL; the older integration suites require their own separate environments. Set `DATABASE_URL` to the same local URL when running the complete suite.
4. Run the app on localhost:3021, then `node scripts/check-book-contributions-browser.mjs` and `node scripts/check-contribution-scenarios-browser.mjs`. `CONTRIBUTION_PREVIEW_ORIGIN=http://localhost:3022` selects a local production-build preview instead.
5. Run `node scripts/check-contribution-rollout.mjs` to exercise inspect/apply/reapply, protected prices, and rejection of unexpected inventory prices.

The provider-screen browser scenarios use real saved orders and authenticated payment-summary reads, with simulated provider-status responses. The database tests exercise actual order/payment persistence, stock reservation, concurrency, historical retries, capture finalization and refund records. These are not a claim of external gateway certification or a real-money smoke test.

Verified automated suite on November 19: **88 files / 790 tests passed; 17 files / 164 tests skipped**. The skipped legacy integration suites require their own separate database/service environments. The new contribution PostgreSQL integration suite ran, including simultaneous requests, capture finalization, stock restoration and full-refund recording. The inventory rollout rehearsal passed inspect/apply/reapply and rejected an unexpected price without changing protected amounts.

The final optimized production build completed successfully, including TypeScript and 141 static pages, after acknowledging the existing dependency advisory described below. Both browser scripts then passed against that build on localhost:3022:

- English and Arabic at 1440px and 390px: catalogue prices, default zero extra, delivery/pickup totals, preset/custom input, invalid amounts, back-navigation preservation, actual cash-order submission and admin saved totals. No browser runtime errors or horizontal overflow; screenshots visually reviewed.
- Keyboard containment, Escape and restored opener focus; all three curated bundles with their free books and delivery; gift delivery at $9 without an extra.
- Unauthenticated refund denial, ordinary PATCH refund bypass denial, dispatched cash cancellation denial, completed full cash refund through the admin UI, locked refunded status, and refund-reversal denial.
- Whish and Audi saved breakdowns across reload and simulated provider confirmation. No gateway calls or charges were made.

Screenshots and local logs are kept in ignored `.impeccable/contributions/`. Preview records remain only in the dedicated local test database. Local font-cache fixtures reuse prior release font binaries when Google Fonts is unreachable; they are not deployment configuration.

## Coordinated rollout (not executed by local development)

1. Verify the current production commit and reconcile intervening changes before preparing a deployment.
2. Apply the additive contribution SQL patch before running the new application code. Generate the matching Prisma client in the build.
3. Inspect inventory with `node scripts/restore-physical-book-prices.mjs --env <approved-environment-file>`; this is read-only by default. Unexpected currencies/prices stop the script.
4. Stage and validate the deployment; coordinate promotion and the inventory change. Only at rollout, add `--apply` to restore $9 physical inventory to $5. The script writes a backup, runs a serializable transaction, verifies ebook/order/payment amounts, and is safe to rerun.
5. Verify the catalogue, checkout, payment records and refund operation on the deployed version in both languages and at mobile/desktop sizes. Complete the required provider sandbox check with approved sandbox credentials before treating external gateway behavior as verified.

Rollback preserves the additive column and all new saved totals. If inventory must return to $9, restore only the targeted inventory records from the rollout backup after checking for concurrent edits. Never recalculate saved orders or remove contribution data from orders already placed.

## Existing environment finding

The installed Next.js CLI reports a known security vulnerability in the existing dependency version. `npm audit --omit=dev` confirms one affected production dependency, Next.js, at moderate severity, with two cache-related advisories: [GHSA-mfr8-8qww-v76h](https://github.com/advisories/GHSA-mfr8-8qww-v76h) and [GHSA-vc7v-qv4w-wrv8](https://github.com/advisories/GHSA-vc7v-qv4w-wrv8). This change does not upgrade the framework or establish whether the application is exposed to those specific cache patterns. Resolve the dependency advisory before a production release; dependency/security validation is separate from the contribution tests.
