// Collects every text of the site and compares it with the dictionaries in lib/i18n.
//
//   node tools/i18n/check.mjs            what is missing or no longer used
//   node tools/i18n/check.mjs --missing  the same, with the texts
//   node tools/i18n/check.mjs --clean    removes what is no longer used and sorts the files
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const LANGS = ['de', 'es', 'zh', 'hi'];
const args = process.argv.slice(2);
const files = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) walk(join(dir, e.name));
    else if (/\.tsx?$/.test(e.name)) files.push(join(dir, e.name));
  }
};
['app', 'components', 'lib'].forEach(walk);

export const keys = new Map(); // text -> file
const odd = [];
for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const add = (t) => void (keys.has(t) || keys.set(t, file)); // returns nothing on purpose: forEachChild stops at the first answer
  const isText = (n) => n && ts.isStringLiteralLike(n);
  const from = (n) => (isText(n) ? add(n.text) : ts.isConditionalExpression(n) ? (from(n.whenTrue), from(n.whenFalse)) : null);
  const visit = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const f = n.expression.text;
      const [a, b] = n.arguments;
      if (/^(tr|trx|later)$/.test(f) && a) from(a);
      if (/^(trn|trxn)$/.test(f) && a) isText(a) && isText(b) ? add(`${a.text}¦${b.text}`) : odd.push(`${file}: ${n.getText().slice(0, 80)}`);
      if (f === 'live' || f === 'liveMap') {
        const names = n.arguments.slice(1).map((x) => x.text);
        const look = (o) => {
          if (ts.isPropertyAssignment(o) && (f === 'liveMap' || names.includes(o.name.text))) {
            if (isText(o.initializer)) return add(o.initializer.text);
            if (ts.isArrayLiteralExpression(o.initializer)) return o.initializer.elements.forEach(from);
          }
          ts.forEachChild(o, look);
        };
        look(a);
      }
    }
    // answers of our own server that somebody can see (not the ones for Stripe, the timer and the map tiles)
    if (/app[\\/]api[\\/](admin|guest|stripe[\\/](checkout|portal))/.test(file) && ts.isPropertyAssignment(n) && n.name.getText() === 'error' && isText(n.initializer)) add(n.initializer.text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

const holes = (t) => (t.match(/\{\w+\}|<\/?\d>/g) ?? []).sort().join(' ');
let bad = odd.length;
odd.forEach((o) => console.log('not a plain text:', o));
console.log(`${keys.size} texts`);
for (const lang of LANGS) {
  const path = `lib/i18n/${lang}.json`;
  const dict = JSON.parse(readFileSync(path, 'utf8'));
  const missing = [...keys.keys()].filter((k) => !(k in dict));
  const old = Object.keys(dict).filter((k) => !keys.has(k));
  // every {value} and every <1>part</1> of the English text has to be in the translation too
  const broken = Object.keys(dict).filter((k) => keys.has(k) && dict[k].split('¦').some((form) => {
    const want = holes(k.split('¦')[1] ?? k);
    const got = holes(form);
    return got !== want && !(k.includes('¦') && got === want.replace('{n}', '').replace(/\s+/g, ' ').trim());
  }));
  console.log(`${lang}: ${missing.length} missing, ${old.length} no longer used, ${broken.length} with a wrong {value} or <1>part</1>`);
  if (args.includes('--missing')) missing.forEach((k) => console.log(`   ${keys.get(k)}: ${JSON.stringify(k)}`));
  broken.forEach((k) => console.log(`   wrong: ${JSON.stringify(k)} -> ${JSON.stringify(dict[k])}`));
  bad += missing.length + broken.length;
  if (args.includes('--clean')) writeFileSync(path, JSON.stringify(Object.fromEntries([...keys.keys()].filter((k) => k in dict).map((k) => [k, dict[k]])), null, 1) + '\n');
}
process.exitCode = bad ? 1 : 0;
