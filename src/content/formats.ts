import type { Rng } from '../engine/rng';
import { choose } from './build';
import { REGISTRY } from './registry';
import { showAnswer } from './show';
import type { Exercise, Step } from './types';

const LETTERS = 'abcdef';

/** Se contesta con un dibujo: contado con palabras no se entiende. */
const drawn = (ex: Exercise) => ex.fields.some((f) => f.answer.kind === 'point' || f.options?.some((o) => o.figure));

/** El mismo ejercicio, para poner los pasos en orden. Con más pasos que letras no entra en la pantalla. */
export function toOrder(ex: Exercise, rng: Rng): Exercise | null {
  if (drawn(ex)) return null;
  if (ex.steps.length < 3 || ex.steps.length > LETTERS.length || new Set(ex.steps.map((s) => s.shown)).size < ex.steps.length) return null;
  let order: number[];
  do order = rng.shuffle(ex.steps.map((_, i) => i)); while (order.every((x, i) => x === i));
  const options = order.map((step, i) => ({ id: LETTERS[i], text: ex.steps[step].shown }));
  const ids = ex.steps.map((_, step) => LETTERS[order.indexOf(step)]);
  const steps: Step[] = ex.steps.slice(0, -1).map((s, i) => {
    const rest = options.filter((o) => ids.indexOf(o.id) >= i);
    return {
      shown: s.shown,
      simpler: s.simpler,
      ask: {
        prompt: i === 0 ? '¿Qué hay que hacer primero?' : '¿Y qué sigue?',
        field: choose('', ids[i], Object.fromEntries(rest.map((o) => [o.id, o.text]))),
      },
    };
  });
  return {
    ...ex, key: `${ex.key}/ordenar`, mode: 'ordenar',
    prompt: `Poné los pasos en orden. ${ex.prompt}`,
    hint: 'Preguntate qué necesitás tener listo antes de poder hacer cada paso.',
    fields: [{ label: '', answer: { kind: 'order', ids }, options }],
    steps, mistakes: [],
  };
}

/** Una resolución equivocada, para descubrir qué falló. */
export function toFindError(ex: Exercise, rng: Rng): Exercise | null {
  const names = REGISTRY[ex.skill]?.mistakeNames;
  if (!names || ex.mistakes.length === 0 || drawn(ex)) return null;
  const m = rng.pick(ex.mistakes);
  const present = new Set(ex.mistakes.map((x) => x.id));
  const others = Object.keys(names).filter((id) => id !== m.id && !m.also?.includes(id));
  // Primero los que no se dan en este ejercicio, para que no haya dos respuestas defendibles.
  const wrong = [...rng.shuffle(others.filter((id) => !present.has(id))), ...rng.shuffle(others.filter((id) => present.has(id)))].slice(0, 2);
  const options = Object.fromEntries(rng.shuffle([m.id, ...wrong]).map((id) => [id, names[id]]));
  const got = ex.fields.map((f, i) => showAnswer({ ...f, answer: m.given[i] })).join(' y ');
  const right = ex.fields.map(showAnswer).join(' y ');
  return {
    ...ex, key: `${ex.key}/error`, mode: 'elegir',
    prompt: `Alguien resolvió esto y le dio ${got}, que está mal. ¿Qué pasó? ${ex.prompt}`,
    hint: 'Resolvelo vos primero y compará en qué momento se separan los dos caminos.',
    fields: [choose('', m.id, options)],
    steps: [
      { shown: `El resultado correcto es ${right}.`, simpler: ex.steps[0].simpler },
      { shown: m.message, simpler: ex.hint, ask: { prompt: `Sabiendo que da ${right}, ¿qué salió mal?`, field: choose('', m.id, options) } },
    ],
    mistakes: [],
  };
}
