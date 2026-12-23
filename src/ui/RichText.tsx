import { parseRich, texToHtml } from './rich';

export function RichText({ text, big = false }: { text: string; big?: boolean }) {
  return (
    <>
      {parseRich(text).map((p, i) =>
        p.type === 'tex' ? <span key={i} class="tex" dangerouslySetInnerHTML={{ __html: texToHtml(p.text, big) }} />
          : p.type === 'bold' ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>)}
    </>
  );
}

/** Los dibujos los arma la app; nunca vienen de afuera. */
export const Figure = ({ svg }: { svg: string }) => <div class="figura" dangerouslySetInnerHTML={{ __html: svg }} />;
