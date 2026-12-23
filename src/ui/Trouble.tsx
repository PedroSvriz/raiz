import { saveBackup } from './Settings';
import { type Trouble as Kind, goOn } from './store';

/** No arranca de cero ni escribe nada: lo guardado queda como está. */
export function Trouble({ kind }: { kind: NonNullable<Kind> }) {
  return (
    <div class="app" data-testid="app-lista">
      <main class="pantalla">
        <div class="cuerpo primera-vez" role="alert">
          <h1>{kind === 'abrir' ? 'Tu progreso sigue guardado' : 'No se pudo leer tu progreso'}</h1>
          <p class="texto-grande">{kind === 'abrir' ? 'Pero esta versión de la app no lo puede abrir.' : 'El celular no dejó abrir lo guardado. Suele arreglarse al volver a intentar.'}</p>
          {kind === 'abrir' && <p>Guardá una copia por las dudas. Cuando salga una versión nueva, abrí la app con internet y va a volver.</p>}
        </div>
        <div class="pie">
          <button type="button" class="boton principal grande" onClick={() => location.reload()}>Volver a intentar</button>
          {kind === 'abrir' ? <button type="button" class="boton" onClick={() => void saveBackup()}>Guardar una copia</button>
            : <button type="button" class="boton texto" onClick={goOn}>Practicar igual, sin guardar</button>}
        </div>
      </main>
    </div>
  );
}
