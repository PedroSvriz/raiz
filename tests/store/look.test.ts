import { expect, test } from 'vitest';
import { type AppState, complete, initialState } from '../../src/store/state';

test('la app arranca clara, y lo guardado con el diseño anterior también', () => {
  expect(initialState().settings.dark).toBe(false);
  const old = { settings: { theme: 'oscuro', sound: true } } as unknown as Partial<AppState>;
  expect(complete(old).settings).toMatchObject({ dark: false, sound: true });
});
