import { useState } from 'preact/hooks';
import { REGISTRY } from '../content/registry';
import { showAnswer } from '../content/show';
import type { Step } from '../content/types';
import { type SkillId, skill } from '../engine/skills';
import { Figure, RichText } from './RichText';
import { groupOf } from './groups';

/** Un paso resuelto, con su versión más simple y la habilidad en la que se apoya. */
export function StepLine({ step, n, onUses, tone = '' }: { step: Step; n: number; onUses: (id: SkillId) => void; tone?: string }) {
  const [simple, setSimple] = useState(false);
  return (
    <li class={`paso ${tone}`}>
      <span class="paso-numero">{n}</span>
      <div>
        <p><RichText text={step.shown} /></p>
        {simple && <p class="mas-simple"><RichText text={step.simpler} /></p>}
        <div class="paso-links">
          {!simple && <button type="button" class="link" onClick={() => setSimple(true)}>No entiendo este paso</button>}
          {step.uses && <button type="button" class="marca" data-testid={`usa-${step.uses}`} onClick={() => onUses(step.uses!)}>Usa: {skill(step.uses).name}</button>}
        </div>
      </div>
    </li>
  );
}

export function Cards({ id, onDone, doneLabel }: { id: SkillId; onDone: () => void; doneLabel: string }) {
  const { cards } = REGISTRY[id]!;
  const [i, setI] = useState(0);
  const last = i === cards.length - 1;
  return (
    <div class="pantalla">
      <div class="cuerpo">
        <p class="titulo-chico">{skill(id).name}</p>
        <div class="tarjeta" key={i}>
          {cards[i].figure && <Figure svg={cards[i].figure!} />}
          <p class="texto-grande"><RichText text={cards[i].body} /></p>
        </div>
        <div class="puntitos" aria-label={`Tarjeta ${i + 1} de ${cards.length}`}>{cards.map((_, j) => <span key={j} class={j === i ? 'aca' : ''} />)}</div>
      </div>
      <div class="pie"><div class="botones">
        {i > 0 && <button type="button" class="boton" onClick={() => setI(i - 1)}>Atrás</button>}
        <button type="button" class="boton principal" data-testid="seguir" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? doneLabel : 'Seguir'}</button>
      </div></div>
    </div>
  );
}

export function Worked({ id, example, onDone, onUses }: { id: SkillId; example: 0 | 1; onDone: () => void; onUses: (id: SkillId) => void }) {
  const ex = REGISTRY[id]!.worked[example];
  const [shown, setShown] = useState(1);
  const all = shown > ex.steps.length;
  return (
    <div class="pantalla">
      <div class="cuerpo">
        <p class="titulo-chico">Ejemplo resuelto</p>
        <p class="consigna"><RichText text={ex.prompt} big /></p>
        {ex.figure && <Figure svg={ex.figure} />}
        <ol class="pasos">{ex.steps.slice(0, shown).map((s, i) => <StepLine key={i} step={s} n={i + 1} onUses={onUses} />)}</ol>
        {all && <p class="resuelto">Listo: {ex.fields.map((f, i) => <span key={i}>{i > 0 && ' · '}<RichText text={showAnswer(f)} /></span>)}</p>}
      </div>
      <div class="pie"><div class="botones">
        <button type="button" class="boton principal" data-testid="seguir" onClick={() => (all ? onDone() : setShown(shown + 1))}>{all ? 'Ahora probá vos' : shown === ex.steps.length ? 'Ver el resultado' : 'Siguiente paso'}</button>
      </div></div>
    </div>
  );
}

/** La tarjeta de una habilidad previa, encima de lo que se estaba haciendo. */
export function Sheet({ id, onClose }: { id: SkillId; onClose: () => void }) {
  return (
    <div class="fondo-hoja" onClick={onClose}>
      <div class="hoja con-tono" data-grupo={groupOf(id)} role="dialog" aria-modal="true" aria-label={skill(id).name} onClick={(e) => e.stopPropagation()}>
        <h2>{skill(id).name}</h2>
        {REGISTRY[id]!.cards.map((c, i) => <div key={i} class="tarjeta">{c.figure && <Figure svg={c.figure} />}<p><RichText text={c.body} /></p></div>)}
        <button type="button" class="boton principal" onClick={onClose}>Volver</button>
      </div>
    </div>
  );
}
