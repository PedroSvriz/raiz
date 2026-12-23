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

const TABS = [['hoy', 'Hoy'], ['camino', 'Camino'], ['parcial', 'Parcial'], ['yo', 'Yo']] as const;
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
  const settings = model?.app.settings;
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    root.dataset.tema = settings.theme;
    root.dataset.color = SURPRISES.find((s) => s.id === settings.color)?.value ?? 'menta';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--fondo').trim());
  }, [settings]);
  if (trouble) return <Trouble kind={trouble} />;
  if (!model) return null;
  const { screen } = model.view;
  return (
    <div class="app" data-testid="app-lista">
      {failed && <p class="aviso aviso-fijo" role="alert">No se está pudiendo guardar. Fijate si el celular tiene espacio libre.</p>}
      {screen === 'diagnostico' ? <Diagnostic model={model} />
        : screen === 'practica' ? <Practice model={model} />
          : screen === 'simulacro' ? <Simulacro model={model} />
            : !model.app.onboarded ? <Onboarding key={model.app.setup} model={model} />
              : tab === 'camino' ? <Camino model={model} />
                : tab === 'parcial' ? <Parcial model={model} log={log} />
                  : tab === 'yo' ? <Yo model={model} log={log} />
                    : <Hoy model={model} log={log} go={setTab} />}
      {screen === 'inicio' && model.app.onboarded && (
        <nav class="abajo">{TABS.map(([id, name]) => <button key={id} type="button" class={tab === id ? 'elegida' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{name}</button>)}</nav>
      )}
    </div>
  );
}
