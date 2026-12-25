/**
 * The drawing kit for the interface art (scripts/ui-art/): shapes in the game's storybook style, as SVG. Every shape is
 * cel-shaded the same way (light from the top left, a darker crescent bottom right, a thick brown ink line round it),
 * in the palette of the models (src/render/cosyModels.js), so icons, frames and buildings look like one set.
 */
export const INK = '#2a180d';

/** Material tones: [light, base, dark]. */
export const T = {
  gold: ['#ffe79a', '#efb93f', '#a9691a'],
  bronze: ['#e9bd78', '#b07b3a', '#694018'],
  steel: ['#ffffff', '#bcc7d3', '#718096'],
  iron: ['#949dab', '#5b6472', '#333944'],
  red: ['#f58b68', '#cf4630', '#84201a'],
  blue: ['#8cb6ee', '#3d6cba', '#213d7a'],
  night: ['#4d66a6', '#2a3b70', '#161f42'],
  green: ['#aacb63', '#67983c', '#365a20'],
  purple: ['#ab8fe0', '#6a4da6', '#3a2768'],
  wood: ['#d39a5e', '#a06b3c', '#643b1b'],
  dark: ['#93603a', '#613c20', '#371f0e'],
  brass: ['#e6c085', '#a87c48', '#5c3b1c'],
  oak: ['#8a5f3c', '#573922', '#2f1d10'],
  cream: ['#fff0c6', '#dfc083', '#96713f'],
  leather: ['#b87a45', '#84502a', '#4c2a13'],
  paper: ['#fffaea', '#f3e2b8', '#cfac72'],
  stone: ['#f4ead2', '#cbbb98', '#8d7b5c'],
  grey: ['#dfe3ea', '#aab0bc', '#6d7482'],
  skin: ['#ffe0bd', '#eab88a', '#b87a50'],
  black: ['#6b6470', '#3f3a45', '#232028'],
  white: ['#ffffff', '#f5efe2', '#cdbfa5'],
  flame: ['#fff0a0', '#f8a52e', '#d2481a'],
};

let n = 0;
const id = () => `k${(n += 1)}`;
export const g = (transform, ...kids) => `<g transform="${transform}">${kids.join('')}</g>`;
export const fade = (opacity, ...kids) => `<g opacity="${opacity}">${kids.join('')}</g>`;
export const clip = (d, ...kids) => {
  const c = id();
  return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})">${kids.join('')}</g>`;
};

