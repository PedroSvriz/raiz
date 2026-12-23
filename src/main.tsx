import '@fontsource-variable/figtree/wght.css';
import 'katex/dist/katex.min.css';
import './ui/theme.css';
import { render } from 'preact';
import { App } from './ui/App';
import { boot, catchUp } from './ui/store';
import { watchUpdates } from './ui/update';

render(<App />, document.getElementById('app')!);
addEventListener('focus', () => void catchUp());
document.addEventListener('visibilitychange', () => { if (!document.hidden) void catchUp(); });
void boot().then(() => { if (import.meta.env.PROD) watchUpdates(); });
