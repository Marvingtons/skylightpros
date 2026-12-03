import Link from 'next/link';
import { LogoHead } from '@/components/home/LogoMark.generated';
import { site } from '@/content/site';

/**
 * Text wordmark: "SKYLIGHT PROS" in the display serif, tracked 0.18em, with an optional tiny
 * "SAN DIEGO" in the sans centred beneath it.
 */
export function Logo({ sub = true, className = '' }: { sub?: boolean; className?: string }) {
  return (
    <span className={'inline-flex flex-col items-center leading-none ' + className}>
      <span className="logo-word">{site.wordmark}</span>
      {sub && <span className="logo-sub">San Diego</span>}
    </span>
  );
}

/**
 * Header / footer lockup: the one-colour head mark (LogoHead, currentColor) 10px left of the serif
 * wordmark, linked home as one unit. A two-row grid: the mark is centred on the "SKYLIGHT PROS" line
 * only (row 1), and "SAN DIEGO" sits under the wordmark (row 2). The mark's height comes from
 * `--mark-h` (globals.css → .logo-lockup). `compact` drops the "SAN DIEGO" line.
 * The header's mark carries data-header-mark: the Home intro flies the glass's head onto it.
 */
export function LogoLockup({ className = '', compact = false, header = false }: { className?: string; compact?: boolean; header?: boolean }) {
  return (
    <Link href="/" className={'logo-lockup ' + className} aria-label={`${site.name}, home`} data-compact={compact || undefined}>
      <span className="logo-mark-slot" data-header-mark={header || undefined}>
        <LogoHead className="logo-mark" />
      </span>
      <span className="logo-word" data-logo-word>
        {site.wordmark}
      </span>
      {!compact && (
        <span className="logo-sub" data-logo-word>
          San Diego
        </span>
      )}
    </Link>
  );
}
