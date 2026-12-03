import { Section } from '@/components/layout/Section';
import { site, trust } from '@/content/site';

/**
 * Placement: CENTER. Desktop: a centred, hairline-ruled row of credentials.
 * Pass 4 mobile: the 2×2 boxed grid read like a form, so phones get one slow horizontal marquee
 * of the items separated by small dots (reduced motion: a stacked list with hairline dividers).
 * The years item renders only once confirmed.
 */
export function TrustStrip({ tone = 'cream' }: { tone?: 'cream' | 'ink' }) {
  // TODO(client): years item hidden until site.yearsInBusiness is confirmed (open question 1)
  const items = trust.strip
    .filter((i) => !('years' in i && i.years) || site.yearsInBusiness)
    .map((i) => ('years' in i && i.years ? `${site.yearsInBusiness}+ Years` : i.label));
  const dark = tone === 'ink';
  const rule = dark ? 'border-cream-30' : 'border-ink-10';
  const run = (copy: number) => (
    <ul className="flex shrink-0 items-center" aria-hidden={copy > 0 || undefined}>
      {items.map((label) => (
        <li key={label} className="trust-item flex items-center whitespace-nowrap">
          <span className="px-u-16">{label}</span>
          <span aria-hidden="true" className={'h-[3px] w-[3px] rounded-full ' + (dark ? 'bg-cream-70' : 'bg-ink-60')} />
        </li>
      ))}
    </ul>
  );
  return (
    <Section align="center" tone={tone} aria-label="Credentials" data-trust className="py-u-48">
      <div className="grid-site max-md:hidden">
        <ul data-reveal="stagger" className={'col-span-full flex justify-center border-y md:col-span-10 md:col-start-2 ' + rule}>
          {items.map((label, i) => (
            <li key={label} className={'trust-item flex min-h-[72px] flex-1 basis-0 items-center justify-center px-u-16 py-u-16 text-center ' + 'border-l ' + rule + (i === 0 ? ' !border-l-transparent' : '')}>
              {label}
            </li>
          ))}
        </ul>
      </div>

      {/* phones: marquee (motion) / stacked hairline list (reduced motion) */}
      <div data-reveal="fade-up" className={'border-y py-u-16 md:hidden motion-reduce:hidden ' + rule}>
        <div data-marquee className="marquee flex w-max">
          {run(0)}
          {run(1)}
        </div>
      </div>
      <ul className={'hidden border-t px-gutter max-md:motion-reduce:block ' + rule}>
        {items.map((label) => (
          <li key={label} className={'trust-item border-b py-u-16 ' + rule}>
            {label}
          </li>
        ))}
      </ul>
    </Section>
  );
}
