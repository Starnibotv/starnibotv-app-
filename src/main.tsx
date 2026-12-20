import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    });
  } else {
    // Unregister stale dev service workers and clear old caches so Vite modules never mix hashes
    void navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => void reg.unregister());
    });
    if ('caches' in window) {
      void caches.keys().then((keys) => {
        keys
          .filter((k) => k.startsWith('starnibo-football-tv-'))
          .forEach((k) => void caches.delete(k));
      });
    }
  }
}

createRoot(document.getElementById('root')!).render(<App />);
