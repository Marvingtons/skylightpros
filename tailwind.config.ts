import type { Config } from 'tailwindcss';

// Every value here comes from design-tokens.md (measured on Lenval at 390 and 1440),
// expressed as clamp(mobile, fluid, desktop).
const fluid = {
  u8: 'clamp(6.96px, 6.877px + 0.0225vw, 7.2px)',
  u16: 'clamp(13.93px, 13.75px + 0.045vw, 14.4px)',
  u24: 'clamp(20.9px, 20.63px + 0.0674vw, 21.6px)',
  u32: 'clamp(27.86px, 27.51px + 0.0898vw, 28.8px)',
  u48: 'clamp(41.8px, 41.26px + 0.1347vw, 43.2px)',
  u64: 'clamp(55.7px, 55.01px + 0.1796vw, 57.6px)',
  u96: 'clamp(83.6px, 82.52px + 0.2694vw, 86.4px)',
  u128: 'clamp(111.4px, 110px + 0.3592vw, 115.2px)',
  u192: 'clamp(167.1px, 165px + 0.5388vw, 172.8px)',
};

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '480px', md: '768px', lg: '1024px', xl: '1440px' },
    extend: {
      colors: {
        ink: '#211A19',
        'ink-hover': '#3A2F2D',
        'ink-10': 'rgba(33,26,25,0.1)',
        'ink-50': 'rgba(33,26,25,0.5)',
        // AA-safe muted ink for small text on cream (ink-50 is only 3.3:1)
        'ink-60': 'rgba(33,26,25,0.68)',
        cream: '#F9F4EE',
        'cream-50': 'rgba(249,244,238,0.5)',
        // AA-safe muted cream for small text on ink (cream-50 is ~5:1 but 9.9px labels need margin)
        'cream-70': 'rgba(249,244,238,0.7)',
        'cream-30': 'rgba(249,244,238,0.3)',
        'cream-5': 'rgba(249,244,238,0.05)',
        'oxblood-80': 'rgba(38,16,13,0.8)',
        'shade-60': 'rgba(0,0,0,0.6)',
        daylight: '#E8C9A0',
        error: '#E23D3D',
        // AA text variant of Lenval's error red (#E23D3D is 3.9:1 on cream)
        'error-ink': '#B3261E',
      },
      fontFamily: {
        display: ['var(--font-display)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      fontSize: {
        // [size, { lineHeight, letterSpacing }]
        'display-xl': ['clamp(34.82px, 26.36px + 2.169vw, 57.6px)', { lineHeight: '0.8', letterSpacing: '-0.032em' }],
        'display-lg': ['clamp(34.82px, 26.36px + 2.169vw, 57.6px)', { lineHeight: '0.8', letterSpacing: '-0.032em' }],
        'display-md': ['clamp(24.38px, 20.06px + 1.107vw, 36px)', { lineHeight: '1', letterSpacing: '-0.024em' }],
        'serif-sm': ['clamp(13.93px, 13.75px + 0.045vw, 14.4px)', { lineHeight: '1', letterSpacing: '0' }],
        // Final pass: body copy 16px on phones → 17px from 768px, line-height 1.55 (max ~62ch, see
        // globals.css → .type-body). body-lg is one step up (17 → 18px).
        'body-lg': ['clamp(17px, 16.046px + 0.2545vw, 18px)', { lineHeight: '1.55', letterSpacing: '-0.008em' }],
        body: ['clamp(16px, 15.046px + 0.2545vw, 17px)', { lineHeight: '1.55', letterSpacing: '-0.008em' }],
        // Final pass: nothing under 12px. Button / link labels and nav: 12px, 0.14–0.16em caps
        button: ['12px', { lineHeight: '1.2', letterSpacing: '0.16em' }],
        nav: ['12px', { lineHeight: '1.2', letterSpacing: '0.14em' }],
        // eyebrows / small labels: 12px caps, lightly tracked (were 9.6–9.9px)
        label: ['12px', { lineHeight: '1.4', letterSpacing: '0.1em' }],
      },
      spacing: {
        // Pass 4: one site-wide gutter (20px on phones → ~50px at 1440), defined in globals.css
        gutter: 'var(--gutter)',
        gap: fluid.u16,
        'u-8': fluid.u8,
        'u-16': fluid.u16,
        'u-24': fluid.u24,
        'u-32': fluid.u32,
        'u-48': fluid.u48,
        'u-64': fluid.u64,
        'u-96': fluid.u96,
        'u-128': fluid.u128,
        'u-192': fluid.u192,
        // Final pass: vertical rhythm between sections, 64px on phones → 112px on desktop
        section: 'clamp(64px, 39.6px + 6.25vw, 112px)',
      },
      gap: { grid: fluid.u16 },
      transitionTimingFunction: {
        // Pass 4: "lux" is the site's main in-out ease; out3 = GSAP power3.out (underline / fill wipes)
        lux: 'cubic-bezier(0.65, 0, 0.35, 1)',
        out3: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
        out4: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
        'lux-in-out': 'cubic-bezier(0.75, 0, 0.25, 1)',
      },
      maxWidth: { copy: '40ch' },
    },
  },
  plugins: [],
};

export default config;
