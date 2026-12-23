const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Número de día. El día cierra a las 4 de la mañana, hora local. */
export function dayOf(date: Date): number {
  const t = new Date(date.getTime() - 4 * HOUR);
  return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY;
}

function parseDay(iso: string | null): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m && Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY;
}

/** Día del parcial, o null si no hay fecha, no se entiende o ya pasó. */
export function examDayOf(iso: string | null, today: number): number | null {
  const day = parseDay(iso);
  return day !== null && day >= today ? day : null;
}
export function examPassed(iso: string | null, today: number): boolean {
  const day = parseDay(iso);
  return day !== null && day < today;
}
