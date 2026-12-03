// Placeholder / unconfirmed content still in the site, in one list. Logged as a console warning in
// development (components/dev/PlaceholderWarning). The full launch list is LAUNCH_CHECKLIST.md.
import { projects } from './projects';
import { site, trust } from './site';

export function placeholderContent(): string[] {
  const out: string[] = [];
  for (const p of projects.filter((x) => x.isPlaceholder)) out.push(`project "${p.name}" (${p.slug}): placeholder, AI-generated image ${p.image}`);
  const hidden = trust.badges.filter((b) => !b.confirmed).map((b) => b.label);
  if (hidden.length) out.push(`badges hidden until confirmed: ${hidden.join(', ')}`);
  if (trust.badgesArePlaceholders) out.push('credential badges are text, not the VELUX / BBB logo files');
  if (site.yearsInBusiness === null) out.push('years in business unconfirmed (hidden everywhere)');
  out.push('privacy and terms pages are placeholder text');
  return out;
}
