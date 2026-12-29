import type { PitchPattern } from '../core/pitch';

type PitchColors = Record<Exclude<PitchPattern, 'unknown'>, string>;

export const PITCH_COLORS: PitchColors = {
  heiban: '#053fb3',
  atamadaka: '#87371d',
  nakadaka: '#9f8504',
  odaka: '#0c9780',
};

export const PITCH_COLORS_ON_DARK: PitchColors = {
  heiban: '#6f9bff',
  atamadaka: '#ff8a66',
  nakadaka: '#e0c040',
  odaka: '#3fd0b0',
};

const pitchRules = (colors: PitchColors) =>
  Object.entries(colors)
    .map(([pattern, color]) => `.mjp-${pattern} { color: ${color}; }`)
    .join('\n');

export const PITCH_COLOR_CSS = `${pitchRules(PITCH_COLORS)}
@media (prefers-color-scheme: dark) {
${pitchRules(PITCH_COLORS_ON_DARK)}
}`;

export const FONTS_CSS_PATH = '/fonts/fonts.css' as const;

const LIGHT_VARS = `
  --mjp-ground: #ffffff;
  --mjp-wash: #f7f7fa;
  --mjp-ink: #17241d;
  --mjp-muted: #4c574f;
  --mjp-faint: #656f67;
  --mjp-hairline: #e6e7ee;
  --mjp-accent: #0f6e4f;
  --mjp-accent-hover: #0a573e;
  --mjp-tint: #e4f2ea;
  --mjp-on-accent: #ffffff;
  --mjp-error: #b42318;
  --mjp-shadow-float: 0 12px 32px -12px rgb(23 36 29 / 0.18);
`;

export const DARK_VARS = `
  --mjp-ground: #101a15;
  --mjp-wash: #17231d;
  --mjp-ink: #e4ede7;
  --mjp-muted: #a1b0a7;
  --mjp-faint: #87978d;
  --mjp-hairline: #25342c;
  --mjp-accent: #5cc496;
  --mjp-accent-hover: #7ad4ab;
  --mjp-tint: #173a2b;
  --mjp-on-accent: #101a15;
  --mjp-error: #ff8f85;
  --mjp-shadow-float: 0 16px 40px -12px rgb(0 0 0 / 0.55);
`;

const SHAPE_AND_TYPE_VARS = `
  --mjp-radius-panel: 12px;
  --mjp-radius-control: 8px;
  --mjp-font-ui: 'Ippo Zen Kaku Gothic New', 'Zen Kaku Gothic New', system-ui, -apple-system, 'Segoe UI', sans-serif;
  --mjp-font-jp: 'Ippo Zen Kaku Gothic New', 'Zen Kaku Gothic New', 'Hiragino Sans', 'Noto Sans JP', 'Yu Gothic', sans-serif;
`;

export const themeCss = (selector: string) => `
${selector} {${LIGHT_VARS}${SHAPE_AND_TYPE_VARS}}
@media (prefers-color-scheme: dark) {
  ${selector} {${DARK_VARS}}
}`;

export const DARK_THEME_VARS = `${DARK_VARS}${SHAPE_AND_TYPE_VARS}`;

export const PITCH_PAGE_CSS = `${Object.entries(PITCH_COLORS)
  .map(([pattern, color]) => `.mjp-parsed .mjp-${pattern} { color: ${color}; }`)
  .join('\n')}
${Object.entries(PITCH_COLORS_ON_DARK)
  .map(([pattern, color]) => `.mjp-parsed[data-mjp-ground='dark'] .mjp-${pattern} { color: ${color}; }`)
  .join('\n')}`;
