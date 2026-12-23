import { useState } from 'preact/hooks';
import { examDayOf } from '../engine/day';
import { type Status, isLearned, isOpen } from '../engine/mastery';
import { isComeback } from '../engine/rewards';
import { upcomingLesson } from '../engine/session';
import { SKILLS, type SkillId, skill } from '../engine/skills';
import { Sheet } from './Lesson';
import type { Model } from './reducer';
import { env } from './store';

const LABEL: Record<Status, string> = { nueva: 'Para más adelante', repasar: 'Para refrescar', aprendiendo: 'En curso', aprendida: 'Aprendida', firme: 'Firme', dominada: 'Dominada' };
const LEVEL: Record<Status, number> = { nueva: 0, repasar: 0, aprendiendo: 1, aprendida: 2, firme: 3, dominada: 4 };

export function Camino({ model }: { model: Model }) {
  const [open, setOpen] = useState<SkillId | null>(null);
  const { skills, examDate, streak } = model.app;
  const { today } = env();
  const now = upcomingLesson(skills, today, examDayOf(examDate, today), isComeback(streak, today));
  return (
    <main class="pantalla">
      <div class="cuerpo">
        <h1>Camino</h1>
        <p class="suave">Cada tema se apoya en los anteriores. Tocá uno para ver sus tarjetas.</p>
        <ul class="items">
          {SKILLS.map(({ id, name, needs }) => {
            const s = skills[id];
            const waits = isOpen(id, skills) || isLearned(s) ? [] : needs.filter((n) => !isLearned(skills[n]));
            return (
              <li key={id}>
                <button type="button" class={`tema ${id === now ? 'tema-ahora' : ''} ${waits.length ? 'tema-espera' : ''}`} data-testid={`tema-${id}`} onClick={() => setOpen(id)}>
                  <span class="tema-nombre">{name}</span>
                  <span class="suave">{waits.length ? `Antes: ${waits.map((n) => skill(n).name).join(' y ')}` : id === now ? `Sigue ${s.status === 'nueva' ? 'este' : 'este, ya empezado'}` : s.status === 'nueva' ? 'Ya se puede empezar' : LABEL[s.status]}</span>
                  <span class="puntitos" aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} class={n <= LEVEL[s.status] ? 'lleno' : ''} />)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p class="suave">Después vienen números complejos y polinomios, en las próximas entregas.</p>
      </div>
      {open && <Sheet id={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
