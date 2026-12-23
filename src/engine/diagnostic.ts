import { REGISTRY } from '../content/registry';
import type { Difficulty, Exercise } from '../content/types';
import { type SkillState, type Skills, type Status, initialSkills } from './mastery';
import type { Rng } from './rng';
import { SKILLS, type SkillId, needsAll } from './skills';

type Which = 'primera' | 'segunda';
type Question = readonly [SkillId, string, Difficulty];
interface Block { id: string; skills: SkillId[]; first: Question; harder: Question; easier: Question }

export interface DiagnosticState {
  /** Bloque que se está preguntando; pasado el último, es la pregunta de cierre. */
  block: number;
  which: Which;
  answers: { block: string; which: Which; ok: boolean }[];
  current: Exercise | null;
  done: boolean;
  /** Lo que ya se sabía, si es el corto: solo pregunta complejos. */
  known?: SkillId[];
}

const BLOCKS: Block[] = [
  { id: 'numeros', skills: ['B1', 'B2'], first: ['B2', 'suma', 2], harder: ['B2', 'producto', 3], easier: ['B1', 'orden', 1] },
  { id: 'potencias', skills: ['B3', 'B4'], first: ['B3', 'potencia-de-potencia', 2], harder: ['B4', 'extraer', 2], easier: ['B3', 'misma-base', 1] },
  { id: 'expresiones', skills: ['B5', 'B6', 'B7', 'B11'], first: ['B6', 'binomio', 2], harder: ['B7', 'trinomio', 2], easier: ['B5', 'distribuir', 1] },
  { id: 'ecuaciones', skills: ['B8', 'B9', 'B10', 'B12'], first: ['B9', 'una-fraccion', 2], harder: ['B10', 'formula', 2], easier: ['B8', 'simple', 1] },
  { id: 'plano', skills: ['B13', 'B14'], first: ['B13', 'al-origen', 2], harder: ['B14', 'notables', 2], easier: ['B13', 'ubicar', 1] },
  { id: 'complejos', skills: ['C1', 'C2', 'C3', 'C4', 'C9'], first: ['C2', 'producto', 2], harder: ['C9', 'pertenece', 2], easier: ['C1', 'partes', 1] },
  { id: 'giros', skills: ['C5', 'C6', 'C7', 'C8', 'C10'], first: ['C6', 'a-exponencial', 2], harder: ['C8', 'primera', 2], easier: ['C5', 'ejes', 1] },
];
const COMPLEX = BLOCKS.findIndex((b) => b.id === 'complejos');
const CLOSING = 'cierre';
const SUMS: Question = ['B1', 'signos', 1];
/** Cuántas preguntas salen como mucho. */
export const MOST = BLOCKS.length * 2 + 1;
export const MOST_SHORT = (BLOCKS.length - COMPLEX) * 2 + 1;

type Answers = DiagnosticState['answers'];
type Verdict = 'aprendida' | 'repasar' | 'nueva';
const answered = (answers: Answers, block: string, which: Which) => answers.find((a) => a.block === block && a.which === which)?.ok;

/** Cómo queda cada habilidad con lo contestado hasta ahora. */
function verdicts(answers: Answers, before: SkillId[] = []): Record<SkillId, Verdict> {
  const out = Object.fromEntries(SKILLS.map((s) => [s.id, before.includes(s.id) ? 'aprendida' : 'nueva'])) as Record<SkillId, Verdict>;
  for (const { id, skills, first, easier } of BLOCKS) {
    const [one, two] = [answered(answers, id, 'primera'), answered(answers, id, 'segunda')];
    const proven = (skill: SkillId) => skills.filter((s) => s === skill || needsAll(skill).includes(s));
    if (one) {
      for (const s of skills) out[s] = two ? 'aprendida' : 'repasar';
      for (const s of proven(first[0])) out[s] = 'aprendida';
    } else if (two) {
      for (const s of proven(easier[0])) out[s] = 'aprendida';
      // La fácil salió, pero la intermedia de la misma habilidad no.
      if (easier[0] === first[0]) out[first[0]] = 'repasar';
    }
  }
  // Van en orden: lo que se apoya en algo nuevo también es nuevo.
  for (const s of SKILLS) if (s.needs.some((n) => out[n] === 'nueva')) out[s.id] = 'nueva';
  return out;
}

