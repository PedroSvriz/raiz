import { useEffect, useRef, useState } from 'preact/hooks';
import { showAnswer } from '../content/show';
import type { Exercise as ExerciseData, Field } from '../content/types';
import { SURPRISES, levelOf, shownStreak } from '../engine/rewards';
import type { Activity } from '../engine/session';
import { type SkillId, skill } from '../engine/skills';
import { AnswerForm } from './AnswerForm';
import { Cards, Sheet, StepLine, Worked } from './Lesson';
import { Figure, RichText } from './RichText';
import { celebrate } from './feel';
import { groupOf } from './groups';
import type { Model } from './reducer';
import { dispatch, env } from './store';

const PLANNED = 10;
const SLOTS = { entrada: 'Para entrar en calor', nuevo: 'Lo nuevo', mezcla: 'De todo un poco', cierre: 'La última', gemelo: 'Uno parecido al de antes', rescate: 'Uno que ya te sale' };

/** El resultado de un ejercicio, escrito o dibujado. */
export function Correct({ ex }: { ex: ExerciseData }) {
  const drawing = (f?: Field) => (f?.answer.kind === 'choice' ? f.options?.find((o) => f.answer.kind === 'choice' && o.id === f.answer.id)?.figure : undefined);
  return <>{ex.fields.map((f, i) => {
    const svg = drawing(f);
    if (svg) return <Figure key={i} svg={svg} />;
    return <span key={i}>{i > 0 && !drawing(ex.fields[i - 1]) && ' · '}{f.label && <RichText text={f.label.endsWith('?') ? `${f.label} ` : `${f.label}: `} />}<RichText text={showAnswer(f)} big /></span>;
  })}</>;
}

/** Unos papelitos que caen una vez. */
const Papelitos = () => <div class="papelitos" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--n': i, '--d': (i * 7) % 16 }} />)}</div>;

function Exercise({ model, onUses }: { model: Model; onUses: (id: SkillId) => void }) {
  const { attempt: a } = model.app;
  const { feedback, help, gained } = model.view;
  const { settings } = model.app;
  const bottom = useRef<HTMLDivElement>(null);
  const go = useRef<HTMLButtonElement>(null);
  const done = a!.phase === 'listo';
  const good = done && a!.outcome !== 'pasos';
  useEffect(() => { if (good && gained) celebrate(settings); }, [good]);
  // Con un teclado de verdad, Enter responde y Enter sigue.
  useEffect(() => { if (done) go.current?.focus({ preventScroll: true }); }, [done]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [a!.phase, a!.stepIndex, help, feedback]);

  const { ex, phase, stepIndex } = a!;
  const step = ex.steps[stepIndex];
  const inSteps = phase === 'pasos';
  const solved = ex.steps.slice(0, done ? (a!.outcome === 'pasos' ? ex.steps.length : 0) : stepIndex);
  const [showAll, setShowAll] = useState(false);
  // Un paso que solo se lee ya está a la vista: después de explicarlo no queda nada más para mostrar.
  const dontGet = !(a!.asked && inSteps && !step.ask) && (
    <button type="button" class="boton" onClick={() => dispatch({ type: 'no-entiendo' })}>{!a!.asked ? 'No entiendo' : inSteps ? 'Mostrame' : 'Ver los pasos'}</button>);

  return (
    <div class="pantalla">
      <div class="cuerpo">
        <p class={inSteps ? 'consigna chica' : 'consigna'}><RichText text={ex.prompt} big={!inSteps} /></p>
        {ex.figure && <Figure svg={ex.figure} />}
        {inSteps && <p class="suave">Vamos de a un paso.</p>}
        {solved.length > 0 && (
          <ol class="pasos">{solved.map((s, i) => (
            <StepLine key={i} step={s} n={i + 1} onUses={onUses}
              tone={inSteps && i === stepIndex - 1 && feedback?.type === 'paso-resuelto' ? 'era-asi' : inSteps && i === stepIndex - 1 && feedback?.type === 'paso-bien' ? 'paso-bien' : ''} />))}</ol>
        )}
        {!done && feedback?.type === 'error' && <div class="mensaje" data-testid="mensaje" role="status"><RichText text={feedback.message} /></div>}
        {feedback?.type === 'falta-simplificar' && <div class="mensaje mensaje-bien" data-testid="mensaje" role="status"><RichText text={feedback.message} /></div>}
        {inSteps && <div class="paso-actual" data-testid="paso-actual"><span class="paso-numero">{stepIndex + 1}</span><p><RichText text={step.ask?.prompt ?? step.shown} /></p></div>}
        {help && <div class="ayuda" role="status"><RichText text={help} /></div>}
        {done && (
          <div class={`resultado ${good ? 'resultado-bien' : ''}`} data-testid="resultado" role="status">
            {good && gained && <Papelitos />}
            <p class="resultado-titulo">{a!.outcome === 'limpio' ? '¡Bien!' : a!.outcome === 'pista' ? '¡Ahora sí!' : 'Resuelto, paso por paso'}</p>
            <p class="resultado-valor"><Correct ex={ex} /></p>
            {feedback?.type === 'bien' && feedback.note && <p><RichText text={feedback.note} /></p>}
            {gained && <p class="ganado">+{gained.points} puntos</p>}
            {gained?.learned && <p>Aprendiste <strong>{skill(gained.learned).name}</strong>. Mañana la repasás.</p>}
            {gained?.level && <p>Subiste de nivel: <strong>{gained.level}</strong>.</p>}
            {!good && <p>En un rato aparece uno parecido, ya con esto fresco.</p>}
            {good && !showAll && <button type="button" class="link" onClick={() => setShowAll(true)}>Ver los pasos</button>}
          </div>
        )}
        {good && showAll && <ol class="pasos">{ex.steps.map((s, i) => <StepLine key={i} step={s} n={i + 1} onUses={onUses} />)}</ol>}
        <div ref={bottom} />
      </div>
      {done ? <div class="pie"><div class="botones"><button ref={go} type="button" class="boton principal" data-testid="seguir" onClick={() => dispatch({ type: 'seguir' })}>Seguir</button></div></div>
        : inSteps && !step.ask ? <div class="pie"><div class="botones">{dontGet}<button type="button" class="boton principal" data-testid="seguir" onClick={() => dispatch({ type: 'responder', given: [] })}>Seguir</button></div></div>
          : <AnswerForm key={`${ex.key}/${inSteps ? stepIndex : 'entero'}`} fields={inSteps ? [step.ask!.field] : ex.fields} left={dontGet} onSubmit={(given) => dispatch({ type: 'responder', given })} />}
    </div>
  );
}

