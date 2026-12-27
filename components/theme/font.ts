import localFont from 'next/font/local';

// Bricolage Grotesque, the font of the whole site. The files are part of the project (open licence, see
// fonts/LICENSE-bricolage.txt), so nothing has to be fetched from Google and the text never jumps.
export const font = localFont({
  src: './fonts/bricolage-latin.woff2',
  weight: '200 800',
  style: 'normal',
  variable: '--font-lp',
  display: 'swap',
  adjustFontFallback: 'Arial',
});
