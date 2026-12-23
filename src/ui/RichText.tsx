import { parseRich, texToHtml } from './rich';

/** Una fórmula corta va siempre entera. Una larga puede seguir en el renglón de abajo, después de un = o un +. */
const long = (tex: string) => tex.replace(/\\frac|\\sqrt|\\left|\\right|\\[a-z]+|[{}\s^]/g, '').length > 16;

export function RichText({ text, big = false }: { text: string; big?: boolean }) {
  return (
    <>
      {parseRich(text).map((p, i) =>
        p.type === 'tex' ? <span key={i} class={long(p.text) ? 'tex tex-larga' : 'tex'}dangerouslySetInnerHTML={{ __html: texToHtml(p.text, big) }} />
          : p.type === 'bold' ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>)}
    </>
  );
}

/** Los dibujos los arma la app; nunca vienen de afuera. */
export const Figure = ({ svg }: { svg: string }) => <div class="figura" dangerouslySetInnerHTML={{ __html: svg }} />;
