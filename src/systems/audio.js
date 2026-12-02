import { gameState } from "../state.js";

let audioCtx = null;
const voiceCache = new Map();

// Mapa opcional de arquivos de voz para gravações futuras em assets/audio/voices/
// Basta adicionar arquivos .mp3 ou .ogg com esses nomes para ativá-los automaticamente!
export const VOICE_MAP = {
  intro_1: "assets/audio/voices/intro_1.mp3",
  intro_2: "assets/audio/voices/intro_2.mp3",
  // Para feitiços, busca automaticamente: assets/audio/voices/spells/<poderId>.mp3
};

export function initAudio() {
  if (typeof window === "undefined") return;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function getEffectiveVolume(baseGain) {
  const { sfxVolume, muted } = gameState.settings;
  if (muted || sfxVolume <= 0) return 0;
  return baseGain * sfxVolume;
}

function tone(oscType, freqStart, freqEnd, duration, baseGain, delay = 0) {
  if (!audioCtx) return;
  const vol = getEffectiveVolume(baseGain);
  if (vol <= 0) return;

  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = oscType;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      now + duration,
    );
  }
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export function playSound(type) {
  if (typeof window === "undefined") return;
  if (!audioCtx) initAudio();
  if (!audioCtx) return;
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }

  switch (type) {
    case "click":
      tone("square", 420, 820, 0.08, 0.07);
      break;
    case "crit":
      tone("sawtooth", 580, 1240, 0.12, 0.1);
      tone("triangle", 880, 1760, 0.14, 0.08, 0.04);
      break;
    case "upgrade":
      tone("sine", 440, 440, 0.09, 0.1, 0);
      tone("sine", 554.37, 554.37, 0.09, 0.1, 0.08);
      tone("sine", 659.25, 659.25, 0.1, 0.1, 0.16);
      tone("sine", 880, 880, 0.18, 0.11, 0.24);
      break;
    case "levelup":
      tone("triangle", 523.25, 523.25, 0.1, 0.12, 0);
      tone("triangle", 659.25, 659.25, 0.1, 0.12, 0.1);
      tone("triangle", 783.99, 783.99, 0.1, 0.12, 0.2);
      tone("triangle", 1046.5, 1046.5, 0.28, 0.14, 0.3);
      break;
    case "error":
      tone("sawtooth", 220, 130, 0.15, 0.09);
      break;
    case "spell":
      tone("triangle", 320, 760, 0.14, 0.09);
      break;
    case "hit":
      tone("sawtooth", 180, 70, 0.14, 0.12);
      break;
    case "heal":
      tone("sine", 520, 780, 0.18, 0.09);
      tone("sine", 780, 1040, 0.18, 0.08, 0.08);
      break;
    case "victory":
      tone("square", 392, 392, 0.1, 0.08, 0);
      tone("square", 523.25, 523.25, 0.1, 0.08, 0.1);
      tone("square", 659.25, 659.25, 0.1, 0.08, 0.2);
      tone("square", 783.99, 783.99, 0.28, 0.1, 0.3);
      break;
    case "defeat":
      tone("sawtooth", 330, 260, 0.2, 0.1, 0);
      tone("sawtooth", 260, 196, 0.22, 0.1, 0.2);
      tone("sawtooth", 196, 110, 0.4, 0.11, 0.42);
      break;
    case "box_open":
      tone("triangle", 260, 520, 0.35, 0.1, 0);
      tone("sine", 520, 1040, 0.4, 0.11, 0.25);
      break;
    case "box_reveal":
      tone("triangle", 523.25, 783.99, 0.14, 0.12, 0);
      tone("triangle", 783.99, 1046.5, 0.2, 0.13, 0.12);
      tone("sine", 1046.5, 1568, 0.3, 0.12, 0.26);
      break;
    case "rebirth":
      tone("triangle", 200, 400, 0.5, 0.12, 0);
      tone("triangle", 300, 600, 0.6, 0.14, 0.25);
      tone("sine", 400, 960, 0.85, 0.15, 0.55);
      break;
    default:
      tone("square", 440, 660, 0.07, 0.06);
  }
}

// === Ganchos prontos para gravações de voz (.mp3 / .ogg) ===

function playVoiceFile(src) {
  if (typeof window === "undefined" || typeof Audio === "undefined") return;
  const { muted, voiceEnabled, sfxVolume } = gameState.settings;
  if (muted || !voiceEnabled || sfxVolume <= 0) return;

  if (voiceCache.get(src) === false) return; // Já sabemos que o arquivo não existe

  try {
    const audio = new Audio(src);
    audio.volume = Math.min(1, sfxVolume);
    audio.addEventListener("error", () => {
      voiceCache.set(src, false);
    });
    audio.play().catch(() => {
      // Silencioso caso o arquivo não exista ou autoplay bloqueie
    });
  } catch {
    voiceCache.set(src, false);
  }
}

export function playVoiceIntro() {
  // Texto 1: "Saudações, aprendiz... Bem-vindo ao Clicker de Magos Elementais."
  // Texto 2: "Seu objetivo é canalizar o poder dos elementos. Acumule mana, evolua seus feitiços, e derrote os mestres das masmorras..."
  playVoiceFile(VOICE_MAP.intro_1);
}

export function playVoiceSpell(poderId) {
  if (!poderId) return;
  playVoiceFile(`assets/audio/voices/spells/${poderId}.mp3`);
}
