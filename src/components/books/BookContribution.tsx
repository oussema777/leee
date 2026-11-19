'use client';
import { useId, useRef } from 'react';
import { HeartHandshake } from 'lucide-react';
import { contributionCopy, parseContribution, SUGGESTED_CONTRIBUTIONS_CENTS } from '@/lib/book-orders/contribution';

export function BookContribution({ locale, choice, custom, onChoice, onCustom }: {
  locale: string; choice: number | 'custom'; custom: string;
  onChoice: (value: number | 'custom') => void; onCustom: (value: string) => void;
}) {
  const t = contributionCopy[locale === 'ar' ? 'ar' : 'en'];
  const id = useId(), input = useRef<HTMLInputElement>(null);
  const invalid = choice === 'custom' && parseContribution(custom) === null;
  return <section className="rounded-2xl border border-brand-blue/20 bg-white p-5">
    <h3 className="flex items-start gap-3 font-serif text-xl text-accent-navy"><HeartHandshake aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-brand-blue" />{t.title}</h3>
    <p id={`${id}-description`} className="mt-3 text-base leading-7 text-text-secondary">{t.description}</p>
    <fieldset aria-describedby={`${id}-description`} className="mt-5">
      <legend className="sr-only">{t.line}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {([0, ...SUGGESTED_CONTRIBUTIONS_CENTS, 'custom'] as const).map(value => <label key={value}
          className={`relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 px-3 py-2 text-center text-sm font-semibold transition focus-within:ring-4 focus-within:ring-brand-blue/20 ${choice === value ? 'border-brand-blue bg-brand-blue-light/40 text-accent-navy' : 'border-surface-tertiary text-text-secondary hover:border-brand-blue/50'} ${value === 'custom' ? 'col-span-2 sm:col-span-1' : ''}`}>
          <input type="radio" name="contributionChoice" value={value} checked={choice === value} className="sr-only"
            onChange={() => { onChoice(value); if (value === 'custom') requestAnimationFrame(() => input.current?.focus()); }} />
          {value === 0 ? t.none : value === 'custom' ? t.custom : <bdi>+${value / 100}</bdi>}
        </label>)}
      </div>
    </fieldset>
    {choice === 'custom' && <div className="mt-4">
      <label htmlFor={`${id}-amount`} className="text-sm font-semibold text-accent-navy">{t.label}</label>
      <div className="relative mt-2">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-4 flex items-center text-text-secondary">$</span>
        <input ref={input} id={`${id}-amount`} name="contributionAmount" type="text" inputMode="decimal" autoComplete="off"
          value={custom} maxLength={12} aria-invalid={invalid} aria-describedby={`${id}-hint`}
          onChange={event => { onCustom(event.target.value); event.currentTarget.setCustomValidity(parseContribution(event.target.value) === null ? t.error : ''); }}
          className={`h-12 w-full rounded-xl border bg-white ps-9 pe-4 text-base text-accent-navy outline-none focus:ring-4 focus:ring-brand-blue/10 ${invalid ? 'border-red-500' : 'border-surface-tertiary focus:border-brand-blue'}`} />
      </div>
      <p id={`${id}-hint`} role={invalid ? 'alert' : undefined} className={`mt-2 text-sm leading-6 ${invalid ? 'text-red-700' : 'text-text-secondary'}`}>{invalid ? t.error : t.hint}</p>
    </div>}
    <p className="mt-4 border-t border-surface-tertiary pt-4 text-sm leading-6 text-text-secondary">{t.refund}</p>
  </section>;
}
