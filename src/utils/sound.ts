import type { GoldSoundPacks } from './goldRewards';

let audioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.14));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  // Bruit légèrement adouci (moyenne glissante simple) pour éviter le sifflement sec
  let prev = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    prev = prev * 0.55 + white * 0.45;
    data[i] = prev;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

function normalizedGain(volume: number, scale = 0.2): number {
  const linear = Math.max(0, Math.min(1, volume / 100));
  // Courbe douce plus agréable à faible et fort volume
  return Math.pow(linear, 1.25) * scale;
}

interface SoftToneOptions {
  freq: number;
  duration: number;
  volume: number;
  type?: OscillatorType;
  delay?: number;
  endFreq?: number;
  attack?: number;
  cutoff?: number;
  endCutoff?: number;
  overtoneGain?: number;
}

/**
 * Synthèse douce avec attaque progressive (anti-clic) et filtre passe-bas chaleureux
 * pour éviter les sonorités brutes et robotiques.
 */
function softTone({
  freq,
  duration,
  volume,
  type = 'sine',
  delay = 0,
  endFreq,
  attack = 0.014,
  cutoff = 1500,
  endCutoff,
  overtoneGain = 0,
}: SoftToneOptions) {
  const ctx = getCtx();
  if (!ctx) return;
  const vol = normalizedGain(volume);
  if (vol <= 0.0008) return;

  const start = ctx.currentTime + delay;
  const safeAttack = Math.min(attack, duration * 0.35);
  const stopAt = start + duration + 0.025;

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(40, freq), start);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
  }

  filter.type = 'lowpass';
  filter.Q.setValueAtTime(0.65, start);
  filter.frequency.setValueAtTime(Math.max(120, cutoff), start);
  if (endCutoff && endCutoff !== cutoff) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, endCutoff), start + duration);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + safeAttack);
  gain.gain.exponentialRampToValueAtTime(0.0006, start + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(stopAt);

  if (overtoneGain > 0) {
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(Math.max(60, freq * 2), start);
    if (endFreq && endFreq !== freq) {
      subOsc.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq * 2), start + duration);
    }
    const overDur = Math.max(0.04, duration * 0.7);
    subGain.gain.setValueAtTime(0.0001, start);
    subGain.gain.linearRampToValueAtTime(vol * overtoneGain, start + safeAttack);
    subGain.gain.exponentialRampToValueAtTime(0.0005, start + overDur);

    subOsc.connect(subGain);
    subGain.connect(filter);

    subOsc.start(start);
    subOsc.stop(start + overDur + 0.02);
  }
}

/**
 * Petit impact acoustique feutré (bruit filtré très court) pour imiter une pièce en bois sur l’échiquier.
 */
function woodTransient(
  volume: number,
  {
    delay = 0,
    duration = 0.032,
    centerFreq = 680,
    q = 1.4,
    gainScale = 0.22,
  }: {
    delay?: number;
    duration?: number;
    centerFreq?: number;
    q?: number;
    gainScale?: number;
  } = {}
) {
  const ctx = getCtx();
  if (!ctx) return;
  const vol = normalizedGain(volume, gainScale);
  if (vol <= 0.0008) return;

  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(centerFreq, start);
  filter.Q.setValueAtTime(q, start);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0006, start + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(start);
  source.stop(start + duration + 0.015);
}