/** El próximo bloque que puede cambiar algo. Si lo que se pregunta se apoya en algo nuevo, se saltea. */
function nextBlock(answers: Answers, from: number, before?: SkillId[]): number {
  const known = verdicts(answers, before);
  const i = BLOCKS.findIndex((b, n) => n >= from && [b.first, b.easier].some(([s]) => needsAll(s).every((x) => b.skills.includes(x) || known[x] !== 'nueva')));
  return i < 0 ? BLOCKS.length : i;
}

function ask([skill, variant, difficulty]: Question, rng: Rng): Exercise {
  return REGISTRY[skill]!.generators.find((g) => g.variant === variant)!.make(rng.int(1, 2 ** 31 - 1), difficulty);
}
const questionOf = (b: Block, answers: Answers, which: Which): Question =>
  which === 'primera' ? b.first : answered(answers, b.id, 'primera') ? b.harder : b.easier;

/** Se despide con algo que ya salió bien, en su versión más fácil. */
function closing(answers: Answers, rng: Rng): Exercise {
  const right = answers.filter((a) => a.ok).map((a) => questionOf(BLOCKS.find((b) => b.id === a.block)!, answers, a.which));
  if (!right.length) return ask(SUMS, rng);
  const [skill, variant] = rng.pick(right);
  return ask([skill, variant, 1], rng);
}

/** Con `known`, el corto: da por sabido eso y arranca en complejos. */
export function startDiagnostic(rng: Rng, known?: SkillId[]): DiagnosticState {
  const block = known ? COMPLEX : 0;
  return { block, which: 'primera', answers: [], current: ask(BLOCKS[block].first, rng), done: false, ...(known ? { known } : {}) };
}

/** Avance de 0 a 1. Los bloques que se saltean cuentan como hechos. */
export function progress(s: DiagnosticState): number {
  if (s.done) return 1;
  const from = s.known ? COMPLEX : 0;
  return ((s.block - from) * 2 + (s.which === 'segunda' ? 1 : 0)) / (s.known ? MOST_SHORT : MOST);
}
/** Los temas que mira: todos, o solo los de complejos. */
export const covers = (s: DiagnosticState): SkillId[] => BLOCKS.slice(s.known ? COMPLEX : 0).flatMap((b) => b.skills);

export function answerDiagnostic(s: DiagnosticState, ok: boolean, rng: Rng): DiagnosticState {
  if (s.done) return s;
  // En lo guardado por la versión anterior, la despedida puede tener el número de un bloque nuevo.
  const last = s.block >= BLOCKS.length || !BLOCKS[s.block].skills.includes(s.current!.skill);
  if (last) return { ...s, answers: [...s.answers, { block: CLOSING, which: 'primera', ok }], current: null, done: true };
  const b = BLOCKS[s.block];
  const answers = [...s.answers, { block: b.id, which: s.which, ok }];
  if (s.which === 'primera') return { ...s, which: 'segunda', answers, current: ask(questionOf(b, answers, 'segunda'), rng) };
  const block = nextBlock(answers, s.block + 1, s.known);
  return { ...s, block, which: 'primera', answers, current: block < BLOCKS.length ? ask(BLOCKS[block].first, rng) : closing(answers, rng), done: false };
}

export function placement(s: DiagnosticState, today: number): Skills {
  const known = verdicts(s.answers, s.known);
  const out = initialSkills();
  for (const id of covers(s)) {
    if (known[id] === 'aprendida') out[id] = { status: 'aprendida', stage: 5, streak: 0, interval: 0, due: today + 1, learnedOn: today, lastSeen: today };
    if (known[id] === 'repasar') out[id] = { ...out[id], status: 'repasar', stage: 3 };
  }
  return out;
}

const RANK: Status[] = ['nueva', 'repasar', 'aprendiendo', 'aprendida', 'firme', 'dominada'];
/** Al repetirlo, cada habilidad queda en lo mejor entre lo que ya tenía y lo que salió ahora. */
export const bestOf = (before: Skills, now: Skills): Skills =>
  Object.fromEntries(SKILLS.map(({ id }): [SkillId, SkillState] => [id, RANK.indexOf(now[id].status) > RANK.indexOf(before[id].status) ? now[id] : before[id]])) as Skills;
