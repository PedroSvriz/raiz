import { describe, expect, test } from 'vitest';
import { type Answer, type RawInput, check, parse } from '../../src/math/answer';
import { rat } from '../../src/math/rational';

const leer = (kind: Answer['kind'], raw: RawInput): Answer => {
  const p = parse(kind, raw);
  if (!p.ok) throw new Error(p.reason);
  return p.value;
};

describe('números', () => {
  test('acepta equivalentes', () => {
    expect(check({ kind: 'rat', value: rat(1, 2) }, leer('rat', { v: '2/4' }))).toBe('bien');
    expect(check({ kind: 'rat', value: rat(-3) }, leer('rat', { v: '−3' }))).toBe('bien');
    expect(check({ kind: 'rat', value: rat(1, 2) }, leer('rat', { v: '2' }))).toBe('mal');
  });
  test('si la consigna pide simplificar, avisa en vez de marcar mal', () => {
    const e: Answer = { kind: 'rat', value: rat(1, 2), simplest: true };
    expect(check(e, leer('rat', { v: '2/4' }))).toBe('falta-simplificar');
    expect(check(e, leer('rat', { v: '1/2' }))).toBe('bien');
    expect(check(e, leer('rat', { v: '2/5' }))).toBe('mal');
  });
  test('foco 1: lo que está a medio escribir no es una respuesta', () => {
    for (const v of ['', '-', '3/', '/2', '-/2']) {
      expect(parse('rat', { v })).toEqual({ ok: false, reason: 'incompleto' });
    }
    expect(parse('rat', { v: '5/0' })).toEqual({ ok: false, reason: 'denominador-cero' });
  });
});

describe('ángulos', () => {
  test('acepta el mismo ángulo con otra vuelta solo si corresponde', () => {
    const e: Answer = { kind: 'pi', value: rat(5, 3), mod2: true };
    expect(check(e, leer('pi', { v: '-1/3' }))).toBe('bien');
    expect(check(e, leer('pi', { v: '2/3' }))).toBe('mal');
    expect(check({ kind: 'pi', value: rat(5, 3) }, leer('pi', { v: '-1/3' }))).toBe('mal');
  });
});

describe('raíces', () => {
  const dosRaizTres: Answer = { kind: 'surd', coef: rat(2), rad: 3 };
  test('reconoce el mismo valor sin simplificar', () => {
    expect(check(dosRaizTres, leer('surd', { coef: '2', rad: '3' }))).toBe('bien');
    expect(check(dosRaizTres, leer('surd', { coef: '1', rad: '12' }))).toBe('falta-simplificar');
    expect(check({ kind: 'surd', coef: rat(5), rad: 1 }, leer('surd', { coef: '', rad: '25' }))).toBe('falta-simplificar');
  });
  test('distingue el signo y el valor', () => {
    expect(check(dosRaizTres, leer('surd', { coef: '-2', rad: '3' }))).toBe('mal');
    expect(check(dosRaizTres, leer('surd', { coef: '4', rad: '3' }))).toBe('mal');
  });
  test('un número entero se escribe sin llenar la raíz, y una raíz sola sin llenar el número', () => {
    expect(check({ kind: 'surd', coef: rat(5), rad: 1 }, leer('surd', { coef: '5', rad: '' }))).toBe('bien');
    expect(check({ kind: 'surd', coef: rat(1), rad: 3 }, leer('surd', { coef: '', rad: '3' }))).toBe('bien');
    expect(parse('surd', { coef: '', rad: '' })).toEqual({ ok: false, reason: 'incompleto' });
    expect(parse('surd', { coef: '-', rad: '3' })).toEqual({ ok: false, reason: 'incompleto' });
  });
  test('cero es cero escrito como sea', () => {
    expect(check({ kind: 'surd', coef: rat(0), rad: 1 }, leer('surd', { coef: '0', rad: '3' }))).toBe('bien');
  });
});

