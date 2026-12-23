import katex from 'katex';

export type Piece = { type: 'text' | 'bold' | 'tex'; text: string };

/** Separa texto, **negrita** y $fórmulas$. Una negrita puede contener fórmulas. */
export function parseRich(rich: string): Piece[] {
  const out: Piece[] = [];
  let bold = false;
  for (const [i, part] of rich.split('$').entries()) {
    if (i % 2) { out.push({ type: 'tex', text: part }); continue; }
    for (const [j, text] of part.split('**').entries()) {
      if (j > 0) bold = !bold;
      if (text) out.push({ type: bold ? 'bold' : 'text', text });
    }
  }
  return out;
}

/** Agrupa cada paréntesis para que el renglón no se corte adentro. */
const whole = (tex: string) => (tex.includes('\\left') ? tex : tex.replace(/\([^()]*\)/g, '{$&}'));

const cache = new Map<string, string>();
export function texToHtml(tex: string, big: boolean): string {
  const key = `${big}|${tex}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(big ? `\\displaystyle ${whole(tex)}` : whole(tex), { throwOnError: false, strict: 'ignore' });
    if (cache.size > 500) cache.clear();
    cache.set(key, html);
  }
  return html;
}
