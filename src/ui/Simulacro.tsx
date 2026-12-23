import { useEffect, useState } from 'preact/hooks';
import { EXAM } from '../content/exam';
import { type Check, elapsed, limitOf, score } from '../engine/simulacro';
import { type SkillId, skill } from '../engine/skills';
import { AnswerForm } from './AnswerForm';
import { Sheet, StepLine } from './Lesson';
import { Correct } from './Practice';
import { Figure, RichText } from './RichText';
import type { Model } from './reducer';
import { dispatch } from './store';

const CHECKS: Record<Check, string> = { justifique: 'Justifiqué', pasos: 'No salteé pasos', signos: 'Revisé los signos' };
const NUMBER = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'];
const span = (ms: number) => { const min = ms / 60_000; return min < 60 ? `${min} min` : `${min / 60} h`; };
const list = (xs: string[]) => (xs.length < 2 ? xs.join() : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function Top({ title }: { title: string }) {
  return (
    <header class="arriba">
      <button type="button" class="cerrar" aria-label="Salir" data-testid="salir" onClick={() => dispatch({ type: 'salir' })}>✕</button>
      <p class="suave">{title}</p>
    </header>
  );
}

function Papel({ model }: { model: Model }) {
  const m = model.app.simulacro!;
  const [hidden, setHidden] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (m.since === null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [m.since]);
  return (
    <main class="practica">
      <Top title={`Simulacro ${m.kind ?? 'corto'}`} />
      <div class="pantalla">
        <div class="cuerpo">
          <p>Agarrá papel y lápiz. Escribí los pasos como en el parcial, y cuando termines cargás los resultados.</p>
          {m.items.map((i) => (
            <section key={i.id} class="enunciado" data-testid="enunciado">
              <span class="item-id">{i.id}</span>
              <p class="consigna"><RichText text={i.exercise.prompt} big /></p>
              {i.exercise.figure && <Figure svg={i.exercise.figure} />}
            </section>
          ))}
        </div>
        <div class="pie">
          <div class="reloj-fila">
            {!hidden && <p class="reloj"><strong data-testid="reloj">{clock(elapsed(m, now))}</strong> <span class="suave">de {span(limitOf(m))}</span></p>}
            <button type="button" class="link" onClick={() => setHidden(!hidden)}>{hidden ? 'Mostrar reloj' : 'Ocultar reloj'}</button>
          </div>
          <div class="botones">
            <button type="button" class="boton" onClick={() => dispatch({ type: 'simulacro-pausar' })}>{m.since === null ? 'Seguir' : 'Pausar'}</button>
            <button type="button" class="boton principal" onClick={() => dispatch({ type: 'simulacro-cargar' })}>Terminé</button>
          </div>
        </div>
      </div>
    </main>
  );
}

function Fin({ model }: { model: Model }) {
  const m = model.app.simulacro!;
  const { right, total } = score(m);
  const failed = m.items.filter((i) => !i.ok);
  const again = failed.filter((i) => model.app.pending.some((p) => p.skill === i.exercise.skill));
  const later = failed.filter((i) => !again.includes(i));
  const topics = [...new Set(later.map((i) => skill(i.exercise.skill).name))];
  const whole = m.kind === 'completo';
  return (
    <main class="pantalla">
      <div class="cuerpo centrado">
        <h1 data-testid="puntaje">{right} de {total}</h1>
        <p class="texto-grande">{right === total ? `Los ${NUMBER[total]} bien, en papel y sin ayuda.` : whole && right >= EXAM.needed ? 'Con esto, este modelo se aprueba.' : 'Ahora sabés qué practicar.'}</p>
        <p class="suave">{whole ? `Este modelo se aprobaba con ${EXAM.needed}.` : `En el parcial entero hacen falta ${EXAM.needed} de ${EXAM.items.length}.`}</p>
        {again.length > 0 && <p>{again.length === 1 ? 'La próxima sesión arranca con uno parecido al que no salió.' : again.length === 2 ? 'La próxima sesión arranca con dos parecidos a los que no salieron.' : 'Los que no salieron vuelven en las próximas sesiones, con ejercicios parecidos y de a pocos.'}</p>}
        {topics.length === 1 && <p>Falta {topics[0]}. Es un tema que todavía no vimos: ya le va a tocar.</p>}
        {topics.length > 1 && <p>Hay temas que todavía no vimos: {list(topics)}. Ya les va a tocar.</p>}
      </div>
      <div class="pie"><div class="botones"><button type="button" class="boton principal" data-testid="seguir" onClick={() => dispatch({ type: 'simulacro-cerrar' })}>Terminar</button></div></div>
    </main>
  );
}

export function Simulacro({ model }: { model: Model }) {
  const [uses, setUses] = useState<SkillId | null>(null);
  const m = model.app.simulacro!;
  if (m.phase === 'papel') return <Papel model={model} />;
  if (m.phase === 'fin') return <Fin model={model} />;
  const { exercise: ex, id, ok, checks } = m.items[m.at];
  return (
    <main class="practica">
      <Top title={`Ítem ${id}, ${m.at + 1} de ${m.items.length}`} />
      <div class="pantalla" key={`${m.at}/${m.phase}`}>
        <div class="cuerpo">
          <p class={m.phase === 'cargar' ? 'consigna' : 'consigna chica'}><RichText text={ex.prompt} big={m.phase === 'cargar'} /></p>
          {m.phase === 'comparar' && (
            <div data-testid="resolucion" class="resolucion">
              <div class={`resultado ${ok ? 'resultado-bien' : ''}`} role="status">
                <p class="resultado-titulo">{ok ? '¡Bien!' : 'Este no salió. Mirá dónde se separa de lo tuyo:'}</p>
                <p class="resultado-valor"><Correct ex={ex} /></p>
              </div>
              <ol class="pasos">{ex.steps.map((s, i) => <StepLine key={i} step={s} n={i + 1} onUses={setUses} />)}</ol>
              <p><strong>Mirá tu hoja.</strong> En el parcial esto suma:</p>
              {(Object.keys(CHECKS) as Check[]).map((c) => (
                <label key={c} class="marca-lista"><input type="checkbox" checked={checks.includes(c)} onChange={() => dispatch({ type: 'simulacro-marcar', check: c })} />{CHECKS[c]}</label>
              ))}
            </div>
          )}
        </div>
        {m.phase === 'cargar'
          ? <AnswerForm fields={ex.fields} onSubmit={(given) => dispatch({ type: 'simulacro-responder', given })}
              left={<button type="button" class="boton" onClick={() => dispatch({ type: 'simulacro-responder', given: null })}>No me salió</button>} />
          : <div class="pie"><div class="botones"><button type="button" class="boton principal" data-testid="seguir" onClick={() => dispatch({ type: 'simulacro-seguir' })}>Seguir</button></div></div>}
      </div>
      {uses && <Sheet id={uses} onClose={() => setUses(null)} />}
    </main>
  );
}
