import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface VictoryEffectsProps {
  active: boolean;
  confettiEnabled: boolean;
  starburstEnabled: boolean;
  signatureMateEnabled: boolean;
  fireworksEnabled?: boolean;
  goldenTrophyEnabled?: boolean;
  mythicFlashEnabled?: boolean;
  imperialAuraEnabled?: boolean;
  extraColors?: string[];
}

const COLORS = [
  '#fbbf24',
  '#38bdf8',
  '#34d399',
  '#f472b6',
  '#a78bfa',
  '#fb7185',
];

const FIREWORK_CENTERS = [
  { left: '20%', top: '26%', color: '#fbbf24', delay: '0s' },
  { left: '80%', top: '22%', color: '#38bdf8', delay: '0.35s' },
  { left: '50%', top: '18%', color: '#f472b6', delay: '0.7s' },
  { left: '32%', top: '68%', color: '#34d399', delay: '1.0s' },
  { left: '72%', top: '65%', color: '#a78bfa', delay: '0.55s' },
];

const MAX_VICTORY_EFFECTS_MS = 5000;
const VICTORY_FADEOUT_START_MS = 4300;

export const VictoryEffects: React.FC<VictoryEffectsProps> = ({
  active,
  confettiEnabled,
  starburstEnabled,
  signatureMateEnabled,
  fireworksEnabled = false,
  goldenTrophyEnabled = false,
  mythicFlashEnabled = false,
  imperialAuraEnabled = false,
  extraColors = [],
}) => {
  const anyEnabled =
    confettiEnabled ||
    starburstEnabled ||
    signatureMateEnabled ||
    fireworksEnabled ||
    goldenTrophyEnabled ||
    mythicFlashEnabled ||
    imperialAuraEnabled;

  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [isPageVisible, setIsPageVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible'
  );
  const visibleElapsedRef = useRef(0);
  const visibleSinceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active || !anyEnabled) {
      setVisible(false);
      setFadingOut(false);
      visibleElapsedRef.current = 0;
      visibleSinceRef.current = null;
      return;
    }

    setVisible(true);
    setFadingOut(false);
    visibleElapsedRef.current = 0;
    visibleSinceRef.current = null;

    let rafId: number | null = null;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let stopTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const clearTimers = () => {
      if (fadeTimer) {
        clearTimeout(fadeTimer);
        fadeTimer = null;
      }
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
    };

    const scheduleFromElapsed = () => {
      clearTimers();
      if (cancelled) return;
      const elapsed = visibleElapsedRef.current;
      const remainingFade = Math.max(0, VICTORY_FADEOUT_START_MS - elapsed);
      const remainingStop = Math.max(0, MAX_VICTORY_EFFECTS_MS - elapsed);

      if (remainingFade === 0) {
        setFadingOut(true);
      } else {
        fadeTimer = setTimeout(() => {
          if (!cancelled) setFadingOut(true);
        }, remainingFade);
      }

      if (remainingStop === 0) {
        setVisible(false);
      } else {
        stopTimer = setTimeout(() => {
          if (!cancelled) setVisible(false);
        }, remainingStop);
      }
    };

    const startVisibleClock = () => {
      if (cancelled || visibleSinceRef.current !== null) return;
      // Attendre le premier frame peint pendant que l'écran est visible
      rafId = requestAnimationFrame(() => {
        if (cancelled) return;
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        visibleSinceRef.current = performance.now();
        scheduleFromElapsed();
      });
    };

    const pauseVisibleClock = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (visibleSinceRef.current !== null) {
        visibleElapsedRef.current += Math.max(0, performance.now() - visibleSinceRef.current);
        visibleSinceRef.current = null;
      }
      clearTimers();
    };

    const handleVisibilityChange = () => {
      const nowVisible = document.visibilityState === 'visible';
      setIsPageVisible(nowVisible);
      if (nowVisible) {
        startVisibleClock();
      } else {
        pauseVisibleClock();
      }
    };

    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      setIsPageVisible(true);
      startVisibleClock();
    } else {
      setIsPageVisible(false);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    return () => {
      cancelled = true;
      pauseVisibleClock();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    };
  }, [active, anyEnabled]);

  const palette = useMemo(
    () => (extraColors.length > 0 ? [...COLORS, ...extraColors] : COLORS),
    [extraColors]
  );

  const particles = useMemo(() => {
    const count = imperialAuraEnabled
      ? 52
      : signatureMateEnabled || fireworksEnabled
        ? 42
        : starburstEnabled || goldenTrophyEnabled
          ? 32
          : 24;
    return Array.from({ length: count }, (_, idx) => {
      const left = ((idx * 37 + 11) % 94) + 3;
      const delay = ((idx * 7) % 8) * 0.045;
      const duration = 1.85 + ((idx * 13) % 7) * 0.2;
      const color = palette[idx % palette.length];
      const isTrophy = goldenTrophyEnabled && idx % 6 === 0;
      const isCrown = goldenTrophyEnabled && idx % 6 === 3;
      const isStar =
        !isTrophy &&
        !isCrown &&
        (starburstEnabled || signatureMateEnabled || imperialAuraEnabled) &&
        idx % 3 === 0;
      return { idx, left, delay, duration, color, isStar, isTrophy, isCrown };
    });
  }, [
    palette,
    starburstEnabled,
    signatureMateEnabled,
    fireworksEnabled,
    goldenTrophyEnabled,
    imperialAuraEnabled,
  ]);

  if (!active || !anyEnabled || !visible || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[9999] overflow-hidden transition-opacity duration-700 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {(signatureMateEnabled || mythicFlashEnabled || imperialAuraEnabled) && (
        <div
          className={`absolute inset-0 animate-pulse ${
            imperialAuraEnabled
              ? 'bg-radial from-amber-300/25 via-amber-500/10 to-transparent'
              : 'bg-radial from-amber-400/20 via-transparent to-transparent'
          }`}
          style={{ animationPlayState: isPageVisible ? 'running' : 'paused' }}
        />
      )}

      {imperialAuraEnabled && (
        <>
          <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-amber-400/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-amber-400/25 to-transparent" />
        </>
      )}

      {fireworksEnabled &&
        FIREWORK_CENTERS.map((fw, idx) => (
          <div
            key={idx}
            className="absolute w-28 h-28 rounded-full border-2 border-dashed animate-firework-burst motion-reduce:hidden"
            style={{
              left: fw.left,
              top: fw.top,
              borderColor: fw.color,
              animationDelay: fw.delay,
              animationPlayState: isPageVisible ? 'running' : 'paused',
            }}
          />
        ))}

      {particles.map((p) => (
        <span
          key={p.idx}
          className="absolute top-[-16px] select-none animate-confetti-fall motion-reduce:hidden"
          style={{
            left: `${p.left}%`,
            color: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            animationPlayState: isPageVisible ? 'running' : 'paused',
          }}
        >
          {p.isTrophy ? (
            <span className="text-base">🏆</span>
          ) : p.isCrown ? (
            <span className="text-base">👑</span>
          ) : p.isStar ? (
            <span className="text-base">✦</span>
          ) : (
            <span
              className="block w-2.5 h-3.5 rounded-xs"
              style={{ backgroundColor: p.color }}
            />
          )}
        </span>
      ))}
    </div>,
    document.body
  );
};
