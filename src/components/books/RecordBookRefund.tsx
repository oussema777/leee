'use client';
import { useState } from 'react';
import { adminPost } from '@/lib/admin-api';

export function RecordBookRefund({ id, updatedAt, amountCents, onRecorded }: { id: string; updatedAt: string; amountCents: number; onRecorded: () => Promise<void> }) {
  const [reference, setReference] = useState(''), [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function record() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await adminPost(`/book-orders/${id}/refund`, { expectedUpdatedAt: updatedAt, amountCents, reference, confirmed });
      await onRecorded();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not record the refund.'); }
    finally { setBusy(false); }
  }
  return <details className="mt-5 border-t border-gray-700 pt-4">
    <summary className="cursor-pointer text-sm font-semibold text-amber-200">Record a completed refund</summary>
    <p className="mt-3 text-sm leading-6 text-gray-300">First return the full USD {(amountCents / 100).toFixed(2)} through the original payment method. This includes the optional contribution. This form records the refund; it does not send money.</p>
    <label className="mt-4 block text-sm text-gray-300">Refund reference<input value={reference} onChange={e => setReference(e.target.value)} maxLength={100} className="mt-2 block min-h-12 w-full rounded-xl border border-gray-600 bg-[#0f172a] px-3 text-white" /></label>
    <label className="mt-4 flex items-start gap-3 text-sm leading-6 text-gray-300"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-1 h-4 w-4 shrink-0" />I verified that the full amount, including the optional contribution, was returned.</label>
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
    <button type="button" disabled={busy || !confirmed || reference.trim().length < 3} onClick={() => void record()} className="mt-4 min-h-12 rounded-xl border border-amber-400/50 px-4 py-3 text-sm font-semibold text-amber-200 disabled:opacity-50">{busy ? 'Recording…' : 'Record completed refund'}</button>
  </details>;
}
