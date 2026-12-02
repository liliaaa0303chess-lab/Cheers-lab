import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __CHESSLAB_MOUNTED__?: boolean;
    __chessLabHardReload?: () => void;
  }
}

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
      if (!last || Date.now() - last > 20_000) {
        sessionStorage.setItem(key, String(Date.now()));
        if (window.__chessLabHardReload) {
          window.__chessLabHardReload();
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
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    registerSW({
      immediate: true,
      onRegisterError(err) {
        console.warn('PWA registration skipped:', err);
      },
    });
  }
} catch (err) {
  console.warn('PWA registration unavailable:', err);
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
  if (typeof window !== 'undefined') {
    window.__CHESSLAB_MOUNTED__ = true;
  }
}
