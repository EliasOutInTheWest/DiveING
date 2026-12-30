import { NextResponse, type NextRequest } from 'next/server';
import { browserLang, isLang, LANG_COOKIE } from '@/lib/i18n/config';

// Every page exists once per language (app/[lang]). The addresses stay the same for everybody: this looks at the choice
// in the language menu, or at the language of the browser on the first visit, and serves the matching version.
// A link like /de or /es/map chooses the language. Good for sharing, and search engines find every language that way.
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split('/')[1];
  if (isLang(first)) {
    const res = NextResponse.next();
    res.cookies.set(LANG_COOKIE, first, { path: '/', maxAge: 31536000, sameSite: 'lax' });
    return res;
  }
  const chosen = req.cookies.get(LANG_COOKIE)?.value;
  const lang = isLang(chosen) ? chosen : browserLang(req.headers.get('accept-language'));
  const url = req.nextUrl.clone();
  url.pathname = `/${lang}${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url);
}

// pages only: no data (api), no built files, nothing with a file ending
export const config = { matcher: ['/((?!api/|_next/|_vercel/|.*\\.[\\w]+$).*)'] };
