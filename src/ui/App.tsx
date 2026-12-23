import { useEffect } from 'preact/hooks';
import { SURPRISES } from '../engine/rewards';
import { Diagnostic } from './Diagnostic';
import { Hoy } from './Hoy';
import { Practice } from './Practice';
import { useModel } from './store';

export function App() {
  const { model, failed } = useModel();
  const settings = model?.app.settings;
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    root.dataset.tema = settings.theme;
    root.dataset.color = SURPRISES.find((s) => s.id === settings.color)?.value ?? 'menta';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--fondo').trim());
  }, [settings]);
  if (!model) return null;
  return (
    <div class="app" data-testid="app-lista">
      {failed && <p class="aviso aviso-fijo" role="alert">No se está pudiendo guardar. Fijate si el celular tiene espacio libre.</p>}
      {model.view.testing ? <Diagnostic model={model} /> : model.view.practicing ? <Practice model={model} /> : <Hoy model={model} />}
    </div>
  );
}
