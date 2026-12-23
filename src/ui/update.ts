import { registerSW } from 'virtual:pwa-register';
import { screen } from './store';

const OPENING_MS = 4000;
/** Al recargar o cerrar, la página también pasa por «escondida»: si entrara ahí, la que se está abriendo quedaría en blanco. */
const HIDDEN_MS = 1000;

/**
 * Una versión nueva se baja sola y espera. Entra apenas se abre la app, antes de tocar nada
 * (lo que estaba a medias sigue igual), o cuando queda de fondo sin nada a medio hacer.
 */
export function watchUpdates(): void {
  let ready = false;
  let touched = false;
  const apply = registerSW({
    onNeedRefresh() { ready = true; enter(); },
    onRegisteredSW(_url, registration) {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) void registration?.update().catch(() => {});
      });
    },
  });
  const enter = () => {
    const opening = !touched && performance.now() < OPENING_MS;
    if (ready && (opening || (document.hidden && screen() === 'inicio'))) { ready = false; void apply(true); }
  };
  addEventListener('pointerdown', () => { touched = true; }, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) setTimeout(enter, HIDDEN_MS); });
}
