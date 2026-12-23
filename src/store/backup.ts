import { SKILLS } from '../engine/skills';
import { allLogs, load, replaceAll } from './db';
import { type AppState, type LogEntry, complete } from './state';

const VERSION = 1;
type Obj = Record<string, unknown>;

const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x);
const orNull = (test: (x: unknown) => boolean) => (x: unknown) => x === null || test(x);
const isText = (x: unknown) => typeof x === 'string';
const oneOf = (...xs: unknown[]) => (x: unknown) => xs.includes(x);
const ids = SKILLS.map((s) => s.id);

const isSkill = (x: unknown) => isObj(x)
  && oneOf('nueva', 'repasar', 'aprendiendo', 'aprendida', 'firme', 'dominada')(x.status)
  && oneOf(1, 2, 3, 4, 5)(x.stage) && oneOf(0, 1, 2, 3, 4)(x.interval)
  && isNum(x.streak) && [x.due, x.learnedOn, x.lastSeen].every(orNull(isNum));

const isState = (x: unknown) => isObj(x)
  && isObj(x.skills) && ids.every((id) => isSkill((x.skills as Obj)[id]))
  && isObj(x.streak) && ['current', 'best', 'totalDays', 'shields', 'toShield'].every((k) => isNum((x.streak as Obj)[k])) && orNull(isNum)(x.streak.lastDay)
  && isNum(x.points) && Array.isArray(x.owned) && x.owned.every(isText) && isObj(x.settings)
  && [x.time, x.setup].every((v) => v === undefined || orNull(isText)(v)) && (x.lastBackupDay === undefined || orNull(isNum)(x.lastBackupDay))
  && orNull(isText)(x.examDate) && orNull(isText)(x.anchor) && typeof x.onboarded === 'boolean';

const isEntry = (x: unknown) => isObj(x)
  && isNum(x.day) && oneOf(...ids)(x.skill) && isText(x.variant) && oneOf('limpio', 'pista', 'pasos')(x.outcome) && typeof x.helped === 'boolean'
  && [x.mistakeId, x.examItem].every((v) => v === undefined || isText(v));

/** Lo que está a medio hacer dura unos minutos y no hace falta en la copia. */
const settled = (s: AppState): AppState => ({ ...s, session: null, attempt: null, diagnostic: null, simulacro: null, pending: [] });

const REMIND_DAYS = 14;
/** Pasaron dos semanas desde la última copia o, si no hay ninguna, desde la primera práctica. */
export function backupDue(s: AppState, log: LogEntry[], today: number): boolean {
  const from = s.lastBackupDay ?? log[0]?.day;
  return from !== undefined && today - from >= REMIND_DAYS;
}

export async function exportBackup(): Promise<string> {
  return JSON.stringify({ app: 'raiz', version: VERSION, state: settled(await load()), log: await allLogs() });
}

export async function importBackup(text: string): Promise<{ ok: true } | { ok: false; reason: 'ilegible' | 'ajeno' | 'version-nueva' }> {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, reason: 'ilegible' }; }
  if (!isObj(data) || data.app !== 'raiz') return { ok: false, reason: 'ajeno' };
  if (isNum(data.version) && (data.version as number) > VERSION) return { ok: false, reason: 'version-nueva' };
  if (!isState(data.state) || !Array.isArray(data.log) || !data.log.every(isEntry)) return { ok: false, reason: 'ilegible' };
  await replaceAll(settled(complete(data.state as unknown as AppState)), data.log as LogEntry[]);
  return { ok: true };
}
