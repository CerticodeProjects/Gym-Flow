/**
 * Sound Service for GymFlow Mobile.
 * Plays subtle button clicks, streak swoosh animations, and workout-generated chimes
 * using expo-audio on native Android/iOS (with Web Audio API fallback on web).
 * Supports persistent user-configurable SFX volume (0.0 to 1.0).
 */

import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type SoundEffectType = 'click' | 'swoosh' | 'success';

const VOLUME_STORAGE_KEY = 'gymflow_sfx_volume';

const SOUND_ASSETS: Record<SoundEffectType, number> = {
  click: require('../../assets/sounds/click.wav'),
  swoosh: require('../../assets/sounds/swoosh.wav'),
  success: require('../../assets/sounds/success.wav'),
};

const BASE_SOUND_VOLUMES: Record<SoundEffectType, number> = {
  click: 0.65,
  swoosh: 0.85,
  success: 0.82,
};

let audioModeConfigured = false;
let currentVolume = 0.7; // Default 70%
let volumeHydrated = false;
const players: Partial<Record<SoundEffectType, AudioPlayer>> = {};

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0.7;
  return Math.max(0, Math.min(1, value));
}

export function getSoundVolume(): number {
  return currentVolume;
}

export async function loadSoundVolume(): Promise<number> {
  if (volumeHydrated) return currentVolume;
  volumeHydrated = true;
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = window.localStorage.getItem(VOLUME_STORAGE_KEY);
        if (stored !== null) {
          const parsed = parseFloat(stored);
          if (Number.isFinite(parsed)) {
            currentVolume = clampVolume(parsed);
          }
        }
      }
    } else {
      const stored = await SecureStore.getItemAsync(VOLUME_STORAGE_KEY);
      if (stored !== null) {
        const parsed = parseFloat(stored);
        if (Number.isFinite(parsed)) {
          currentVolume = clampVolume(parsed);
        }
      }
    }
  } catch {
    // Keep default volume on read failure
  }
  syncPlayerVolumes();
  return currentVolume;
}

function syncPlayerVolumes(): void {
  (Object.keys(players) as SoundEffectType[]).forEach((key) => {
    const p = players[key];
    if (p) {
      try {
        p.volume = BASE_SOUND_VOLUMES[key] * currentVolume;
      } catch {
        // Ignore
      }
    }
  });
}

export async function setSoundVolume(volume: number): Promise<number> {
  const clamped = clampVolume(volume);
  currentVolume = clamped;
  volumeHydrated = true;
  syncPlayerVolumes();
  try {
    const serialized = String(Math.round(clamped * 100) / 100);
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(VOLUME_STORAGE_KEY, serialized);
      }
    } else {
      await SecureStore.setItemAsync(VOLUME_STORAGE_KEY, serialized);
    }
  } catch {
    // Non-fatal persistence failure
  }
  return clamped;
}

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

function playWebFallback(type: SoundEffectType, volMultiplier: number): void {
  try {
    if (volMultiplier <= 0) return;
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
      gain.gain.setValueAtTime(0.12 * volMultiplier, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'swoosh') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.28);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18 * volMultiplier, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      osc.frequency.setValueAtTime(1046.5, now + 0.27);
      gain.gain.setValueAtTime(0.16 * volMultiplier, now);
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

export async function playSound(type: SoundEffectType, overrideVolume?: number): Promise<void> {
  if (!volumeHydrated) {
    await loadSoundVolume();
  }

  const effectiveMaster = overrideVolume !== undefined ? clampVolume(overrideVolume) : currentVolume;
  if (effectiveMaster <= 0) return;

  if (Platform.OS === 'web') {
    playWebFallback(type, effectiveMaster);
    return;
  }

  try {
    await ensureAudioMode();
    let player = players[type];
    if (!player) {
      player = createAudioPlayer(SOUND_ASSETS[type]);
      players[type] = player;
    }
    player.volume = BASE_SOUND_VOLUMES[type] * effectiveMaster;
    await player.seekTo(0);
    player.play();
  } catch {
    // Audio playback is strictly best-effort and must never block UI interactions
  }
}

export function playClickSound(): void {
  void playSound('click');
}

export function previewClickSound(volume?: number): void {
  void playSound('click', volume);
}

export function playStreakSwooshSound(): void {
  void playSound('swoosh');
}

export function playWorkoutSuccessSound(): void {
  void playSound('success');
}
