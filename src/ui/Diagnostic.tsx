import { covers, progress } from '../engine/diagnostic';
import { type Status } from '../engine/mastery';
import { SKILLS } from '../engine/skills';
import { AnswerForm } from './AnswerForm';
import { Figure, RichText } from './RichText';
import type { Model } from './reducer';
import { dispatch } from './store';

const GROUPS: { title: string; note: string; has: Status[] }[] = [
  { title: 'Esto ya lo tenés', note: 'Lo repasamos cada tanto para que no se vaya.', has: ['aprendida', 'firme', 'dominada'] },
  { title: 'Para refrescar', note: 'Con una lección corta vuelve.', has: ['repasar', 'aprendiendo'] },
  { title: 'Lo vemos desde cero', note: 'De a un tema por vez, sin dar nada por sabido.', has: ['nueva'] },
];

function Mapa({ model }: { model: Model }) {
  const { skills } = model.app;
  const d = model.app.diagnostic!;
  const shown = SKILLS.filter((s) => covers(d).includes(s.id));
  const allNew = shown.every((s) => skills[s.id].status === 'nueva');
  return (
    <main class="pantalla">
      <div class="cuerpo" data-testid="mapa">
        <h1>Ya sé por dónde arrancar</h1>
        <p>{allNew ? d.known ? 'Vemos los números complejos desde cero, de a un tema por vez. Lo que ya venías practicando no cambia.' : 'Empezamos por el principio. Es la mejor forma: cada tema se apoya en el anterior, así no te queda nada en el aire.' : 'Este es tu mapa de hoy. Si algo no quedó en su lugar, se acomoda solo a medida que practicás.'}</p>
        {GROUPS.map((g) => {
          const list = shown.filter((s) => g.has.includes(skills[s.id].status));
          return list.length > 0 && (
            <section key={g.title} class="grupo">
              <h2>{g.title}</h2>
              <p class="suave">{g.note}</p>
              <ul>{list.map((s) => <li key={s.id}>{s.name}</li>)}</ul>
            </section>
          );
        })}
      </div>
      <div class="pie"><div class="botones"><button type="button" class="boton principal" data-testid="seguir" onClick={() => dispatch({ type: 'diagnostico-listo' })}>Seguir</button></div></div>
    </main>
  );
}

export function Diagnostic({ model }: { model: Model }) {
  const d = model.app.diagnostic!;
  if (d.done) return <Mapa model={model} />;
  const ex = d.current!;
  const done = 100 * progress(d);
  return (
    <main class="practica">
      <header class="banda"><div class="arriba">
        <button type="button" class="cerrar" aria-label="Salir" data-testid="salir" onClick={() => dispatch({ type: 'salir' })}>✕</button>
        <div class="barra" role="progressbar" aria-valuenow={Math.round(done)} aria-label="Avance del mini parcial"><span style={{ width: `${Math.max(3, done)}%` }} /></div></div>
        <p class="momento">Mini parcial. Lo que no sepas, saltealo: también me sirve.</p>
      </header>
      <div class="pantalla" key={ex.key}>
        <div class="cuerpo">
          <p class="consigna"><RichText text={ex.prompt} big /></p>
          {ex.figure && <Figure svg={ex.figure} />}
        </div>
        <AnswerForm fields={ex.fields} onSubmit={(given) => dispatch({ type: 'diagnostico-responder', given })}
          left={<button type="button" class="boton" onClick={() => dispatch({ type: 'diagnostico-responder', given: null })}>Todavía no lo sé</button>} />
      </div>
    </main>
  );
}
