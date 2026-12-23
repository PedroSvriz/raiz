import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { examPassed } from '../engine/day';
import { MOST } from '../engine/diagnostic';
import type { AppState } from '../store/state';
import { ExamDate, Moment, Recover } from './Settings';
import type { Action, Model } from './reducer';
import { dispatch, env } from './store';

const set = (change: Extract<Action, { type: 'ajustar' }>['change']) => dispatch({ type: 'ajustar', change });

function Screen({ title, children, foot }: { title: string; children: ComponentChildren; foot: ComponentChildren }) {
  return (
    <main class="pantalla">
      <div class="cuerpo primera-vez"><h1>{title}</h1>{children}</div>
      <div class="pie">{foot}</div>
    </main>
  );
}
const Main = ({ children, onClick, disabled }: { children: ComponentChildren; onClick: () => void; disabled?: boolean }) =>
  <button type="button" class="boton principal grande" disabled={disabled} onClick={onClick}>{children}</button>;
const Other = ({ children, onClick }: { children: ComponentChildren; onClick: () => void }) =>
  <button type="button" class="boton texto" onClick={onClick}>{children}</button>;

function Fecha({ app }: { app: AppState }) {
  const [date, setDate] = useState(app.examDate);
  return (
    <Screen title="¿Cuándo rendís?" foot={<>
      <Main disabled={!date || examPassed(date, env().today)} onClick={() => set({ examDate: date, setup: 'mini' })}>Seguir</Main>
      <Other onClick={() => set({ examDate: null, setup: 'mini' })}>Todavía no sé</Other></>}>
      <p>Con la fecha, los repasos se acomodan para que llegues con todo fresco.</p>
      <ExamDate value={date} onChange={setDate} />
    </Screen>
  );
}

export function Onboarding({ model }: { model: Model }) {
  const { app } = model;
  switch (app.setup) {
    case 'hola': return (
      <Screen title="Vamos de a poco" foot={<><Main onClick={() => set({ setup: 'fecha' })}>Empezar</Main><Recover /></>}>
        <div class="planta" aria-hidden="true">🌱</div>
        <p class="texto-grande">Unos 10 minutos por día, desde lo más básico hasta el parcial.</p>
        <p>Primero vemos qué ya sabés. Cuando algo no salga, lo partimos en pasos. Nunca perdés puntos.</p>
      </Screen>
    );
    case 'fecha': return <Fecha app={app} />;
    case 'mini': return (
      <Screen title="Un mini parcial, sin nota" foot={<>
        <Main onClick={() => dispatch({ type: 'diagnostico-empezar' })}>{app.diagnostic ? 'Seguir con el mini parcial' : 'Hacer el mini parcial'}</Main>
        <Other onClick={() => dispatch({ type: 'diagnostico-dejar' })}>Prefiero arrancar desde el principio</Other></>}>
        <p class="texto-grande">Son entre 3 y {MOST} cuentas. Sirve para no hacerte repetir lo que ya sabés.</p>
        <p>Si algo no te suena, tocá «Todavía no lo sé». Es una respuesta tan útil como cualquier otra.</p>
      </Screen>
    );
    case 'practica': return (
      <Screen title="Tu primera práctica" foot={<>
        {app.session ? <Main onClick={() => dispatch({ type: 'seguir-sesion' })}>Seguir donde estabas</Main>
          : <Main onClick={() => dispatch({ type: 'empezar', mode: 'primera' })}>Practicar 3 minutos</Main>}
        <Other onClick={() => set({ setup: 'momento' })}>Ahora no</Other></>}>
        <p class="texto-grande">Tres minutos y ya te llevás algo aprendido.</p>
        <p>Vas a ver una idea corta, un ejemplo resuelto y después probás vos.</p>
      </Screen>
    );
    case 'momento': return (
      <Screen title="¿Cuándo te queda bien?" foot={app.anchor
        ? <Main onClick={() => set({ onboarded: true })}>Listo</Main>
        : <Other onClick={() => set({ onboarded: true })}>Sin recordatorio</Other>}>
        <p>Enganchalo a algo que ya hacés todos los días. Así no depende de las ganas.</p>
        <Moment anchor={app.anchor} time={app.time} />
      </Screen>
    );
  }
}
