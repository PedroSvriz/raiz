import type { Attempt, Outcome } from '../engine/attempt';
import type { DiagnosticState } from '../engine/diagnostic';
import { type Skills, initialSkills } from '../engine/mastery';
import { type Streak, initialStreak } from '../engine/rewards';
import type { Session, Twin } from '../engine/session';
import type { Mock } from '../engine/simulacro';
import type { SkillId } from '../engine/skills';

export interface LogEntry {
  day: number;
  skill: SkillId;
  variant: string;
  outcome: Outcome;
  mistakeId?: string;
  helped: boolean;
  examItem?: string;
}

export interface Settings {
  theme: 'oscuro' | 'claro';
  sound: boolean;
  vibration: boolean;
  /** Color e ícono elegidos entre las sorpresas; null es el de siempre. */
  color: string | null;
  icon: string | null;
}

export interface AppState {
  version: 1;
  examDate: string | null;
  /** «Después de…»: el momento del día elegido para practicar. */
  anchor: string | null;
  /** Hora del recordatorio, «21:30». */
  time: string | null;
  onboarded: boolean;
  /** En qué parte de la primera vez está; no importa más cuando `onboarded` es verdadero. */
  setup: 'hola' | 'fecha' | 'mini' | 'practica' | 'momento';
  skills: Skills;
  streak: Streak;
  points: number;
  owned: string[];
  settings: Settings;
  /** El mini parcial en curso, o terminado y sin cerrar; null si no hay ninguno. */
  diagnostic: DiagnosticState | null;
  simulacro: Mock | null;
  /** Lo que falló en el simulacro: vuelve al empezar la próxima sesión. */
  pending: Twin[];
  session: Session | null;
  attempt: Attempt | null;
  lastBackupDay: number | null;
}

export const initialState = (): AppState => ({
  version: 1, examDate: null, anchor: null, time: null, onboarded: false, setup: 'hola',
  skills: initialSkills(), streak: initialStreak(), points: 0, owned: [],
  settings: { theme: 'oscuro', sound: false, vibration: true, color: null, icon: null },
  diagnostic: null, simulacro: null, pending: [], session: null, attempt: null, lastBackupDay: null,
});

/** Completa lo que falte de una versión anterior. */
export function complete(saved: Partial<AppState>): AppState {
  const base = initialState();
  return {
    ...base, ...saved,
    skills: { ...base.skills, ...saved.skills },
    streak: { ...base.streak, ...saved.streak },
    settings: { ...base.settings, ...saved.settings },
  };
}

/** Sin lo que está a medio hacer, que dura unos minutos: no viaja en la copia, y es lo primero que se descarta si algo no abre. */
export const settled = (s: AppState): AppState => ({ ...s, session: null, attempt: null, diagnostic: null, simulacro: null, pending: [] });
