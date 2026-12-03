import Link from 'next/link';
import { LogoMascot, LogoWordPros, LogoWordSkylight } from '@/components/ui/LogoPieces.generated';
import { site } from '@/content/site';

type Props = {
  className?: string;
  /** light: original colours. dark: "SKYLIGHT" in cream for dark backgrounds ("PROS" and the mascot unchanged) */
  tone?: 'light' | 'dark';
  /** a 1.5px cream ring behind the mascot (dark backgrounds where its navy outline disappears) */
  mascotOutline?: boolean;
};

/**
 * The logo lockup on one line: mascot, "SKYLIGHT", "PROS", the original artwork in three pieces
 * (components/ui/LogoPieces.generated, from scripts/build-logo.mjs). Sizes come from CSS
 * (globals.css → .logo-lockup): --mascot-h and --cap (the lettering's cap height). Both words share
 * one scale and a baseline; the lettering is centred on the mascot. Links home as one unit.
 * data-logo-piece marks each piece: the Home intro flies the glass logo's pieces onto the header's.
 */
export function LogoLockup({ className = '', tone = 'light', mascotOutline = false }: Props) {
  return (
    <Link href="/" className={'logo-lockup ' + className} aria-label={`${site.name}, home`}>
      <span className="logo-lockup-mascot" data-logo-piece="mascot">
        <LogoMascot outline={mascotOutline ? { px: 1.5, renderedHeight: 64 } : undefined} />
      </span>
      <span className="logo-lockup-words">
        <span className="logo-lockup-skylight" data-logo-piece="skylight">
          <LogoWordSkylight tone={tone} />
        </span>
        <span className="logo-lockup-pros" data-logo-piece="pros">
          <LogoWordPros />
        </span>
      </span>
    </Link>
  );
}
