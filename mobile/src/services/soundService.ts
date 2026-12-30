/**
 * Sound Service for GymFlow Mobile.
 * Plays subtle button clicks, streak swoosh animations, and workout-generated chimes
 * using expo-audio on native Android/iOS (with Web Audio API fallback on web).
 */

import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type SoundEffectType = 'click' | 'swoosh' | 'success';

const SOUND_ASSETS: Record<SoundEffectType, number> = {
  click: require('../../assets/sounds/click.wav'),
  swoosh: require('../../assets/sounds/swoosh.wav'),
  success: require('../../assets/sounds/success.wav'),
};

const SOUND_VOLUMES: Record<SoundEffectType, number> = {
  click: 0.45,
  swoosh: 0.75,
  success: 0.72,
};

let audioModeConfigured = false;
const players: Partial<Record<SoundEffectType, AudioPlayer>> = {};

async function ensureAudioMode(): Promise<void> {
  if (audioModeConfigured || Platform.OS === 'web') return;
  audioModeConfigured = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    });
  } catch {
    // Non-fatal
  }
}

function playWebFallback(type: SoundEffectType): void {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;

    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.04);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'swoosh') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.28);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      osc.frequency.setValueAtTime(1046.5, now + 0.27);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.56);
    }
    setTimeout(() => {
      try {
        ctx.close();
      } catch {}
    }, 700);
  } catch {
    // Ignore audio errors
  }
}

export async function playSound(type: SoundEffectType): Promise<void> {
  if (Platform.OS === 'web') {
    playWebFallback(type);
    return;
  }

  try {
    await ensureAudioMode();
    let player = players[type];
    if (!player) {
      player = createAudioPlayer(SOUND_ASSETS[type]);
      player.volume = SOUND_VOLUMES[type];
      players[type] = player;
    }
    await player.seekTo(0);
    player.play();
  } catch {
    // Audio playback is strictly best-effort and must never block UI interactions
  }
}

export function playClickSound(): void {
  void playSound('click');
}

export function playStreakSwooshSound(): void {
  void playSound('swoosh');
}

export function playWorkoutSuccessSound(): void {
  void playSound('success');
}
