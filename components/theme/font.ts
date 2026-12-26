import localFont from 'next/font/local';

// Archivo, bundled with the code (Open Font License). One family for everything: normal width for text,
// wide and heavy for headlines (it has a width axis from 62 to 125 %).
// Letters outside Latin-1 fall back to the system font.
const archivo = localFont({
  src: './fonts/archivo-latin.woff2',
  weight: '100 900',
  variable: '--font-lp',
  display: 'swap',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
});

// Pages add `font.variable` to their wrapper.
export const font = archivo;
