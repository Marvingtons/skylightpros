// Generates the logo components from the traced mascot logo SVG.
//   node scripts/build-logo.mjs [path/to/logo.svg] [--precision=0]
// src/components/home/LogoArt.generated.tsx (Home intro only):
//   LogoFull: the logo in three groups (mascot, "SKYLIGHT", "PROS"), all original fills, in the
//   source's coordinates. LogoLines: every subpath of the FIRST TWO paths, stroke only,
//   pathLength 1 (drawn on with stroke-dashoffset).
// src/components/ui/LogoPieces.generated.tsx (site header / footer, every page):
//   LogoMascot, LogoWordSkylight, LogoWordPros: the same three pieces as standalone full-colour
//   <svg>s, each in a tight viewBox (its own *_BOX, in source coordinates).
// A subpath is lettering when its starting point, in source coordinates, has x > LETTER_MIN.x AND
// y > LETTER_MIN.y; everything else is mascot. Lettering subpaths are split into the two rows at
// the largest vertical gap between their bounding-box centres.
// Path data is never copied by hand: re-run this script when the logo changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith('--')) ?? '_source/skylight-pros-mascot-logo.svg';
const precision = Number((args.find((a) => a.startsWith('--precision=')) ?? '--precision=0').split('=')[1]);
const out = 'src/components/home/LogoArt.generated.tsx';
// the pieces live in their own module so the site header, on every page, does not pull the line art
// that only the Home intro needs
const piecesOut = 'src/components/ui/LogoPieces.generated.tsx';

const svg = readFileSync(src, 'utf8');
const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
if (!viewBox) throw new Error('no viewBox in ' + src);
const paths = [...svg.matchAll(/<path\b([^>]*)>/g)].map(([, attrs]) => ({
  fill: attrs.match(/fill="([^"]+)"/)?.[1] ?? '#000',
  rule: attrs.match(/fill-rule="([^"]+)"/)?.[1],
  d: attrs.match(/\sd="([^"]+)"/)?.[1] ?? '',
}));
if (paths.length < 2) throw new Error('expected at least two paths');
// only absolute commands are supported, so splitting on M is safe
for (const p of paths) if (/[a-z]/.test(p.d.replace(/e-?\d/g, ''))) throw new Error('relative path commands are not supported');

const f = 10 ** precision;
const q = (n) => Math.round(Number(n) * f); // fixed-point integers, so relative deltas never drift
const fmt = (n) => String(n / f);
// Rounds every coordinate, then rewrites each command after the first as relative (small numbers
// compress far better). The input has only absolute M, L, C, Z (checked above).
function tidy(d) {
  const toks = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  let out = '';
  let cx = 0, cy = 0, sx = 0, sy = 0, first = true, cmd = '', last = '';
  const nums = [];
  const flush = () => {
    if (!cmd) return;
    const per = cmd === 'C' ? 6 : 2;
    for (let i = 0; i + per <= nums.length; i += per) {
      const pts = nums.slice(i, i + per);
      let c = cmd === 'M' && i > 0 ? 'L' : cmd;
      const abs = first && c === 'M';
      const vals = [];
      for (let k = 0; k < per; k += 2) vals.push(abs ? pts[k] : pts[k] - cx, abs ? pts[k + 1] : pts[k + 1] - cy);
      if (!abs) c = c.toLowerCase();
      let s = vals.map(fmt).join(' ').replace(/ -/g, '-');
      if (c !== last || /^\d|^\./.test(s) === false) out += c === last ? s : c + s;
      else out += ' ' + s;
      last = c;
      cx = pts[per - 2];
      cy = pts[per - 1];
      if (cmd === 'M' && i === 0) { sx = cx; sy = cy; }
      first = false;
    }
    nums.length = 0;
  };
  for (const t of toks) {
    if (/[MLCZ]/.test(t)) {
      flush();
      if (t === 'Z') { out += 'z'; last = 'z'; cx = sx; cy = sy; cmd = ''; }
      else cmd = t;
    } else nums.push(q(t));
  }
  flush();
  return out;
}

const full = paths.map((p) => ({ ...p, d: tidy(p.d) }));

