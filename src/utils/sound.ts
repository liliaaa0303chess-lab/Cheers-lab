import type { DailyQuestTier } from './dailyAndChaos';
import type { GoldSoundPacks } from './goldRewards';

let audioCtx: AudioContext | null = null;
let masterInput: AudioNode | null = null;
let cachedWarmNoiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
      // Chaîne master chaleureuse : coupe les fréquences stridentes et adoucit les pics
      const warmthFilter = audioCtx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value = 2600;
      warmthFilter.Q.value = 0.55;

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -20;
      compressor.knee.value = 24;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.006;
      compressor.release.value = 0.2;

      warmthFilter.connect(compressor);
      compressor.connect(audioCtx.destination);
      masterInput = warmthFilter;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getDestination(ctx: AudioContext): AudioNode {
  return masterInput || ctx.destination;
}

function getWarmNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedWarmNoiseBuffer && cachedWarmNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedWarmNoiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.16));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Bruit brun/feutré double passe pour éviter tout souffle numérique
  let p1 = 0;
  let p2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    p1 = p1 * 0.72 + white * 0.28;
    p2 = p2 * 0.6 + p1 * 0.4;
    data[i] = p2 * 1.45;
  }
  cachedWarmNoiseBuffer = buffer;
  return buffer;
}

function normalizedGain(volume: number, scale = 0.16): number {
  const linear = Math.max(0, Math.min(1, volume / 100));
  return Math.pow(linear, 1.35) * scale;
}

/**
 * Simule le choc mat et boisé d'une pièce d'échecs posée sur un plateau en bois feutré.
 * Aucun balayage électronique aigu : uniquement un transitoire feutré + résonance de caisse courte.
 */
function woodKnock(
  volume: number,
  {
    delay = 0,
    bodyFreq = 128,
    transientFreq = 460,
    q = 1.15,
    duration = 0.042,
    gainScale = 0.24,
  }: {
    delay?: number;
    bodyFreq?: number;
    transientFreq?: number;
    q?: number;
    duration?: number;
    gainScale?: number;
  } = {}
) {
  const ctx = getCtx();
  if (!ctx) return;
  const vol = normalizedGain(volume, gainScale);
  if (vol <= 0.0005) return;

  const start = ctx.currentTime + delay;
  const dest = getDestination(ctx);

  // 1. Toucher feutré du bois (bruit bande étroite très court)
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getWarmNoiseBuffer(ctx);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(transientFreq, start);
  band.Q.setValueAtTime(q, start);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.0001, start);
  noiseGain.gain.linearRampToValueAtTime(vol * 0.9, start + 0.0025);
  noiseGain.gain.exponentialRampToValueAtTime(0.0004, start + Math.min(0.028, duration));

  noiseSrc.connect(band);
  band.connect(noiseGain);
  noiseGain.connect(dest);
  noiseSrc.start(start);
  noiseSrc.stop(start + 0.04);

  // 2. Résonance fixe de la table en bois (courte, sans glissement robotique)
  const bodyOsc = ctx.createOscillator();
  const bodyFilter = ctx.createBiquadFilter();
  const bodyGain = ctx.createGain();
  bodyOsc.type = 'sine';
  bodyOsc.frequency.setValueAtTime(bodyFreq, start);
  bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(55, bodyFreq * 0.82), start + duration);

  bodyFilter.type = 'lowpass';
  bodyFilter.frequency.setValueAtTime(bodyFreq * 3.2, start);

  bodyGain.gain.setValueAtTime(0.0001, start);
  bodyGain.gain.linearRampToValueAtTime(vol * 0.72, start + 0.003);
  bodyGain.gain.exponentialRampToValueAtTime(0.0004, start + duration);

  bodyOsc.connect(bodyFilter);
  bodyFilter.connect(bodyGain);
  bodyGain.connect(dest);
  bodyOsc.start(start);
  bodyOsc.stop(start + duration + 0.02);

  // 3. Petit harmonique boisé ultra-bref
  const woodyOsc = ctx.createOscillator();
  const woodyGain = ctx.createGain();
  woodyOsc.type = 'triangle';
  woodyOsc.frequency.setValueAtTime(bodyFreq * 2.15, start);
  woodyGain.gain.setValueAtTime(0.0001, start);
  woodyGain.gain.linearRampToValueAtTime(vol * 0.16, start + 0.002);
  woodyGain.gain.exponentialRampToValueAtTime(0.0004, start + 0.018);

  woodyOsc.connect(woodyGain);
  woodyGain.connect(dest);
  woodyOsc.start(start);
  woodyOsc.stop(start + 0.025);
}

