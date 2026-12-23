import { useState } from 'preact/hooks';
import { buildReport } from '../engine/report';
import { SURPRISES, levelOf, shownStreak } from '../engine/rewards';
import type { LogEntry, Settings } from '../store/state';
import { plant } from './Practice';
import { ExamDate, Moment, Recover, saveBackup } from './Settings';
import type { Model } from './reducer';
import { dispatch, env } from './store';

function Switch({ name, on, change }: { name: string; on: boolean; change: (on: boolean) => Partial<Settings> }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={name} class="llave" onClick={() => dispatch({ type: 'ajustar', change: { settings: change(!on) } })}>
      <span>{name}</span><i class={on ? 'llave-si' : ''} aria-hidden="true" />
    </button>
  );
}

function Report({ text }: { text: string }) {
  const [copied, setCopied] = useState<'si' | 'no' | null>(null);
  const copy = () => navigator.clipboard.writeText(text).then(() => setCopied('si'), () => setCopied('no'));
  return (
    <section class="grupo">
      <h2>Informe para Claude</h2>
      <p class="suave">Pegalo en una conversación con Claude para que te explique lo que cuesta y ajuste el plan. No lleva tu nombre, y solo sale de acá si vos lo compartís.</p>
      <div class="botones-col">
        <button type="button" class="boton principal" onClick={() => void copy()}>Copiar informe para Claude</button>
        {'share' in navigator && <button type="button" class="boton" onClick={() => void navigator.share({ text }).catch(() => {})}>Compartir</button>}
      </div>
      {copied && <p role="status">{copied === 'si' ? 'Copiado' : 'No se pudo copiar. Abrí el texto de abajo y seleccionalo.'}</p>}
      <details><summary>Ver qué dice</summary><pre class="informe">{text}</pre></details>
    </section>
  );
}

export function Yo({ model, log }: { model: Model; log: LogEntry[] }) {
  const { app } = model;
  const { settings: s, streak } = app;
  const { today } = env();
  const level = levelOf(app.points);
  const days = shownStreak(streak, today);
  const owned = SURPRISES.filter((x) => app.owned.includes(x.id));
  return (
    <main class="pantalla">
      <div class="cuerpo">
        <div class="racha">
          <span class="planta-chica" aria-hidden="true">{plant(s.icon)}</span>
          <div><h1>{level.name}</h1><p class="suave">Nivel {level.level} · {app.points} puntos</p></div>
        </div>
        <div class="barra"><span style={{ width: `${(100 * level.into) / level.size}%` }} /></div>
        <p class="suave">Racha de {days} {days === 1 ? 'día' : 'días'}, récord de {streak.best}, {streak.totalDays} {streak.totalDays === 1 ? 'practicado' : 'practicados'} en total.</p>

        <section class="grupo"><h2>El parcial</h2><ExamDate value={app.examDate} onChange={(examDate) => dispatch({ type: 'ajustar', change: { examDate } })} />
          <button type="button" class="boton" onClick={() => dispatch({ type: 'diagnostico-empezar' })}>Repetir el mini parcial</button></section>

        <Report text={buildReport(app, log, today)} />

        <section class="grupo"><h2>Tu momento</h2><Moment anchor={app.anchor} time={app.time} /></section>

        <section class="grupo"><h2>Sorpresas</h2>
          <p class="suave">{owned.length ? `Te quedan ${SURPRISES.length - owned.length} por descubrir.` : 'Aparecen de vez en cuando al terminar una sesión.'}</p>
          <div class="sorpresas">{owned.map((x) => {
            const using = [s.color, s.icon].includes(x.id);
            return <button key={x.id} type="button" class={`boton ${using ? 'usando' : ''}`} aria-pressed={using} onClick={() => dispatch({ type: 'usar', id: x.id })}>{x.kind === 'icono' ? `${x.value} ` : ''}{x.name}</button>;
          })}</div></section>

        <section class="grupo"><h2>Cómo se siente</h2>
          <Switch name="Tema claro" on={s.theme === 'claro'} change={(on) => ({ theme: on ? 'claro' : 'oscuro' })} />
          <Switch name="Sonido" on={s.sound} change={(sound) => ({ sound })} />
          <Switch name="Vibración" on={s.vibration} change={(vibration) => ({ vibration })} /></section>

        <section class="grupo"><h2>Tu progreso</h2>
          <p class="suave">Se guarda solo en este celular. Si borrás los datos de Chrome, se pierde: guardá una copia cada tanto.</p>
          <div class="botones-col"><button type="button" class="boton" onClick={() => void saveBackup()}>Guardar una copia</button><Recover /></div></section>
        <p class="suave" data-testid="version">Raíz, versión {__VERSION__}</p>
      </div>
    </main>
  );
}
