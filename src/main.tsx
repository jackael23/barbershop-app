import { createRoot } from 'react-dom/client';
import '@fontsource-variable/unbounded/wght.css';
import '@fontsource-variable/onest/wght.css';
import './styles.css';
import { App } from './App';
import { firebaseConfig } from './firebaseConfig';
import { connect } from './lib/backend';

const root = createRoot(document.getElementById('root')!);
connect(firebaseConfig).then((ok) => root.render(ok ? <App /> : (
  <main className="page"><h1>Kulang pa ang setup</h1><p>Ilagay ang Firebase config sa <code>src/firebaseConfig.ts</code>. Nasa README ang mga hakbang.</p></main>
)));
