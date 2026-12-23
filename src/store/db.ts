import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { type AppState, type LogEntry, complete, initialState } from './state';

interface Schema extends DBSchema {
  state: { key: 'app'; value: AppState };
  log: { key: number; value: LogEntry };
}

let opened: Promise<IDBPDatabase<Schema>> | undefined;
const db = () => (opened ??= openDB<Schema>('raiz', 1, {
  upgrade(d) {
    d.createObjectStore('state');
    d.createObjectStore('log', { autoIncrement: true });
  },
}));

export async function load(): Promise<AppState> {
  const saved = await (await db()).get('state', 'app');
  return saved ? complete(saved) : initialState();
}

/** El estado y el registro se guardan juntos: o quedan los dos, o ninguno. */
export async function commit(state: AppState, entry?: LogEntry): Promise<void> {
  const tx = (await db()).transaction(['state', 'log'], 'readwrite');
  await Promise.all([
    tx.objectStore('state').put(state, 'app'),
    entry ? tx.objectStore('log').add(entry) : undefined,
    tx.done,
  ]);
}

export async function allLogs(): Promise<LogEntry[]> {
  return (await db()).getAll('log');
}

export async function replaceAll(state: AppState, log: LogEntry[]): Promise<void> {
  const tx = (await db()).transaction(['state', 'log'], 'readwrite');
  const logs = tx.objectStore('log');
  await Promise.all([logs.clear(), ...log.map((e) => logs.add(e)), tx.objectStore('state').put(state, 'app'), tx.done]);
}
