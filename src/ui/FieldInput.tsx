import type { ComponentChildren } from 'preact';
import { opTex } from '../content/show';
import type { Field } from '../content/types';
import type { Op, RawInput } from '../math/answer';
import { Plane } from './Plane';
import { Figure, RichText } from './RichText';

/** Los casilleros que se escriben, en orden. Los de elegir no usan teclado. */
export function boxes(field: Field): string[] {
  const a = field.answer;
  switch (a.kind) {
    case 'rat': case 'pi': case 'ineq': return ['v'];
    case 'ratSet': return ['v0', 'v1'];
    case 'surd': return ['coef', 'rad'];
    case 'cx': return ['re', 'im'];
    case 'poly': return a.coefs.map((_, i) => `c${i}`);
    case 'mono': return ['coef', ...Object.keys(a.exps)];
    case 'point': case 'choice': case 'order': return [];
  }
}
export const emptyRaw = (field: Field): RawInput => {
  const extra: Partial<Record<Field['answer']['kind'], RawInput>> = { ineq: { op: '' }, choice: { id: '' }, order: { ids: '' }, point: { x: '', y: '' } };
  return { ...Object.fromEntries(boxes(field).map((k) => [k, ''])), ...extra[field.answer.kind] };
};

interface Props {
  field: Field;
  index: number;
  raw: RawInput;
  active: string | null;
  onFocus: (box: string) => void;
  onChange: (raw: RawInput) => void;
}

function Written({ text }: { text: string }) {
  const m = /^(-?)(\d*)\/(\d*)$/.exec(text);
  if (!m) return <>{text.replace('-', '–')}</>;
  return <>{m[1] && '–'}<span class="fraccion"><span>{m[2]}</span><span>{m[3] || '\u00a0'}</span></span></>;
}

export function FieldInput({ field, index, raw, active, onFocus, onChange }: Props) {
  const a = field.answer;
  const box = (key: string, name: string, small = false) => (
    <button type="button" key={key} data-testid={`casillero-${index}-${key}`} aria-label={`${name}: ${raw[key] || 'vacío'}`}
      class={`casillero ${small ? 'casillero-chico' : ''} ${active === key ? 'activo' : ''}`} onClick={() => onFocus(key)}>
      <Written text={raw[key] ?? ''} />{active === key && <span class="cursor" />}
    </button>
  );
  const tex = (t: string) => <RichText text={`$${t}$`} />;
  const line = (children: ComponentChildren, note?: string) => (
    <div class="campo">{field.label && <span class="campo-nombre"><RichText text={field.label} /></span>}<div class="campo-linea">{children}</div>
      {note && <p class="campo-nota">{note}</p>}</div>
  );

  switch (a.kind) {
    case 'rat': return line(box('v', 'Resultado'));
    case 'ratSet': return line(<>{box('v0', 'Una solución')}<span>y</span>{box('v1', 'Otra solución')}</>);
    case 'surd': return line(<>{box('coef', 'Número de afuera')}<span class="raiz">√</span>{box('rad', 'Número de adentro')}</>);
    case 'pi': return line(<>{box('v', 'Número que multiplica a pi')}{tex('\\pi')}</>);
    case 'cx': return line(<>{box('re', 'Parte real')}<span>+</span><span class="junto">{box('im', 'Parte imaginaria')}{tex('i')}</span></>, 'Si falta una parte, poné 0.');
    case 'poly': return line(a.coefs.map((_, i) => {
      const term = field.terms?.[i] ?? '';
      return <span key={i} class="junto">{i > 0 && <span>+</span>}{box(`c${i}`, `Número ${i + 1}`, true)}{term && tex(term)}</span>;
    }), 'Si falta un término, poné 0. Si la letra va sola, 1 o –1.');
    case 'mono': return line(<>{box('coef', 'Número')}{Object.keys(a.exps).map((l) => (
      <span key={l} class="junto potencia">{tex(l)}<sup>{box(l, `Exponente de ${l}`, true)}</sup></span>))}</>, 'Si no se ve un número, poné 1.');
    case 'ineq': return line(<>{tex('x')}<div class="signos" role="group" aria-label="Signo">{(Object.keys(opTex) as Op[]).map((op) => (
      <button type="button" key={op} data-testid={`signo-${index}-${op}`} aria-pressed={raw.op === op} class={`signo ${raw.op === op ? 'elegido' : ''}`}
        onClick={() => onChange({ ...raw, op })}>{tex(opTex[op])}</button>))}</div>{box('v', 'Número')}</>);
    case 'point': return (
      <Plane testId={`plano-${index}`} axes={field.axes} value={raw.x ? { x: Number(raw.x), y: Number(raw.y) } : null}
        onChange={(p) => onChange({ x: String(p.x), y: String(p.y) })} />);
    case 'choice': return (
      <div class={`opciones ${field.options!.some((o) => o.figure) ? 'con-dibujo' : ''} ${field.pairs ? 'de-a-dos' : ''}`} role="group">
        {field.label && <span class="campo-nombre"><RichText text={field.label} /></span>}{field.options!.map((o) => (
        <button type="button" key={o.id} data-testid={`opcion-${index}-${o.id}`} aria-pressed={raw.id === o.id} class={`opcion ${raw.id === o.id ? 'elegido' : ''}`}
          onClick={() => onChange({ id: o.id })}>{o.figure && <Figure svg={o.figure} />}<span><RichText text={o.text} /></span></button>))}</div>);
    case 'order': {
      const ids = raw.ids ? raw.ids.split(',') : [];
      return (
        <div class="opciones" role="group">{field.options!.map((o) => {
          const at = ids.indexOf(o.id);
          return (
            <button type="button" key={o.id} data-testid={`opcion-${index}-${o.id}`} class={`opcion ${at >= 0 ? 'elegido' : ''}`}
              onClick={() => onChange({ ids: (at >= 0 ? ids.filter((x) => x !== o.id) : [...ids, o.id]).join(',') })}>
              <span class="orden">{at >= 0 ? at + 1 : ''}</span><span><RichText text={o.text} /></span></button>);
        })}</div>);
    }
  }
}
