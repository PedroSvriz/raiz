import { Component } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { SURPRISES } from '../engine/rewards';
import { Camino } from './Camino';
import { Diagnostic } from './Diagnostic';
import { Hoy } from './Hoy';
import { Onboarding } from './Onboarding';
import { Parcial } from './Parcial';
import { Practice } from './Practice';
import { Simulacro } from './Simulacro';
import { Trouble } from './Trouble';
import { Yo } from './Yo';
import { rescue, useModel } from './store';

const TABS = [['hoy', 'Hoy'], ['parcial', 'Parcial'], ['yo', 'Yo']] as const;
const WIDE = matchMedia('(min-width: 900px)');

/** En la compu entra el camino al lado de lo que se está haciendo. */
function useWide() {
  const [wide, setWide] = useState(WIDE.matches);
  useEffect(() => {
    const change = () => setWide(WIDE.matches);
    WIDE.addEventListener('change', change);
    return () => WIDE.removeEventListener('change', change);
  }, []);
  return wide;
}
export type Tab = (typeof TABS)[number][0];

/** Si una pantalla falla al dibujarse, la app no queda en blanco. */
export class App extends Component<object, { tries: number }> {
  state = { tries: 0 };
  componentDidCatch(error: unknown) {
    rescue(error);
    this.setState((s) => ({ tries: s.tries + 1 }));
  }
  render() { return <Screens key={this.state.tries} />; }
}

function Screens() {
  const { model, log, failed, trouble } = useModel();
  const [tab, setTab] = useState<Tab>('hoy');
  const wide = useWide();
  const settings = model?.app.settings;
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    root.dataset.tema = settings.dark ? 'oscuro' : 'claro';
    root.dataset.color = SURPRISES.find((s) => s.id === settings.color)?.value ?? 'menta';
  }, [settings]);
  // La barra del celular sigue el color de lo que hay arriba de todo.
  useEffect(() => {
    const top = document.querySelector('.banda') ?? document.body;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(top).backgroundColor);
  });
  if (trouble) return <Trouble kind={trouble} />;
  if (!model) return null;
  const { screen } = model.view;
  // En el mini parcial y el simulacro no va: ahí se podrían mirar las tarjetas.
  const beside = wide && model.app.onboarded && (screen === 'inicio' || screen === 'practica');
  return (
    <div class={`app ${beside ? 'ancha' : ''}`} data-testid="app-lista">
      {failed && <p class="aviso aviso-fijo" role="alert">No se está pudiendo guardar. Fijate si el celular tiene espacio libre.</p>}
      {beside && <aside class="lado" aria-label="Tu camino"><Camino model={model} /></aside>}
      {screen === 'diagnostico' ? <Diagnostic model={model} />
        : screen === 'practica' ? <Practice model={model} />
          : screen === 'simulacro' ? <Simulacro model={model} />
            : !model.app.onboarded ? <Onboarding key={model.app.setup} model={model} />
              : tab === 'parcial' ? <Parcial model={model} log={log} />
                : tab === 'yo' ? <Yo model={model} log={log} />
                  : <Hoy model={model} log={log} go={setTab} path={!beside} />}
      {screen === 'inicio' && model.app.onboarded && (
        <nav class="abajo">{TABS.map(([id, name]) => <button key={id} type="button" class={tab === id ? 'elegida' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{name}</button>)}</nav>
      )}
    </div>
  );
}