function Offer({ id }: { id: SkillId }) {
  return (
    <div class="pantalla">
      <div class="cuerpo centrado">
        <p class="texto-grande">Esto se apoya en <strong>{skill(id).name}</strong>. ¿Le damos una mirada rápida y volvemos?</p>
        <p class="suave">Una tarjeta y un ejercicio fácil.</p>
      </div>
      <div class="pie"><div class="botones">
        <button type="button" class="boton" onClick={() => dispatch({ type: 'leido' })}>Ahora no</button>
        <button type="button" class="boton principal" data-testid="seguir" onClick={() => dispatch({ type: 'repasar-previa' })}>Dale</button>
      </div></div>
    </div>
  );
}

export const plant = (icon: string | null) => SURPRISES.find((s) => s.id === icon)?.value ?? '🌱';

function Finished({ model }: { model: Model }) {
  const { app, view } = model;
  const level = levelOf(app.points);
  const prize = SURPRISES.find((s) => s.id === view.surprise);
  const using = prize && [app.settings.color, app.settings.icon].includes(prize.id);
  const days = shownStreak(app.streak, env().today);
  return (
    <div class="pantalla">
      <div class="cuerpo centrado">
        <div class="planta" aria-hidden="true">{plant(app.settings.icon)}</div>
        <h1>Listo por hoy</h1>
        <p class="texto-grande">{days === 1 ? 'Un día de racha.' : `${days} días de racha.`}</p>
        <div class="nivel"><div class="barra"><span style={{ width: `${(100 * level.into) / level.size}%` }} /></div><p class="suave">Nivel {level.level}, {level.name}. Te faltan {level.size - level.into} puntos para el próximo.</p></div>
        {prize && (
          <div class="resultado resultado-bien">
            <p class="resultado-titulo">Apareció algo nuevo: {prize.name}{prize.kind === 'icono' ? ` ${prize.value}` : ''}</p>
            <button type="button" class="boton" onClick={() => dispatch({ type: 'usar', id: prize.id })}>{using ? 'Volver al de antes' : 'Usarlo'}</button>
          </div>
        )}
      </div>
      <div class="pie"><div class="botones">
        {app.onboarded && <button type="button" class="boton" onClick={() => dispatch({ type: 'empezar', mode: 'uno' })}>Una más</button>}
        <button type="button" class="boton principal" data-testid="salir" onClick={() => dispatch({ type: 'salir' })}>Terminar</button>
      </div></div>
    </div>
  );
}

export function Practice({ model }: { model: Model }) {
  const [uses, setUses] = useState<SkillId | null>(null);
  const { session, attempt } = model.app;
  const c: Activity | null = session?.current ?? null;
  const read = () => dispatch({ type: 'leido' });
  if (c?.type === 'fin' && !attempt) return <Finished model={model} />;
  const done = session?.done.length ?? 0;
  const progress = session?.mode === 'uno' ? done : Math.min(done / (session?.mode === 'primera' ? PLANNED / 2 : PLANNED), 0.95);
  const slot = c?.type === 'ejercicio' ? c.slot : model.view.gained?.slot ?? null;
  const about = attempt?.ex.skill ?? (c && 'skill' in c ? c.skill : null);
  return (
    <main class={`practica ${about ? 'con-tono' : ''}`} data-grupo={about ? groupOf(about) : undefined}>
      <header class="banda">
        <div class="arriba">
          <button type="button" class="cerrar" aria-label="Salir" data-testid="salir" onClick={() => dispatch({ type: 'salir' })}>✕</button>
          <div class="barra" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-label="Avance de la sesión"><span style={{ width: `${Math.max(3, progress * 100)}%` }} /></div>
        </div>
        {slot && <p class="momento">{SLOTS[slot]}{slot === 'nuevo' && attempt && `: ${skill(attempt.ex.skill).name}`}</p>}
      </header>
      {attempt ? <Exercise key={attempt.ex.key} model={model} onUses={setUses} />
        : c?.type === 'tarjetas' ? <Cards key={c.skill} id={c.skill} onDone={read} doneLabel={model.app.skills[c.skill].stage === 1 ? 'Ver un ejemplo' : 'Seguir'} />
          : c?.type === 'resuelto' ? <Worked key={`${c.skill}${c.example}`} id={c.skill} example={c.example} onDone={read} onUses={setUses} />
            : c?.type === 'ofrecer-previa' ? <Offer id={c.skill} /> : null}
      {uses && <Sheet id={uses} onClose={() => setUses(null)} />}
    </main>
  );
}