export function playChessSound(
  kind: 'move' | 'capture' | 'check' | 'power' | 'win' | 'loss' | 'draw' | 'promote' | 'start',
  enabled: boolean,
  volume: number,
  packs?: GoldSoundPacks
) {
  if (!enabled || volume <= 0) return;

  if (kind === 'move') {
    if (packs?.retroMove) {
      // Style arcade adouci (onde triangle filtrée sans stridence)
      softTone({ freq: 340, duration: 0.045, type: 'triangle', volume: volume * 0.6, attack: 0.006, cutoff: 1150 });
      softTone({ freq: 480, duration: 0.055, type: 'triangle', volume: volume * 0.5, delay: 0.028, attack: 0.006, cutoff: 1250 });
    } else if (packs?.bambooMove) {
      woodTransient(volume, { duration: 0.026, centerFreq: 860, q: 1.8, gainScale: 0.16 });
      softTone({ freq: 295, endFreq: 175, duration: 0.075, type: 'sine', volume: volume * 0.85, attack: 0.005, cutoff: 1100 });
    } else if (packs?.crystalMove) {
      softTone({ freq: 523.25, duration: 0.1, type: 'sine', volume: volume * 0.65, attack: 0.01, cutoff: 2100 });
      softTone({ freq: 783.99, duration: 0.12, type: 'sine', volume: volume * 0.45, delay: 0.022, attack: 0.01, cutoff: 2200 });
    } else {
      // Coup naturel bois & feutrine
      woodTransient(volume, { duration: 0.028, centerFreq: 620, q: 1.2, gainScale: 0.18 });
      softTone({
        freq: 175,
        endFreq: 86,
        duration: 0.065,
        type: 'sine',
        volume: volume * 0.9,
        attack: 0.004,
        cutoff: 720,
      });
    }
  } else if (kind === 'capture') {
    if (packs?.thunderCapture) {
      woodTransient(volume, { duration: 0.055, centerFreq: 320, q: 0.9, gainScale: 0.25 });
      softTone({ freq: 115, endFreq: 48, duration: 0.17, type: 'sine', volume: volume * 1.05, attack: 0.006, cutoff: 420 });
      softTone({ freq: 172, endFreq: 74, duration: 0.12, type: 'triangle', volume: volume * 0.45, delay: 0.015, attack: 0.008, cutoff: 540 });
    } else if (packs?.imperialCapture) {
      woodTransient(volume, { duration: 0.036, centerFreq: 560, q: 1.1, gainScale: 0.2 });
      softTone({ freq: 150, endFreq: 72, duration: 0.12, type: 'sine', volume: volume * 0.95, attack: 0.005, cutoff: 680 });
      softTone({ freq: 392, duration: 0.11, type: 'sine', volume: volume * 0.5, delay: 0.022, attack: 0.01, cutoff: 1400 });
      softTone({ freq: 587.33, duration: 0.12, type: 'sine', volume: volume * 0.35, delay: 0.045, attack: 0.012, cutoff: 1600 });
    } else {
      // Prise chaude et nette en bois (sans dent de scie)
      woodTransient(volume, { duration: 0.034, centerFreq: 780, q: 1.3, gainScale: 0.22 });
      softTone({ freq: 195, endFreq: 76, duration: 0.085, type: 'sine', volume: volume * 0.95, attack: 0.004, cutoff: 820 });
      woodTransient(volume, { delay: 0.026, duration: 0.024, centerFreq: 480, q: 1.0, gainScale: 0.14 });
    }
  } else if (kind === 'check') {
    if (packs?.bellCheck) {
      softTone({ freq: 659.25, duration: 0.18, type: 'sine', volume: volume * 0.72, attack: 0.012, cutoff: 2000, overtoneGain: 0.14 });
      softTone({ freq: 987.77, duration: 0.22, type: 'sine', volume: volume * 0.55, delay: 0.065, attack: 0.014, cutoff: 2100 });
    } else if (packs?.royalCheck) {
      softTone({ freq: 440, duration: 0.11, type: 'sine', volume: volume * 0.75, attack: 0.012, cutoff: 1600, overtoneGain: 0.12 });
      softTone({ freq: 554.37, duration: 0.12, type: 'sine', volume: volume * 0.75, delay: 0.075, attack: 0.012, cutoff: 1600 });
      softTone({ freq: 659.25, duration: 0.18, type: 'sine', volume: volume * 0.75, delay: 0.15, attack: 0.014, cutoff: 1700 });
    } else {
      softTone({ freq: 493.88, duration: 0.12, type: 'sine', volume: volume * 0.75, attack: 0.014, cutoff: 1500 });
      softTone({ freq: 659.25, duration: 0.16, type: 'sine', volume: volume * 0.7, delay: 0.08, attack: 0.014, cutoff: 1600 });
    }
  } else if (kind === 'power') {
    if (packs?.powerArcane) {
      softTone({ freq: 392, duration: 0.1, type: 'sine', volume: volume * 0.65, attack: 0.016, cutoff: 1700 });
      softTone({ freq: 493.88, duration: 0.11, type: 'sine', volume: volume * 0.68, delay: 0.055, attack: 0.016, cutoff: 1800 });
      softTone({ freq: 587.33, duration: 0.12, type: 'sine', volume: volume * 0.68, delay: 0.11, attack: 0.016, cutoff: 1900 });
      softTone({ freq: 783.99, duration: 0.2, type: 'sine', volume: volume * 0.6, delay: 0.165, attack: 0.018, cutoff: 2000 });
    } else {
      softTone({ freq: 392, duration: 0.11, type: 'sine', volume: volume * 0.72, attack: 0.018, cutoff: 1500 });
      softTone({ freq: 523.25, duration: 0.16, type: 'sine', volume: volume * 0.7, delay: 0.065, attack: 0.018, cutoff: 1650 });
    }
  } else if (kind === 'promote') {
    softTone({ freq: 440, duration: 0.11, type: 'sine', volume: volume * 0.75, attack: 0.012, cutoff: 1650, overtoneGain: 0.12 });
    softTone({ freq: 554.37, duration: 0.11, type: 'sine', volume: volume * 0.75, delay: 0.07, attack: 0.012, cutoff: 1750 });
    softTone({ freq: 880, duration: 0.2, type: 'sine', volume: volume * 0.7, delay: 0.14, attack: 0.015, cutoff: 1900 });
  } else if (kind === 'start') {
    softTone({ freq: 196, duration: 0.22, type: 'sine', volume: volume * 0.72, attack: 0.025, cutoff: 950, overtoneGain: 0.1 });
    softTone({ freq: 293.66, duration: 0.26, type: 'sine', volume: volume * 0.6, delay: 0.075, attack: 0.025, cutoff: 1200 });
  } else if (kind === 'win') {
    if (packs?.grandFinale) {
      softTone({ freq: 440, duration: 0.14, type: 'sine', volume: volume * 0.75, attack: 0.014, cutoff: 1700, overtoneGain: 0.14 });
      softTone({ freq: 554.37, duration: 0.14, type: 'sine', volume: volume * 0.75, delay: 0.1, attack: 0.014, cutoff: 1800 });
      softTone({ freq: 659.25, duration: 0.14, type: 'sine', volume: volume * 0.75, delay: 0.2, attack: 0.014, cutoff: 1850 });
      softTone({ freq: 880, duration: 0.42, type: 'sine', volume: volume * 0.78, delay: 0.3, attack: 0.018, cutoff: 2000, overtoneGain: 0.1 });
      softTone({ freq: 659.25, duration: 0.38, type: 'sine', volume: volume * 0.5, delay: 0.3, attack: 0.02, cutoff: 1700 });
      softTone({ freq: 1108.73, duration: 0.36, type: 'sine', volume: volume * 0.4, delay: 0.31, attack: 0.022, cutoff: 2100 });
    } else if (packs?.fanfareWin) {
      softTone({ freq: 440, duration: 0.13, type: 'sine', volume: volume * 0.75, attack: 0.014, cutoff: 1650, overtoneGain: 0.12 });
      softTone({ freq: 554.37, duration: 0.13, type: 'sine', volume: volume * 0.75, delay: 0.095, attack: 0.014, cutoff: 1750 });
      softTone({ freq: 659.25, duration: 0.13, type: 'sine', volume: volume * 0.75, delay: 0.19, attack: 0.014, cutoff: 1800 });
      softTone({ freq: 880, duration: 0.34, type: 'sine', volume: volume * 0.75, delay: 0.285, attack: 0.018, cutoff: 1950 });
      softTone({ freq: 659.25, duration: 0.32, type: 'sine', volume: volume * 0.48, delay: 0.285, attack: 0.02, cutoff: 1650 });
    } else {
      softTone({ freq: 392, duration: 0.13, type: 'sine', volume: volume * 0.75, attack: 0.014, cutoff: 1550, overtoneGain: 0.1 });
      softTone({ freq: 493.88, duration: 0.13, type: 'sine', volume: volume * 0.75, delay: 0.095, attack: 0.014, cutoff: 1650 });
      softTone({ freq: 587.33, duration: 0.26, type: 'sine', volume: volume * 0.75, delay: 0.19, attack: 0.016, cutoff: 1750 });
    }
  } else if (kind === 'loss') {
    softTone({ freq: 329.63, duration: 0.16, type: 'sine', volume: volume * 0.72, attack: 0.02, cutoff: 1100 });
    softTone({ freq: 246.94, duration: 0.28, type: 'sine', volume: volume * 0.68, delay: 0.14, attack: 0.022, cutoff: 950 });
  } else if (kind === 'draw') {
    if (packs?.drawHarp) {
      softTone({ freq: 349.23, duration: 0.15, type: 'sine', volume: volume * 0.68, attack: 0.016, cutoff: 1500 });
      softTone({ freq: 440, duration: 0.15, type: 'sine', volume: volume * 0.68, delay: 0.09, attack: 0.016, cutoff: 1600 });
      softTone({ freq: 523.25, duration: 0.22, type: 'sine', volume: volume * 0.64, delay: 0.18, attack: 0.018, cutoff: 1700 });
    } else {
      softTone({ freq: 349.23, duration: 0.15, type: 'sine', volume: volume * 0.7, attack: 0.018, cutoff: 1350 });
      softTone({ freq: 440, duration: 0.18, type: 'sine', volume: volume * 0.65, delay: 0.13, attack: 0.018, cutoff: 1400 });
    }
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
    woodTransient(safeVol, { duration: 0.022, centerFreq: 980, q: 1.8, gainScale: 0.15 });
    softTone({ freq: 660, duration: 0.036, type: 'sine', volume: safeVol * 0.45, attack: 0.004, cutoff: 1200 });
  } else if (effectId === 'sound_draw_harp') {
    playChessSound('draw', true, safeVol, { drawHarp: true });
  } else if (effectId === 'sound_start_gong') {
    playChessSound('start', true, safeVol);
  } else {
    playChessSound('power', true, safeVol, { powerArcane: true });
  }
}
