import { grid, PLANE, dot } from '../content/figures';

export interface Point { x: number; y: number }
interface Box { left: number; top: number; width: number; height: number }

const MAX = 6;
const clamp = (n: number) => Math.max(-MAX, Math.min(MAX, Math.round(n))) || 0;

/** De un toque en la pantalla al punto entero más cercano. */
export function snap(clientX: number, clientY: number, box: Box): Point {
  const cells = PLANE.size / PLANE.unit;
  return { x: clamp(((clientX - box.left) / box.width - 0.5) * cells), y: clamp((0.5 - (clientY - box.top) / box.height) * cells) };
}

const minus = (n: number) => String(n).replace('-', '−');
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/** Plano para tocar. Se puede arrastrar el punto, o moverlo con las flechas. */
export function Plane({ value, onChange, testId, axes }: { value: Point | null; onChange: (p: Point) => void; testId: string; axes?: [string, string] }) {
  const touch = (e: PointerEvent) => onChange(snap(e.clientX, e.clientY, (e.currentTarget as Element).getBoundingClientRect()));
  return (
    <div class="plano" data-testid={testId} tabIndex={0} role="application"
      aria-label={value ? `Plano. Punto en x ${minus(value.x)}, y ${minus(value.y)}` : 'Plano. Tocá para poner el punto'}
      onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); touch(e); }}
      onPointerMove={(e) => { if (e.buttons) touch(e); }}
      onKeyDown={(e) => {
        const step = ARROWS[e.key];
        if (!step) return;
        e.preventDefault();
        const from = value ?? { x: 0, y: 0 };
        onChange({ x: clamp(from.x + step[0]), y: clamp(from.y + step[1]) });
      }}>
      <svg viewBox={`0 0 ${PLANE.size} ${PLANE.size}`} aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: grid(axes) + (value ? dot(value.x, value.y) : '') }} />
    </div>
  );
}
