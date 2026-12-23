import { expect, test } from 'vitest';
import { REGISTRY } from '../../src/content/registry';
import { buildReport } from '../../src/engine/report';
import { SKILLS, type SkillId } from '../../src/engine/skills';
import { type AppState, type LogEntry, initialState } from '../../src/store/state';
import { learned, withLearned } from '../helpers';

const entry = (o: Partial<LogEntry> = {}): LogEntry => ({ day: 100, skill: 'B1', variant: 'signos', outcome: 'limpio', helped: false, ...o });
const times = (n: number, o: Partial<LogEntry>) => Array.from({ length: n }, () => entry(o));
const mistakes = (id: SkillId) => Object.entries(REGISTRY[id]!.mistakeNames);

const state = (): AppState => ({
  ...initialState(), examDate: '2027-03-15', skills: { ...withLearned(5, 'firme', 110), B6: learned('aprendida', 101) },
  streak: { current: 4, best: 9, totalDays: 21, lastDay: 100, shields: 1, toShield: 4 },
});

test('trae la fecha, los días, todos los temas con su estado y los ítems del parcial', () => {
  const logs = [entry({ skill: 'B11', examItem: '1c' }), entry({ skill: 'B11', examItem: '1c', day: 99 })];
  const text = buildReport({ ...state(), skills: withLearned(SKILLS.length, 'firme', 110) }, logs, 100);
  expect(text).toContain('15/03/2027');
  expect(text).toContain('21 días');
  for (const s of SKILLS) expect(text).toMatch(new RegExp(`${s.id} ${s.name}: firme`));
  expect(text).toMatch(/1 de 8/);
  expect(text).toContain('1c');
  expect(buildReport(state(), [], 100)).toMatch(/B6 .*: aprendida[\s\S]*B7 .*: nueva/);
});

test('los 5 errores más repetidos, con nombre y cantidad, de mayor a menor', () => {
  const [[a, nameA], [b, nameB]] = mistakes('B2');
  const others = mistakes('B1').slice(0, 5);
  const logs = [
    ...times(3, { skill: 'B2', mistakeId: a, outcome: 'pista' }), ...times(7, { skill: 'B2', mistakeId: b, outcome: 'pasos' }),
    ...others.flatMap(([id], i) => times(i === 0 ? 1 : 2, { mistakeId: id, outcome: 'pista' })),
  ];
  const text = buildReport(state(), logs, 100);
  expect(text).toContain(`${nameB} (Fracciones): 7`);
  expect(text).toContain(`${nameA} (Fracciones): 3`);
  expect(text.indexOf(nameB)).toBeLessThan(text.indexOf(nameA));
  expect(text).not.toContain(others[0][1]);
});

test('dónde se tocó «No entiendo», de más a menos', () => {
  const text = buildReport(state(), [...times(2, { skill: 'B3', helped: true }), ...times(5, { skill: 'B4', helped: true })], 100);
  expect(text).toMatch(/Raíces: 5[\s\S]*Potencias: 2/);
});

test('sin fecha y sin práctica también se entiende', () => {
  const text = buildReport(initialState(), [], 100);
  expect(text).toMatch(/sin fecha/i);
  expect(text).not.toMatch(/undefined|null|NaN/);
});

test('entra en 3.000 caracteres aunque haya de todo', () => {
  const logs = SKILLS.flatMap(({ id }) => mistakes(id).flatMap(([m], i) => times(20 + i, { skill: id, mistakeId: m, outcome: 'pasos', helped: true })));
  expect(buildReport({ ...state(), skills: withLearned(SKILLS.length, 'dominada', 110) }, logs, 100).length).toBeLessThanOrEqual(3000);
});
