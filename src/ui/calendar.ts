const MINUTES = 10;
const two = (n: number) => String(n).padStart(2, '0');

/** Google Calendar con el evento diario ya cargado: se guarda con un toque. */
export function calendarUrl({ date, hour, minute }: { date: string; hour: number; minute: number }): string {
  const [y, m, d] = date.split('-').map(Number);
  // En UTC solo para sumar: así no dependen del huso del celular.
  const stamp = (ms: number) => { const t = new Date(ms); return `${t.getUTCFullYear()}${two(t.getUTCMonth() + 1)}${two(t.getUTCDate())}T${two(t.getUTCHours())}${two(t.getUTCMinutes())}00`; };
  const start = Date.UTC(y, m - 1, d, hour, minute);
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: 'Raíz: 10 minutos', details: 'Con un solo ejercicio ya cuenta.',
    dates: `${stamp(start)}/${stamp(start + MINUTES * 60_000)}`, recur: 'RRULE:FREQ=DAILY', ctz: 'America/Argentina/Buenos_Aires',
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
