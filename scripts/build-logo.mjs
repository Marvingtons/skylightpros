// Generates src/components/home/LogoArt.generated.tsx from the traced mascot logo SVG.
//   node scripts/build-logo.mjs [path/to/logo.svg] [--precision=0]
// LogoFull: the 10 filled colour paths. LogoLines: every subpath of the FIRST TWO paths, as
// separate stroke-only paths with pathLength="1" (drawn on with stroke-dashoffset).
// LogoMark (own module, re-exported from LogoArt): the mascot alone, without the "SKYLIGHT PROS" lettering, in its own tight viewBox
// (MARK_BOX, MARK_PAD units of padding). A subpath is lettering when its starting point, in the
// source SVG's coordinates, has x > LETTER_MIN.x AND y > LETTER_MIN.y; everything else is mascot.
// Path data is never copied by hand: re-run this script when the logo changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith('--')) ?? '_source/skylight-pros-mascot-logo.svg';
const precision = Number((args.find((a) => a.startsWith('--precision=')) ?? '--precision=0').split('=')[1]);
const out = 'src/components/home/LogoArt.generated.tsx';
// the mark lives in its own module (re-exported from LogoArt) so the site header, on every page,
// does not pull the full logo and line art that only the Home intro needs
const markOut = 'src/components/home/LogoMark.generated.tsx';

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

// ---------- LogoMark (mascot only)
const LETTER_MIN = { x: 1490, y: 1185 };
const MARK_PAD = 20;
const isLettering = (sub) => {
  const [x, y] = (sub.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).slice(0, 2).map(Number);
  return x > LETTER_MIN.x && y > LETTER_MIN.y;
};
let dropped = 0;
const markPaths = paths
  .map((p) => {
    const subs = p.d.split(/(?=M)/).filter((d) => d.trim().length > 1);
    const keep = subs.filter((d) => !isLettering(d));
    dropped += subs.length - keep.length;
    return { ...p, raw: keep.join('') };
  })
  .filter((p) => p.raw);
// tight bounds of the drawn curves (cubic segments sampled, not their control points)
const bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
const grow = (x, y) => {
  bounds.x0 = Math.min(bounds.x0, x);
  bounds.y0 = Math.min(bounds.y0, y);
  bounds.x1 = Math.max(bounds.x1, x);
  bounds.y1 = Math.max(bounds.y1, y);
};
for (const p of markPaths) {
  const toks = p.raw.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  let cmd = '', cx = 0, cy = 0, sx = 0, sy = 0;
  const nums = [];
  const flush = () => {
    const per = cmd === 'C' ? 6 : 2;
    for (let i = 0; cmd && i + per <= nums.length; i += per) {
      const v = nums.slice(i, i + per);
      if (cmd === 'C') {
        for (let k = 1; k <= 24; k++) {
          const t = k / 24, u = 1 - t;
          grow(
            u * u * u * cx + 3 * u * u * t * v[0] + 3 * u * t * t * v[2] + t * t * t * v[4],
            u * u * u * cy + 3 * u * u * t * v[1] + 3 * u * t * t * v[3] + t * t * t * v[5],
          );
        }
      } else grow(v[0], v[1]);
      if (cmd === 'M' && i === 0) { sx = v[0]; sy = v[1]; }
      cx = v[per - 2];
      cy = v[per - 1];
    }
    nums.length = 0;
  };
  for (const t of toks) {
    if (/[MLCZ]/.test(t)) {
      flush();
      if (t === 'Z') { cx = sx; cy = sy; cmd = ''; } else cmd = t;
    } else nums.push(Number(t));
  }
  flush();
}
const markBox = {
  x: Math.floor(bounds.x0 - MARK_PAD),
  y: Math.floor(bounds.y0 - MARK_PAD),
  width: Math.ceil(bounds.x1 + MARK_PAD) - Math.floor(bounds.x0 - MARK_PAD),
  height: Math.ceil(bounds.y1 + MARK_PAD) - Math.floor(bounds.y0 - MARK_PAD),
};
const mark = markPaths.map((p) => ({ ...p, d: tidy(p.raw) }));
const lines = paths
  .slice(0, 2)
  .flatMap((p) => p.d.split(/(?=M)/))
  .map((d) => tidy(d))
  .filter((d) => d.length > 1);


