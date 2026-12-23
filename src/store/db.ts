import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { type AppState, type LogEntry, complete, initialState } from './state';

interface Schema extends DBSchema {
  /** `rev` sube con cada guardado: así se nota si guardó otra copia abierta de la app. */
  state: { key: 'app'; value: AppState & { rev?: number } };
  log: { key: number; value: LogEntry };
}

let opened: Promise<IDBPDatabase<Schema>> | undefined;
const db = () => (opened ??= openDB<Schema>('raiz', 1, {
  upgrade(d) {
    d.createObjectStore('state');
    d.createObjectStore('log', { autoIncrement: true });
  },
}));

/** El último guardado que esta copia conoce. */
let rev = 0;
/** Otra copia abierta guardó después: hay que leer de nuevo antes de escribir. */
export class Stale extends Error {}

export async function load(): Promise<AppState> {
  const found: Schema['state']['value'] = (await (await db()).get('state', 'app')) ?? initialState();
  const { rev: stored = 0, ...saved } = found;
  rev = stored;
  return complete(saved);
}

export const outdated = async (): Promise<boolean> => ((await (await db()).get('state', 'app'))?.rev ?? 0) !== rev;

/** El estado y el registro se guardan juntos: o quedan los dos, o ninguno. */
export async function commit(state: AppState, entry?: LogEntry): Promise<void> {
  const tx = (await db()).transaction(['state', 'log'], 'readwrite');
  const stored = (await tx.objectStore('state').get('app'))?.rev ?? 0;
  if (stored !== rev) { await tx.done; throw new Stale(); }
  await Promise.all([
    tx.objectStore('state').put({ ...state, rev: stored + 1 }, 'app'),
    entry ? tx.objectStore('log').add(entry) : undefined,
    tx.done,
  ]);
  rev = stored + 1;
}

export async function allLogs(): Promise<LogEntry[]> {
  return (await db()).getAll('log');
}

export async function replaceAll(state: AppState, log: LogEntry[]): Promise<void> {
  const tx = (await db()).transaction(['state', 'log'], 'readwrite');
  const logs = tx.objectStore('log');
  const stored = (await tx.objectStore('state').get('app'))?.rev ?? 0;
  await Promise.all([logs.clear(), ...log.map((e) => logs.add(e)), tx.objectStore('state').put({ ...state, rev: stored + 1 }, 'app'), tx.done]);
  rev = stored + 1;
}
