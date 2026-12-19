import { render } from 'preact';
import { App } from './app';
import { startPwa } from './platform/pwa';
import './styles.css';

render(<App />, document.getElementById('app')!);
startPwa();
