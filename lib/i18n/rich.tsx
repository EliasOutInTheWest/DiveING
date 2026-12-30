import { cloneElement, Fragment, type ReactElement, type ReactNode } from 'react';
import { find, manyOf } from '@/lib/i18n';

// A sentence with bold words, links or other parts in it, translated as a whole:
//   trx('<1>{n}</1> of {all} spots', [<b />], { n, all })
// <1> is the first element of the list. The translation may put the parts in another order.
type Values = Record<string, ReactNode>;

function build(text: string, els: ReactElement[], values: Values): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /<(\d)>([\s\S]*?)<\/\1>|\{(\w+)\}/g;
  let at = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    if (m[1]) out.push(cloneElement(els[Number(m[1]) - 1], { key: `e${m.index}` }, ...build(m[2], els, values)));
    else out.push(m[3] in values ? <Fragment key={`v${m.index}`}>{values[m[3]]}</Fragment> : m[0]);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

export const trx = (text: string, els: ReactElement[], values: Values = {}): ReactNode => <>{build(find(text), els, values)}</>;
export const trxn = (one: string, many: string, n: number, els: ReactElement[], values: Values = {}): ReactNode => <>{build(manyOf(one, many, n), els, { n, ...values })}</>;
