import { expect, test } from 'vitest';
import { calendarUrl } from '../../src/ui/calendar';

const params = (o: Parameters<typeof calendarUrl>[0]) => new URL(calendarUrl(o)).searchParams;

test('arma un evento diario de 10 minutos en Google Calendar', () => {
  const url = new URL(calendarUrl({ date: '2026-12-24', hour: 21, minute: 30 }));
  expect(url.host).toBe('calendar.google.com');
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    action: 'TEMPLATE', dates: '20261224T213000/20261224T214000', recur: 'RRULE:FREQ=DAILY', ctz: 'America/Argentina/Buenos_Aires',
  });
  expect(url.searchParams.get('text')).toBeTruthy();
});

test('cerca de la medianoche termina al día siguiente, aunque cambie el año', () => {
  expect(params({ date: '2026-12-31', hour: 23, minute: 55 }).get('dates')).toBe('20261231T235500/20270101T000500');
  expect(params({ date: '2026-12-24', hour: 8, minute: 5 }).get('dates')).toBe('20261224T080500/20261224T081500');
});
