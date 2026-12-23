import { EXAM, READY_ITEMS } from '../content/exam';
import { type ItemStatus, itemStatus, missing, readiness } from '../engine/readiness';
import { skill } from '../engine/skills';
import type { LogEntry } from '../store/state';
import type { Model } from './reducer';
import { dispatch } from './store';

const LABEL: Record<ItemStatus, string> = { lista: 'Listo', cerca: 'Cerca', lejos: 'Falta', repasar: 'Para repasar', 'proxima-entrega': 'Próxima entrega' };

export function Medidor({ model, log, note }: { model: Model; log: LogEntry[]; note?: string }) {
  const { ready, total, needed } = readiness(model.app.skills, log);
  return (
    <div class="medidor" data-testid="medidor">
      <p><strong>Parcial: {ready} de {total}</strong></p>
      <div class="bloques" aria-hidden="true">{Array.from({ length: total }, (_, i) => <span key={i} class={`${i < ready ? 'lleno' : ''} ${i === needed ? 'corte' : ''}`} />)}</div>
      <p class="suave">{note ?? (ready >= needed ? 'Con lo que ya sabés, este modelo se aprueba.' : `Con ${needed} se aprobaba este modelo.`)}</p>
    </div>
  );
}

export function Parcial({ model, log }: { model: Model; log: LogEntry[] }) {
  const { app } = model;
  const { ready } = readiness(app.skills, log);
  const suggest = ready >= Math.min(EXAM.needed, READY_ITEMS.length);
  return (
    <main class="pantalla">
      <div class="cuerpo">
        <h1>Parcial</h1>
        <Medidor model={model} log={log} />
        <p class="suave">Sale de un parcial real de 8 ítems. Otra cátedra puede tomar distinto.</p>
        <ul class="items">
          {EXAM.items.map((i) => {
            const status = itemStatus(i, app.skills, log);
            const left = status === 'proxima-entrega' ? [] : missing(i, app.skills);
            return (
              <li key={i.id} class={`item item-${status}`} data-testid={`item-${i.id}`}>
                <span class="item-id">{i.id}</span>
                <div><p>{i.asks}</p>
                  {left.length > 0 && <p class="suave">Te falta afirmar: {left.map((id) => skill(id).name).join(', ')}.</p>}
                  {left.length === 0 && status === 'cerca' && <p class="suave">Te falta resolver dos así, en dos días distintos.</p>}</div>
                <span class="item-estado">{LABEL[status]}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div class="pie">
        {suggest && !app.simulacro && <p class="suave">Ya estás para probarte con un simulacro.</p>}
        <button type="button" class="boton principal grande" onClick={() => dispatch({ type: 'simulacro-empezar' })}>{app.simulacro ? 'Seguir el simulacro corto' : 'Simulacro corto · 20 min'}</button>
        {app.simulacro && <button type="button" class="boton texto" onClick={() => dispatch({ type: 'simulacro-cerrar' })}>Dejarlo acá</button>}
      </div>
    </main>
  );
}
