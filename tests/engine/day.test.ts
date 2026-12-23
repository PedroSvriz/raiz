import { expect, test } from 'vitest';
import { dayOf, examDayOf, examPassed } from '../../src/engine/day';

test('foco 4: de madrugada todavía es el día anterior', () => {
  const noche = dayOf(new Date(2026, 11, 23, 20, 0));
  expect(dayOf(new Date(2026, 11, 24, 1, 30))).toBe(noche);
  expect(dayOf(new Date(2026, 11, 24, 3, 59))).toBe(noche);
  expect(dayOf(new Date(2026, 11, 24, 4, 0))).toBe(noche + 1);
});
test('los días son seguidos al cambiar de mes y de año', () => {
  expect(dayOf(new Date(2027, 0, 1, 12)) - dayOf(new Date(2026, 11, 31, 12))).toBe(1);
  expect(dayOf(new Date(2027, 2, 1, 12)) - dayOf(new Date(2027, 1, 28, 12))).toBe(1);
});
test('la fecha del parcial cuenta hasta ese mismo día', () => {
  const today = dayOf(new Date(2026, 11, 23, 12));
  expect(examDayOf('2026-12-23', today)).toBe(today);
  expect(examDayOf('2027-01-02', today)).toBe(today + 10);
  expect(examDayOf('2026-12-22', today)).toBeNull();
  expect(examDayOf(null, today)).toBeNull();
  expect(examDayOf('cualquier cosa', today)).toBeNull();
});

test('una fecha de parcial que ya pasó se distingue de no tener fecha', () => {
  const today = dayOf(new Date(2027, 2, 15, 12));
  expect(examPassed('2027-03-14', today)).toBe(true);
  expect(examPassed('2027-03-15', today)).toBe(false);
  expect(examPassed(null, today)).toBe(false);
  expect(examPassed('cualquiera', today)).toBe(false);
});
