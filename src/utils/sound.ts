import type { GoldSoundPacks } from './goldRewards';

let audioCtx: AudioContext | null = null;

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

function beep(
  freq: number,
  duration: number,
  type: OscillatorType,
  volume: number,
  delay = 0,
  endFreq?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  const vol = Math.max(0, Math.min(1, volume / 100)) * 0.25;
  if (vol <= 0.001) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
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
      beep(380, 0.035, 'square', volume * 0.5);
      beep(520, 0.04, 'square', volume * 0.4, 0.025);
    } else if (packs?.bambooMove) {
      beep(310, 0.055, 'sine', volume * 0.9, 0, 210);
    } else if (packs?.crystalMove) {
      beep(520, 0.055, 'sine', volume * 0.85);
      beep(880, 0.065, 'triangle', volume * 0.55, 0.02);
    } else {
      beep(240, 0.06, 'triangle', volume);
    }
  } else if (kind === 'capture') {
    if (packs?.thunderCapture) {
      beep(115, 0.14, 'triangle', volume, 0, 52);
      beep(260, 0.08, 'sawtooth', volume * 0.55, 0.01);
    } else if (packs?.imperialCapture) {
      beep(150, 0.11, 'triangle', volume, 0, 72);
      beep(420, 0.07, 'sine', volume * 0.65, 0.02);
      beep(630, 0.06, 'triangle', volume * 0.45, 0.04);
    } else {
      beep(170, 0.08, 'sawtooth', volume);
      beep(310, 0.05, 'triangle', volume * 0.7, 0.03);
    }
  } else if (kind === 'check') {
    if (packs?.bellCheck) {
      beep(880, 0.14, 'sine', volume * 0.85);
      beep(1318.5, 0.16, 'sine', volume * 0.6, 0.06);
    } else if (packs?.royalCheck) {
      beep(523.25, 0.09, 'triangle', volume);
      beep(659.25, 0.09, 'triangle', volume, 0.07);
      beep(783.99, 0.14, 'sine', volume, 0.14);
    } else {
      beep(520, 0.09, 'sine', volume);
      beep(680, 0.11, 'sine', volume, 0.07);
    }
  } else if (kind === 'power') {
    if (packs?.powerArcane) {
      beep(440, 0.07, 'sine', volume * 0.8);
      beep(587.33, 0.08, 'sine', volume * 0.85, 0.05);
      beep(739.99, 0.09, 'triangle', volume * 0.85, 0.1);
      beep(987.77, 0.14, 'sine', volume * 0.75, 0.15);
    } else {
      beep(420, 0.08, 'sine', volume);
      beep(630, 0.12, 'sine', volume, 0.06);
    }
  } else if (kind === 'promote') {
    beep(523.25, 0.08, 'triangle', volume);
    beep(659.25, 0.08, 'triangle', volume, 0.06);
    beep(1046.5, 0.15, 'sine', volume, 0.12);
  } else if (kind === 'start') {
    beep(220, 0.14, 'triangle', volume * 0.8);
    beep(330, 0.18, 'sine', volume * 0.7, 0.06);
  } else if (kind === 'win') {
    if (packs?.grandFinale) {
      beep(523.25, 0.12, 'triangle', volume);
      beep(659.25, 0.12, 'triangle', volume, 0.09);
      beep(783.99, 0.12, 'triangle', volume, 0.18);
      beep(1046.5, 0.3, 'triangle', volume, 0.27);
      beep(1318.5, 0.3, 'sine', volume * 0.65, 0.27);
      beep(783.99, 0.28, 'sine', volume * 0.65, 0.27);
    } else if (packs?.fanfareWin) {
      beep(523.25, 0.11, 'triangle', volume);
      beep(659.25, 0.11, 'triangle', volume, 0.09);
      beep(783.99, 0.11, 'triangle', volume, 0.18);
      beep(1046.5, 0.24, 'triangle', volume, 0.27);
      beep(783.99, 0.24, 'sine', volume * 0.65, 0.27);
    } else {
      beep(440, 0.1, 'triangle', volume);
      beep(554, 0.1, 'triangle', volume, 0.09);
      beep(659, 0.18, 'triangle', volume, 0.18);
    }
  } else if (kind === 'loss') {
    beep(392, 0.13, 'triangle', volume * 0.85);
    beep(293.66, 0.2, 'sine', volume * 0.8, 0.13);
  } else if (kind === 'draw') {
    if (packs?.drawHarp) {
      beep(392, 0.11, 'sine', volume * 0.8);
      beep(493.88, 0.11, 'sine', volume * 0.8, 0.08);
      beep(587.33, 0.16, 'sine', volume * 0.75, 0.16);
    } else {
      beep(392, 0.12, 'sine', volume);
      beep(392, 0.12, 'sine', volume, 0.14);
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
    beep(960, 0.04, 'sine', safeVol * 0.7);
  } else if (effectId === 'sound_draw_harp') {
    playChessSound('draw', true, safeVol, { drawHarp: true });
  } else if (effectId === 'sound_start_gong') {
    playChessSound('start', true, safeVol);
  } else {
    playChessSound('power', true, safeVol, { powerArcane: true });
  }
}