// ---------- LogoHead (one-colour line art: hard hat, face, sun rays)
// Source: the line-art subpaths of the navy outline path (paths[1]; the yellow path's edges trace the
// same lines, so using both would draw every line twice and the head turns to mush at 28px).
// Each subpath is clipped GEOMETRICALLY to HEAD_CLIP (cubics are split at the boundary), because the
// outline silhouette is one subpath that runs from the hat through the rays into the hands and phone.
// HEAD_CLIP: a circle (started at (900, 600) r 440, tuned so the hat, face and rays are whole) minus
// boxes over the phone, the thumb, the right hand and the chain. Then: pieces with a bounding box under
// HEAD_MIN units on both sides are dropped (noise), and HEAD_DROP removes interior pieces that blur
// together at 28px (inner ray lines, brim notch, chin mark, left eyebrow), indices in clip order.
const HEAD_SRC = 1;
const HEAD_CLIP = {
  cx: 930, cy: 630, r: 580, ymax: 1100,
  cuts: [[1325, 612, 2000, 2000], [1400, 0, 2000, 2000], [0, 800, 540, 2000], [1300, 820, 2000, 2000], [1200, 980, 2000, 2000], [0, 980, 640, 2000], [0, 1040, 820, 2000]],
};
const HEAD_MIN = 40;
const HEAD_DROP = [5, 8, 12, 3, 10];
const HEAD_PAD = 0.06;
/** stroke: 1.25px when the head is 28px tall */
const HEAD_STROKE_PX = 1.25, HEAD_STROKE_AT = 28;
const headInside = (x, y) => {
  const c = HEAD_CLIP;
  if ((x - c.cx) ** 2 + (y - c.cy) ** 2 > c.r ** 2 || y > c.ymax) return false;
  return !c.cuts.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
};
// a subpath as cubic segments [x0,y0, c1x,c1y, c2x,c2y, x1,y1] (lines become straight cubics)
function cubics(d) {
  const toks = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const out = [];
  let cmd = '', cx = 0, cy = 0, sx = 0, sy = 0;
  const nums = [];
  const line = (x, y) => [cx, cy, cx + (x - cx) / 3, cy + (y - cy) / 3, cx + (2 * (x - cx)) / 3, cy + (2 * (y - cy)) / 3, x, y];
  const flush = () => {
    const per = cmd === 'C' ? 6 : 2;
    for (let i = 0; cmd && i + per <= nums.length; i += per) {
      const v = nums.slice(i, i + per);
      if (cmd === 'M' && i === 0) { sx = v[0]; sy = v[1]; }
      else out.push(cmd === 'C' ? [cx, cy, ...v] : line(v[0], v[1]));
      cx = v[per - 2];
      cy = v[per - 1];
    }
    nums.length = 0;
  };
  for (const t of toks) {
    if (/[MLCZ]/.test(t)) {
      flush();
      if (t === 'Z') { if (Math.hypot(cx - sx, cy - sy) > 0.01) out.push(line(sx, sy)); cx = sx; cy = sy; cmd = ''; }
      else cmd = t;
    } else nums.push(Number(t));
  }
  flush();
  return out;
}
const bez = (s, t) => {
  const u = 1 - t;
  return [u * u * u * s[0] + 3 * u * u * t * s[2] + 3 * u * t * t * s[4] + t * t * t * s[6], u * u * u * s[1] + 3 * u * u * t * s[3] + 3 * u * t * t * s[5] + t * t * t * s[7]];
};
function splitAt(s, t) {
  const L = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const p0 = [s[0], s[1]], p1 = [s[2], s[3]], p2 = [s[4], s[5]], p3 = [s[6], s[7]];
  const a = L(p0, p1), b = L(p1, p2), c = L(p2, p3), d = L(a, b), e = L(b, c), f = L(d, e);
  return [[...p0, ...a, ...d, ...f], [...f, ...e, ...c, ...p3]];
}
const part = (s, t0, t1) => {
  let r = t1 < 1 ? splitAt(s, t1)[0] : s;
  return t0 > 0 ? splitAt(r, t0 / t1)[1] : r;
};
/** the [t0, t1] intervals of a cubic inside the clip (sampled, edges refined by bisection) */
function insideIntervals(s, N = 48) {
  const ins = [];
  for (let i = 0; i <= N; i++) ins.push(headInside(...bez(s, i / N)));
  const edge = (a, b, va) => {
    for (let k = 0; k < 30; k++) {
      const m = (a + b) / 2;
      if (headInside(...bez(s, m)) === va) a = m; else b = m;
    }
    return (a + b) / 2;
  };
  const iv = [];
  let start = ins[0] ? 0 : null;
  for (let i = 1; i <= N; i++) {
    if (ins[i] === ins[i - 1]) continue;
    const t = edge((i - 1) / N, i / N, ins[i - 1]);
    if (ins[i]) start = t; else { iv.push([start, t]); start = null; }
  }
  if (start !== null) iv.push([start, 1]);
  return iv;
}
const headPieces = [];
for (const sp of paths[HEAD_SRC].d.split(/(?=M)/).filter((d) => d.trim().length > 1)) {
  const runs = [];
  let cur = null, whole = true;
  for (const s of cubics(sp)) {
    const iv = insideIntervals(s);
    if (!(iv.length === 1 && iv[0][0] === 0 && iv[0][1] === 1)) whole = false;
    for (const [t0, t1] of iv) {
      const c = part(s, t0, t1);
      if (cur && t0 === 0) cur.segs.push(c);
      else runs.push((cur = { segs: [c] }));
      if (t1 < 1) cur = null;
    }
    if (!iv.length) cur = null;
  }
  if (whole && runs.length === 1) runs[0].closed = true;
  else if (runs.length > 1) {
    // the subpath is closed: a run ending at its start joins the first run
    const f = runs[0], l = runs[runs.length - 1], a = f.segs[0], b = l.segs[l.segs.length - 1];
    if (Math.hypot(a[0] - b[6], a[1] - b[7]) < 0.01) { f.segs = [...l.segs, ...f.segs]; runs.pop(); }
  }
  headPieces.push(...runs);
}
const pieceBox = (p) => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const s of p.segs) for (let i = 0; i <= 24; i++) {
    const [x, y] = bez(s, i / 24);
    b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y);
  }
  return b;
};
const headKept = headPieces
  .filter((p) => { const b = pieceBox(p); return !(b.x1 - b.x0 < HEAD_MIN && b.y1 - b.y0 < HEAD_MIN); })
  .filter((_, i) => !HEAD_DROP.includes(i));
