import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ load: vi.fn(), check: vi.fn(), refund: vi.fn(), find: vi.fn(), create: vi.fn() }));
vi.mock('@/lib/db', () => ({ db: { $transaction: (fn: (tx: unknown) => unknown) => fn({ bookWhishSettings: { findUnique: mocks.find, create: mocks.create } }) } }));
vi.mock('@/lib/ebooks/server', () => ({ lock: vi.fn() }));
vi.mock('./live', () => ({ loadLiveAttempt: mocks.load, checkLiveWhish: mocks.check }));
vi.mock('./client', () => ({ liveConfig: () => ({ channel: 'fixture' }), whishClient: () => ({ refund: mocks.refund }), WhishError: class extends Error {} }));
import { refundLiveWhish } from './live-refund';
describe('full Whish refund includes the optional contribution', () => {
  afterEach(() => vi.unstubAllEnvs());
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubEnv('WHISH_PAY_LIVE_REFUNDS_ENABLED', 'true');
    mocks.find.mockResolvedValue(null);
    mocks.load.mockResolvedValue({ channel: 'fixture', status: 'success', order: { amountCents: 1425 }, request: { externalId: 'original-payment' } });
  });
  it('rejects a base-only refund amount before contacting the provider', async () => {
    await expect(refundLiveWhish('id', 'Cancelled before fulfilment', 'admin', 900)).rejects.toThrow('REFUND_REQUEST_INVALID');
    expect(mocks.refund).not.toHaveBeenCalled(); expect(mocks.check).not.toHaveBeenCalled();
  });
  it('refunds the original complete payment and requires provider confirmation', async () => {
    const initial = { channel: 'fixture', status: 'success', order: { amountCents: 1425 }, request: { externalId: 'original-payment' } };
    mocks.load.mockResolvedValueOnce(initial).mockResolvedValueOnce(initial).mockResolvedValueOnce({ ...initial, status: 'refunded' });
    expect(await refundLiveWhish('id', 'Cancelled before fulfilment', 'admin', 1425)).toEqual({ refunded: true });
    expect(mocks.refund).toHaveBeenCalledWith('original-payment', 'Cancelled before fulfilment');
    expect(mocks.check).toHaveBeenCalledTimes(2);
  });
  it('does not send a second refund after the provider confirms it', async () => {
    mocks.load.mockResolvedValue({ channel: 'fixture', status: 'refunded', order: { amountCents: 1425 }, request: { externalId: 'original-payment' } });
    expect(await refundLiveWhish('id', 'Cancelled', 'admin', 1425)).toEqual({ refunded: true });
    expect(mocks.refund).not.toHaveBeenCalled();
  });
});