describe('foco 2: varias soluciones', () => {
  const dos: Answer = { kind: 'ratSet', values: [rat(1), rat(-4)] };
  test('el orden no importa', () => {
    expect(check(dos, leer('ratSet', { v0: '-4', v1: '1' }))).toBe('bien');
  });
  test('repetir una no vale por dos', () => {
    expect(check(dos, leer('ratSet', { v0: '1', v1: '1' }))).toBe('mal');
  });
  test('falta una', () => {
    expect(check(dos, leer('ratSet', { v0: '1', v1: '' }))).toBe('mal');
  });
  test('una solución doble se puede escribir una o dos veces', () => {
    const una: Answer = { kind: 'ratSet', values: [rat(3)] };
    expect(check(una, leer('ratSet', { v0: '3', v1: '' }))).toBe('bien');
    expect(check(una, leer('ratSet', { v0: '3', v1: '3' }))).toBe('bien');
  });
  test('un casillero a medio escribir no cuenta', () => {
    expect(parse('ratSet', { v0: '1', v1: '3/' })).toEqual({ ok: false, reason: 'incompleto' });
    expect(parse('ratSet', { v0: '', v1: '' })).toEqual({ ok: false, reason: 'incompleto' });
  });
});

describe('expresiones y elecciones', () => {
  test('polinomio por coeficientes', () => {
    const e: Answer = { kind: 'poly', coefs: [rat(1), rat(6), rat(9)] };
    expect(check(e, leer('poly', { c0: '1', c1: '6', c2: '9' }))).toBe('bien');
    expect(check(e, leer('poly', { c0: '1', c1: '0', c2: '9' }))).toBe('mal');
    expect(parse('poly', { c0: '1', c1: '', c2: '9' })).toEqual({ ok: false, reason: 'incompleto' });
  });
  test('monomio', () => {
    const e: Answer = { kind: 'mono', coef: rat(81), exps: { a: 12, b: 3 } };
    expect(check(e, leer('mono', { coef: '81', a: '12', b: '3' }))).toBe('bien');
    expect(check(e, leer('mono', { coef: '81', a: '-4', b: '3' }))).toBe('mal');
    expect(parse('mono', { coef: '81', a: '-', b: '3' })).toEqual({ ok: false, reason: 'incompleto' });
  });
  test('desigualdad', () => {
    const e: Answer = { kind: 'ineq', op: '<', value: rat(-3) };
    expect(check(e, leer('ineq', { op: '<', v: '-3' }))).toBe('bien');
    expect(check(e, leer('ineq', { op: '<=', v: '-3' }))).toBe('mal');
    expect(parse('ineq', { op: '', v: '-3' })).toEqual({ ok: false, reason: 'incompleto' });
  });
  test('punto, opción y orden', () => {
    expect(check({ kind: 'point', x: 2, y: -1 }, leer('point', { x: '2', y: '-1' }))).toBe('bien');
    expect(check({ kind: 'point', x: 2, y: -1 }, leer('point', { x: '-1', y: '2' }))).toBe('mal');
    expect(check({ kind: 'choice', id: 'b' }, leer('choice', { id: 'b' }))).toBe('bien');
    expect(check({ kind: 'order', ids: ['1', '2', '3'] }, leer('order', { ids: '1,3,2' }))).toBe('mal');
    expect(parse('choice', { id: '' })).toEqual({ ok: false, reason: 'incompleto' });
  });
  test('una respuesta de otro tipo está mal, no rompe', () => {
    expect(check({ kind: 'choice', id: 'b' }, leer('rat', { v: '3' }))).toBe('mal');
  });
});

describe('un complejo a + bi', () => {
  const z = { kind: 'cx' as const, re: rat(3), im: rat(-1, 2) };
  test('se lee de dos casilleros, y hacen falta los dos', () => {
    expect(parse('cx', { re: '3', im: '-1/2' })).toEqual({ ok: true, value: z });
    expect(parse('cx', { re: '3', im: '' })).toEqual({ ok: false, reason: 'incompleto' });
  });
  test('tienen que coincidir las dos partes', () => {
    expect(check(z, { ...z, im: rat(-2, 4) })).toBe('bien');
    expect(check(z, { ...z, im: rat(1, 2) })).toBe('mal');
    expect(check(z, { ...z, re: rat(-3) })).toBe('mal');
  });
});
