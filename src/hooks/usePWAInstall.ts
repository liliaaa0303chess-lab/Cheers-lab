import { useEffect, useState } from 'react';
import { getPublicAppUrl } from '../utils/appUrl';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __deferredPwaPrompt?: BeforeInstallPromptEvent | null;
  }
}

const PWA_INSTALLED_STORAGE_KEY = 'chesslab_pwa_installed';
const PWA_INSTALLED_EVENT = 'chesslab-pwa-installed-updated';

function readStoredInstalledFlag(): boolean {
  try {
    return localStorage.getItem(PWA_INSTALLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markPwaInstalledFlag(): void {
  try {
    localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
}

function detectStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const isDisplayModeInstalled =
      Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
      Boolean(window.matchMedia?.('(display-mode: window-controls-overlay)')?.matches) ||
      Boolean(window.matchMedia?.('(display-mode: minimal-ui)')?.matches) ||
      Boolean(window.matchMedia?.('(display-mode: fullscreen)')?.matches);
    const isIosStandalone =
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const isAndroidAppReferrer =
      typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
    return isDisplayModeInstalled || isIosStandalone || isAndroidAppReferrer;
  } catch {
    return false;
  }
}

function computeInitialInstalledState(): boolean {
  if (typeof window === 'undefined') return false;
  const standalone = detectStandaloneDisplay();
  if (standalone) {
    markPwaInstalledFlag();
    return true;
  }
  return readStoredInstalledFlag();
}

export function confirmPwaAlreadyInstalled(): void {
  markPwaInstalledFlag();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PWA_INSTALLED_EVENT));
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__deferredPwaPrompt || null : null
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => computeInitialInstalledState());
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    let mounted = true;

    const syncInstalledState = () => {
      if (!mounted) return;
      const standalone = detectStandaloneDisplay();
      if (standalone) {
        markPwaInstalledFlag();
      }
      if (standalone || readStoredInstalledFlag()) {
        setIsInstalled(true);
      }

      const nav = window.navigator as Navigator & {
        getInstalledRelatedApps?: () => Promise<Array<{ platform?: string; url?: string }>>;
      };
      if (typeof nav.getInstalledRelatedApps === 'function') {
        void nav
          .getInstalledRelatedApps()
          .then((apps) => {
            if (mounted && Array.isArray(apps) && apps.length > 0) {
              markPwaInstalledFlag();
              setIsInstalled(true);
            }
          })
          .catch(() => {});
      }
    };

    syncInstalledState();

    const userAgent = (window.navigator?.userAgent || '').toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));
    setIsAndroid(/android/.test(userAgent));
    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    if (window.__deferredPwaPrompt) {
      setDeferredPrompt(window.__deferredPwaPrompt);
    }

    const syncFromWindow = () => {
      if (window.__deferredPwaPrompt) {
        setDeferredPrompt(window.__deferredPwaPrompt);
      }
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__deferredPwaPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      window.__deferredPwaPrompt = null;
      markPwaInstalledFlag();
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncInstalledState();
      }
    };

    const standaloneMq = window.matchMedia?.('(display-mode: standalone)');
    const onDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        markPwaInstalledFlag();
        setIsInstalled(true);
      }
    };

    window.addEventListener('pwa-prompt-ready', syncFromWindow);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener(PWA_INSTALLED_EVENT, syncInstalledState);
    window.addEventListener('focus', syncInstalledState);
    document.addEventListener('visibilitychange', handleVisibility);
    standaloneMq?.addEventListener?.('change', onDisplayModeChange);

    return () => {
      mounted = false;
      window.removeEventListener('pwa-prompt-ready', syncFromWindow);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(PWA_INSTALLED_EVENT, syncInstalledState);
      window.removeEventListener('focus', syncInstalledState);
      document.removeEventListener('visibilitychange', handleVisibility);
      standaloneMq?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  const install = async () => {
    const targetPrompt = deferredPrompt || window.__deferredPwaPrompt || null;
    if (!targetPrompt) return false;
    await targetPrompt.prompt();
    const { outcome } = await targetPrompt.userChoice;
    if (outcome === 'accepted') {
      window.__deferredPwaPrompt = null;
      markPwaInstalledFlag();
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const directInstallUrl =
    typeof window !== 'undefined' ? `${getPublicAppUrl()}/?install=1` : '';

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isAndroid,
    isInIframe,
    directInstallUrl,
    install,
  };
}
