import { useState } from 'preact/hooks';
import { dayOf, examDayOf, examPassed } from '../engine/day';
import { exportBackup, importBackup } from '../store/backup';
import type { AppState } from '../store/state';
import { calendarUrl } from './calendar';
import { boot, dispatch, env, saving } from './store';

export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** «Faltan 12 días», o null si no hay fecha que venga. */
export function countdown(examDate: string | null, today: number): string | null {
  const day = examDayOf(examDate, today);
  if (day === null) return null;
  const n = day - today;
  return n === 0 ? 'Es hoy. Confiá en lo que practicaste.' : n === 1 ? 'Falta 1 día para el parcial' : `Faltan ${n} días para el parcial`;
}

export function ExamDate({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const today = dayOf(new Date());
  return (
    <label class="dato">
      <span>Fecha del parcial</span>
      <input type="date" value={value ?? ''} onInput={(e) => onChange(e.currentTarget.value || null)} />
      <span class="suave">{examPassed(value, today) ? 'Esa fecha ya pasó. Poné la del próximo.' : countdown(value, today) ?? 'La podés poner cuando la sepas.'}</span>
    </label>
  );
}

const MOMENTS: [string, string][] = [['Después de desayunar', '08:30'], ['Al llegar a casa', '18:30'], ['Después de cenar', '21:30'], ['Antes de dormir', '23:00']];

/** Elegir cuándo practicar, y el recordatorio en el calendario. */
export function Moment({ anchor, time }: { anchor: string | null; time: string | null }) {
  const set = (change: Partial<Pick<AppState, 'anchor' | 'time'>>) => dispatch({ type: 'ajustar', change });
  const [hour, minute] = (time ?? '21:30').split(':').map(Number);
  return (
    <div class="momento-elegir">
      <div class="opciones">{MOMENTS.map(([name, at]) => (
        <button key={name} type="button" class={`opcion ${anchor === name ? 'elegido' : ''}`} aria-pressed={anchor === name} onClick={() => set({ anchor: name, time: at })}>{name}</button>
      ))}</div>
      {anchor && <>
        <label class="dato en-linea"><span>A las</span><input type="time" value={time ?? ''} onInput={(e) => { if (e.currentTarget.value) set({ time: e.currentTarget.value }); }} /></label>
        <a class="boton enlace" href={calendarUrl({ date: isoOf(new Date()), hour, minute })} target="_blank" rel="noreferrer">Ponerlo en el calendario</a>
        <p class="suave">Se abre Google Calendar con todo cargado: tocá Guardar. Si no lo usás, poné una alarma diaria a esa hora.</p>
      </>}
    </div>
  );
}

const PROBLEMS = {
  ilegible: 'Ese archivo está dañado o incompleto. Tu progreso no se tocó.',
  ajeno: 'Ese archivo no es una copia de Raíz. Tu progreso no se tocó.',
  'version-nueva': 'Esa copia es de una versión más nueva. Abrí la app con internet para actualizarla y probá otra vez.',
};

export function Recover() {
  const [text, setText] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    if (!file) return;
    const content = await file.text();
    input.value = '';
    const looks = content.includes('"raiz"');
    setProblem(looks ? null : PROBLEMS.ajeno);
    setText(looks ? content : null);
  };
  const replace = async () => {
    await saving();
    const r = await importBackup(text!);
    setText(null);
    if (r.ok) await boot(); else setProblem(PROBLEMS[r.reason]);
  };
  return (
    <div class="recuperar">
      <label class="boton enlace">Recuperar una copia<input type="file" accept="application/json,.json" class="oculto" onChange={(e) => void pick(e.currentTarget)} /></label>
      {problem && <p class="aviso" role="alert">{problem}</p>}
      {text && (
        <div class="mensaje" role="alert">
          <p>La copia reemplaza lo que hay ahora en este celular.</p>
          <div class="botones"><button type="button" class="boton" onClick={() => setText(null)}>Cancelar</button><button type="button" class="boton principal" onClick={() => void replace()}>Reemplazar</button></div>
        </div>
      )}
    </div>
  );
}

export async function saveBackup() {
  await saving();
  const url = URL.createObjectURL(new Blob([await exportBackup()], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `raiz-copia-${isoOf(new Date())}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  dispatch({ type: 'ajustar', change: { lastBackupDay: env().today } });
}
