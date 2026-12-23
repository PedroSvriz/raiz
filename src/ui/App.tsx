import { useEffect, useState } from 'preact/hooks';
import { SURPRISES } from '../engine/rewards';
import { Diagnostic } from './Diagnostic';
import { Hoy } from './Hoy';
import { Parcial } from './Parcial';
import { Practice } from './Practice';
import { Simulacro } from './Simulacro';
import { useModel } from './store';

const TABS = [['hoy', 'Hoy'], ['parcial', 'Parcial']] as const;
type Tab = (typeof TABS)[number][0];

export function App() {
  const { model, log, failed } = useModel();
  const [tab, setTab] = useState<Tab>('hoy');
  const settings = model?.app.settings;
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    root.dataset.tema = settings.theme;
    root.dataset.color = SURPRISES.find((s) => s.id === settings.color)?.value ?? 'menta';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--fondo').trim());
  }, [settings]);
  if (!model) return null;
  const { screen } = model.view;
  return (
    <div class="app" data-testid="app-lista">
      {failed && <p class="aviso aviso-fijo" role="alert">No se está pudiendo guardar. Fijate si el celular tiene espacio libre.</p>}
      {screen === 'diagnostico' ? <Diagnostic model={model} />
        : screen === 'practica' ? <Practice model={model} />
          : screen === 'simulacro' ? <Simulacro model={model} />
            : tab === 'parcial' ? <Parcial model={model} log={log} /> : <Hoy model={model} log={log} onMeter={() => setTab('parcial')} />}
      {screen === 'inicio' && (
        <nav class="abajo">{TABS.map(([id, name]) => <button key={id} type="button" class={tab === id ? 'elegida' : ''} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{name}</button>)}</nav>
      )}
    </div>
  );
}