interface WarmPluckOptions {
  freq: number;
  duration: number;
  volume: number;
  delay?: number;
  attack?: number;
  cutoff?: number;
  harmonicGain?: number;
  chorusMix?: number;
  type?: OscillatorType;
}

/**
 * Synthèse acoustique feutrée (marimba / piano feutré / harpe douce)
 * avec attaque souple, enveloppe naturelle et léger chœur organique.
 */
function warmPluck({
  freq,
  duration,
  volume,
  delay = 0,
  attack = 0.016,
  cutoff = 1350,
  harmonicGain = 0.14,
  chorusMix = 0.16,
  type = 'sine',
}: WarmPluckOptions) {
  const ctx = getCtx();
  if (!ctx) return;
  const vol = normalizedGain(volume, 0.14);
  if (vol <= 0.0005) return;

  const start = ctx.currentTime + delay;
  const dest = getDestination(ctx);
  const safeAttack = Math.min(Math.max(0.008, attack), duration * 0.35);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(0.5, start);
  filter.frequency.setValueAtTime(Math.max(180, cutoff), start);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(160, cutoff * 0.42),
    start + duration
  );
  filter.connect(dest);

  // Voix fondamentale
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(55, freq), start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + safeAttack);
  gain.gain.exponentialRampToValueAtTime(0.0004, start + duration);

  osc.connect(gain);
  gain.connect(filter);
  osc.start(start);
  osc.stop(start + duration + 0.03);

  // Légère 2e harmonique vite amortie (chaleur bois / harpe)
  if (harmonicGain > 0) {
    const hOsc = ctx.createOscillator();
    const hGain = ctx.createGain();
    const hDur = Math.max(0.04, duration * 0.45);
    hOsc.type = 'sine';
    hOsc.frequency.setValueAtTime(Math.max(80, freq * 2), start);
    hGain.gain.setValueAtTime(0.0001, start);
    hGain.gain.linearRampToValueAtTime(vol * harmonicGain, start + safeAttack);
    hGain.gain.exponentialRampToValueAtTime(0.0004, start + hDur);

    hOsc.connect(hGain);
    hGain.connect(filter);
    hOsc.start(start);
    hOsc.stop(start + hDur + 0.02);
  }

  // Léger désaccord organique (+2.5 Hz) pour supprimer la froideur numérique
  if (chorusMix > 0) {
    const cOsc = ctx.createOscillator();
    const cGain = ctx.createGain();
    cOsc.type = 'sine';
    cOsc.frequency.setValueAtTime(Math.max(55, freq + 1.8), start);
    cGain.gain.setValueAtTime(0.0001, start);
    cGain.gain.linearRampToValueAtTime(vol * chorusMix, start + safeAttack * 1.4);
    cGain.gain.exponentialRampToValueAtTime(0.0004, start + duration * 0.9);

    cOsc.connect(cGain);
    cGain.connect(filter);
    cOsc.start(start);
    cOsc.stop(start + duration + 0.03);
  }
}

export type ChessSoundKind =
  | 'move'
  | 'capture'
  | 'check'
  | 'power'
  | 'win'
  | 'loss'
  | 'draw'
  | 'promote'
  | 'start'
  | 'questReveal'
  | 'ultraBoxOpen';

