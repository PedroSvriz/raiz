import { describe, expect, test } from 'vitest';
import { makeRng } from '../../src/engine/rng';
import { SURPRISES, type Streak, initialStreak, isComeback, levelOf, points, practice, shownStreak, surprise } from '../../src/engine/rewards';

const days = (...ds: number[]) => ds.reduce<Streak>((s, d) => practice(s, d), initialStreak());

describe('racha', () => {
  test('dos ejercicios el mismo día suman uno solo; al otro día, uno más', () => {
    expect(days(100, 100)).toMatchObject({ current: 1, totalDays: 1, lastDay: 100, shields: 1 });
    expect(days(100, 101)).toMatchObject({ current: 2, best: 2, totalDays: 2 });
  });
  test('faltar un día gasta el protector y la racha sigue', () => {
    expect(days(100, 101, 103)).toMatchObject({ current: 3, shields: 0, totalDays: 3 });
  });
  test('si los protectores no alcanzan, no se gastan y el récord queda', () => {
    expect(days(100, 101, 102, 105)).toMatchObject({ current: 1, best: 3, shields: 1, totalDays: 4 });
  });
  test('cada 7 días gana un protector y nunca junta más de 2', () => {
    const seguidos = (n: number) => days(...Array.from({ length: n }, (_, i) => 100 + i));
    expect(seguidos(6).shields).toBe(1);
    expect(seguidos(7).shields).toBe(2);
    expect(seguidos(30).shields).toBe(2);
    expect(days(100, 102, 103, 104, 105, 106, 107).shields).toBe(1);
  });
  test('volver después de un corte', () => {
    const s = days(100, 101);
    expect(isComeback(s, 101)).toBe(false);
    expect(isComeback(s, 102)).toBe(false);
    expect(isComeback(s, 103)).toBe(false);
    expect(isComeback(s, 104)).toBe(true);
    expect(isComeback(initialStreak(), 500)).toBe(false);
    expect(shownStreak(s, 103)).toBe(2);
    expect(shownStreak(s, 104)).toBe(0);
  });
  test('foco 4: con el reloj atrasado no cambia nada', () => {
    const s = days(100, 101);
    expect(practice(s, 99)).toEqual(s);
    expect(isComeback(s, 90)).toBe(false);
  });
});

test('puntos', () => {
  const nada = { onTime: false, twin: false };
  expect(points('limpio', nada)).toBe(10);
  expect(points('pista', nada)).toBe(6);
  expect(points('pasos', nada)).toBe(3);
  expect(points('limpio', { onTime: true, twin: false })).toBe(15);
  expect(points('limpio', { onTime: false, twin: true })).toBe(15);
  expect(points('pasos', { onTime: false, twin: true })).toBe(3);
});

test('niveles: cada uno pide un poco más, y no se terminan', () => {
  expect(levelOf(0)).toEqual({ level: 1, name: 'Semilla', into: 0, size: 100 });
  expect(levelOf(99)).toMatchObject({ level: 1, into: 99 });
  expect(levelOf(100)).toMatchObject({ level: 2, name: 'Brote', into: 0, size: 150 });
  let previous = 0;
  for (let p = 0; p < 60_000; p += 37) {
    const l = levelOf(p);
    expect(l.level).toBeGreaterThanOrEqual(previous);
    expect(l.into).toBeLessThan(l.size);
    expect(l.name).not.toBe('');
    previous = l.level;
  }
});

test('una sorpresa cada 4 sesiones, nunca repetida', () => {
  const rng = makeRng(5);
  const got = Array.from({ length: 4000 }, () => surprise(rng, []));
  const share = got.filter(Boolean).length / 4000;
  expect(share).toBeGreaterThan(0.22);
  expect(share).toBeLessThan(0.28);
  const all = SURPRISES.map((s) => s.id);
  expect(new Set(got.filter(Boolean))).toEqual(new Set(all));
  expect(Array.from({ length: 200 }, () => surprise(rng, all)).every((x) => x === null)).toBe(true);
  expect(Array.from({ length: 200 }, () => surprise(rng, all.slice(1))).filter(Boolean).every((x) => x === all[0])).toBe(true);
});
