import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

(window as Window & {__ZAMANNEGAR_MOUNTED__?: boolean}).__ZAMANNEGAR_MOUNTED__ = true;

createRoot(document.getElementById('root')!).render(<App />);