export function playChessSound(
  kind: ChessSoundKind,
  enabled: boolean,
  volume: number,
  packs?: GoldSoundPacks,
  tierHint?: DailyQuestTier
) {
  if (!enabled || volume <= 0) return;

  if (kind === 'move') {
    if (packs?.retroMove) {
      woodKnock(volume, { bodyFreq: 190, transientFreq: 540, duration: 0.036, gainScale: 0.16 });
      warmPluck({ freq: 392, duration: 0.065, volume: volume * 0.42, cutoff: 950, harmonicGain: 0.08 });
    } else if (packs?.bambooMove) {
      woodKnock(volume, { bodyFreq: 178, transientFreq: 690, q: 1.5, duration: 0.038, gainScale: 0.22 });
    } else if (packs?.crystalMove) {
      woodKnock(volume, { bodyFreq: 138, transientFreq: 520, duration: 0.03, gainScale: 0.12 });
      warmPluck({ freq: 523.25, duration: 0.15, volume: volume * 0.48, cutoff: 1400, harmonicGain: 0.1 });
    } else {
      // Coup naturel feutrine + bois mat
      woodKnock(volume, {
        bodyFreq: 124,
        transientFreq: 460,
        q: 1.1,
        duration: 0.04,
        gainScale: 0.26,
      });
    }
  } else if (kind === 'capture') {
    if (packs?.thunderCapture) {
      woodKnock(volume, { bodyFreq: 96, transientFreq: 320, q: 0.9, duration: 0.075, gainScale: 0.3 });
      woodKnock(volume, { delay: 0.022, bodyFreq: 132, transientFreq: 480, duration: 0.05, gainScale: 0.2 });
    } else if (packs?.imperialCapture) {
      woodKnock(volume, { bodyFreq: 148, transientFreq: 610, duration: 0.046, gainScale: 0.26 });
      warmPluck({ freq: 392, duration: 0.16, volume: volume * 0.42, delay: 0.015, cutoff: 1200 });
    } else {
      // Double toucher bois net et tactile
      woodKnock(volume, {
        bodyFreq: 156,
        transientFreq: 620,
        q: 1.25,
        duration: 0.044,
        gainScale: 0.28,
      });
      woodKnock(volume, {
        delay: 0.024,
        bodyFreq: 112,
        transientFreq: 410,
        q: 1.0,
        duration: 0.032,
        gainScale: 0.16,
      });
    }
  } else if (kind === 'check') {
    if (packs?.bellCheck) {
      warmPluck({ freq: 523.25, duration: 0.24, volume: volume * 0.56, cutoff: 1450, harmonicGain: 0.12 });
      warmPluck({ freq: 659.25, duration: 0.28, volume: volume * 0.48, delay: 0.075, cutoff: 1500 });
    } else if (packs?.royalCheck) {
      warmPluck({ freq: 392, duration: 0.16, volume: volume * 0.54, cutoff: 1250 });
      warmPluck({ freq: 493.88, duration: 0.18, volume: volume * 0.52, delay: 0.07, cutoff: 1350 });
      warmPluck({ freq: 587.33, duration: 0.26, volume: volume * 0.5, delay: 0.14, cutoff: 1400 });
    } else {
      // Quinte douce au marimba feutré
      warmPluck({ freq: 293.66, duration: 0.18, volume: volume * 0.54, cutoff: 1100 });
      warmPluck({ freq: 440, duration: 0.24, volume: volume * 0.5, delay: 0.075, cutoff: 1200 });
    }
  } else if (kind === 'power') {
    if (packs?.powerArcane) {
      warmPluck({ freq: 329.63, duration: 0.16, volume: volume * 0.5, cutoff: 1250 });
      warmPluck({ freq: 440, duration: 0.18, volume: volume * 0.5, delay: 0.055, cutoff: 1350 });
      warmPluck({ freq: 523.25, duration: 0.24, volume: volume * 0.48, delay: 0.11, cutoff: 1450 });
    } else {
      warmPluck({ freq: 349.23, duration: 0.18, volume: volume * 0.52, cutoff: 1150 });
      warmPluck({ freq: 440, duration: 0.22, volume: volume * 0.48, delay: 0.065, cutoff: 1250 });
    }
  } else if (kind === 'promote') {
    warmPluck({ freq: 392, duration: 0.15, volume: volume * 0.55, cutoff: 1300 });
    warmPluck({ freq: 493.88, duration: 0.16, volume: volume * 0.55, delay: 0.065, cutoff: 1400 });
    warmPluck({ freq: 587.33, duration: 0.28, volume: volume * 0.58, delay: 0.13, cutoff: 1550 });
  } else if (kind === 'start') {
    woodKnock(volume, { bodyFreq: 118, transientFreq: 380, duration: 0.045, gainScale: 0.16 });
    warmPluck({ freq: 196, duration: 0.28, volume: volume * 0.52, attack: 0.025, cutoff: 820 });
    warmPluck({ freq: 293.66, duration: 0.34, volume: volume * 0.46, delay: 0.08, attack: 0.025, cutoff: 980 });
  } else if (kind === 'win') {
    if (packs?.grandFinale) {
      warmPluck({ freq: 261.63, duration: 0.36, volume: volume * 0.55, cutoff: 1200 });
      warmPluck({ freq: 392, duration: 0.36, volume: volume * 0.52, delay: 0.085, cutoff: 1350 });
      warmPluck({ freq: 493.88, duration: 0.38, volume: volume * 0.52, delay: 0.17, cutoff: 1450 });
      warmPluck({ freq: 587.33, duration: 0.52, volume: volume * 0.58, delay: 0.255, cutoff: 1600 });
      warmPluck({ freq: 783.99, duration: 0.56, volume: volume * 0.42, delay: 0.34, cutoff: 1700 });
    } else if (packs?.fanfareWin) {
      warmPluck({ freq: 329.63, duration: 0.22, volume: volume * 0.55, cutoff: 1250 });
      warmPluck({ freq: 392, duration: 0.24, volume: volume * 0.55, delay: 0.09, cutoff: 1350 });
      warmPluck({ freq: 493.88, duration: 0.26, volume: volume * 0.55, delay: 0.18, cutoff: 1450 });
      warmPluck({ freq: 659.25, duration: 0.48, volume: volume * 0.56, delay: 0.27, cutoff: 1600 });
    } else {
      // Accord chaleureux bois & harpe majeure 9e
      warmPluck({ freq: 261.63, duration: 0.3, volume: volume * 0.52, cutoff: 1150 });
      warmPluck({ freq: 329.63, duration: 0.32, volume: volume * 0.52, delay: 0.08, cutoff: 1250 });
      warmPluck({ freq: 392, duration: 0.36, volume: volume * 0.54, delay: 0.16, cutoff: 1350 });
      warmPluck({ freq: 587.33, duration: 0.46, volume: volume * 0.5, delay: 0.24, cutoff: 1500 });
    }
  } else if (kind === 'loss') {
    // Deux notes graves feutrées et douces (jamais agressive)
    warmPluck({ freq: 220, duration: 0.28, volume: volume * 0.48, attack: 0.028, cutoff: 720, harmonicGain: 0.06 });
    warmPluck({ freq: 164.81, duration: 0.42, volume: volume * 0.44, delay: 0.16, attack: 0.032, cutoff: 620, harmonicGain: 0.04 });
  } else if (kind === 'draw') {
    if (packs?.drawHarp) {
      warmPluck({ freq: 293.66, duration: 0.24, volume: volume * 0.5, cutoff: 1150 });
      warmPluck({ freq: 349.23, duration: 0.26, volume: volume * 0.5, delay: 0.09, cutoff: 1200 });
      warmPluck({ freq: 440, duration: 0.34, volume: volume * 0.48, delay: 0.18, cutoff: 1300 });
    } else {
      warmPluck({ freq: 293.66, duration: 0.24, volume: volume * 0.48, cutoff: 1050 });
      warmPluck({ freq: 440, duration: 0.3, volume: volume * 0.45, delay: 0.12, cutoff: 1150 });
    }
  } else if (kind === 'questReveal') {
    if (tierHint === 'ultra') {
      warmPluck({ freq: 392, duration: 0.28, volume: volume * 0.56, cutoff: 1450 });
      warmPluck({ freq: 493.88, duration: 0.3, volume: volume * 0.56, delay: 0.07, cutoff: 1550 });
      warmPluck({ freq: 587.33, duration: 0.35, volume: volume * 0.58, delay: 0.14, cutoff: 1650 });
      warmPluck({ freq: 783.99, duration: 0.52, volume: volume * 0.52, delay: 0.22, cutoff: 1850 });
    } else if (tierHint === 'extreme') {
      warmPluck({ freq: 349.23, duration: 0.24, volume: volume * 0.54, cutoff: 1350 });
      warmPluck({ freq: 440, duration: 0.26, volume: volume * 0.54, delay: 0.075, cutoff: 1450 });
      warmPluck({ freq: 587.33, duration: 0.38, volume: volume * 0.54, delay: 0.15, cutoff: 1550 });
    } else if (tierHint === 'medium') {
      warmPluck({ freq: 329.63, duration: 0.22, volume: volume * 0.52, cutoff: 1250 });
      warmPluck({ freq: 493.88, duration: 0.32, volume: volume * 0.52, delay: 0.08, cutoff: 1400 });
    } else {
      warmPluck({ freq: 392, duration: 0.26, volume: volume * 0.5, cutoff: 1180 });
    }
  } else if (kind === 'ultraBoxOpen') {
    warmPluck({ freq: 261.63, duration: 0.42, volume: volume * 0.45, cutoff: 1200 });
    warmPluck({ freq: 329.63, duration: 0.42, volume: volume * 0.48, delay: 0.24, cutoff: 1350 });
    warmPluck({ freq: 392, duration: 0.42, volume: volume * 0.52, delay: 0.48, cutoff: 1500 });
    warmPluck({ freq: 523.25, duration: 0.45, volume: volume * 0.54, delay: 0.72, cutoff: 1650 });
    warmPluck({ freq: 659.25, duration: 0.52, volume: volume * 0.56, delay: 0.96, cutoff: 1800 });
    warmPluck({ freq: 783.99, duration: 0.7, volume: volume * 0.58, delay: 1.22, cutoff: 2000 });
  }
}