// ---------- the three pieces
const LETTER_MIN = { x: 1490, y: 1185 };
const nums = (d) => (d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
const isLettering = (sub) => {
  const [x, y] = nums(sub);
  return x > LETTER_MIN.x && y > LETTER_MIN.y;
};
/** tight bounds of drawn curves (cubic segments sampled, not their control points) */
function boundsOf(rawDs) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const grow = (x, y) => {
    b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y);
  };
  for (const raw of rawDs) {
    const toks = raw.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
    let cmd = '', cx = 0, cy = 0, sx = 0, sy = 0;
    const ns = [];
    const flush = () => {
      const per = cmd === 'C' ? 6 : 2;
      for (let i = 0; cmd && i + per <= ns.length; i += per) {
        const v = ns.slice(i, i + per);
        if (cmd === 'C') {
          for (let k = 1; k <= 24; k++) {
            const t = k / 24, u = 1 - t;
            grow(u * u * u * cx + 3 * u * u * t * v[0] + 3 * u * t * t * v[2] + t * t * t * v[4], u * u * u * cy + 3 * u * u * t * v[1] + 3 * u * t * t * v[3] + t * t * t * v[5]);
          }
        } else grow(v[0], v[1]);
        if (cmd === 'M' && i === 0) { sx = v[0]; sy = v[1]; }
        cx = v[per - 2]; cy = v[per - 1];
      }
      ns.length = 0;
    };
    for (const t of toks) {
      if (/[MLCZ]/.test(t)) { flush(); if (t === 'Z') { cx = sx; cy = sy; cmd = ''; } else cmd = t; }
      else ns.push(Number(t));
    }
    flush();
  }
  return b;
}
// every subpath, tagged with its colour path's index
const subs = paths.flatMap((p, pi) => p.d.split(/(?=M)/).filter((d) => d.trim().length > 1).map((d) => ({ pi, d })));
const letters = subs.filter((s) => isLettering(s.d)).map((s) => {
  const b = boundsOf([s.d]);
  return { ...s, cy: (b.y0 + b.y1) / 2 };
});
// rows: split at the largest gap between sorted bounding-box centres
const cys = letters.map((l) => l.cy).sort((a, b) => a - b);
let gapAt = 0, gap = -1;
for (let i = 1; i < cys.length; i++) if (cys[i] - cys[i - 1] > gap) { gap = cys[i] - cys[i - 1]; gapAt = (cys[i] + cys[i - 1]) / 2; }
const pieceDefs = {
  mascot: subs.filter((s) => !isLettering(s.d)),
  skylight: letters.filter((l) => l.cy < gapAt),
  pros: letters.filter((l) => l.cy >= gapAt),
};
/** a piece: per colour path (source paint order kept), its subpaths joined, plus a tight box */
function piece(list) {
  const byPath = paths.map((p, pi) => ({ fill: p.fill, rule: p.rule, raw: list.filter((s) => s.pi === pi).map((s) => s.d).join('') })).filter((p) => p.raw);
  const b = boundsOf(byPath.map((p) => p.raw));
  const box = { x: Math.floor(b.x0), y: Math.floor(b.y0), width: Math.ceil(b.x1) - Math.floor(b.x0), height: Math.ceil(b.y1) - Math.floor(b.y0) };
  return { box, paths: byPath.map((p) => ({ ...p, d: tidy(p.raw) })) };
}
const P = { mascot: piece(pieceDefs.mascot), skylight: piece(pieceDefs.skylight), pros: piece(pieceDefs.pros) };
const NAVY = ['#033660', '#024670', '#0A5783'];
const DARK_LETTER = '#F4EEE2';
const pathJsx = (p, indent, fill = `"${p.fill}"`) => `${indent}<path fill=${fill}${p.rule ? ` fillRule="${p.rule}"` : ''} d="${p.d}" />`;

const lines = paths
  .slice(0, 2)
  .flatMap((p) => p.d.split(/(?=M)/))
  .map((d) => tidy(d))
  .filter((d) => d.length > 1);

const [vx, vy, vw, vh] = viewBox.split(/\s+/).map(Number);
const boxConst = (name, b) => `export const ${name} = { x: ${b.x}, y: ${b.y}, width: ${b.width}, height: ${b.height} } as const;`;
const file = `// GENERATED by scripts/build-logo.mjs from ${path.basename(src)}. Do not edit by hand.
// ${paths.length} colour paths in three groups; ${lines.length} line-art subpaths (from the first two paths). Precision: ${precision} decimal(s).

export { LogoMascot, LogoWordPros, LogoWordSkylight, MASCOT_BOX, PROS_BOX, SKYLIGHT_BOX } from '@/components/ui/LogoPieces.generated';

/** the logo's own coordinate box (x, y, width, height) */
${boxConst('LOGO_BOX', { x: vx, y: vy, width: vw, height: vh })}

/** full-colour logo, in LOGO_BOX coordinates, as three groups: data-piece="mascot" | "skylight" | "pros" */
export function LogoFull() {
  return (
    <>
${['mascot', 'skylight', 'pros'].map((k) => `      <g data-piece="${k}">\n${P[k].paths.map((p) => pathJsx(p, '        ')).join('\n')}\n      </g>`).join('\n')}
    </>
  );
}

/** line art: each subpath of the first two paths, stroke only, pathLength 1 (style the stroke on the parent) */
export function LogoLines({ className }: { className?: string }) {
  return (
    <>
${lines.map((d) => `      <path className={className} pathLength={1} d="${d}" />`).join('\n')}
    </>
  );
}
`;
const svgOpen = (b, extra = '') => `<svg
      className={className}
      viewBox="${b.x} ${b.y} ${b.width} ${b.height}"
      height={height}
      width={typeof height === 'number' ? (height * ${b.width}) / ${b.height} : undefined}${extra}
      aria-hidden="true"
      focusable="false"
    >`;
