import { examDayOf, examPassed } from '../engine/day';
import { MOST_SHORT } from '../engine/diagnostic';
import { dueSkills } from '../engine/mastery';
import { isComeback, shownStreak } from '../engine/rewards';
import { upcomingLesson } from '../engine/session';
import { skill } from '../engine/skills';
import { backupDue } from '../store/backup';
import type { LogEntry } from '../store/state';
import type { Tab } from './App';
import { Camino } from './Camino';
import { groupOf } from './groups';
import { Medidor } from './Parcial';
import { plant } from './Practice';
import { countdown } from './Settings';
import type { Model } from './reducer';
import { dispatch, env } from './store';

export function Hoy({ model, log, go, path }: { model: Model; log: LogEntry[]; go: (tab: Tab) => void; path: boolean }) {
  const { app } = model;
  const { today } = env();
  const examDay = examDayOf(app.examDate, today);
  const back = isComeback(app.streak, today);
  const lesson = upcomingLesson(app.skills, today, examDay, back);
  const due = Math.min(5, dueSkills(app.skills, today, examDay).length);
  const doneToday = app.streak.lastDay === today;
  const days = shownStreak(app.streak, today);
  const left = countdown(app.examDate, today);
  const plan = lesson ? skill(lesson).name : 'Mezcla de todo lo que ya sabés';
  return (
    <main class="pantalla hoy">
      <header class="banda">
        <div class="racha" data-testid="racha">
          <span class="planta-chica" aria-hidden="true">{plant(app.settings.icon)}</span>
          <div><p class="racha-dias">{days} {days === 1 ? 'día' : 'días'}</p>
            <p class="suave">{back ? `Tu récord es ${app.streak.best}. Ya practicaste ${app.streak.totalDays} días en total.` : app.streak.shields > 0 ? `${app.streak.shields} ${app.streak.shields === 1 ? 'protector' : 'protectores'} por si un día no podés` : 'de racha'}</p></div>
        </div>
        <button type="button" class="medidor-boton" onClick={() => go('parcial')}><Medidor model={model} log={log} note={left ?? undefined} /></button>
      </header>
      <div class="notas">
        {examPassed(app.examDate, today) && <button type="button" class="nota" onClick={() => go('yo')}>La fecha del parcial ya pasó. ¿Ponemos la del próximo?</button>}
        {backupDue(app, log, today) && <button type="button" class="nota" onClick={() => go('yo')}>Conviene guardar una copia de tu progreso. Toca una cada dos semanas.</button>}
        {lesson === 'C1' && app.skills.C1.status === 'nueva' && !app.diagnostic && !app.session
          && <button type="button" class="nota" onClick={() => dispatch({ type: 'diagnostico-empezar', short: true })}>¿Ya viste números complejos? Con un mini parcial de hasta {MOST_SHORT} cuentas sabemos desde dónde arrancar.</button>}
      </div>
      {path && <div class="cuerpo"><Camino model={model} /></div>}
      <div class={`pie ${lesson ? 'con-tono' : ''}`} data-grupo={lesson ? groupOf(lesson) : undefined}>
        <section class="plan">
          <p class="suave">{back ? 'Arrancamos con algo fácil' : doneToday ? 'Lo de hoy ya está. Si querés más:' : app.anchor ? `Hoy, ${app.anchor.toLowerCase()}` : 'Hoy'}</p>
          <h1>{plan}</h1>
          {due > 0 && <p>y {due} {due === 1 ? 'tema para repasar' : 'temas para repasar'}</p>}
        </section>
        {app.diagnostic && <button type="button" class="boton principal grande" onClick={() => dispatch({ type: 'diagnostico-empezar' })}>Seguir con el mini parcial</button>}
        {app.diagnostic && <button type="button" class="boton texto" onClick={() => dispatch({ type: 'diagnostico-dejar' })}>Dejarlo y practicar</button>}
        {!app.diagnostic && (app.session ? <button type="button" class="boton principal grande" onClick={() => dispatch({ type: 'seguir-sesion' })}>Seguir donde estabas</button>
          : doneToday ? <button type="button" class="boton principal grande" onClick={() => dispatch({ type: 'empezar', mode: 'uno' })}>Una más</button>
            : <button type="button" class="boton principal grande" onClick={() => dispatch({ type: 'empezar', mode: 'completa' })}>Empezar · 10 min</button>)}
        {!app.diagnostic && !app.session && (doneToday
          ? <button type="button" class="boton texto" onClick={() => dispatch({ type: 'empezar', mode: 'completa' })}>Otra sesión completa</button>
          : <button type="button" class="boton texto" onClick={() => dispatch({ type: 'empezar', mode: 'uno' })}>Solo 1 ejercicio</button>)}
      </div>
    </main>
  );
}
