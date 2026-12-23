import { describe, expect, test } from 'vitest';
import { type SkillState, applyLesson, applyRead, applyReview, dueSkills, initialSkills, isLearned, isOpen } from '../../src/engine/mastery';
import { SKILLS } from '../../src/engine/skills';

const nueva = () => initialSkills().B1;
const aprendida = (day = 100): SkillState => ({ status: 'aprendida', stage: 5, streak: 0, interval: 0, due: day + 1, learnedOn: day, lastSeen: day });

describe('la lección', () => {
  test('leer lleva de las tarjetas al ejemplo y del ejemplo a practicar', () => {
    const uno = applyRead(nueva());
    expect(uno).toMatchObject({ status: 'aprendiendo', stage: 2 });
    expect(applyRead(uno)).toMatchObject({ status: 'aprendiendo', stage: 3 });
  });
  test('dos seguidos sin ayuda pasan de etapa; una ayuda corta la seguidilla', () => {
    let s = applyRead(applyRead(nueva()));
    s = applyLesson(s, 'limpio', 100, null, 'B1');
    s = applyLesson(s, 'pista', 100, null, 'B1');
    s = applyLesson(s, 'limpio', 100, null, 'B1');
    expect(s.stage).toBe(3);
    s = applyLesson(s, 'limpio', 100, null, 'B1');
    expect(s.stage).toBe(4);
  });
  test('en la última etapa, tres sin ayuda en total la dejan aprendida', () => {
    let s: SkillState = { ...applyRead(applyRead(nueva())), stage: 5 };
    for (const o of ['limpio', 'pasos', 'limpio', 'pista'] as const) s = applyLesson(s, o, 100, null, 'B1');
    expect(s.status).toBe('aprendiendo');
    s = applyLesson(s, 'limpio', 100, null, 'B1');
    expect(s).toMatchObject({ status: 'aprendida', learnedOn: 100, due: 101, interval: 0, lastSeen: 100 });
  });
});

describe('los repasos', () => {
  test('acertar sin ayuda separa cada vez más los repasos', () => {
    let s = applyReview(aprendida(), 'limpio', 101, null, 'B1');
    expect(s).toMatchObject({ status: 'firme', due: 104 });
    s = applyReview(s, 'limpio', 104, null, 'B1');
    expect(s).toMatchObject({ status: 'firme', due: 111 });
    s = applyReview(s, 'limpio', 111, null, 'B1');
    expect(s).toMatchObject({ status: 'dominada', due: 125 });
  });
  test('acertar el mismo día en que se aprendió no la deja firme', () => {
    expect(applyReview(aprendida(), 'limpio', 100, null, 'B1')).toMatchObject({ status: 'aprendida', due: 101 });
  });
  test('acertar otro día antes de que toque la deja firme sin adelantar el calendario', () => {
    const s = { ...aprendida(), due: 110 };
    expect(applyReview(s, 'limpio', 103, null, 'B1')).toMatchObject({ status: 'firme', due: 110, interval: 0, lastSeen: 103 });
  });
  test('con pista repite el mismo intervalo', () => {
    const s: SkillState = { ...aprendida(), status: 'firme', interval: 2, due: 111 };
    expect(applyReview(s, 'pista', 111, null, 'B1')).toMatchObject({ status: 'firme', interval: 2, due: 118 });
  });
  test('si hubo que ir por pasos, baja a aprendida y vuelve mañana', () => {
    const s: SkillState = { ...aprendida(), status: 'dominada', interval: 3, due: 125 };
    expect(applyReview(s, 'pasos', 125, null, 'B1')).toMatchObject({ status: 'aprendida', interval: 0, due: 126 });
  });
  test('que una baje no cierra las que dependen de ella', () => {
    const all = { ...initialSkills(), B1: applyReview(aprendida(), 'pasos', 101, null, 'B1') };
    expect(isOpen('B2', all)).toBe(true);
    expect(isOpen('B3', all)).toBe(false);
  });
});

describe('con fecha de parcial', () => {
  test('ningún repaso queda para después, y siempre cae el mismo día', () => {
    for (const { id } of SKILLS) {
      const s: SkillState = { ...aprendida(), status: 'firme', interval: 2, due: 111 };
      const due = applyReview(s, 'limpio', 111, 120, id).due!;
      expect(due).toBeGreaterThan(111);
      expect(due).toBeLessThanOrEqual(119);
      expect(applyReview(s, 'limpio', 111, 120, id).due).toBe(due);
    }
  });
  test('lejos del parcial, los que se pasarían se reparten en los últimos 10 días', () => {
    const dues = SKILLS.map(({ id }) => applyReview({ ...aprendida(80), status: 'dominada', interval: 4, due: 95 }, 'limpio', 95, 120, id).due!);
    dues.forEach((d) => { expect(d).toBeGreaterThanOrEqual(110); expect(d).toBeLessThanOrEqual(119); });
    expect(new Set(dues).size).toBeGreaterThanOrEqual(10);
  });
  test('la víspera ya no agenda nada, y pasado el parcial el repaso vuelve a tocar', () => {
    const s = applyReview({ ...aprendida(), due: 119 }, 'limpio', 119, 120, 'B1');
    expect(s.due).toBeNull();
    const all = { ...initialSkills(), B1: s };
    expect(dueSkills(all, 119, 120)).toEqual([]);
    expect(dueSkills(all, 121, null)).toEqual(['B1']);
  });
  test('en los últimos 10 días toca todo lo aprendido que no se vio en ese tramo', () => {
    const all = { ...initialSkills(), B1: { ...aprendida(), due: 118, lastSeen: 105 }, B2: { ...aprendida(), due: 118, lastSeen: 112 } };
    expect(dueSkills(all, 113, 120)).toEqual(['B1']);
    expect(dueSkills(all, 109, 120)).toEqual([]);
  });
});

test('lo que toca hoy sale del más atrasado al más nuevo, y solo de lo aprendido', () => {
  const all = { ...initialSkills(), B1: { ...aprendida(), due: 105 }, B2: { ...aprendida(), due: 103 }, B3: { ...aprendida(), due: 130 } };
  expect(dueSkills(all, 110, null)).toEqual(['B2', 'B1']);
  expect(isLearned(all.B1)).toBe(true);
  expect(isLearned(all.B4)).toBe(false);
});