const piecesFile = `// GENERATED by scripts/build-logo.mjs from ${path.basename(src)}. Do not edit by hand.
// The logo in three full-colour pieces, each in a tight viewBox (in the source's coordinates, so the
// Home intro can map each piece from the glass to the header). Precision: ${precision} decimal(s).

type PieceProps = { className?: string; height?: number | string };

/** the mascot (every subpath that is not lettering) */
${boxConst('MASCOT_BOX', P.mascot.box)}
/** "SKYLIGHT" (upper lettering row) */
${boxConst('SKYLIGHT_BOX', P.skylight.box)}
/** "PROS" (lower lettering row) */
${boxConst('PROS_BOX', P.pros.box)}

/** the mascot alone, full colour. outline: a cream ring (outlineWidth px at the rendered height) behind it */
export function LogoMascot({ className, height, outline }: PieceProps & { outline?: { px: number; renderedHeight: number; color?: string } }) {
  const r = outline ? (outline.px * ${P.mascot.box.height}) / outline.renderedHeight : 0;
  return (
    ${svgOpen(P.mascot.box, `
      overflow="visible"`)}
      {outline && (
        <defs>
          <filter id="mascot-outline" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
            <feMorphology in="SourceAlpha" operator="dilate" radius={r} result="grow" />
            <feFlood floodColor={outline.color ?? '${DARK_LETTER}'} />
            <feComposite in2="grow" operator="in" result="ring" />
            <feMerge>
              <feMergeNode in="ring" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
      )}
      <g filter={outline ? 'url(#mascot-outline)' : undefined}>
${P.mascot.paths.map((p) => pathJsx(p, '        ')).join('\n')}
      </g>
    </svg>
  );
}

/** "SKYLIGHT", full colour; tone="dark" turns its navy fills ${DARK_LETTER} for dark backgrounds */
export function LogoWordSkylight({ className, height, tone = 'light' }: PieceProps & { tone?: 'light' | 'dark' }) {
  const navy = tone === 'dark' ? '${DARK_LETTER}' : undefined;
  return (
    ${svgOpen(P.skylight.box)}
${P.skylight.paths.map((p) => (NAVY.includes(p.fill) ? pathJsx(p, '      ', `{navy ?? '${p.fill}'}`) : pathJsx(p, '      '))).join('\n')}
    </svg>
  );
}

/** "PROS", full colour (stays yellow on dark backgrounds) */
export function LogoWordPros({ className, height }: PieceProps) {
  return (
    ${svgOpen(P.pros.box)}
${P.pros.paths.map((p) => pathJsx(p, '      ')).join('\n')}
    </svg>
  );
}
`;
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
writeFileSync(out, file);
writeFileSync(piecesOut, piecesFile);

// favicon + Apple touch icon: the full-colour mascot alone, centred in a square
{
  const b = P.mascot.box;
  const side = Math.max(b.width, b.height);
  const pad = side * 0.04;
  const vb = `${(b.x - (side - b.width) / 2 - pad).toFixed(0)} ${(b.y - (side - b.height) / 2 - pad).toFixed(0)} ${(side + 2 * pad).toFixed(0)} ${(side + 2 * pad).toFixed(0)}`;
  const body = P.mascot.paths.map((p) => `<path fill="${p.fill}"${p.rule ? ` fill-rule="${p.rule}"` : ''} d="${p.d}"/>`).join('');
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${body}</svg>`;
  writeFileSync('src/app/icon.svg', icon);
  // iOS fills transparency with black: the touch icon sits on the site's cream
  const [ix, iy, iw] = vb.split(' ').map(Number);
  const m = iw * 0.12;
  const touch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${ix - m} ${iy - m} ${iw + 2 * m} ${iw + 2 * m}" width="180" height="180"><rect x="${ix - m}" y="${iy - m}" width="${iw + 2 * m}" height="${iw + 2 * m}" fill="#F4EEE2"/>${body}</svg>`;
  await sharp(Buffer.from(touch)).png().toFile('src/app/apple-icon.png');
  console.log(`src/app/icon.svg: ${kb(icon.length)}, ${kb(gzipSync(icon).length)} gzipped; src/app/apple-icon.png 180×180`);
}
console.log(`${piecesOut}: ${kb(piecesFile.length)} raw, ${kb(gzipSync(piecesFile).length)} gzipped; mascot ${JSON.stringify(P.mascot.box)}, SKYLIGHT ${JSON.stringify(P.skylight.box)} (${pieceDefs.skylight.length} subpaths), PROS ${JSON.stringify(P.pros.box)} (${pieceDefs.pros.length} subpaths), rows split at y ${gapAt.toFixed(0)}`);
console.log(`${out}: ${kb(file.length)} raw, ${kb(gzipSync(file).length)} gzipped; ${lines.length} line subpaths`);
