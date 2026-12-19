import { render } from 'preact';
import { App } from './app';
import { startPwa } from './platform/pwa';
import { installUnlock } from './platform/sound';
import './styles.css';

render(<App />, document.getElementById('app')!);
startPwa();
installUnlock();
