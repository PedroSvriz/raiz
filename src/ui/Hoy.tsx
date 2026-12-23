import { examDayOf } from '../engine/day';
import { dueSkills } from '../engine/mastery';
import { isComeback, shownStreak } from '../engine/rewards';
import { upcomingLesson } from '../engine/session';
import { skill } from '../engine/skills';
import type { LogEntry } from '../store/state';
import { Medidor } from './Parcial';
import { plant } from './Practice';
import type { Model } from './reducer';
import { dispatch, env } from './store';

export function Hoy({ model, log, onMeter }: { model: Model; log: LogEntry[]; onMeter: () => void }) {
  const { app } = model;
  const { today } = env();
  const examDay = examDayOf(app.examDate, today);
  const back = isComeback(app.streak, today);
  const lesson = upcomingLesson(app.skills, today, examDay, back);
  const due = Math.min(5, dueSkills(app.skills, today, examDay).length);
  const doneToday = app.streak.lastDay === today;
  const days = shownStreak(app.streak, today);
  const plan = lesson ? skill(lesson).name : 'Mezcla de todo lo que ya sabés';
  return (
    <main class="pantalla hoy">
      <div class="cuerpo">
        <div class="racha" data-testid="racha">
          <span class="planta-chica" aria-hidden="true">{plant(app.settings.icon)}</span>
          <div><p class="racha-dias">{days} {days === 1 ? 'día' : 'días'}</p>
            <p class="suave">{back ? `Tu récord es ${app.streak.best}. Ya practicaste ${app.streak.totalDays} días en total.` : app.streak.shields > 0 ? `${app.streak.shields} ${app.streak.shields === 1 ? 'protector' : 'protectores'} por si un día no podés` : 'de racha'}</p></div>
        </div>
        <button type="button" class="medidor-boton" onClick={onMeter}><Medidor model={model} log={log} /></button>
        <section class="plan">
          <p class="suave">{back ? 'Arrancamos con algo fácil' : doneToday ? 'Lo de hoy ya está. Si querés más:' : 'Hoy'}</p>
          <h1>{plan}</h1>
          {due > 0 && <p>y {due} {due === 1 ? 'tema para repasar' : 'temas para repasar'}</p>}
        </section>
      </div>
      <div class="pie">
        {app.diagnostic && <button type="button" class="boton principal grande" onClick={() => dispatch({ type: 'diagnostico-empezar' })}>Seguir con el mini parcial</button>}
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
