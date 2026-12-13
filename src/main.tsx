import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from './i18n/LanguageProvider';
import { App } from './App';
import './styles.css';

async function mount() {
  if (import.meta.env.DEV && location.search === '?demo') {
    const { demo } = await import('./desktop');
    if (demo) (await import('./demo')).startDemo();
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </StrictMode>,
  );
}
void mount();
