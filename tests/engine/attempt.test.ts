import { describe, expect, test } from 'vitest';
import { suma } from '../../src/content/b02';
import { num } from '../../src/content/build';
import { dontUnderstand, start, submit } from '../../src/engine/attempt';
import { rat } from '../../src/math/rational';

const ex = suma(2, 3, 1, 5, 1, 2, 0); // 13/15
const bien = [num(rat(13, 15))];
const conocido = [num(rat(3, 8))];
const raro = [num(99)];
const guion = <T,>(first: T, f: (x: T) => T, times: number) => Array.from({ length: times }).reduce<T>((x) => f(x), first);

describe('un ejercicio', () => {
  test('bien de entrada termina limpio', () => {
    const { next, feedback } = submit(start(ex), bien);
    expect(next).toMatchObject({ phase: 'listo', outcome: 'limpio' });
    expect(feedback).toEqual({ type: 'bien' });
  });
  test('un error conocido da su mensaje y otra oportunidad', () => {
    const { next, feedback } = submit(start(ex), conocido);
    expect(next).toMatchObject({ phase: 'segundo', mistakeId: 'suma-directa' });
    expect(feedback).toMatchObject({ type: 'error', message: expect.stringContaining('por separado') });
  });
  test('un error desconocido da la pista general', () => {
    const { next, feedback } = submit(start(ex), raro);
    expect(feedback).toEqual({ type: 'error', message: ex.hint });
    expect(next.mistakeId).toBeUndefined();
  });
  test('mal y después bien cuenta como con pista', () => {
    const { next } = submit(submit(start(ex), raro).next, bien);
    expect(next).toMatchObject({ phase: 'listo', outcome: 'pista' });
  });
  test('mal dos veces lo parte en pasos, y un paso mal se muestra resuelto y sigue', () => {
    let a = submit(submit(start(ex), raro).next, conocido).next;
    expect(a).toMatchObject({ phase: 'pasos', stepIndex: 0, mistakeId: 'suma-directa' });
    let r = submit(a, [num(15)]);
    expect(r.feedback).toEqual({ type: 'paso-bien' });
    a = r.next;
    expect(a.stepIndex).toBe(1);
    r = submit(a, raro);
    expect(r.feedback).toEqual({ type: 'paso-resuelto', shown: ex.steps[1].shown });
    a = r.next;
    expect(a.stepIndex).toBe(2);
    a = submit(a, [num(13)]).next;
    expect(a).toMatchObject({ phase: 'listo', outcome: 'pasos' });
  });
  test('los pasos que solo se leen avanzan sin respuesta', () => {
    const lectura = { ...ex, steps: [{ shown: 'a', simpler: 'b' }, ex.steps[2]] };
    const a = guion(start(lectura), (x) => submit(x, raro).next, 2);
    expect(submit(a, []).next).toMatchObject({ phase: 'pasos', stepIndex: 1 });
  });
  test('«No entiendo» no es un error, pero deja de contar como sin ayuda', () => {
    const { next, text } = dontUnderstand(start(ex));
    expect(next).toMatchObject({ phase: 'intento', helped: true });
    expect(text).toBe(ex.steps[0].simpler);
    expect(submit(next, bien).next.outcome).toBe('pista');
  });
  test('en los pasos, «No entiendo» explica el paso actual', () => {
    const a = guion(start(ex), (x) => submit(x, raro).next, 2);
    const segundo = submit(a, [num(15)]).next;
    expect(dontUnderstand(segundo).text).toBe(ex.steps[1].simpler);
  });
  test('con pasos ya a la vista, la ayuda y los pasos arrancan en el primero que falta', () => {
    expect(dontUnderstand(start(ex, 2)).text).toBe(ex.steps[2].simpler);
    expect(guion(start(ex, 2), (x) => submit(x, raro).next, 2)).toMatchObject({ phase: 'pasos', stepIndex: 2 });
  });
  test('falta simplificar no penaliza', () => {
    const simple = { ...ex, fields: [{ label: '', answer: num(rat(1, 2), true) }], mistakes: [] };
    const { next, feedback } = submit(start(simple), [{ kind: 'rat', value: rat(1, 2), simplest: false }]);
    expect(feedback).toEqual({ type: 'falta-simplificar' });
    expect(next).toMatchObject({ phase: 'intento', helped: false });
    expect(submit(next, [num(rat(1, 2), true)]).next.outcome).toBe('limpio');
  });
  test('un ejercicio terminado no se vuelve a corregir', () => {
    const { next } = submit(start(ex), bien);
    expect(submit(next, raro).next).toEqual(next);
  });
});
