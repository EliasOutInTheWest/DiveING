import localFont from 'next/font/local';

// The two fonts of the site, bundled with the code (both Open Font License).
//  Atkinson Hyperlegible Next: all normal text. Made to stay readable in bad light, so also outside in the sun.
//  Anybody: headlines. It has a width axis (50 to 150 %), used to stretch and squeeze words to a line.
// Letters outside Latin-1 fall back to the system font.
const body = localFont({
  src: './fonts/atkinson-latin.woff2',
  weight: '200 800',
  variable: '--font-lp',
  display: 'swap',
});

const display = localFont({
  src: './fonts/anybody-latin.woff2',
  weight: '100 900',
  variable: '--font-display',
  display: 'swap',
  preload: true,
  declarations: [{ prop: 'font-stretch', value: '50% 150%' }],
});

// Pages add `font.variable` to their wrapper.
export const font = { variable: `${body.variable} ${display.variable}` };