export function playGoldRewardPreview(effectId: string, volume: number) {
  const safeVol = Math.max(30, volume || 65);
  if (effectId === 'sound_crystal_move') {
    playChessSound('move', true, safeVol, { crystalMove: true });
  } else if (effectId === 'sound_bamboo_move') {
    playChessSound('move', true, safeVol, { bambooMove: true });
  } else if (effectId === 'sound_retro_move') {
    playChessSound('move', true, safeVol, { retroMove: true });
  } else if (effectId === 'sound_imperial_capture') {
    playChessSound('capture', true, safeVol, { imperialCapture: true });
  } else if (effectId === 'sound_thunder_capture') {
    playChessSound('capture', true, safeVol, { thunderCapture: true });
  } else if (effectId === 'sound_royal_check') {
    playChessSound('check', true, safeVol, { royalCheck: true });
  } else if (effectId === 'sound_bell_check') {
    playChessSound('check', true, safeVol, { bellCheck: true });
  } else if (effectId === 'sound_fanfare_win') {
    playChessSound('win', true, safeVol, { fanfareWin: true });
  } else if (effectId === 'sound_grand_finale') {
    playChessSound('win', true, safeVol, { grandFinale: true });
  } else if (effectId === 'sound_power_arcane') {
    playChessSound('power', true, safeVol, { powerArcane: true });
  } else if (effectId === 'sound_promo_chime') {
    playChessSound('promote', true, safeVol);
  } else if (effectId === 'sound_clock_tick') {
    woodKnock(safeVol, { bodyFreq: 210, transientFreq: 760, q: 1.5, duration: 0.02, gainScale: 0.14 });
  } else if (effectId === 'sound_draw_harp') {
    playChessSound('draw', true, safeVol, { drawHarp: true });
  } else if (effectId === 'sound_start_gong') {
    playChessSound('start', true, safeVol);
  } else {
    playChessSound('power', true, safeVol, { powerArcane: true });
  }
}
