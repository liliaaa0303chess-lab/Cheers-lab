import React, { useMemo } from 'react';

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
  { left: '80%', top: '22%', color: '#38bdf8', delay: '0.45s' },
  { left: '50%', top: '18%', color: '#f472b6', delay: '0.9s' },
  { left: '32%', top: '68%', color: '#34d399', delay: '1.2s' },
  { left: '72%', top: '65%', color: '#a78bfa', delay: '0.7s' },
];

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
      const delay = ((idx * 17) % 10) * 0.08;
      const duration = 1.9 + ((idx * 13) % 7) * 0.22;
      const color = palette[idx % palette.length];
      const isTrophy = goldenTrophyEnabled && idx % 6 === 0;
      const isCrown = goldenTrophyEnabled && idx % 6 === 3;
      const isStar = !isTrophy && !isCrown && (starburstEnabled || signatureMateEnabled || imperialAuraEnabled) && idx % 3 === 0;
      return { idx, left, delay, duration, color, isStar, isTrophy, isCrown };
    });
  }, [palette, starburstEnabled, signatureMateEnabled, fireworksEnabled, goldenTrophyEnabled, imperialAuraEnabled]);

  if (!active || !anyEnabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {(signatureMateEnabled || mythicFlashEnabled || imperialAuraEnabled) && (
        <div
          className={`absolute inset-0 animate-pulse ${
            imperialAuraEnabled
              ? 'bg-radial from-amber-300/25 via-amber-500/10 to-transparent'
              : 'bg-radial from-amber-400/20 via-transparent to-transparent'
          }`}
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
            }}
          />
        ))}

      {particles.map((p) => (
        <span
          key={p.idx}
          className="absolute top-[-24px] select-none animate-confetti-fall motion-reduce:hidden"
          style={{
            left: `${p.left}%`,
            color: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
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
    </div>
  );
};