const hb = headKept.map(pieceBox).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }));
const headBox = (() => {
  const px = (hb.x1 - hb.x0) * HEAD_PAD, py = (hb.y1 - hb.y0) * HEAD_PAD;
  const x = Math.floor(hb.x0 - px), y = Math.floor(hb.y0 - py);
  return { x, y, width: Math.ceil(hb.x1 + px) - x, height: Math.ceil(hb.y1 + py) - y };
})();
const headStroke = Math.round(((HEAD_STROKE_PX * headBox.height) / HEAD_STROKE_AT) * 10) / 10;
const head = headKept.map((p) => {
  const abs = 'M' + p.segs[0][0] + ' ' + p.segs[0][1] + p.segs.map((s) => 'C' + s.slice(2).join(' ')).join('') + (p.closed ? 'Z' : '');
  return tidy(abs.replace(/(\d)C/g, '$1 C').replace(/C/g, ' C ').replace(/Z/, ' Z'));
});

const [vx, vy, vw, vh] = viewBox.split(/\s+/).map(Number);
const file = `// GENERATED by scripts/build-logo.mjs from ${path.basename(src)}. Do not edit by hand.
// ${full.length} colour paths; ${lines.length} line-art subpaths (from the first two paths); LogoMark re-exported from LogoMark.generated.tsx. Precision: ${precision} decimal(s).

export { HEAD_BOX, LogoHead, LogoMark, MARK_BOX } from './LogoMark.generated';

/** the logo's own coordinate box (x, y, width, height) */
export const LOGO_BOX = { x: ${vx}, y: ${vy}, width: ${vw}, height: ${vh} } as const;

/** full-colour logo, in LOGO_BOX coordinates */
export function LogoFull() {
  return (
    <>
${full.map((p) => `      <path fill="${p.fill}"${p.rule ? ` fillRule="${p.rule}"` : ''} d="${p.d}" />`).join('\n')}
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
const markFile = `// GENERATED by scripts/build-logo.mjs from ${path.basename(src)}. Do not edit by hand.
// The mascot alone: ${mark.length} colour paths, ${dropped} lettering subpaths removed. Precision: ${precision} decimal(s).