/** A solid shape: `s` is how wide its shaded crescent is, `r` its rim light, `w` its ink line, `hatch` pen strokes in the shade. */
export function solid(d, tone, { s = 7, r = 3.5, w = 5, hatch = true, extra = '', rule = 'nonzero' } = {}) {
  const [hi, mid, lo] = Array.isArray(tone) ? tone : T[tone];
  const c = id();
  const m = id();
  const gr = id();
  const p = `d="${d}" fill-rule="${rule}" clip-rule="${rule}"`;
  return `<clipPath id="${c}"><path ${p}/></clipPath>
  <linearGradient id="${gr}" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${hi}" stop-opacity=".55"/><stop offset=".5" stop-color="${hi}" stop-opacity="0"/></linearGradient>
  <mask id="${m}"><rect x="-999" y="-999" width="2999" height="2999" fill="#fff"/><path ${p} fill="#000" transform="translate(${r} ${r})"/></mask>
  <g clip-path="url(#${c})"><path ${p} fill="${lo}"/>${hatch && s > 3 ? `<path ${p} fill="url(#hatch)"/>` : ''}
  <path ${p} fill="${mid}" transform="translate(${-s} ${-s})"/><path ${p} fill="url(#${gr})" transform="translate(${-s} ${-s})"/>${extra}
  ${r ? `<path ${p} fill="${hi}" mask="url(#${m})"/>` : ''}</g>${w ? line(d, w) : ''}`;
}
export const line = (d, w = 3, colour = INK, o = 1) =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" opacity="${o}"/>`;
export const flat = (d, fill, o = 1) => `<path d="${d}" fill="${fill}" opacity="${o}"/>`;
export const circle = (x, y, r, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z`;
export const box = (x, y, w, h, r = 0) =>
  r
    ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`
    : `M${x} ${y}h${w}v${h}h${-w}Z`;
export const poly = (...pts) => `M${pts.map((p) => p.join(' ')).join('L')}Z`;
/** A star or cog outline round (x, y): `k` points between radii `a` (out) and `b` (in). */
export const star = (x, y, k, a, b, turn = -90) =>
  poly(...Array.from({ length: k * 2 }, (_, i) => {
    const t = ((turn + (i * 180) / k) * Math.PI) / 180;
    const q = i % 2 ? b : a;
    return [+(x + Math.cos(t) * q).toFixed(2), +(y + Math.sin(t) * q).toFixed(2)];
  }));
export const cog = (x, y, k, a, b, share = 0.5) => {
  const pts = [];
  for (let i = 0; i < k; i++) {
    const step = 360 / k;
    for (const [q, at] of [[b, -share * 0.62], [a, -share * 0.42], [a, share * 0.42], [b, share * 0.62]]) {
      const t = ((i * step + at * step - 90) * Math.PI) / 180;
      pts.push([+(x + Math.cos(t) * q).toFixed(2), +(y + Math.sin(t) * q).toFixed(2)]);
    }
  }
  return poly(...pts);
};
/** A studded ring's rivets. */
export const studs = (x, y, r, k, size = 3.2, turn = 0) =>
  Array.from({ length: k }, (_, i) => {
    const t = ((turn + (i * 360) / k) * Math.PI) / 180;
    const [sx, sy] = [x + Math.cos(t) * r, y + Math.sin(t) * r];
    return `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${size}" fill="#f7d58c" stroke="${INK}" stroke-width="${size * 0.45}"/>`;
  }).join('');
/** A soft glow behind something. */
export const glow = (x, y, r, colour, o = 0.8) => {
  const i = id();
  return `<radialGradient id="${i}"><stop offset="0" stop-color="${colour}" stop-opacity="${o}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${i})"/>`;
};
/** Wood grain over a box (use as a shape's `extra`). */
export const grain = (x, y, w, h, k = 4, across = true) =>
  Array.from({ length: k }, (_, i) => {
    const t = (i + 0.6) / k;
    const j = ((i * 37) % 11) / 11;
    return across
      ? `<path d="M${x + w * j * 0.4} ${y + h * t}q${w * 0.2} ${-h * 0.035 - 1} ${w * 0.35} 0t${w * 0.3} 0" fill="none" stroke="#2a180d" stroke-opacity=".32" stroke-width="1.6" stroke-linecap="round"/>`
      : `<path d="M${x + w * t} ${y + h * j * 0.4}q${-w * 0.035 - 1} ${h * 0.2} 0 ${h * 0.35}t0 ${h * 0.3}" fill="none" stroke="#2a180d" stroke-opacity=".32" stroke-width="1.6" stroke-linecap="round"/>`;
  }).join('');

/** The whole picture: `w` × `h` units, painted at `out` px wide. `soft` leaves out the hand-drawn wobble
    (for frames that tile); `grit` is how strong the paper's grain is. */
export const svg = (w, h, body, { soft = false, grit = soft ? 0.25 : 0.6 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%">
  <defs>
    <pattern id="hatch" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 1h4.5" stroke="${INK}" stroke-width="1" opacity=".32"/></pattern>
    <filter id="paint" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="${soft ? 0 : 2.4}" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency=".14" numOctaves="3" seed="9" result="f"/>
      <feColorMatrix in="f" values="0 0 0 0 .2  0 0 0 0 .11  0 0 0 0 .03  ${grit} 0 0 0 ${-0.4 * grit}" result="speck"/>
      <feComposite in="speck" in2="d" operator="in" result="s"/>
      <feMerge><feMergeNode in="d"/><feMergeNode in="s"/></feMerge>
    </filter>
  </defs><g filter="url(#paint)">${body}</g></svg>`;
