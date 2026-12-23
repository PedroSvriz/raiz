import { useEffect } from 'preact/hooks';

export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '-' | '/' | 'borrar' | 'siguiente';
const ROWS: Key[][] = [['7', '8', '9', 'borrar'], ['4', '5', '6', '/'], ['1', '2', '3', '-'], ['0', 'siguiente']];
const NAMES: Partial<Record<Key, string>> = { '-': 'menos', '/': 'fracción', borrar: 'borrar', siguiente: 'siguiente casillero' };
const FACES: Partial<Record<Key, string>> = { '-': '–', '/': 'a/b', borrar: '⌫', siguiente: 'Siguiente →' };

/** Escribe sobre un casillero. El menos se pone y se saca, siempre adelante. */
export function press(text: string, key: Key): string {
  if (key === 'borrar') return text.slice(0, -1);
  if (key === '-') return text.startsWith('-') ? text.slice(1) : `-${text}`;
  if (key === '/') return text.includes('/') || !/\d$/.test(text) ? text : `${text}/`;
  return key === 'siguiente' || text.length >= 9 ? text : text + key;
}

export function Keypad({ onKey, more }: { onKey: (k: Key) => void; more: boolean }) {
  // También anda con un teclado de verdad.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key === 'Backspace' ? 'borrar' : e.key === 'Tab' && more ? 'siguiente' : /^[\d/-]$/.test(e.key) ? e.key : null;
      if (k && !e.ctrlKey && !e.metaKey) { e.preventDefault(); onKey(k as Key); }
    };
    addEventListener('keydown', down);
    return () => removeEventListener('keydown', down);
  }, [onKey, more]);
  return (
    <div class="teclado">
      {ROWS.flat().map((k) => (
        <button key={k} type="button" class={`tecla ${/\d/.test(k) ? '' : 'tecla-extra'} ${k === 'siguiente' ? 'tecla-ancha' : ''}`}
          aria-label={NAMES[k] ?? k} disabled={k === 'siguiente' && !more} onClick={() => onKey(k)}>{FACES[k] ?? k}</button>
      ))}
    </div>
  );
}
