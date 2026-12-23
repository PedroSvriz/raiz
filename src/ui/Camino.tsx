import { useEffect, useRef, useState } from 'preact/hooks';
import { examDayOf } from '../engine/day';
import { type Status, isLearned, isOpen } from '../engine/mastery';
import { isComeback } from '../engine/rewards';
import { upcomingLesson } from '../engine/session';
import { type SkillId, skill } from '../engine/skills';
import { GLYPH, GROUPS } from './groups';
import { Sheet } from './Lesson';
import type { Model } from './reducer';
import { env } from './store';

const LABEL: Record<Status, string> = { nueva: 'Para más adelante', repasar: 'Para refrescar', aprendiendo: 'En curso', aprendida: 'Aprendida', firme: 'Firme', dominada: 'Dominada' };
const LEVEL: Record<Status, number> = { nueva: 0, repasar: 0, aprendiendo: 1, aprendida: 2, firme: 3, dominada: 4 };

/** Alto de cada parada y cuánto se corre a la derecha: el dibujo del recorrido usa las mismas medidas que theme.css. */
const ROW = 92;
const SHIFT = [0, 40, 80, 40];
const CENTER = 36;
const order = GROUPS.flatMap((g) => g.skills);
const shift = (id: SkillId) => SHIFT[order.indexOf(id) % SHIFT.length];

/** El tramo entre una parada y la que sigue en su grupo. */
function Link({ from, to, done }: { from: SkillId; to: SkillId; done: boolean }) {
  const [a, b] = [shift(from) + CENTER, shift(to) + CENTER];
  return (
    <svg class={`sendero ${done ? 'hecho' : ''}`} width="160" height={ROW} viewBox={`0 0 160 ${ROW}`} aria-hidden="true">
      <path d={`M${a} 0 C${a} ${ROW / 2} ${b} ${ROW / 2} ${b} ${ROW}`} />
    </svg>
  );
}

/** Cuánto falta para dominarla, alrededor de la parada. */
function Ring({ level }: { level: number }) {
  return (
    <svg class="aro" viewBox="0 0 72 72" aria-hidden="true">
      <circle cx="36" cy="36" r="33" pathLength={4} class="aro-fondo" />
      {level > 0 && <circle cx="36" cy="36" r="33" pathLength={4} stroke-dasharray={`${level} 4`} transform="rotate(-90 36 36)" />}
    </svg>
  );
}

export function Camino({ model }: { model: Model }) {
  const [open, setOpen] = useState<SkillId | null>(null);
  const here = useRef<HTMLLIElement>(null);
  const { skills, examDate, streak } = model.app;
  const { today } = env();
  const now = upcomingLesson(skills, today, examDayOf(examDate, today), isComeback(streak, today));
  useEffect(() => { here.current?.scrollIntoView({ block: 'center' }); }, [now]);
  return (
    <div class="camino">
      {GROUPS.map((g) => (
        <section key={g.id} class="tramo-camino con-tono" data-grupo={g.id}>
          <h2>{g.name}</h2>
          <ul>
            {g.skills.map((id, i) => {
              const s = skills[id];
              const next = g.skills[i + 1];
              const waits = isOpen(id, skills) || isLearned(s) ? [] : skill(id).needs.filter((n) => !isLearned(skills[n]));
              const state = id === now ? 'tema-ahora' : isLearned(s) ? 'tema-hecho' : waits.length ? 'tema-espera' : '';
              return (
                <li key={id} ref={id === now ? here : undefined}>
                  {next && <Link from={id} to={next} done={isLearned(s)} />}
                  <button type="button" class={`tema ${state}`} style={{ paddingLeft: `${shift(id)}px` }} data-testid={`tema-${id}`} onClick={() => setOpen(id)}>
                    <span class="parada" aria-hidden="true"><Ring level={LEVEL[s.status]} /><span>{GLYPH[id]}</span></span>
                    <span class="tema-texto">
                      <span class="tema-nombre">{skill(id).name}</span>
                      <span class="suave">{waits.length ? `Antes: ${waits.map((n) => skill(n).name).join(' y ')}` : id === now ? `Sigue ${s.status === 'nueva' ? 'este' : 'este, ya empezado'}` : s.status === 'nueva' ? 'Ya se puede empezar' : LABEL[s.status]}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p class="suave">Después vienen números complejos y polinomios, en las próximas entregas.</p>
      {open && <Sheet id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
