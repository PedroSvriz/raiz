import { describe, expect, test } from 'vitest';
import { EXAM } from '../../src/content/exam';
import { type Skills, initialSkills } from '../../src/engine/mastery';
import { itemStatus, missing, readiness } from '../../src/engine/readiness';
import type { SkillId } from '../../src/engine/skills';
import type { LogEntry } from '../../src/store/state';
import { learned } from '../helpers';

const item = (id: string) => EXAM.items.find((i) => i.id === id)!;
const firm = (...ids: SkillId[]): Skills => ({ ...initialSkills(), ...Object.fromEntries(ids.map((id) => [id, learned('firme', 120)])) });
const solved = (day: number, o: Partial<LogEntry> = {}): LogEntry => ({ day, skill: 'B11', variant: 'parcial', outcome: 'limpio', helped: false, examItem: '1c', ...o });

describe('estado de un ítem', () => {
  const ok = firm('B3', 'B11');
  test('dos resueltos el mismo día no alcanzan; en dos días distintos, sí', () => {
    expect(itemStatus(item('1c'), ok, [solved(100), solved(100)])).toBe('cerca');
    expect(itemStatus(item('1c'), ok, [solved(100), solved(103)])).toBe('lista');
  });
  test.each([['con una pista', { outcome: 'pista' }], ['paso por paso', { outcome: 'pasos' }], ['pidiendo ayuda', { helped: true }], ['de otro ítem', { examItem: '1a' }], ['sin la forma del parcial', { examItem: undefined }]] as [string, Partial<LogEntry>][])(
    'no cuenta uno resuelto %s', (_, o) => { expect(itemStatus(item('1c'), ok, [solved(100), solved(103, o)])).toBe('cerca'); });
  test('si una habilidad deja de estar firme pasa a repasar', () => {
    expect(itemStatus(item('1c'), { ...ok, B3: learned('aprendida', 104) }, [solved(100), solved(103)])).toBe('repasar');
  });
  test('cerca con la mitad o más de sus habilidades firmes; si no, lejos', () => {
    expect(itemStatus(item('1c'), firm('B3'), [])).toBe('cerca');
    expect(itemStatus(item('1a'), firm('B2'), [])).toBe('lejos');
    expect(itemStatus(item('1a'), firm('B2', 'B8'), [])).toBe('cerca');
    expect(itemStatus(item('1a'), initialSkills(), [])).toBe('lejos');
  });
  test('lo que falta firme se puede nombrar', () => {
    expect(missing(item('1a'), firm('B2'))).toEqual(['B8', 'B9']);
  });
  test('los de números complejos se miden igual que los demás', () => {
    expect(itemStatus(item('2a'), ok, [])).toBe('lejos');
    expect(itemStatus(item('2a'), firm('B14', 'C4', 'C5'), [])).toBe('cerca');
    const logs = [solved(100, { examItem: '2a' }), solved(104, { examItem: '2a' })];
    expect(itemStatus(item('2a'), firm('B14', 'C4', 'C5', 'C6'), logs)).toBe('lista');
  });
});

test('el medidor cuenta los listos de 8, con 4 para aprobar', () => {
  expect(readiness(initialSkills(), [])).toEqual({ ready: 0, total: 8, needed: 4 });
  const logs = [solved(100), solved(103), solved(100, { examItem: '1b' }), solved(102, { examItem: '1b' })];
  expect(readiness(firm('B3', 'B11', 'B5', 'B6', 'B10'), logs)).toEqual({ ready: 2, total: 8, needed: 4 });
});
