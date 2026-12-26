import { setup, el } from './ui';

const morse = new Map(
  Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789').map((c, i) => [
    c,
    '.- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.'.split(
      ' ',
    )[i],
  ]),
);
const letters = new Map(Array.from(morse, ([c, v]) => [v, c]));
function roman(n: number) {
  let s = '';
  for (const [value, token] of [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ] as const)
    while (n >= value) {
      s += token;
      n -= value;
    }
  return s;
}
function numerals(text: string) {
  const s = text.trim().toUpperCase();
  if (/^\d{1,4}$/.test(s) && +s > 0 && +s <= 3999) return roman(+s);
  if (!/^[IVXLCDM]{1,15}$/.test(s)) throw Error();
  const values: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  const n = Array.from(s).reduce((a, c, i) => a + (values[c] < values[s[i + 1]] ? -1 : 1) * values[c], 0);
  if (n < 1 || n > 3999 || roman(n) !== s) throw Error();
  return String(n);
}
const entities: Record<string, string> = {
  '&': 'amp',
  '<': 'lt',
  '>': 'gt',
  '"': 'quot',
  "'": 'apos',
  '\u00a0': 'nbsp',
};
function decodeEntity(s: string) {
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (part, name: string) => {
    if (name.startsWith('#'))
      return String.fromCodePoint(
        name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1)),
      );
    return Object.keys(entities).find((c) => entities[c] === name) ?? part;
  });
}
// Keep the original number tokens and duplicate keys intact after syntax validation.
function formatJson(text: string, size: number) {
  JSON.parse(text);
  const tokens = text.match(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)!;
  if (!size) return tokens.join('');
  let depth = 0,
    used = 0;
  function newline() {
    if (depth > 80 || (used += depth * size) > 1000000) throw Error();
    return '\n' + ' '.repeat(depth * size);
  }
  return tokens
    .map((token, i) => {
      if (token === '[' || token === '{') {
        if (['}', ']'].includes(tokens[i + 1])) return token;
        depth++;
        return token + newline();
      }
      if (token === ']' || token === '}') {
        if (['{', '['].includes(tokens[i - 1])) return token;
        depth--;
        return newline() + token;
      }
      return token === ',' ? ',' + newline() : token === ':' ? ': ' : token;
    })
    .join('');
}
export function transform(kind: string) {
  const { t, panel, preview, select, input, button, clear, fail, reset, live, download, links } = setup();
  const samples: Record<string, string> = {
    json: '{"name":"XNian","items":[1,2,3]}',
    html: '<p>Tom & Jerry</p>',
    url: 'hello world & café',
    roman: '2026',
    sort: 'item 12\nitem 2\nitem 1',
    dedup: 'Blue\nGreen\nBlue',
    breaks: 'First line\nSecond line\n\nNext paragraph',
    morse: 'SOS',
    frequency: 'Red blue red green blue red',
    binary: 'Hello',
  };
  const source = el('textarea', el('label', panel, t.source));
  source.defaultValue = samples[kind];
  source.maxLength = 100000;
  source.spellcheck = false;
  const modes: Record<string, string[]> = {
    json: ['2', '4', t.minify],
    sort: [t.asc, t.desc, t.length],
    breaks: [t.paragraph, t.space, t.join],
    html: [t.encode, t.decode],
    url: [t.encode, t.decode],
    morse: [t.encode, t.decode],
    binary: [t.encode, t.decode],
  };
  const mode = modes[kind] ? select(t.actionMode, modes[kind]) : null;
  const ignore = ['frequency', 'dedup', 'sort'].includes(kind) ? input(t.ignore, '', 'checkbox') : null;
  if (ignore) {
    ignore.defaultChecked = kind !== 'dedup';
    ignore.required = false;
  }
  const output = el('textarea', el('label', preview, t.result));
  output.readOnly = true;
  output.rows = 7;
  output.spellcheck = false;
  links.style.order = '1';
  const copy = button(
    t.copy,
    async () => {
      try {
        await navigator.clipboard.writeText(output.value);
        copy.textContent = t.copied;
      } catch {
        output.select();
        copy.textContent = t.manual;
      }
    },
    preview,
    true,
  );
  const lang = document.documentElement.lang;
  const key = (s: string) => (ignore?.checked ? s.toLocaleLowerCase(lang) : s);
  function convert(s: string) {
    const i = mode?.selectedIndex ?? 0;
    switch (kind) {
      case 'json':
        return formatJson(s, [2, 4, 0][i]);
      case 'html':
        return i ? decodeEntity(s) : s.replace(/[&<>"'\u00a0]/g, (c) => '&' + entities[c] + ';');
      case 'url':
        return i ? decodeURIComponent(s) : encodeURIComponent(s);
      case 'roman':
        return numerals(s);
      case 'sort': {
        const cmp = new Intl.Collator(lang, {
          numeric: true,
          sensitivity: ignore?.checked ? 'accent' : 'variant',
        }).compare;
        return s
          .split('\n')
          .sort((a, b) => (i === 2 ? Array.from(a).length - Array.from(b).length : i ? cmp(b, a) : cmp(a, b)))
          .join('\n');
      }
      case 'dedup': {
        const seen = new Set();
        return s
          .split('\n')
          .filter((l) => {
            const k = key(l);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          })
          .join('\n');
      }
      case 'breaks':
        return s.replace(/[ \t]*\n(?:[ \t]*\n)*[ \t]*/g, (m) =>
          i === 2 ? '' : !i && m.split('\n').length > 2 ? '\n\n' : ' ',
        );
      case 'morse': {
        const lookup = (dict: Map<string, string>, c: string) => {
          const v = dict.get(c);
          if (!v) throw Error();
          return v;
        };
        if (i)
          return s
            .trim()
            .split(/\s*\/\s*/)
            .map((w) =>
              w
                .split(/\s+/)
                .map((c) => lookup(letters, c))
                .join(''),
            )
            .join(' ');
        return s
          .toUpperCase()
          .trim()
          .split(/\s+/)
          .map((w) => Array.from(w, (c) => lookup(morse, c)).join(' '))
          .join(' / ');
      }
      case 'binary': {
        if (!i)
          return Array.from(new TextEncoder().encode(s), (n) => n.toString(2).padStart(8, '0')).join(' ');
        const bits = s.replace(/\s/g, '');
        if (!/^[01]+$/.test(bits) || bits.length % 8) throw Error();
        return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
          Uint8Array.from(bits.match(/.{8}/g)!, (v) => parseInt(v, 2)),
        );
      }
      case 'frequency': {
        const counts = new Map<string, number>();
        for (const item of new Intl.Segmenter(lang, { granularity: 'word' }).segment(s))
          if (item.isWordLike) {
            const word = key(item.segment);
            counts.set(word, (counts.get(word) ?? 0) + 1);
          }
        return [...counts]
          .sort((a, b) => b[1] - a[1])
          .map(([word, count]) => count + '\t' + word)
          .join('\n');
      }
      default:
        throw Error();
    }
  }
  function update() {
    clear();
    copy.textContent = t.copy;
    output.value = '';
    copy.disabled = true;
    if (!source.value) return;
    try {
      const text = convert(source.value);
      output.value = text;
      copy.disabled = !text;
      if (text)
        download(
          new Blob([text], { type: 'text/plain;charset=utf-8' }),
          kind + (kind === 'json' ? '.json' : '.txt'),
        );
    } catch {
      fail();
    }
  }
  reset(update);
  live(update);
}
