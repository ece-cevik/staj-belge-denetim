import { createRoot } from 'react-dom/client';
import '@fontsource/bitter/latin-600.css';
import '@fontsource/bitter/latin-ext-600.css';
import '@fontsource/bitter/latin-700.css';
import '@fontsource/bitter/latin-ext-700.css';
import '@fontsource/source-sans-3/latin-400.css';
import '@fontsource/source-sans-3/latin-ext-400.css';
import '@fontsource/source-sans-3/latin-600.css';
import '@fontsource/source-sans-3/latin-ext-600.css';
import './arayuz/stil.css';
import { Uygulama } from './arayuz/Uygulama';

createRoot(document.getElementById('kok')!).render(<Uygulama />);
