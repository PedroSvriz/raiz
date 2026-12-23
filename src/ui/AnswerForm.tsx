import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Field } from '../content/types';
import { type Answer, type RawInput, parse } from '../math/answer';
import { FieldInput, boxes, emptyRaw } from './FieldInput';
import { type Key, Keypad, press } from './Keypad';

/** Una lista a medio ordenar, o uno solo de los dos números al factorear, todavía no es una respuesta. */
const complete = (f: Field, raw: RawInput) => (f.answer.kind !== 'order' || raw.ids.split(',').length === f.options!.length)
  && (!f.both || Object.values(raw).every((v) => v !== ''));

interface Props { fields: Field[]; onSubmit: (given: Answer[]) => void; left?: ComponentChildren; submitLabel?: string }

/** Casilleros, teclado y botón OK. Se reinicia cuando cambia `key`. */
export function AnswerForm({ fields, onSubmit, left, submitLabel = 'OK' }: Props) {
  const [raws, setRaws] = useState<RawInput[]>(() => fields.map(emptyRaw));
  const all = fields.flatMap((f, i) => boxes(f).map((box) => ({ i, box })));
  const [at, setAt] = useState(0);
  const parsed = fields.map((f, i) => (complete(f, raws[i]) ? parse(f.answer.kind, raws[i]) : { ok: false as const, reason: 'incompleto' as const }));
  const ready = parsed.every((p) => p.ok);
  const zero = parsed.some((p) => !p.ok && p.reason === 'denominador-cero');

  const send = () => onSubmit(parsed.map((p) => (p as { ok: true; value: Answer }).value));
  useEffect(() => {
    const enter = (e: KeyboardEvent) => {
      // Si hay otro botón elegido con el teclado, Enter es para ese.
      const other = document.activeElement?.matches('button:not(.tecla, .casillero)');
      if (e.key === 'Enter' && ready && !e.repeat && !other) { e.preventDefault(); send(); }
    };
    addEventListener('keydown', enter);
    return () => removeEventListener('keydown', enter);
  });

  const set = (i: number, raw: RawInput) => setRaws((rs) => rs.map((r, j) => (j === i ? raw : r)));
  const onKey = (k: Key) => {
    if (k === 'siguiente') { setAt((at + 1) % all.length); return; }
    const { i, box } = all[at];
    set(i, { ...raws[i], [box]: press(raws[i][box], k) });
  };

  return (
    <div class="respuesta">
      <div class="campos">
        {fields.map((f, i) => (
          <FieldInput key={i} field={f} index={i} raw={raws[i]} active={all[at]?.i === i ? all[at].box : null}
            onFocus={(box) => setAt(all.findIndex((x) => x.i === i && x.box === box))} onChange={(raw) => set(i, raw)} />
        ))}
        {zero && <p class="aviso">Ojo: no se puede dividir por cero.</p>}
      </div>
      <div class="pie">
        {all.length > 0 && <Keypad onKey={onKey} more={all.length > 1} />}
        <div class="botones">
          {left}
          <button type="button" class="boton principal" disabled={!ready} onClick={send}>{submitLabel}</button>
        </div>
      </div>
    </div>
  );
}
