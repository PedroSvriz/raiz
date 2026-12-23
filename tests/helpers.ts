import { B1 } from '../src/content/b01';
import type { Exercise, SkillContent } from '../src/content/types';
import { type SkillState, type Skills, initialSkills } from '../src/engine/mastery';
import { SKILLS, type SkillId } from '../src/engine/skills';

/** Contenido de mentira para las 14 habilidades: el motor no depende de qué enseña cada una. */
export const fakeRegistry = Object.fromEntries(SKILLS.map(({ id }) => {
  const re = (ex: Exercise): Exercise => ({ ...ex, skill: id, key: ex.key.replace('B1', id) });
  const content: SkillContent = {
    ...B1, id, worked: [re(B1.worked[0]), re(B1.worked[1])],
    generators: B1.generators.map((g) => ({ ...g, make: (s, d) => re(g.make(s, d)) })),
  };
  return [id, content];
})) as Record<SkillId, SkillContent>;

export const learned = (status: 'aprendida' | 'firme' | 'dominada', due: number, lastSeen = due - 3): SkillState =>
  ({ status, stage: 5, streak: 0, interval: 1, due, learnedOn: lastSeen, lastSeen });

export const withLearned = (n: number, status: 'aprendida' | 'firme' | 'dominada', due: number): Skills => {
  const all = initialSkills();
  SKILLS.slice(0, n).forEach((s) => { all[s.id] = learned(status, due); });
  return all;
};
