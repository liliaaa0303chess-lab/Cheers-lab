import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import App from './App.tsx';
import './index.css';

// Prevent unhandled async rejections, stale chunk preload errors, or SW errors from causing a blank screen
if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (ev) => {
    console.warn('Async warning:', ev.reason);
    ev.preventDefault();
  });

  window.addEventListener('vite:preloadError', (ev) => {
    ev.preventDefault();
    try {
      const key = 'chesslab_chunk_reload_ts';
      const last = Number(sessionStorage.getItem(key) || '0');
      if (!last || Date.now() - last > 30_000) {
        sessionStorage.setItem(key, String(Date.now()));
        if (typeof caches !== 'undefined') {
          void caches
            .keys()
            .then((names) => Promise.all(names.map((n) => caches.delete(n))))
            .finally(() => window.location.reload());
          return;
        }
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
}

try {
  registerSW({
    immediate: true,
    onRegisterError(err) {
      console.warn('PWA registration skipped:', err);
    },
  });
} catch (err) {
  console.warn('PWA registration unavailable:', err);
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
