import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { LogEntry } from '../../src/store/state';
import { withLearned } from '../helpers';

const fresh = async () => {
  vi.resetModules();
  return { ...(await import('../../src/store/db')), ...(await import('../../src/store/state')), ...(await import('../../src/store/backup')) };
};
beforeEach(() => { globalThis.indexedDB = new IDBFactory(); });

const log: LogEntry[] = [
  { day: 100, skill: 'B1', variant: 'signos', outcome: 'limpio', helped: false },
  { day: 101, skill: 'B2', variant: 'suma', outcome: 'pasos', mistakeId: 'suma-directa', helped: true },
];
async function used() {
  const m = await fresh();
  const state = { ...m.initialState(), points: 120, examDate: '2027-04-20', onboarded: true, owned: ['color-coral'], skills: withLearned(3, 'firme', 110) };
  for (const e of log) await m.commit(state, e);
  return { m, state };
}

test('exportar, borrar e importar deja todo igual', async () => {
  const { m, state } = await used();
  const text = await m.exportBackup();
  globalThis.indexedDB = new IDBFactory();
  const n = await fresh();
  expect((await n.load()).points).toBe(0);
  expect(await n.importBackup(text)).toEqual({ ok: true });
  expect(await n.load()).toEqual(state);
  expect(await n.allLogs()).toEqual(log);
});

describe('foco 5: una copia que no sirve se rechaza y no toca nada', () => {
  const cases: [string, (good: Record<string, any>) => string, string][] = [
    ['cortada', () => '{', 'ilegible'],
    ['vacía', () => '', 'ilegible'],
    ['de otra cosa', () => '{"a":1}', 'ajeno'],
    ['que no es un objeto', () => '[1,2]', 'ajeno'],
    ['nula', () => 'null', 'ajeno'],
    ['de una versión más nueva', (g) => JSON.stringify({ ...g, version: 2 }), 'version-nueva'],
    ['sin una habilidad', (g) => { delete g.state.skills.B7; return JSON.stringify(g); }, 'ilegible'],
    ['con un tema de complejos roto', (g) => { g.state.skills.C2 = { status: 'genial' }; return JSON.stringify(g); }, 'ilegible'],
    ['con un estado inventado', (g) => { g.state.skills.B7.status = 'genial'; return JSON.stringify(g); }, 'ilegible'],
    ['con puntos que no son un número', (g) => { g.state.points = 'muchos'; return JSON.stringify(g); }, 'ilegible'],
    ['con la racha rota', (g) => { g.state.streak = {}; return JSON.stringify(g); }, 'ilegible'],
    ['con el registro roto', (g) => { g.log[0].skill = 'Z9'; return JSON.stringify(g); }, 'ilegible'],
    ['sin registro', (g) => { delete g.log; return JSON.stringify(g); }, 'ilegible'],
  ];
  test.each(cases)('%s', async (_n, make, reason) => {
    const { m, state } = await used();
    expect(await m.importBackup(make(JSON.parse(await m.exportBackup())))).toEqual({ ok: false, reason });
    expect(await m.load()).toEqual(state);
    expect(await m.allLogs()).toEqual(log);
  });
});

test('una copia de antes de los números complejos se recupera, con esos temas nuevos', async () => {
  const { m, state } = await used();
  const old = JSON.parse(await m.exportBackup());
  for (const id of Object.keys(old.state.skills)) if (id.startsWith('C')) delete old.state.skills[id];
  expect(Object.keys(old.state.skills)).toHaveLength(14);
  globalThis.indexedDB = new IDBFactory();
  const n = await fresh();
  expect(await n.importBackup(JSON.stringify(old))).toEqual({ ok: true });
  expect(await n.load()).toEqual(state);
});

test('el ejercicio a medio hacer no viaja en la copia', async () => {
  const { m, state } = await used();
  await m.commit({ ...state, session: { mode: 'uno' } as never, attempt: { phase: 'intento' } as never });
  const good = JSON.parse(await m.exportBackup());
  expect(good.state).toMatchObject({ session: null, attempt: null });
  good.state.attempt = { ex: { figure: '<img onerror=alert(1)>' } };
  expect(await m.importBackup(JSON.stringify(good))).toEqual({ ok: true });
  expect((await m.load()).attempt).toBeNull();
});

test('recuerda guardar una copia a los 14 días de la última, o de la primera práctica', async () => {
  const m = await fresh();
  const s = m.initialState();
  expect(m.backupDue(s, [], 500)).toBe(false);
  expect(m.backupDue(s, log, 113)).toBe(false);
  expect(m.backupDue(s, log, 114)).toBe(true);
  expect(m.backupDue({ ...s, lastBackupDay: 110 }, log, 123)).toBe(false);
  expect(m.backupDue({ ...s, lastBackupDay: 110 }, log, 124)).toBe(true);
});
