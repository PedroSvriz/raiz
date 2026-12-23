import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, expect, test, vi } from 'vitest';
import type { LogEntry } from '../../src/store/state';

const fresh = async () => {
  vi.resetModules();
  return { ...(await import('../../src/store/db')), ...(await import('../../src/store/state')) };
};
beforeEach(() => { globalThis.indexedDB = new IDBFactory(); });

const entry: LogEntry = { day: 100, skill: 'B1', variant: 'signos', outcome: 'limpio', helped: false };

test('la primera vez arranca de cero', async () => {
  const { load, initialState, allLogs } = await fresh();
  expect(await load()).toEqual(initialState());
  expect(await allLogs()).toEqual([]);
});
test('lo guardado sigue ahí al volver a abrir', async () => {
  const a = await fresh();
  await a.commit({ ...a.initialState(), points: 30, anchor: 'después de cenar' }, entry);
  await a.commit({ ...a.initialState(), points: 40 }, { ...entry, outcome: 'pasos', mistakeId: 'menos-menos' });
  const b = await fresh();
  expect((await b.load()).points).toBe(40);
  expect(await b.allLogs()).toEqual([entry, { ...entry, outcome: 'pasos', mistakeId: 'menos-menos' }]);
});
test('un estado guardado por una versión con menos datos se completa', async () => {
  const a = await fresh();
  const { settings, owned, ...viejo } = { ...a.initialState(), points: 7 };
  await a.commit({ ...viejo, settings: { sound: false } } as never);
  const s = await (await fresh()).load();
  expect(s).toMatchObject({ points: 7, owned: [], settings: { ...settings, sound: false } });
  expect(owned).toEqual([]);
});
test('una copia abierta de antes no pisa lo que guardó otra: avisa, y después de leer puede seguir', async () => {
  const [a, b] = [await fresh(), await fresh()];
  await a.load();
  await b.load();
  await a.commit({ ...a.initialState(), points: 10 }, entry);
  expect(await b.outdated()).toBe(true);
  await expect(b.commit(b.initialState(), entry)).rejects.toBeInstanceOf(b.Stale);
  expect((await b.load()).points).toBe(10);
  expect(await b.allLogs()).toEqual([entry]);
  expect(await b.outdated()).toBe(false);
  await b.commit({ ...b.initialState(), points: 20 });
  expect((await a.load()).points).toBe(20);
});
test('recuperar una copia también deja atrás a las demás', async () => {
  const [a, b] = [await fresh(), await fresh()];
  await a.commit(a.initialState());
  await b.load();
  await a.replaceAll({ ...a.initialState(), points: 90 }, []);
  await expect(b.commit(b.initialState())).rejects.toBeInstanceOf(b.Stale);
  await a.commit({ ...a.initialState(), points: 95 });
  expect((await b.load()).points).toBe(95);
});