/** the mascot's own box (lettering removed, ${MARK_PAD} units of padding), in LOGO_BOX coordinates */
export const MARK_BOX = { x: ${markBox.x}, y: ${markBox.y}, width: ${markBox.width}, height: ${markBox.height} } as const;

/** the mascot alone (no "SKYLIGHT PROS" lettering), as a standalone <svg> sized by its height */
export function LogoMark({ className, height }: { className?: string; height?: number | string }) {
  return (
    <svg
      className={className}
      viewBox="${markBox.x} ${markBox.y} ${markBox.width} ${markBox.height}"
      height={height}
      width={typeof height === 'number' ? (height * ${markBox.width}) / ${markBox.height} : undefined}
      aria-hidden="true"
      focusable="false"
    >
${mark.map((p) => `      <path fill="${p.fill}"${p.rule ? ` fillRule="${p.rule}"` : ''} d="${p.d}" />`).join('\n')}
    </svg>
  );
}
`;
const headFile = `
/** the head line art's own box (${Math.round(HEAD_PAD * 100)}% padding), in LOGO_BOX coordinates */
export const HEAD_BOX = { x: ${headBox.x}, y: ${headBox.y}, width: ${headBox.width}, height: ${headBox.height} } as const;

/**
 * One-colour head mark: the mascot's hard hat, face and sun rays as line art in currentColor, no fills.
 * ${head.length} pieces clipped from the logo's line art. Stroke ${headStroke} units = ${HEAD_STROKE_PX}px at ${HEAD_STROKE_AT}px tall (it scales with the mark).
 */
export function LogoHead({ className, height }: { className?: string; height?: number | string }) {
  return (
    <svg
      className={className}
      viewBox="${headBox.x} ${headBox.y} ${headBox.width} ${headBox.height}"
      height={height}
      width={typeof height === 'number' ? (height * ${headBox.width}) / ${headBox.height} : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth={${headStroke}}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
${head.map((d) => `      <path d="${d}" />`).join('\n')}
    </svg>
  );
}
`;
writeFileSync(out, file);
writeFileSync(markOut, markFile + headFile);
const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log(`LogoHead: ${head.length} pieces (of ${headPieces.length} clipped), box ${JSON.stringify(headBox)}, stroke ${headStroke}`);
console.log(`${markOut}: ${kb(markFile.length)} raw, ${kb(gzipSync(markFile).length)} gzipped`);
console.log(`${out}: ${kb(file.length)} raw, ${kb(gzipSync(file).length)} gzipped (source SVG ${kb(svg.length)}, ${kb(gzipSync(svg).length)} gzipped); ${lines.length} line subpaths; mark ${JSON.stringify(markBox)}, ${dropped} lettering subpaths dropped`);
