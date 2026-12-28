import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { VRMAnimationLoaderPlugin, createVRMAnimationClip } from "@pixiv/three-vrm-animation";
import { loadMixamoFbx, createMixamoClip } from "./mixamo-loader.js";
import { createFrierenAvatar } from "./frieren-procedural.js";
import { createJarvisCore } from "./jarvis-core.js";

const appEl = document.getElementById("app");
const companionTitle = document.getElementById("companionTitle");
const canvas = document.getElementById("scene");
const stage = document.getElementById("stage");
const speechBubble = document.getElementById("speechBubble");
const bubbleText = document.getElementById("bubbleText");
const moodTag = document.getElementById("moodTag");
const clockTimeEl = document.getElementById("clockTime");
const statusDot = document.getElementById("statusDot");
const modelBadge = document.getElementById("modelBadge");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const btnSend = document.getElementById("btnSend");
const btnMic = document.getElementById("btnMic");
const btnSwap = document.getElementById("btnSwap");
const btnLive = document.getElementById("btnLive");
const btnWake = document.getElementById("btnWake");
const btnVoice = document.getElementById("btnVoice");
const btnPin = document.getElementById("btnPin");
const btnSettings = document.getElementById("btnSettings");
const btnClear = document.getElementById("btnClear");
const btnLoadModel = document.getElementById("btnLoadModel");
const btnClose = document.getElementById("btnClose");
const nowPlayingEl = document.getElementById("nowPlaying");
const nowPlayingText = document.getElementById("nowPlayingText");
const nowPlayingFill = document.getElementById("nowPlayingFill");
const transcriptPill = document.getElementById("transcriptPill");
const ghostPill = document.getElementById("ghostPill");
const slashMenu = document.getElementById("slashMenu");
const btnSlash = document.getElementById("btnSlash");

// Material 3 Drawer controls
const drawerEl = document.getElementById("drawer");
const btnCloseDrawer = document.getElementById("btnCloseDrawer");
const optRate = document.getElementById("optRate");
const valRate = document.getElementById("valRate");
const optPitch = document.getElementById("optPitch");
const valPitch = document.getElementById("valPitch");
const voiceTuneTabs = document.getElementById("voiceTuneTabs");
const tunePersonaLabel = document.getElementById("tunePersonaLabel");
const tunePersonaLabelPitch = document.getElementById("tunePersonaLabelPitch");
const btnResetVoiceTune = document.getElementById("btnResetVoiceTune");
const optAutoStart = document.getElementById("optAutoStart");
const optFocusAuto = document.getElementById("optFocusAuto");
const optGhost = document.getElementById("optGhost");
const optVoiceFrieren = document.getElementById("optVoiceFrieren");
const optVoiceMaomao = document.getElementById("optVoiceMaomao");
const optVoiceJarvis = document.getElementById("optVoiceJarvis");
const optSpeakerLock = document.getElementById("optSpeakerLock");
const optLiveMode = document.getElementById("optLiveMode");
const btnEnrollVoice = document.getElementById("btnEnrollVoice");
const btnClearVoice = document.getElementById("btnClearVoice");
const btnTestVoice = document.getElementById("btnTestVoice");
const btnHideTray = document.getElementById("btnHideTray");
const memInput = document.getElementById("memInput");
const btnAddMem = document.getElementById("btnAddMem");
const memList = document.getElementById("memList");
const todoInput = document.getElementById("todoInput");
const btnAddTodo = document.getElementById("btnAddTodo");
const todoList = document.getElementById("todoList");
const profName = document.getElementById("profName");
const profNick = document.getElementById("profNick");
const profAge = document.getElementById("profAge");
const profBirth = document.getElementById("profBirth");
const profArtist = document.getElementById("profArtist");
const profCrush = document.getElementById("profCrush");
const btnSaveProfile = document.getElementById("btnSaveProfile");
const btnClearHistory = document.getElementById("btnClearHistory");
const historyList = document.getElementById("historyList");

let transcriptTimer = null;
function showTranscript(text) {
  const clean = String(text || "").trim();
  if (!clean || !transcriptPill) return;
  transcriptPill.textContent = `You: "${clean}"`;
  transcriptPill.classList.remove("hidden");
  clearTimeout(transcriptTimer);
  transcriptTimer = setTimeout(() => transcriptPill.classList.add("hidden"), 3400);
}

// --- Subtle Web Audio Expression SFX & Synth Chimes (zero external audio files needed!) ---
let lastSfxAt = 0;
let lastSfxKind = "";

function playChime(kind = "wake", force = false) {
  if ((!voiceEnabled || isSleepMode) && kind !== "timer") return;
  const nowMs = performance.now();
  if (!force && kind === lastSfxKind && nowMs - lastSfxAt < 650) return;
  lastSfxAt = nowMs;
  lastSfxKind = kind;
  try {
    const ctx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (!audioCtx) {
      audioCtx = ctx;
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.5;
      audioSamples = new Uint8Array(analyser.frequencyBinCount);
      freqData = new Uint8Array(analyser.frequencyBinCount);
      analyser.connect(audioCtx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const isJarvis = activePersona === "jarvis";

    // Distinct melodic SFX palettes per expression & persona
    const JARVIS_SFX = {
      timer: { notes: [880, 1174.66, 1318.5], step: 0.08, dur: 0.28, wave: "sine", vol: 0.065 },
      wake: { notes: [587.33, 880], step: 0.07, dur: 0.24, wave: "sine", vol: 0.055 },
      pat: { notes: [523.25, 659.25, 783.99], step: 0.07, dur: 0.3, wave: "sine", vol: 0.05 },
      love: { notes: [523.25, 659.25, 783.99], step: 0.08, dur: 0.34, wave: "sine", vol: 0.055 },
      happy: { notes: [587.33, 739.99, 880], step: 0.065, dur: 0.25, wave: "sine", vol: 0.05 },
      proud: { notes: [523.25, 659.25, 1046.5], step: 0.075, dur: 0.3, wave: "sine", vol: 0.05 },
      excited: { notes: [587.33, 783.99, 987.77, 1174.66], step: 0.055, dur: 0.26, wave: "triangle", vol: 0.05 },
      rainbow: { notes: [440, 554.37, 659.25, 880, 1108.73, 1318.5], step: 0.05, dur: 0.32, wave: "sine", vol: 0.05 },
      atoms: { notes: [493.88, 659.25, 987.77, 1318.5], step: 0.055, dur: 0.28, wave: "sine", vol: 0.048 },
      jump: { notes: [440, 659.25, 880], step: 0.05, dur: 0.18, wave: "sine", vol: 0.05 },
      bounce: { notes: [440, 659.25, 880], step: 0.05, dur: 0.18, wave: "sine", vol: 0.05 },
      pout: { notes: [360, 290], step: 0.09, dur: 0.22, wave: "triangle", vol: 0.048 },
      dance: { notes: [523.25, 659.25, 587.33, 783.99], step: 0.085, dur: 0.2, wave: "sine", vol: 0.05 },
      spin: { notes: [523.25, 659.25, 783.99, 1046.5], step: 0.045, dur: 0.22, wave: "sine", vol: 0.045 },
      surprised: { notes: [660, 1046.5], step: 0.045, dur: 0.22, wave: "sine", vol: 0.055 },
      shake: { notes: [460, 340, 420], step: 0.05, dur: 0.14, wave: "triangle", vol: 0.048 },
      shy: { notes: [587.33, 659.25], step: 0.09, dur: 0.24, wave: "sine", vol: 0.04 },
      smug: { notes: [440, 554.37, 493.88], step: 0.08, dur: 0.24, wave: "sine", vol: 0.045 },
      sad: { notes: [440, 392, 329.63], step: 0.11, dur: 0.34, wave: "sine", vol: 0.045 },
      sleepy: { notes: [392, 329.63], step: 0.14, dur: 0.42, wave: "sine", vol: 0.036 },
      sleep: { notes: [392, 329.63], step: 0.14, dur: 0.42, wave: "sine", vol: 0.036 },
      thinking: { notes: [523.25, 622.25], step: 0.11, dur: 0.24, wave: "sine", vol: 0.04 },
      tilt: { notes: [523.25, 622.25], step: 0.1, dur: 0.2, wave: "sine", vol: 0.04 },
      scan: { notes: [622.25, 830.61], step: 0.08, dur: 0.22, wave: "sine", vol: 0.04 },
      nod: { notes: [523.25, 659.25], step: 0.07, dur: 0.18, wave: "sine", vol: 0.04 },
    };

    const FRIEREN_SFX = {
      timer: { notes: [783.99, 1046.5, 1318.5], step: 0.09, dur: 0.34, wave: "triangle", vol: 0.06 },
      wake: { notes: [659.25, 987.77], step: 0.08, dur: 0.3, wave: "triangle", vol: 0.048 },
      pat: { notes: [783.99, 987.77, 1174.66], step: 0.08, dur: 0.38, wave: "triangle", vol: 0.052 },
      love: { notes: [783.99, 987.77, 1174.66, 1567.98], step: 0.08, dur: 0.4, wave: "triangle", vol: 0.048 },
      happy: { notes: [659.25, 783.99, 1046.5], step: 0.075, dur: 0.32, wave: "triangle", vol: 0.048 },
      proud: { notes: [587.33, 739.99, 1174.66], step: 0.08, dur: 0.34, wave: "triangle", vol: 0.046 },
      excited: { notes: [659.25, 880, 1046.5, 1318.5], step: 0.06, dur: 0.32, wave: "triangle", vol: 0.052 },
      rainbow: { notes: [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], step: 0.055, dur: 0.42, wave: "triangle", vol: 0.048 },
      cast: { notes: [587.33, 783.99, 987.77, 1318.5, 1567.98], step: 0.06, dur: 0.46, wave: "triangle", vol: 0.052 },
      jump: { notes: [523.25, 783.99, 1046.5], step: 0.055, dur: 0.24, wave: "triangle", vol: 0.05 },
      bounce: { notes: [523.25, 783.99], step: 0.06, dur: 0.22, wave: "triangle", vol: 0.045 },
      pout: { notes: [420, 330], step: 0.1, dur: 0.26, wave: "triangle", vol: 0.05 },
      dance: { notes: [587.33, 783.99, 659.25, 987.77], step: 0.09, dur: 0.24, wave: "triangle", vol: 0.048 },
      spin: { notes: [587.33, 783.99, 987.77, 1318.5], step: 0.05, dur: 0.26, wave: "triangle", vol: 0.045 },
      surprised: { notes: [783.99, 1174.66], step: 0.05, dur: 0.25, wave: "triangle", vol: 0.052 },
      shake: { notes: [520, 410, 480], step: 0.055, dur: 0.16, wave: "triangle", vol: 0.048 },
      shy: { notes: [659.25, 739.99], step: 0.1, dur: 0.3, wave: "triangle", vol: 0.038 },
      smug: { notes: [523.25, 622.25, 587.33], step: 0.09, dur: 0.28, wave: "triangle", vol: 0.044 },
      sad: { notes: [493.88, 440, 369.99], step: 0.13, dur: 0.4, wave: "triangle", vol: 0.044 },
      sleepy: { notes: [440, 369.99], step: 0.16, dur: 0.48, wave: "triangle", vol: 0.034 },
      sleep: { notes: [440, 369.99], step: 0.16, dur: 0.48, wave: "triangle", vol: 0.034 },
      thinking: { notes: [587.33, 698.46], step: 0.11, dur: 0.26, wave: "triangle", vol: 0.038 },
      tilt: { notes: [587.33, 698.46], step: 0.1, dur: 0.24, wave: "triangle", vol: 0.038 },
      nod: { notes: [587.33, 783.99], step: 0.08, dur: 0.22, wave: "triangle", vol: 0.038 },
      kiss: { notes: [1046.5, 1318.5, 1567.98], step: 0.055, dur: 0.28, wave: "sine", vol: 0.048 },
      wink: { notes: [783.99, 1174.66], step: 0.05, dur: 0.18, wave: "triangle", vol: 0.042 },
      smirk: { notes: [523.25, 622.25, 587.33], step: 0.08, dur: 0.24, wave: "triangle", vol: 0.042 },
    };

    const table = isJarvis ? JARVIS_SFX : FRIEREN_SFX;
    const preset = table[kind] || table.wake;
    preset.notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = preset.wave;
      osc.frequency.setValueAtTime(freq, now + i * preset.step);
      gain.gain.setValueAtTime(0.0001, now + i * preset.step);
      gain.gain.exponentialRampToValueAtTime(preset.vol, now + i * preset.step + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * preset.step + preset.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * preset.step);
      osc.stop(now + i * preset.step + preset.dur + 0.02);
    });
  } catch {
    // Ignore synth errors if audio device unavailable
  }
}

// --- Web Audio TTS Playback + Real-time Amplitude Lip-Sync ---
let audioCtx = null;
let analyser = null;
let currentAudioSource = null;
let currentHtmlAudio = null;
let audioSamples = null;
let freqData = null;
let isAudioPlaying = false;
let isSpeakingActive = false;
let dialogueHoldUntil = 0;
let pendingDialogues = [];
let voiceEnabled = true;
let speechSeq = 0;

function isDialogueInProgress() {
  return isSpeakingActive || isAudioPlaying || talkTimer > 0 || performance.now() < dialogueHoldUntil;
}

function clearPendingDialogues() {
  pendingDialogues = [];
}

function runQueuedDialogue(item) {
  if (!item) return;
  if (typeof item.isValid === "function" && !item.isValid()) return;
  if (typeof item.onShow === "function") item.onShow();
  if (item.text) {
    setBubble(item.text, item.mood || "neutral", false);
  }
  if (item.action) {
    triggerAction(item.action, item.actionDur || 3.2);
  }
  if (item.badge?.sym) {
    if (activePersona === "jarvis" && jarvisCore) {
      jarvisCore.showReaction(item.badge.sym, item.badge.dur || 3.2, item.badge.color);
    } else {
      showFrierenReaction(item.badge.sym, item.badge.dur || 3.2, item.badge.color);
    }
  }
  if (item.chime) {
    playChime(item.chime, Boolean(item.chimeQuiet));
  }
  if (item.speak && voiceEnabled && !isSleepMode && !focusPaused) {
    if (item.jp !== undefined) {
      speakSubtitled(item.text, item.jp, item.mood || activeMood);
    } else {
      speakReply(item.text, item.lang, item.mood || activeMood);
    }
  }
}

function drainPendingDialogues() {
  if (!pendingDialogues.length) return;
  if (isSleepMode || focusPaused || btnSend.disabled || manualListening || isDialogueInProgress()) {
    return;
  }
  const peek = pendingDialogues[0];
  if (isUserTypingActively() && /^(?:music-thought|session-checkin|idle)$/.test(peek?.tag || "")) {
    return;
  }
  while (pendingDialogues.length > 0) {
    const next = pendingDialogues.shift();
    if (typeof next.isValid === "function" && !next.isValid()) {
      continue;
    }
    runQueuedDialogue(next);
    break;
  }
}

function enqueueCompanionDialogue(item) {
  if (!item) return;
  if (typeof item.isValid === "function" && !item.isValid()) return;
  if (!isSleepMode && !focusPaused && !btnSend.disabled && !manualListening && !isDialogueInProgress()) {
    runQueuedDialogue(item);
    return;
  }
  // Keep at most 1 queued item per tag so rapid skips/events never pile up stale lines
  if (item.tag) {
    const idx = pendingDialogues.findIndex((p) => p.tag === item.tag);
    if (idx !== -1) pendingDialogues.splice(idx, 1);
  }
  pendingDialogues.push(item);
  if (pendingDialogues.length > 3) {
    pendingDialogues.shift();
  }
}

setInterval(drainPendingDialogues, 250);

function stopSpeaking() {
  speechSeq++;
  isAudioPlaying = false;
  isSpeakingActive = false;
  dialogueHoldUntil = 0;
  clearPendingDialogues();
  talkTimer = 0;
  if (currentAudioSource) {
    try {
      currentAudioSource.stop();
      currentAudioSource.disconnect();
    } catch {
      // Already stopped
    }
    currentAudioSource = null;
  }
  if (currentHtmlAudio) {
    try {
      currentHtmlAudio.pause();
      currentHtmlAudio.src = "";
    } catch {
      // Already stopped
    }
    currentHtmlAudio = null;
  }
}

function getAudioMouthLevel() {
  if (!isAudioPlaying || !analyser || !audioSamples) return 0;
  analyser.getByteTimeDomainData(audioSamples);
  let sumSq = 0;
  for (let i = 0; i < audioSamples.length; i++) {
    const norm = (audioSamples[i] - 128) / 128;
    sumSq += norm * norm;
  }
  const rms = Math.sqrt(sumSq / audioSamples.length);
  return THREE.MathUtils.clamp((rms - 0.015) * 6.5, 0, 1);
}

function ensureAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.5;
    audioSamples = new Uint8Array(analyser.frequencyBinCount);
    freqData = new Uint8Array(analyser.frequencyBinCount);
    analyser.connect(audioCtx.destination);
  }
  return audioCtx;
}

// Pre-warm AudioContext on first interaction so TTS plays with zero resume lag
["pointerdown", "keydown"].forEach((ev) =>
  window.addEventListener(
    ev,
    () => {
      try {
        const ctx = ensureAudioContext();
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
      } catch {
        // Ignore
      }
    },
    { once: true, passive: true }
  )
);

let currentVoiceName = "ja-JP-NanamiNeural";
const personaVoicesMap = {
  frieren: "ja-JP-NanamiNeural",
  maomao: "ja-JP-NanamiNeural",
  jarvis: "en-GB-RyanNeural",
};

function wantsJapaneseVoice() {
  if (activePersona === "maomao") return true;
  if (activePersona === "jarvis") return false;
  const v = personaVoicesMap[activePersona] || currentVoiceName || "";
  return /^ja-JP/i.test(v) || v.startsWith("voicevox:");
}

function speakSubtitled(enText, jpText, moodHint, fallbackLang) {
  if (!voiceEnabled || isSleepMode) return;
  if (wantsJapaneseVoice() && jpText) {
    speakReply(jpText, "ja", moodHint);
  } else {
    speakReply(enText, fallbackLang, moodHint);
  }
}

function splitIntoSpeechChunks(text) {
  const clean = String(text || "").trim();
  if (!clean) return [];
  if (clean.length <= 60) return [clean];
  const rawParts = clean.match(/[^.!?…。！？]+[。！？….!?]+(?:\s+|$)|[^.!?…。！？]+$/g) || [clean];
  const chunks = [];
  for (const part of rawParts) {
    const s = part.trim();
    if (!s) continue;
    if (chunks.length && chunks[chunks.length - 1].length < 18 && (chunks[chunks.length - 1].length + s.length) < 85) {
      chunks[chunks.length - 1] += /[\u3040-\u9faf]/.test(s) ? s : " " + s;
    } else {
      chunks.push(s);
    }
  }
  return chunks.length ? chunks : [clean];
}

function toArrayBufferFromTts(res) {
  if (res.bytes instanceof Uint8Array) {
    return res.bytes.buffer.slice(res.bytes.byteOffset, res.bytes.byteOffset + res.bytes.byteLength);
  }
  if (res.bytes instanceof ArrayBuffer) {
    return res.bytes.slice(0);
  }
  if (res.data) {
    const bin = atob(res.data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  return null;
}

async function decodeAndPlayChunk(chunkText, res, seq) {
  const ctx = ensureAudioContext();
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
  const ab = toArrayBufferFromTts(res);
  if (!ab) throw new Error("Missing audio bytes");
  const decoded = await ctx.decodeAudioData(ab);
  if (seq !== speechSeq) return false;

  const source = ctx.createBufferSource();
  source.buffer = decoded;
  source.connect(analyser);
  currentAudioSource = source;
  isAudioPlaying = true;
  talkTimer = decoded.duration;
  talkText = String(chunkText || "");
  talkElapsed = 0;
  if (builtinAvatar) builtinAvatar.startTalking(decoded.duration);

  await new Promise((resolve) => {
    source.onended = () => {
      if (currentAudioSource === source) {
        currentAudioSource = null;
      }
      resolve();
    };
    source.start(0);
  });
  return seq === speechSeq;
}

async function speakReply(text, lang, moodHint) {
  if (!voiceEnabled || isSleepMode) return;
  const chunks = splitIntoSpeechChunks(text);
  if (!chunks.length) return;
  const seq = ++speechSeq;
  isSpeakingActive = true;
  const mood = moodHint || activeMood;

  // Fire ALL sentence requests in parallel immediately so chunk 1 plays while chunk 2+ synthesize!
  const promises = chunks.map((chunk) =>
    window.frierenAPI.speakText(chunk, lang, mood).catch((err) => ({ error: true, message: err?.message }))
  );

  try {
    let playedAny = false;
    for (let i = 0; i < chunks.length; i++) {
      const res = await promises[i];
      if (seq !== speechSeq || res?.skipped) return;
      if (!res?.ok || (!res.bytes && !res.data)) {
        if (!playedAny) {
          console.warn("TTS failed:", res?.message || "No audio returned");
          moodTag.textContent = `${activeMood} · audio error`;
        }
        continue;
      }
      if (i === 0) {
        // Stop any prior speech right before starting the new utterance
        if (currentAudioSource) {
          try { currentAudioSource.stop(); currentAudioSource.disconnect(); } catch {}
          currentAudioSource = null;
        }
        if (currentHtmlAudio) {
          try { currentHtmlAudio.pause(); currentHtmlAudio.src = ""; } catch {}
          currentHtmlAudio = null;
        }
      }
      try {
        await decodeAndPlayChunk(chunks[i], res, seq);
        playedAny = true;
      } catch (webAudioErr) {
        console.warn("WebAudio decode failed, using HTMLAudio fallback:", webAudioErr);
        if (seq !== speechSeq) return;
        const mime = res.mimeType || "audio/mpeg";
        const blobUrl = res.bytes
          ? URL.createObjectURL(new Blob([res.bytes], { type: mime }))
          : `data:${mime};base64,${res.data}`;
        await new Promise((resolve) => {
          const audioEl = new Audio(blobUrl);
          currentHtmlAudio = audioEl;
          isAudioPlaying = true;
          talkTimer = Math.min(8, Math.max(1.2, chunks[i].length * 0.055));
          audioEl.onended = () => {
            if (currentHtmlAudio === audioEl) currentHtmlAudio = null;
            if (res.bytes) URL.revokeObjectURL(blobUrl);
            resolve();
          };
          audioEl.onerror = () => {
            if (currentHtmlAudio === audioEl) currentHtmlAudio = null;
            if (res.bytes) URL.revokeObjectURL(blobUrl);
            resolve();
          };
          audioEl.play().catch(() => resolve());
        });
        playedAny = true;
      }
      if (seq !== speechSeq) return;
    }

    if (seq === speechSeq) {
      isAudioPlaying = false;
      isSpeakingActive = false;
      talkTimer = 0;
      lastTtsEndedAt = performance.now();
      dialogueHoldUntil = Math.max(dialogueHoldUntil, lastTtsEndedAt + 350);
      if (wakeEnabled && conversationActive) {
        followUpUntil = performance.now() + ATTENTIVE_WINDOW_MS;
        updateMicUI();
      }
      setTimeout(drainPendingDialogues, 380);
    }
  } catch (err) {
    if (seq === speechSeq) {
      isAudioPlaying = false;
      isSpeakingActive = false;
      talkTimer = 0;
      setTimeout(drainPendingDialogues, 380);
    }
    console.warn("TTS playback skipped:", err);
    moodTag.textContent = `${activeMood} · playback error`;
  }
}

// --- Voice Input (Push-to-Talk Mic Button + Hands-Free "Hey Jarvis" / "Hey Frieren") ---
let micStream = null;
let micCtx = null;
let micSource = null;
let micProcessor = null;
let wakeEnabled = false;
let conversationActive = false; // True only during the short attentive follow-up window after being addressed
let manualListening = false;
let isCapturingSpeech = false;
let isTranscribing = false;
let lastTtsEndedAt = 0;
let followUpUntil = 0;
let wakeCooldownUntil = 0;
let speechStartAt = 0;
let lastVoiceAt = 0;
let preRollChunks = [];
let recordedChunks = [];
let micSampleRate = 48000;
let noiseFloor = 0.008;

const ATTENTIVE_WINDOW_MS = 20000; // Stay attentive for 20s after being addressed, then quietly return to standby

// Strict wake phrases: only respond to "Hey Jarvis", "Hey Frieren", or "Hey Maomao"
const JARVIS_WAKE_RE = /(?:^|[\s,!.?])hey[,\s]+(?:j\.?\s*a\.?\s*r\.?\s*v\.?\s*i\.?\s*s\.?|jarvis|jarves|jarv)(?:[\s,!.?]|$)/i;
const FRIEREN_WAKE_RE = /(?:^|[\s,!.?])hey[,\s]+(?:frieren|freiren|free\s*ren|friren)(?:[\s,!.?]|$)/i;
const MAOMAO_WAKE_RE = /(?:^|[\s,!.?])hey[,\s]+(?:maomao|mao\s*mao)(?:[\s,!.?]|$)/i;
// Natural exit phrases (English, Tagalog, and Cebuano)
const END_CHAT_RE = /^\s*(?:goodbye|bye(?:\s+(?:jarvis|frieren|maomao|mao\s*mao))?|stop\s+listening|stand\s*by|go\s+to\s+sleep|that(?:'s|\s+is)\s+all(?:\s+for\s+now)?|never\s*mind|pause\s+listening|shut\s+down\s+mic|thanks(?:\s+(?:jarvis|frieren|maomao|mao\s*mao))?|thank\s+you(?:\s+(?:jarvis|frieren|maomao|mao\s*mao))?|salamat(?:\s+(?:jarvis|frieren|maomao|mao\s*mao))?|daghang\s+salamat|tama\s+na|tulog\s+na|pahuway\s+sa|ayaw\s+na|hunong\s+sa|sige\s+bye|sige\s+na)\s*[.!?]*\s*$/i;
// Ignore short background filler/noise hallucinations during follow-up window
const FILLER_RE = /^\s*(?:uh+|um+|hmm+|hm+|ah+|oh+|eh+|mm+|ha+|haha+|heh+|yeah|yep|yup|no|nope|ok|okay|cool|nice|alright|right|shh+|whoa|\.+|[a-z]{1,2})\s*[.!?]*\s*$/i;

const JARVIS_ACKS = [
  "Yes, sir?",
  "Right here, sir.",
  "At your service, sir.",
  "Go ahead, sir.",
];
const FRIEREN_ACKS = [
  ["...Hm? Yes?", "…ん？なあに？"],
  ["I'm here.", "ここにいるよ。"],
  ["What is it?", "どうしたの？"],
  ["Go ahead.", "どうぞ、話して。"],
];
const MAOMAO_ACKS = [
  ["...Hm? Need a tonic?", "…ふうん、薬でも必要なの？"],
  ["Yes, what is it?", "何、どうしたの？"],
  ["I'm listening.", "聞いてるわよ。"],
  ["What's the mystery?", "何か不思議なことでもあった？"],
];

function stripWakePhrase(text, regex) {
  return String(text || "")
    .replace(regex, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[,.\s!?]+|[,.\s]+$/g, "")
    .trim();
}

function isAttentive() {
  return performance.now() < followUpUntil;
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function encodeWav16kBase64(chunks, inputRate) {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  const ratio = inputRate / targetRate;
  const outLen = Math.max(1, Math.floor(merged.length / ratio));
  const buffer = new ArrayBuffer(44 + outLen * 2);
  const view = new DataView(buffer);

  const writeStr = (pos, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + outLen * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, outLen * 2, true);

  let pos = 44;
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(merged.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let cnt = 0;
    for (let j = start; j < end; j++) {
      sum += merged[j];
      cnt++;
    }
    const sample = cnt > 0 ? Math.max(-1, Math.min(1, sum / cnt)) : 0;
    view.setInt16(pos, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    pos += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

async function ensureMicOpen() {
  if (micStream && micCtx && micProcessor) {
    if (micCtx.state === "suspended") await micCtx.resume();
    return true;
  }
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    micCtx = new (window.AudioContext || window.webkitAudioContext)();
    micSampleRate = micCtx.sampleRate || 48000;
    micSource = micCtx.createMediaStreamSource(micStream);
    micProcessor = micCtx.createScriptProcessor(2048, 1, 1);

    // Connect through silent gain so ScriptProcessor runs without echoing mic to speakers
    const muteGain = micCtx.createGain();
    muteGain.gain.value = 0;
    micSource.connect(micProcessor);
    micProcessor.connect(muteGain);
    muteGain.connect(micCtx.destination);

    micProcessor.onaudioprocess = handleMicFrame;
    return true;
  } catch (err) {
    console.warn("Microphone access failed:", err);
    setBubble("Couldn't access your microphone. Check Windows mic permissions.", "surprised");
    return false;
  }
}

function closeMicIfIdle() {
  if (wakeEnabled || manualListening) return;
  if (micProcessor) {
    micProcessor.disconnect();
    micProcessor.onaudioprocess = null;
    micProcessor = null;
  }
  if (micSource) {
    micSource.disconnect();
    micSource = null;
  }
  if (micStream) {
    for (const t of micStream.getTracks()) t.stop();
    micStream = null;
  }
  if (micCtx) {
    micCtx.close().catch(() => {});
    micCtx = null;
  }
  preRollChunks = [];
  recordedChunks = [];
  isCapturingSpeech = false;
}

function updateMicUI() {
  const attentive = isAttentive();
  conversationActive = attentive;
  btnMic.classList.toggle("listening", manualListening || isCapturingSpeech);
  btnMic.title = manualListening
    ? "Listening... click to send now"
    : "Click to talk (auto-sends on pause)";
  btnWake.classList.toggle("wake-on", wakeEnabled);
  btnWake.title = wakeEnabled
    ? attentive
      ? 'Attentive — listening for follow-up (returns to standby after 20s)'
      : 'Standby — only responds to "Hey Jarvis", "Hey Frieren", or "Hey Maomao"'
    : 'Hands-free OFF — click to enable "Hey Jarvis" / "Hey Frieren" / "Hey Maomao"';
}

function handleMicFrame(ev) {
  const now = performance.now();
  // Never listen to our own speaker output or while sending
  if (isAudioPlaying || isTranscribing || btnSend.disabled) return;
  if (now - lastTtsEndedAt < 700) return;
  if (!manualListening && (!wakeEnabled || now < wakeCooldownUntil)) return;

  // Keep conversationActive flag synced cleanly with auto-expiring 20s window
  if (conversationActive && !isAttentive()) {
    conversationActive = false;
    updateMicUI();
  }

  const input = ev.inputBuffer.getChannelData(0);
  const copy = new Float32Array(input.length);
  copy.set(input);

  let sumSq = 0;
  for (let i = 0; i < copy.length; i++) sumSq += copy[i] * copy[i];
  const rms = Math.sqrt(sumSq / copy.length);

  // Sensitive threshold in manual push-to-talk; stricter in wake mode so fan/music noise doesn't burn quota
  const threshold = manualListening
    ? Math.max(0.014, noiseFloor * 2.5)
    : Math.max(0.028, noiseFloor * 3.6);
  if (!isCapturingSpeech) {
    noiseFloor = noiseFloor * 0.96 + Math.min(rms, 0.025) * 0.04;
    preRollChunks.push(copy);
    if (preRollChunks.length > 9) preRollChunks.shift(); // ~0.4s pre-roll

    if (rms > threshold) {
      isCapturingSpeech = true;
      speechStartAt = now;
      lastVoiceAt = now;
      recordedChunks = [...preRollChunks];
      preRollChunks = [];
      updateMicUI();
    } else if (manualListening && now - speechStartAt > 8000 && speechStartAt > 0) {
      // Timed out waiting for speech in manual mode
      manualListening = false;
      updateMicUI();
      setBubble("...I didn't hear anything.", "neutral");
      closeMicIfIdle();
    }
  } else {
    recordedChunks.push(copy);
    if (rms > threshold * 0.75) {
      lastVoiceAt = now;
    }
    const spokeMs = now - speechStartAt;
    const silenceMs = now - lastVoiceAt;
    const silenceLimit = manualListening ? 780 : 680;
    if (silenceMs > silenceLimit || spokeMs > 12000) {
      const chunks = recordedChunks;
      const wasManual = manualListening;
      recordedChunks = [];
      isCapturingSpeech = false;
      manualListening = false;
      updateMicUI();
      const minSpeechMs = wasManual ? 280 : 700;
      if (spokeMs >= minSpeechMs) {
        processSpokenAudio(chunks, wasManual);
      } else {
        closeMicIfIdle();
      }
    }
  }
}

async function switchPersonaLive(targetPersona) {
  if (activePersona === targetPersona) return;
  const info = await window.frierenAPI.setPersona(targetPersona);
  if (info?.personaVoices) Object.assign(personaVoicesMap, info.personaVoices);
  if (info?.voiceName) {
    currentVoiceName = info.voiceName;
    personaVoicesMap[targetPersona] = info.voiceName;
  }
  updateVoiceButton(info?.voiceEnabled ?? true);
  frierenBedGroup.visible = false;
  restoreDefaultLighting();
  resetWakeCameraAndState();
  avatarRoot.rotation.set(0, 0, 0);
  avatarRoot.position.set(0, 0, 0);
  if (targetPersona === "jarvis") {
    useJarvisMode(false);
  } else if (targetPersona === "maomao" && cachedMaomaoModel) {
    stopSpeaking();
    applyPersonaTheme("maomao");
    await loadExternalModel(cachedMaomaoModel.fileUrl, cachedMaomaoModel.name);
  } else {
    stopSpeaking();
    applyPersonaTheme("frieren");
    if (cachedAutoModel) {
      await loadExternalModel(cachedAutoModel.fileUrl, cachedAutoModel.name);
    } else {
      useBuiltinAvatar();
    }
  }
  updateMicUI();
  // Re-react immediately with the new companion's thoughts, mood & actions if music is playing
  lastTrackName = "";
  currentSongAnalysis = null;
  pausedTrackKey = "";
  firedThoughtIdx = -1;
  setTimeout(() => { pollSpotifyNowPlaying(); }, 450);
}

async function sendMessageToCompanion(message) {
  const clean = String(message || "").trim();
  if (!clean || btnSend.disabled) return;
  if (liveModeActive && !SLEEP_INTENT_RE.test(clean)) {
    window.frierenAPI.liveSendText(clean);
    return;
  }
  const wantsSleep = SLEEP_INTENT_RE.test(clean);
  const wantsWake = WAKE_INTENT_RE.test(clean);
  if (isSleepMode && !wantsSleep) {
    exitSleepMode(false);
  }
  stopSpeaking();
  btnSend.disabled = true;
  statusDot.classList.add("busy");
  setBubble(
    activePersona === "jarvis" ? "Analyzing..." : "Thinking...",
    "thinking",
    true
  );
  triggerAction("tilt", 1.5);
  playChime("thinking");

  try {
    const reply = await window.frierenAPI.sendChat(clean);
    setBubble(reply.text, reply.mood, false);
    triggerAction(reply.action || "nod", 2.4);
    if (reply.mood && reply.mood !== "neutral") {
      playChime(reply.mood);
    } else if (reply.action && reply.action !== "idle") {
      playChime(reply.action);
    }
    if (wantsSleep || (!wantsWake && reply.action === "sleep")) {
      // Keep music playing & stay completely silent until the user wakes up!
      enterSleepMode(false);
      setBubble(
        activePersona === "jarvis"
          ? "... (deep-space standby · music left on)"
          : "zZz... (sleeping · music left on)",
        "sleepy",
        false
      );
      return;
    } else if (wantsWake) {
      exitSleepMode(false);
    }
    if (voiceEnabled && !reply.noKey) {
      speakSubtitled(reply.text, reply.jp, reply.mood, reply.lang);
    } else {
      startTalking(reply.text);
      // Even when silent (Frieren default), keep attentive window open briefly after reply
      if (wakeEnabled) followUpUntil = performance.now() + ATTENTIVE_WINDOW_MS;
    }
  } catch (err) {
    setBubble("My connection drifted off somewhere...", "sad", false);
  } finally {
    btnSend.disabled = false;
    statusDot.classList.remove("busy");
    chatInput.focus();
  }
}

// --- Local Speaker Verification ("Only My Voice") — pure JS DSP, zero cloud lag ---
let speakerLockEnabled = true;
let enrolledVoiceprint = null;
let enrollState = null; // null or { step, total, prints: [] }
const ENROLL_PROMPTS = [
  "Say naturally: \"Hey, this is my voice.\"",
  "Say naturally: \"What's the weather like today?\"",
  "Say naturally: \"Play something good on Spotify.\"",
];

function resampleChunksTo16k(chunks, srcRate) {
  let total = 0;
  for (const c of chunks) total += c.length;
  const merged = new Float32Array(total);
  let off = 0;
  for (const c of chunks) {
    merged.set(c, off);
    off += c.length;
  }
  const targetRate = 16000;
  if (srcRate === targetRate) return merged;
  const ratio = srcRate / targetRate;
  const outLen = Math.max(1, Math.floor(merged.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = merged[idx] || 0;
    const b = merged[Math.min(idx + 1, merged.length - 1)] || 0;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

// 16 log-spaced spectral center frequencies covering core human vocal formants (110 Hz - 4.4 kHz)
const VP_BANDS = [110, 160, 220, 300, 410, 550, 720, 940, 1210, 1550, 1950, 2400, 2900, 3400, 3900, 4400];

function extractVoiceprint(chunks, srcRate) {
  const pcm = resampleChunksTo16k(chunks, srcRate);
  const frameSize = 400; // 25ms @ 16kHz
  const hop = 200; // 12.5ms
  if (pcm.length < frameSize * 3) return null;

  const win = new Float32Array(frameSize);
  for (let i = 0; i < frameSize; i++) win[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (frameSize - 1));

  // Measure frame energies to keep only active voiced speech frames
  const frameRms = [];
  for (let start = 0; start + frameSize <= pcm.length; start += hop) {
    let e = 0;
    for (let i = 0; i < frameSize; i++) {
      const s = pcm[start + i];
      e += s * s;
    }
    frameRms.push(Math.sqrt(e / frameSize));
  }
  const sorted = [...frameRms].sort((a, b) => a - b);
  const p90 = sorted[Math.floor(sorted.length * 0.9)] || 0;
  if (p90 < 0.012) return null;
  const activeThresh = Math.max(0.01, p90 * 0.35);

  const avgVec = new Float64Array(VP_BANDS.length);
  const pitches = [];
  let voicedCount = 0;
  const sr = 16000;
  const minLag = Math.floor(sr / 360); // 360 Hz max F0
  const maxLag = Math.floor(sr / 75);  // 75 Hz min F0

  for (let fIdx = 0; fIdx < frameRms.length; fIdx++) {
    if (frameRms[fIdx] < activeThresh) continue;
    const start = fIdx * hop;
    const bandE = new Float64Array(VP_BANDS.length);
    let meanLog = 0;

    for (let b = 0; b < VP_BANDS.length; b++) {
      const omega = (2 * Math.PI * VP_BANDS[b]) / sr;
      const coeff = 2 * Math.cos(omega);
      let s1 = 0, s2 = 0;
      for (let i = 0; i < frameSize; i++) {
        const s0 = pcm[start + i] * win[i] + coeff * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      const pwr = Math.max(1e-9, s1 * s1 + s2 * s2 - coeff * s1 * s2);
      const le = Math.log(pwr);
      bandE[b] = le;
      meanLog += le;
    }
    meanLog /= VP_BANDS.length;
    // Cepstral mean subtraction makes fingerprint invariant to volume & distance
    for (let b = 0; b < VP_BANDS.length; b++) avgVec[b] += bandE[b] - meanLog;

    // Estimate F0 pitch via normalized autocorrelation on every 2nd voiced frame
    if (voicedCount % 2 === 0 && fIdx * hop + maxLag + 200 < pcm.length) {
      let bestLag = -1, bestCorr = 0.45;
      let e0 = 0;
      for (let i = 0; i < 200; i++) e0 += pcm[start + i] * pcm[start + i];
      if (e0 > 1e-4) {
        for (let lag = minLag; lag <= maxLag; lag += 2) {
          let corr = 0, eL = 0;
          for (let i = 0; i < 200; i++) {
            const a = pcm[start + i];
            const b = pcm[start + i + lag];
            corr += a * b;
            eL += b * b;
          }
          const nc = corr / Math.sqrt(e0 * Math.max(1e-8, eL));
          if (nc > bestCorr) {
            bestCorr = nc;
            bestLag = lag;
          }
        }
        if (bestLag > 0) pitches.push(sr / bestLag);
      }
    }
    voicedCount++;
  }

  if (voicedCount < 6) return null;
  let normSq = 0;
  for (let b = 0; b < VP_BANDS.length; b++) {
    avgVec[b] /= voicedCount;
    normSq += avgVec[b] * avgVec[b];
  }
  const norm = Math.sqrt(normSq) || 1;
  const vector = Array.from(avgVec, (v) => v / norm);
  pitches.sort((a, b) => a - b);
  const pitchHz = pitches.length ? pitches[Math.floor(pitches.length / 2)] : 0;
  return { vector, pitchHz };
}

function compareVoiceprint(cand, ref) {
  if (!cand?.vector || !ref?.vector || cand.vector.length !== ref.vector.length) return { ok: true, score: 1 };
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < ref.vector.length; i++) {
    dot += cand.vector[i] * ref.vector[i];
    na += cand.vector[i] * cand.vector[i];
    nb += ref.vector[i] * ref.vector[i];
  }
  const timbreSim = Math.max(0, Math.min(1, dot / (Math.sqrt(na * nb) || 1)));
  let pitchSim = 0.85;
  if (cand.pitchHz > 60 && ref.pitchHz > 60) {
    const logDiff = Math.log2(cand.pitchHz / ref.pitchHz);
    pitchSim = Math.exp(-(logDiff * logDiff) / (2 * 0.35 * 0.35));
  }
  const score = timbreSim * 0.68 + pitchSim * 0.32;
  const thresh = Number.isFinite(ref.threshold) ? ref.threshold : 0.76;
  return { ok: score >= thresh, score, timbreSim, pitchSim, thresh };
}

function averageVoiceprints(prints) {
  const dim = VP_BANDS.length;
  const sum = new Float64Array(dim);
  const pitches = [];
  for (const p of prints) {
    for (let i = 0; i < dim; i++) sum[i] += p.vector[i] || 0;
    if (p.pitchHz > 60) pitches.push(p.pitchHz);
  }
  let normSq = 0;
  for (let i = 0; i < dim; i++) normSq += sum[i] * sum[i];
  const norm = Math.sqrt(normSq) || 1;
  pitches.sort((a, b) => a - b);
  return {
    vector: Array.from(sum, (v) => v / norm),
    pitchHz: pitches.length ? Math.round(pitches[Math.floor(pitches.length / 2)]) : 0,
    samples: prints.length,
    threshold: 0.76,
  };
}

async function beginEnrollCapture() {
  stopSpeaking();
  const ok = await ensureMicOpen();
  if (!ok) {
    enrollState = null;
    return;
  }
  manualListening = true;
  isCapturingSpeech = false;
  recordedChunks = [];
  preRollChunks = [];
  speechStartAt = performance.now();
  lastVoiceAt = performance.now();
  updateMicUI();
}

async function startVoiceEnrollment() {
  enrollState = { step: 0, total: ENROLL_PROMPTS.length, prints: [] };
  if (drawer) drawer.classList.add("hidden");
  setBubble(`Voice Enrollment (1/${ENROLL_PROMPTS.length}): ${ENROLL_PROMPTS[0]}`, "thinking", true);
  triggerAction("tilt", 1.8);
  await beginEnrollCapture();
}

function updateVoiceLockUI() {
  if (optSpeakerLock) optSpeakerLock.checked = speakerLockEnabled;
  if (btnEnrollVoice) {
    btnEnrollVoice.textContent = enrolledVoiceprint ? "Re-enroll Voice ✓" : "Enroll Voice";
  }
  if (btnClearVoice) {
    btnClearVoice.disabled = !enrolledVoiceprint;
  }
}

async function processSpokenAudio(chunks, wasManual) {
  isTranscribing = true;
  statusDot.classList.add("busy");

  // Voice enrollment capture flow (runs 100% locally — zero Gemini quota!)
  if (enrollState) {
    try {
      const vp = extractVoiceprint(chunks, micSampleRate);
      if (!vp) {
        setBubble(`Too quiet — try again. (${enrollState.step + 1}/${enrollState.total}): ${ENROLL_PROMPTS[enrollState.step]}`, "thinking", true);
        isTranscribing = false;
        statusDot.classList.remove("busy");
        await beginEnrollCapture();
        return;
      }
      enrollState.prints.push(vp);
      enrollState.step++;
      if (enrollState.step < enrollState.total) {
        playChime("nod", true);
        setBubble(`Got it! (${enrollState.step + 1}/${enrollState.total}): ${ENROLL_PROMPTS[enrollState.step]}`, "happy", true);
        isTranscribing = false;
        statusDot.classList.remove("busy");
        setTimeout(() => beginEnrollCapture(), 450);
        return;
      }
      const avg = averageVoiceprints(enrollState.prints);
      const saved = await window.frierenAPI.saveVoiceprint(avg);
      enrollState = null;
      if (saved?.ok) {
        enrolledVoiceprint = saved.voiceprint;
        speakerLockEnabled = true;
        await window.frierenAPI.saveSettings({ speakerLock: true });
        updateVoiceLockUI();
        playChime("proud", true);
        const line = activePersona === "jarvis"
          ? `Voiceprint locked in (${avg.pitchHz} Hz), sir. I'll only respond to your voice in hands-free mode.`
          : `Voice locked in (${avg.pitchHz} Hz). Now I'll only listen to your voice.`;
        setBubble(line, "proud", false);
        triggerAction("nod", 2.0);
        speakSubtitled(line, "あなたの声を覚えたよ。これからはあなたの声だけに反応するね。", "proud");
      }
    } catch {
      enrollState = null;
      setBubble("Could not save voiceprint.", "sad");
    } finally {
      isTranscribing = false;
      statusDot.classList.remove("busy");
    }
    return;
  }

  // Speaker Verification Gate: reject other voices / TV / background chatter locally!
  if (!wasManual && speakerLockEnabled && enrolledVoiceprint) {
    const cand = extractVoiceprint(chunks, micSampleRate);
    if (!cand) {
      isTranscribing = false;
      statusDot.classList.remove("busy");
      return;
    }
    const cmp = compareVoiceprint(cand, enrolledVoiceprint);
    if (!cmp.ok) {
      console.log(`Speaker Lock ignored voice (score=${cmp.score.toFixed(2)} < ${cmp.thresh})`);
      showTranscript(`Ignored other voice (${Math.round(cmp.score * 100)}%)`);
      isTranscribing = false;
      statusDot.classList.remove("busy");
      return;
    }
  }

  if (wasManual) {
    setBubble(activePersona === "jarvis" ? "Processing audio..." : "Listening closely...", "thinking", true);
  }
  try {
    const wavB64 = encodeWav16kBase64(chunks, micSampleRate);
    const tr = await window.frierenAPI.transcribeAudio(wavB64);
    if (tr?.rateLimited) {
      wakeCooldownUntil = performance.now() + 15000;
      setBubble("All voice transcription quotas hit the free limit — pausing 15s.", "sleepy");
      return;
    }
    if (tr?.error && wasManual) {
      setBubble(`Voice error: ${tr.message || "transcription failed"}`, "sad");
      return;
    }
    const transcript = String(tr?.text || "").trim();
    if (!transcript) {
      if (wasManual) {
        setBubble(activePersona === "jarvis" ? "Didn't quite catch that, sir." : "...Didn't catch that.", "neutral");
      }
      return;
    }

    if (wasManual) {
      chatInput.value = "";
      showTranscript(transcript);
      isTranscribing = false;
      await sendMessageToCompanion(transcript);
      return;
    }

    // Check strict wake phrases ("Hey Jarvis", "Hey Frieren", "Hey Maomao")
    const now = performance.now();
    const wasAttentive = now < followUpUntil;
    const jarvisHit = JARVIS_WAKE_RE.test(transcript);
    const frierenHit = FRIEREN_WAKE_RE.test(transcript);
    const maomaoHit = MAOMAO_WAKE_RE.test(transcript);

    // While in Sleep Mode, stay completely silent — only wake on an explicit wake phrase!
    if (isSleepMode) {
      if (WAKE_INTENT_RE.test(transcript) || jarvisHit || frierenHit || maomaoHit) {
        exitSleepMode(true);
      }
      return;
    }

    // Check for natural exit phrases first (e.g. "thanks Jarvis", "standby", "goodbye")
    if ((wasAttentive || jarvisHit || frierenHit || maomaoHit) && END_CHAT_RE.test(transcript)) {
      followUpUntil = 0;
      conversationActive = false;
      updateMicUI();
      const who = jarvisHit ? "jarvis" : maomaoHit ? "maomao" : frierenHit ? "frieren" : activePersona;
      const line =
        who === "jarvis"
          ? "Anytime, sir. Standing by."
          : who === "maomao"
          ? "...Very well. I'll be sorting my herbs."
          : "...Alright. I'll be right here.";
      const jpLine =
        who === "maomao"
          ? "…そう。じゃあ、薬草の整理でもしてるわ。"
          : "…わかった。ここにいるね。";
      setBubble(line, "neutral");
      triggerAction("nod", 1.6);
      if (voiceEnabled) speakSubtitled(line, jpLine, "neutral");
      return;
    }

    // Only switch/respond to the designated "Hey <Name>" phrase for each character
    let targetPersona = null;
    let promptText = transcript;
    if (jarvisHit) {
      targetPersona = "jarvis";
      promptText = stripWakePhrase(transcript, JARVIS_WAKE_RE);
    } else if (maomaoHit && cachedMaomaoModel) {
      targetPersona = "maomao";
      promptText = stripWakePhrase(transcript, MAOMAO_WAKE_RE);
    } else if (frierenHit) {
      targetPersona = "frieren";
      promptText = stripWakePhrase(transcript, FRIEREN_WAKE_RE);
    } else if (wasAttentive) {
      // Only follow up if it sounds like actual speech addressed to the companion (not "uh" / "ok" / cough)
      if (FILLER_RE.test(transcript) || transcript.length < 3) {
        return;
      }
      targetPersona = activePersona;
    } else {
      // Not addressed by name and not in an active 20s follow-up — stay completely quiet!
      return;
    }

    if (targetPersona && targetPersona !== activePersona) {
      await switchPersonaLive(targetPersona);
    }

    // Open/refresh the 20s attentive window (like a human looking up when you call their name!)
    followUpUntil = performance.now() + ATTENTIVE_WINDOW_MS;
    conversationActive = true;
    updateMicUI();

    if (!promptText) {
      playChime("wake");
      if (activePersona === "jarvis") {
        const greet = pickRandom(JARVIS_ACKS);
        setBubble(greet, "happy");
        triggerAction("nod", 1.6);
        if (voiceEnabled) speakReply(greet);
      } else {
        const [greetEn, greetJp] = pickRandom(activePersona === "maomao" ? MAOMAO_ACKS : FRIEREN_ACKS);
        setBubble(greetEn, "happy");
        triggerAction("nod", 1.6);
        if (voiceEnabled) speakSubtitled(greetEn, greetJp, "neutral");
      }
      return;
    }

    playChime("wake");
    showTranscript(promptText);
    isTranscribing = false;
    await sendMessageToCompanion(promptText);
    // Refresh attentive timer after finishing the reply so follow-ups feel seamless
    followUpUntil = performance.now() + ATTENTIVE_WINDOW_MS;
    updateMicUI();
  } finally {
    isTranscribing = false;
    statusDot.classList.remove("busy");
    updateMicUI();
    closeMicIfIdle();
  }
}

async function toggleManualMic() {
  if (manualListening) {
    manualListening = false;
    const chunks = recordedChunks;
    recordedChunks = [];
    isCapturingSpeech = false;
    updateMicUI();
    if (chunks.length > 3) {
      await processSpokenAudio(chunks, true);
    } else {
      closeMicIfIdle();
    }
    return;
  }

  stopSpeaking();
  const ok = await ensureMicOpen();
  if (!ok) return;
  manualListening = true;
  isCapturingSpeech = false;
  recordedChunks = [];
  preRollChunks = [];
  speechStartAt = performance.now();
  lastVoiceAt = performance.now();
  updateMicUI();
  setBubble(activePersona === "jarvis" ? "Listening, sir..." : "I'm listening...", "thinking", true);
  triggerAction("tilt", 1.2);
  if (jarvisCore) jarvisCore.showReaction("?", 2.6, "#3ce7ff");
  else showFrierenReaction("?", 2.6, "#2d7d72");
}

async function toggleWakeMode() {
  if (wakeEnabled) {
    wakeEnabled = false;
    conversationActive = false;
    followUpUntil = 0;
    updateMicUI();
    closeMicIfIdle();
    setBubble(activePersona === "jarvis" ? "Conversation mode off, sir." : "Resting my ears.", "neutral");
    return;
  }

  const ok = await ensureMicOpen();
  if (!ok) return;
  wakeEnabled = true;
  followUpUntil = 0; // Start in quiet STANDBY — only wakes when addressed by name!
  conversationActive = false;
  setBubble(
    activePersona === "jarvis"
      ? 'Standing by, sir. I will only respond when you say "Jarvis" (or "Hey Jarvis").'
      : 'Standing by. Say "Frieren" or "Hey Frieren" whenever you need me.',
    "neutral"
  );
  updateMicUI();
  triggerAction("nod", 1.4);
}

function updateVoiceButton(enabled) {
  voiceEnabled = Boolean(enabled);
  btnVoice.classList.toggle("active", voiceEnabled);
  btnVoice.textContent = voiceEnabled ? "🔊" : "🔇";
  btnVoice.title = voiceEnabled ? "Mute voice" : "Unmute voice";
  if (!voiceEnabled) stopSpeaking();
}

// --- Three.js Setup (tuned for Intel Iris Xe integrated graphics) ---
const renderer = new THREE.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  powerPreference: "low-power",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.86;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const BASE_CAMERA_FOV = 34;
const camera = new THREE.PerspectiveCamera(BASE_CAMERA_FOV, 1, 0.1, 40);
camera.position.set(0, 1.18, 3.15);
camera.lookAt(0, 0.98, 0);

// Balanced softer lighting so Frieren's face, eyes, blush, and brows stay crisp (never washed out!)
const hemiLight = new THREE.HemisphereLight(0xf5efe6, 0x4d5b6e, 0.55);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff0d6, 0.72);
keyLight.position.set(1.8, 2.3, 2.5);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x8dd5c6, 0.24);
rimLight.position.set(-2.5, 2.0, -2.0);
scene.add(rimLight);

let builtinAvatar = null;
let jarvisCore = null;
let currentVrm = null;
let currentGlb = null;
let activePersona = "frieren";
let cachedAutoModel = null;
let cachedMaomaoModel = null;
let isWakingUp = false;
let wakeUpElapsed = 0;
const WAKE_UP_DURATION = 8.4;
let wakeUpGreeted = false;
let wakeUpDizzyShown = false;
let isDizzyWake = false;
let dizzyWakeElapsed = 0;
const DIZZY_WAKE_DURATION = 6.2;
let dizzyWakeGreeted = false;
let dizzyWakeIconShown = false;
let isStretchingByBed = false;
const BED_SIDE_X = 1.12; // Right side of bed (bed rail ends at +0.75; nightstand occupies -1.08)
const BED_SIDE_Z = 0.05;
let drowsyAfterWakeTimer = 0;

function resetWakeCameraAndState() {
  isWakingUp = false;
  isDizzyWake = false;
  isStretchingByBed = false;
  wakeUpElapsed = 0;
  dizzyWakeElapsed = 0;
  wakeUpGreeted = false;
  wakeUpDizzyShown = false;
  dizzyWakeGreeted = false;
  dizzyWakeIconShown = false;
  if (Math.abs(camera.fov - BASE_CAMERA_FOV) > 0.01) {
    camera.fov = BASE_CAMERA_FOV;
    camera.updateProjectionMatrix();
  }
  camera.rotation.z = 0;
  if (sleepBlanketMesh) {
    sleepBlanketMesh.position.z = -0.04;
    sleepBlanketMesh.scale.y = 1.0;
  }
  if (sleepCuffMesh) {
    sleepCuffMesh.position.z = -0.14;
    sleepCuffMesh.scale.y = 1.035;
  }
}

function startDizzyWakeBesideBed() {
  isWakingUp = false;
  isStretchingByBed = false;
  isDizzyWake = true;
  dizzyWakeElapsed = 0;
  dizzyWakeGreeted = false;
  dizzyWakeIconShown = false;
  drowsyAfterWakeTimer = 7.5;
  frierenBedGroup.visible = true;
  avatarRoot.rotation.set(0, 0, 0);
  avatarRoot.position.set(BED_SIDE_X, 0, BED_SIDE_Z);
  if (currentVrm) {
    currentVrm.scene.position.set(0, 0, 0);
    currentVrm.scene.rotation.set(0, currentVrm.meta?.metaVersion === "0" ? Math.PI : 0, 0);
  }
  setBubble("Whoa...", "sleepy", false);
}

// Reusable dizzy stand-wobble -> brace -> recover pose (shared by Mixamo handoff & procedural wake-up)
function applyDizzyStandPose({ em, hum, dt, u, swayEnv, braceEnv, dipEnv, sgn, camRollEnv }) {
  // Slow uneven figure-eight / pendulum micro-sway in spine + head/neck lagging behind chest
  const swayA = Math.sin(u * 2.1) * 0.068 * swayEnv;
  const swayB = Math.sin(u * 4.2 + 0.6) * 0.03 * swayEnv;
  const lagA = Math.sin((u - 0.34) * 2.1) * 0.088 * swayEnv;
  const lagB = Math.cos((u - 0.28) * 1.95) * 0.048 * swayEnv;
  const leanToBed = -0.065 * braceEnv; // Right side (-X) is closer to the bed rail at x=+0.75

  // Half-closed squinting dizzy eyes (pause normal blinking) + slight grimace
  const squint = Math.max(0.5 * swayEnv, 0.62 * braceEnv) + Math.sin(u * 5.0) * 0.06 * braceEnv;
  const blinkVal = THREE.MathUtils.clamp(squint, 0, 0.88);
  if (em) {
    for (const key of ["happy", "angry", "surprised"]) {
      em.setValue(key, damp(em.getValue(key) || 0, 0, 6, dt));
    }
    em.setValue("sad", damp(em.getValue("sad") || 0, 0.26 * braceEnv, 6, dt));
    em.setValue("relaxed", damp(em.getValue("relaxed") || 0, 0.56 * swayEnv, 6, dt));
    if (em.expressionMap?.blinkLeft && em.expressionMap?.blinkRight) {
      em.setValue("blink", 0);
      em.setValue("blinkLeft", blinkVal);
      em.setValue("blinkRight", blinkVal);
    } else {
      em.setValue("blink", blinkVal);
      em.setValue("blinkLeft", blinkVal);
      em.setValue("blinkRight", blinkVal);
    }
    em.setValue("oh", 0.16 * braceEnv);
    em.setValue("ou", 0.14 * braceEnv);
    em.setValue("aa", 0.04 * braceEnv);
    applyExtraMorphs({ Fcl_BRW_Sorrow: 0.62 * braceEnv + 0.25 * swayEnv, Fcl_MTH_Up: 0 }, dt);
  }

  // Subtle camera Dutch tilt + gentle FOV ease (applied after lookAt so roll sticks)
  const targetFov = BASE_CAMERA_FOV + 2.2 * camRollEnv;
  if (Math.abs(camera.fov - targetFov) > 0.01) {
    camera.fov = damp(camera.fov, targetFov, 5, dt);
    camera.updateProjectionMatrix();
  }
  const camRoll = Math.sin(u * 1.85) * 0.046 * camRollEnv;

  if (hum) {
    const hips = hum.getNormalizedBoneNode("hips");
    const spine = hum.getNormalizedBoneNode("spine");
    const chest = hum.getNormalizedBoneNode("upperChest") || hum.getNormalizedBoneNode("chest");
    const neck = hum.getNormalizedBoneNode("neck");
    const headNode = hum.getNormalizedBoneNode("head");
    const lua = hum.getNormalizedBoneNode("leftUpperArm");
    const rua = hum.getNormalizedBoneNode("rightUpperArm");
    const lla = hum.getNormalizedBoneNode("leftLowerArm");
    const rla = hum.getNormalizedBoneNode("rightLowerArm");
    const lHand = hum.getNormalizedBoneNode("leftHand");
    const rHand = hum.getNormalizedBoneNode("rightHand");
    const lUpperLeg = hum.getNormalizedBoneNode("leftUpperLeg");
    const rUpperLeg = hum.getNormalizedBoneNode("rightUpperLeg");
    const lLowerLeg = hum.getNormalizedBoneNode("leftLowerLeg");
    const rLowerLeg = hum.getNormalizedBoneNode("rightLowerLeg");
    const lFoot = hum.getNormalizedBoneNode("leftFoot");
    const rFoot = hum.getNormalizedBoneNode("rightFoot");

    const kneeBend = 0.06 * swayEnv + 0.24 * dipEnv + 0.1 * braceEnv;
    if (lUpperLeg) lUpperLeg.rotation.x = damp(lUpperLeg.rotation.x, sgn * (-kneeBend * 0.56), 6.5, dt);
    if (rUpperLeg) rUpperLeg.rotation.x = damp(rUpperLeg.rotation.x, sgn * (-kneeBend * 0.56), 6.5, dt);
    if (lLowerLeg) lLowerLeg.rotation.x = damp(lLowerLeg.rotation.x, sgn * kneeBend, 6.5, dt);
    if (rLowerLeg) rLowerLeg.rotation.x = damp(rLowerLeg.rotation.x, sgn * kneeBend, 6.5, dt);
    if (lFoot) lFoot.rotation.x = damp(lFoot.rotation.x, sgn * (-kneeBend * 0.44), 6.5, dt);
    if (rFoot) rFoot.rotation.x = damp(rFoot.rotation.x, sgn * (-kneeBend * 0.44), 6.5, dt);

    if (hips) {
      hips.position.x = damp(hips.position.x, swayA * 0.28 + leanToBed * 0.35, 6, dt);
      if (vrmRestHipsY !== null) {
        const legDrop = 0.44 * (1 - Math.cos(kneeBend));
        hips.position.y = damp(hips.position.y, vrmRestHipsY - legDrop, 8, dt);
      }
      hips.rotation.z = damp(hips.rotation.z, sgn * (leanToBed * 0.65 + swayA * 0.42), 5.5, dt);
      hips.rotation.y = damp(hips.rotation.y, swayB * 0.8, 5, dt);
    }
    if (spine) {
      spine.rotation.x = damp(spine.rotation.x, sgn * (0.09 * dipEnv + 0.08 * braceEnv + swayB * 0.55), 5.5, dt);
      spine.rotation.z = damp(spine.rotation.z, sgn * (swayA * 0.85 + leanToBed * 0.45), 5.5, dt);
      spine.rotation.y = damp(spine.rotation.y, -swayB * 0.65, 5, dt);
    }
    if (chest) {
      chest.rotation.x = damp(chest.rotation.x, sgn * (0.06 * dipEnv + 0.07 * braceEnv + swayB * 0.4), 5.5, dt);
      chest.rotation.z = damp(chest.rotation.z, sgn * (swayA * 0.55), 5.5, dt);
      chest.rotation.y = damp(chest.rotation.y, swayA * 0.5, 5, dt);
    }
    // Neck & head trail smoothly behind the chest to sell dizziness
    if (neck) {
      neck.rotation.x = damp(neck.rotation.x, sgn * (0.05 * braceEnv + lagB * 0.45), 4.2, dt);
      neck.rotation.z = damp(neck.rotation.z, sgn * (lagA * 0.55), 4.2, dt);
      neck.rotation.y = damp(neck.rotation.y, -lagA * 0.35, 4.2, dt);
    }
    if (headNode) {
      headNode.rotation.x = damp(headNode.rotation.x, sgn * (0.11 * braceEnv + lagB * 0.65), 3.8, dt);
      headNode.rotation.z = damp(headNode.rotation.z, sgn * (lagA * 0.85 + 0.09 * braceEnv), 3.8, dt);
      headNode.rotation.y = damp(headNode.rotation.y, -lagA * 0.45 + Math.sin(u * 1.45) * 0.08 * swayEnv, 3.8, dt);
    }

    // Free LEFT hand gently presses left temple/forehead while RIGHT arm lowers out to brace toward the bed rail
    if (lua) {
      lua.rotation.order = "YXZ";
      lua.rotation.z = damp(lua.rotation.z, sgn * THREE.MathUtils.lerp(-1.14, -0.68, braceEnv), 5.5, dt);
      lua.rotation.y = damp(lua.rotation.y, THREE.MathUtils.lerp(0.06, -0.58, braceEnv), 5.5, dt);
      lua.rotation.x = damp(lua.rotation.x, 0, 5.5, dt);
    }
    if (lla) {
      lla.rotation.order = "ZXY";
      lla.rotation.z = damp(lla.rotation.z, sgn * THREE.MathUtils.lerp(0.06, 1.24, braceEnv), 5.5, dt);
      lla.rotation.y = damp(lla.rotation.y, THREE.MathUtils.lerp(-0.18, -0.88, braceEnv), 5.5, dt);
      lla.rotation.x = damp(lla.rotation.x, 0, 5.5, dt);
    }
    if (lHand) {
      lHand.rotation.x = damp(lHand.rotation.x, sgn * (-0.18 * braceEnv), 6, dt);
      lHand.rotation.z = damp(lHand.rotation.z, sgn * (-0.14 * braceEnv), 6, dt);
    }

    // RIGHT arm (closer to the bed rail at x=+0.75) reaches subtly outward/down to steady balance
    if (rua) {
      rua.rotation.order = "YXZ";
      rua.rotation.z = damp(rua.rotation.z, sgn * THREE.MathUtils.lerp(1.14, 0.84, Math.max(braceEnv, swayEnv * 0.7)), 5.5, dt);
      rua.rotation.y = damp(rua.rotation.y, THREE.MathUtils.lerp(-0.06, 0.24, braceEnv), 5.5, dt);
      rua.rotation.x = damp(rua.rotation.x, 0, 5.5, dt);
    }
    if (rla) {
      rla.rotation.order = "ZXY";
      rla.rotation.z = damp(rla.rotation.z, sgn * THREE.MathUtils.lerp(-0.06, -0.22, braceEnv), 5.5, dt);
      rla.rotation.y = damp(rla.rotation.y, THREE.MathUtils.lerp(0.18, 0.34, braceEnv), 5.5, dt);
      rla.rotation.x = damp(rla.rotation.x, 0, 5.5, dt);
    }
    if (rHand) {
      rHand.rotation.x = damp(rHand.rotation.x, sgn * (-0.1 * braceEnv), 6, dt);
      rHand.rotation.z = damp(rHand.rotation.z, sgn * (0.08 * braceEnv), 6, dt);
    }
  }

  return camRoll;
}
let activeMood = "neutral";
let activeAction = "idle";
let actionTimer = 0;
let actionDuration = 2.2;
let talkTimer = 0;
let talkText = "";
let talkElapsed = 0;
let vrmBlinkTimer = 2.8;
let vrmBlinkProgress = 0;
let vrmDoubleBlinkQueued = false;
let vrmHeight = 1.65;
let isDecember = false;
let isBirthday = false;
let focusPaused = false;
let autoFocusEnabled = true;
let isSleepMode = false;
let lastPointerMoveAt = performance.now();
const lookTarget = { x: 0, y: 0 };

const SLEEP_INTENT_RE = /\b(?:going to sleep|gonna sleep|time to sleep|take a nap|taking a nap|have a nap|need a nap|sleep mode|nap mode|good\s*night|sweet dreams|matutulog(?:\s+na)?|idlip(?:\s+muna)?|matulog(?:\s+sa)?|pahulay(?:\s+sa)?|katulog)\b/i;
const WAKE_INTENT_RE = /\b(?:i(?:'m|\s+am)\s+awake|wake\s+up|good\s+morning|gising\s+na|mata\s+na|i(?:'m|\s+am)\s+back)\b/i;

// --- Cozy Dynamic 3D Bedroom Diorama for Frieren's Sleep / Nap Mode (sized generously around 1.65m VRM!) ---
const frierenBedGroup = new THREE.Group();
frierenBedGroup.visible = false;
scene.add(frierenBedGroup);
let sleepBlanketMesh = null;
let sleepCuffMesh = null;
let sleepLanternLight = null;
let sleepLanternGlow = null;
let sleepCameraT = 0;

(function buildFrierenBed() {
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c27, roughness: 0.76 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x432a1a, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4aa4f, roughness: 0.32, metalness: 0.6 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xefe7d9, roughness: 0.94 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xfbf7f0, roughness: 0.9 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x39756c, roughness: 0.88 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xf5efe2, roughness: 0.92 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x2e4c54, roughness: 0.95 });
  const lampGlassMat = new THREE.MeshBasicMaterial({ color: 0xffd596 });

  // Soft woven floor rug grounding the bed
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.015, 36), rugMat);
  rug.position.set(-0.08, 0.008, 0.02);
  rug.scale.set(1.0, 1, 1.15);
  frierenBedGroup.add(rug);

  // Generous bed frame (inner space: 1.42m wide x 2.20m long so VRM + hair + feet NEVER clip!)
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 2.3), woodMat);
  base.position.set(0, 0.23, 0);
  frierenBedGroup.add(base);
  for (const lx of [-0.68, 0.68]) {
    for (const lz of [-1.08, 1.08]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.1), woodDarkMat);
      leg.position.set(lx, 0.12, lz);
      frierenBedGroup.add(leg);
    }
  }
  // Sculpted headboard + vertical slats + gold finials (far back at z = -1.16)
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.72, 0.09), woodMat);
  headboard.position.set(0, 0.66, -1.16);
  frierenBedGroup.add(headboard);
  const headRail = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 0.12), woodDarkMat);
  headRail.position.set(0, 1.03, -1.16);
  frierenBedGroup.add(headRail);
  for (const sx of [-0.45, -0.15, 0.15, 0.45]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.04), goldMat);
    slat.position.set(sx, 0.68, -1.11);
    frierenBedGroup.add(slat);
  }
  for (const fx of [-0.73, 0.73]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 1.08, 12), woodDarkMat);
    post.position.set(fx, 0.54, -1.16);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 14), goldMat);
    finial.position.set(fx, 1.13, -1.16);
    frierenBedGroup.add(post, finial);
  }
  // Low footboard (at z = +1.16, well past Frieren's feet at +0.78!)
  const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.34, 0.08), woodMat);
  footboard.position.set(0, 0.38, 1.16);
  frierenBedGroup.add(footboard);
  for (const fx of [-0.73, 0.73]) {
    const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.58, 12), woodDarkMat);
    fPost.position.set(fx, 0.29, 1.16);
    const fFinial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), goldMat);
    fFinial.position.set(fx, 0.61, 1.16);
    frierenBedGroup.add(fPost, fFinial);
  }

  // Side rails softly hugging the mattress
  for (const rx of [-0.73, 0.73]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 2.26), woodDarkMat);
    rail.position.set(rx, 0.32, 0);
    frierenBedGroup.add(rail);
  }

  // Thick plush cream mattress (top surface at y = 0.44)
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 2.22), mattressMat);
  mattress.position.set(0, 0.33, 0);
  frierenBedGroup.add(mattress);

  // Two stacked plump pillows with soft rounded edges (head rests cleanly around z = -0.72)
  const pillowBack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), pillowMat);
  pillowBack.scale.set(1.25, 0.28, 0.56);
  pillowBack.position.set(0, 0.51, -0.82);
  pillowBack.rotation.x = 0.14;
  frierenBedGroup.add(pillowBack);

  const pillowMain = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), pillowMat);
  pillowMain.scale.set(1.18, 0.26, 0.52);
  pillowMain.position.set(0, 0.5, -0.64);
  frierenBedGroup.add(pillowMain);

  // Sculpted arched sage-teal blanket quilt (curves cleanly OVER torso & legs, leaves face/shoulders clear!)
  const quiltShape = new THREE.Shape();
  quiltShape.moveTo(-0.71, 0);
  quiltShape.quadraticCurveTo(-0.68, 0.34, 0, 0.37);
  quiltShape.quadraticCurveTo(0.68, 0.34, 0.71, 0);
  quiltShape.lineTo(-0.71, 0);

  const quiltGeo = new THREE.ExtrudeGeometry(quiltShape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 20,
  });
  sleepBlanketMesh = new THREE.Mesh(quiltGeo, blanketMat);
  sleepBlanketMesh.position.set(0, 0.43, -0.04);
  frierenBedGroup.add(sleepBlanketMesh);

  // Cream folded duvet cuff along the top edge of the blanket
  const cuffGeo = new THREE.ExtrudeGeometry(quiltShape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.032,
    bevelSegments: 3,
    curveSegments: 20,
  });
  sleepCuffMesh = new THREE.Mesh(cuffGeo, cuffMat);
  sleepCuffMesh.scale.set(1.015, 1.035, 1);
  sleepCuffMesh.position.set(0, 0.43, -0.14);
  frierenBedGroup.add(sleepCuffMesh);

  // Cute wooden nightstand + flickering warm mage lantern next to the pillow!
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.46), woodMat);
  stand.position.set(-1.08, 0.24, -0.82);
  frierenBedGroup.add(stand);
  const standTop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.52), woodDarkMat);
  standTop.position.set(-1.08, 0.5, -0.82);
  frierenBedGroup.add(standTop);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 14), goldMat);
  lampBase.position.set(-1.08, 0.55, -0.82);
  frierenBedGroup.add(lampBase);
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 14), lampGlassMat);
  lampBulb.position.set(-1.08, 0.68, -0.82);
  frierenBedGroup.add(lampBulb);
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 14), goldMat);
  lampCap.position.set(-1.08, 0.8, -0.82);
  frierenBedGroup.add(lampCap);

  sleepLanternGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffc675,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sleepLanternGlow.position.set(-1.08, 0.68, -0.82);
  frierenBedGroup.add(sleepLanternGlow);

  sleepLanternLight = new THREE.PointLight(0xffbe73, 1.4, 4.8, 1.4);
  sleepLanternLight.position.set(-0.9, 1.0, -0.65);
  frierenBedGroup.add(sleepLanternLight);
})();

function getBedCameraTransform() {
  // High cozy 3/4 overhead view aimed near the pillow so Frieren's sleeping face is unmistakably clear!
  const distScale = camera.aspect < 1 ? 1 / Math.max(0.76, camera.aspect * 0.96) : 1.0;
  return {
    x: 1.02 * distScale,
    y: 2.26 * distScale,
    z: 0.68 * distScale,
  };
}

function restoreDefaultLighting() {
  hemiLight.color.setHex(0xf5efe6);
  hemiLight.groundColor.setHex(0x4d5b6e);
  hemiLight.intensity = 0.55;
  keyLight.color.setHex(0xfff0d6);
  keyLight.intensity = 0.72;
  keyLight.position.set(1.8, 2.3, 2.5);
  rimLight.intensity = 0.24;
}

function enterSleepMode(announce = true) {
  if (liveModeActive) stopLiveVoiceCall(false);
  // Always go completely silent immediately — never speak or pause music during sleep!
  stopSpeaking();
  resetWakeCameraAndState();
  actionTimer = 0;
  activeAction = "idle";
  isSleepMode = true;
  if (activePersona === "jarvis" && jarvisCore) {
    jarvisCore.setSleepMode(true);
    const z = camera.aspect < 1 ? 4.2 / Math.max(0.75, camera.aspect) : 4.2;
    camera.position.set(0, 1.0, Math.min(5.4, z));
    camera.lookAt(0, 1.0, 0);
    if (announce) {
      setBubble("... (deep-space standby · click or /wake to resume)", "sleepy", false);
    }
  } else {
    frierenBedGroup.visible = true;
    showFrierenReaction("zZz", 999, "#89add6");
    if (currentVrm && vrmMixer && vrmaClips.has("layingsleep")) {
      const layingRootY = 0.62 - 1.0866 * (vrmRestHipsY || 0.85);
      avatarRoot.rotation.set(0, 0, 0);
      avatarRoot.position.set(0, layingRootY, -0.14);
      currentVrm.scene.position.set(0, 0, 0);
      currentVrm.scene.rotation.set(0, currentVrm.meta?.metaVersion === "0" ? Math.PI : 0, 0);
      playVrmaClip("layingsleep", { loop: true, fade: 0.25 });
    }
    // Cozy moonlight + soft warm key angled down onto her sleeping face so features stay clear
    hemiLight.color.setHex(0x9cb7e8);
    hemiLight.groundColor.setHex(0x2d3752);
    hemiLight.intensity = 0.56;
    keyLight.color.setHex(0xffe0b5);
    keyLight.intensity = 0.62;
    keyLight.position.set(1.2, 2.8, 0.8);
    rimLight.intensity = 0.2;
    const bc = getBedCameraTransform();
    camera.position.set(bc.x, bc.y, bc.z);
    camera.lookAt(-0.04, 0.56, -0.44);
    if (announce) {
      setBubble("zZz... (click or /wake to wake up)", "sleepy", false);
    }
  }
}

function getTimeOfDayGreeting(persona) {
  const hr = new Date().getHours();
  if (persona === "maomao") {
    if (hr >= 5 && hr < 12) return "Good morning, Lindo. Give me a second — I haven't had tea yet.";
    if (hr >= 12 && hr < 18) return "Good afternoon. That was a surprisingly decent nap.";
    if (hr >= 18) return "Good evening, Lindo. Quiet hours like this are nice for brewing.";
    return "Hey, Lindo. Quiet hours like this are nice.";
  }
  if (persona === "jarvis") {
    if (hr >= 5 && hr < 12) return "Good morning, sir. Returning from deep-space standby.";
    if (hr >= 12 && hr < 18) return "Good afternoon, sir. Exiting deep-space standby.";
    if (hr >= 18) return "Good evening, sir. All systems returning to nominal.";
    return "Good evening, sir — burning the midnight oil again, I see.";
  }
  if (hr >= 5 && hr < 12) return "Good morning, Lindo. Five more minutes next time.";
  if (hr >= 12 && hr < 18) return "Good afternoon, Lindo. Did I nap right through lunch?";
  if (hr >= 18) return "Good evening, Lindo. The sky's already dark.";
  return "Hey, Lindo. Quiet night.";
}

function getTimeOfDayGreetingJp(persona) {
  const hr = new Date().getHours();
  if (persona === "maomao") {
    if (hr >= 5 && hr < 12) return "おはよう、リンド。まだお茶も飲んでないのに。";
    if (hr >= 12 && hr < 18) return "こんにちは。意外と悪くない昼寝だったわ。";
    if (hr >= 18) return "こんばんは、リンド。静かで調合日和ね。";
    return "起きてるのね、リンド。静かな夜だわ。";
  }
  if (hr >= 5 && hr < 12) return "おはよう、リンド。次はあと5分だけ寝かせて。";
  if (hr >= 12 && hr < 18) return "こんにちは、リンド。お昼寝しすぎたかな。";
  if (hr >= 18) return "こんばんは、リンド。もうすっかり暗くなったね。";
  return "リンド、静かな夜だね。";
}

function exitSleepMode(announce = true) {
  if (!isSleepMode) return;
  isSleepMode = false;
  if (jarvisCore) {
    frierenBedGroup.visible = false;
    restoreDefaultLighting();
    jarvisCore.setSleepMode(false);
    const z = camera.aspect < 1 ? 3.95 / Math.max(0.75, camera.aspect) : 3.95;
    camera.position.set(0, 1.0, Math.min(5.2, z));
    camera.lookAt(0, 1.0, 0);
    if (announce) {
      playChime("happy", true);
      const line = getTimeOfDayGreeting("jarvis");
      setBubble(line, "happy", false);
      triggerAction("pulse", 1.8);
      if (voiceEnabled) speakReply(line, undefined, "happy");
    }
  } else if (currentVrm && announce) {
    // Mixamo get-up-from-bed -> dizzy wobble & brace settle -> drowsy recovery greeting
    if (vrmMixer && vrmaClips.has("gettingup")) {
      resetWakeCameraAndState();
      drowsyAfterWakeTimer = 9.0;
      frierenBedGroup.visible = true;
      avatarRoot.rotation.set(0, 0, 0);
      avatarRoot.position.set(BED_SIDE_X, 0, BED_SIDE_Z);
      currentVrm.scene.position.set(0, 0, 0);
      currentVrm.scene.rotation.set(0, currentVrm.meta?.metaVersion === "0" ? Math.PI : 0, 0);
      showFrierenReaction("zZz", 2.0, "#89add6");
      setBubble("Getting up...", "sleepy", false);
      playVrmaClip("gettingup", { loop: false, fade: 0.32 });
      const clipDur = vrmaClips.get("gettingup")?.duration || 2.8;
      actionTimer = Math.min(8.5, clipDur);
      actionDuration = actionTimer;
    } else {
      resetWakeCameraAndState();
      isWakingUp = true;
      drowsyAfterWakeTimer = 9.0;
      frierenBedGroup.visible = true;
      showFrierenReaction("zZz", 1.8, "#89add6");
      setBubble("Hold on...", "sleepy", false);
    }
  } else {
    resetWakeCameraAndState();
    frierenBedGroup.visible = false;
    restoreDefaultLighting();
    avatarRoot.rotation.set(0, 0, 0);
    avatarRoot.position.set(0, 0, 0);
    frierenRxTimer = 0;
    if (currentVrm) {
      camera.position.set(0, vrmHeight * 0.76, 1.72);
      camera.lookAt(0, vrmHeight * 0.71, 0);
    } else {
      camera.position.set(0, 1.18, 3.15);
      camera.lookAt(0, 0.98, 0);
    }
    if (announce) {
      playChime("happy", true);
      const line = getTimeOfDayGreeting(activePersona);
      setBubble(line, "sleepy", false);
      triggerAction("wave", 2.0);
      if (voiceEnabled) speakSubtitled(line, getTimeOfDayGreetingJp(activePersona), "sleepy");
    }
  }
}

// Natural human-like motion state (eye saccades + damped springs + weight shift)
let eyeSaccadeTimer = 2.6;
let eyeWanderX = 0;
let eyeWanderY = 0;
let smoothEyeX = 0;
let smoothEyeY = 0;
let smoothLookX = 0;
let smoothLookY = 0;
let mouthSmooth = 0;
const vrmSprings = {
  headX: { v: 0, vel: 0 },
  headY: { v: 0, vel: 0 },
  headZ: { v: 0, vel: 0 },
  luaZ: { v: -1.28, vel: 0 },
  ruaZ: { v: 1.28, vel: 0 },
  llaZ: { v: 0, vel: 0 },
  rlaZ: { v: 0, vel: 0 },
  llaY: { v: -0.18, vel: 0 },
  rlaY: { v: 0.18, vel: 0 },
  bounceY: { v: 0, vel: 0 },
  swayX: { v: 0, vel: 0 },
  wristWave: { v: 0, vel: 0 },
  wristRoll: { v: 0, vel: 0 },
  wristL: { v: 0, vel: 0 },
  wristRollL: { v: 0, vel: 0 },
};

// Smooth deterministic 1D value noise (replaces repetitive sine loops!)
function hash1D(n, seed = 0) {
  const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

function noise1D(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return THREE.MathUtils.lerp(hash1D(i, seed), hash1D(i + 1, seed), u);
}

function fbm1D(x, seed = 0) {
  return noise1D(x, seed) * 0.62 + noise1D(x * 2.07 + 11.3, seed + 5) * 0.26 + noise1D(x * 4.13 + 27.1, seed + 13) * 0.12;
}

// Persona-distinct movement personalities
const PERSONA_MOTION = {
  frieren: {
    springMul: 0.84,
    dampMul: 0.96,
    headLag: 3.6,
    blinkSpeed: 4.8,
    blinkMin: 3.2,
    blinkRange: 3.4,
    saccadeScale: 0.95,
    leanBase: 0.0,
    swayScale: 0.92,
  },
  maomao: {
    springMul: 1.18,
    dampMul: 1.04,
    headLag: 5.8,
    blinkSpeed: 6.5,
    blinkMin: 2.3,
    blinkRange: 2.8,
    saccadeScale: 1.15,
    leanBase: 0.035,
    swayScale: 1.05,
  },
};

function getMotionProfile() {
  return PERSONA_MOTION[activePersona] || PERSONA_MOTION.frieren;
}

function isLateNightHour() {
  const h = new Date().getHours();
  return h >= 23 || h < 6;
}

// Rotating natural resting postures so idle never freezes into one static stance (with sleeve/body clearance!)
const IDLE_POSTURES = {
  relaxed: { luaZ: -1.16, ruaZ: 1.16, llaY: -0.2, rlaY: 0.2, llaZ: 0, rlaZ: 0, hipTilt: 0, headZ: 0, bodyLeanX: 0, fCurlL: 0.22, fCurlR: 0.22 },
  poised: { luaZ: -1.04, ruaZ: 1.04, llaY: -0.44, rlaY: 0.44, llaZ: 0.14, rlaZ: -0.14, hipTilt: -0.015, headZ: 0.03, bodyLeanX: 0.01, fCurlL: 0.34, fCurlR: 0.34 },
  hip_shift: { luaZ: -1.18, ruaZ: 0.94, llaY: -0.16, rlaY: 0.34, llaZ: 0.02, rlaZ: -0.18, hipTilt: 0.055, headZ: -0.06, bodyLeanX: -0.01, fCurlL: 0.2, fCurlR: 0.45 },
  attentive: { luaZ: -1.1, ruaZ: 1.1, llaY: -0.3, rlaY: 0.3, llaZ: 0.05, rlaZ: -0.05, hipTilt: -0.025, headZ: 0.045, bodyLeanX: 0.04, fCurlL: 0.14, fCurlR: 0.14 },
  sleepy_slouch: { luaZ: -1.18, ruaZ: 1.18, llaY: -0.14, rlaY: 0.14, llaZ: 0, rlaZ: 0, hipTilt: 0.03, headZ: -0.09, bodyLeanX: 0.06, fCurlL: 0.42, fCurlR: 0.42 },
};
let idlePostureName = "relaxed";
let idlePostureTimer = 18 + Math.random() * 14;
const curPosture = { ...IDLE_POSTURES.relaxed };

// Speech prosody beat gestures, punctuation cues, and facial micro-expressions
let prevAudioLevel = 0;
let speechBeatPulse = 0;
let speechBeatSide = 1;
let speechBeatCooldown = 0;
let speechPunctMood = "neutral"; // "question" | "exclaim" | "ellipsis" | "neutral"
// Smooth conversational gesture cycle so characters move naturally while talking (restrained, non-exaggerated)
const TALK_GESTURES = [
  // 0: soft open-palm right explain
  {
    luaZ: 0.03, luaY: -0.05, llaY: -0.08, llaZ: 0.06, wristL: -0.03, wristRollL: -0.06, fCurlL: 0.28,
    ruaZ: -0.15, ruaY: 0.16, rlaY: 0.36, rlaZ: -0.22, wristWave: 0.08, wristRoll: -0.20, fCurlR: 0.20,
    chestTwist: 0.042, hipsTwist: -0.024, swayX: 0.012, hipTilt: -0.018, headZ: 0.032, headX: 0.0,
    bodyLeanX: 0.018, lsZ: 0.0, rsZ: 0.022, fSpread: 0.24,
  },
  // 1: soft open-palm left explain
  {
    luaZ: 0.15, luaY: -0.16, llaY: -0.34, llaZ: 0.20, wristL: -0.08, wristRollL: -0.18, fCurlL: 0.22,
    ruaZ: -0.03, ruaY: 0.05, rlaY: 0.08, rlaZ: -0.06, wristWave: 0.03, wristRoll: -0.06, fCurlR: 0.28,
    chestTwist: -0.042, hipsTwist: 0.024, swayX: -0.012, hipTilt: 0.018, headZ: -0.032, headX: 0.0,
    bodyLeanX: 0.018, lsZ: -0.022, rsZ: 0.0, fSpread: 0.24,
  },
  // 2: gentle two-hand framing (waist-to-lower-chest height)
  {
    luaZ: 0.12, luaY: -0.14, llaY: -0.28, llaZ: 0.14, wristL: -0.06, wristRollL: -0.15, fCurlL: 0.22,
    ruaZ: -0.12, ruaY: 0.14, rlaY: 0.28, rlaZ: -0.14, wristWave: 0.06, wristRoll: -0.15, fCurlR: 0.22,
    chestTwist: 0.0, hipsTwist: 0.0, swayX: 0.0, hipTilt: 0.0, headZ: 0.015, headX: -0.018,
    bodyLeanX: 0.024, lsZ: -0.016, rsZ: 0.016, fSpread: 0.28,
  },
  // 3: understated clarifying lift (right hand slightly higher)
  {
    luaZ: 0.04, luaY: -0.06, llaY: -0.12, llaZ: 0.08, wristL: -0.04, wristRollL: -0.08, fCurlL: 0.30,
    ruaZ: -0.22, ruaY: 0.22, rlaY: 0.44, rlaZ: -0.34, wristWave: 0.05, wristRoll: -0.13, fCurlR: 0.26,
    chestTwist: 0.035, hipsTwist: -0.018, swayX: 0.01, hipTilt: -0.014, headZ: 0.022, headX: 0.024,
    bodyLeanX: 0.026, lsZ: 0.0, rsZ: 0.028, fSpread: 0.22,
  },
  // 4: calm natural pause between phrases (keeps gestures from feeling nonstop/exaggerated)
  {
    luaZ: 0.04, luaY: -0.04, llaY: -0.10, llaZ: 0.04, wristL: -0.02, wristRollL: -0.05, fCurlL: 0.26,
    ruaZ: -0.04, ruaY: 0.04, rlaY: 0.10, rlaZ: -0.04, wristWave: 0.02, wristRoll: -0.05, fCurlR: 0.26,
    chestTwist: 0.0, hipsTwist: 0.0, swayX: 0.008, hipTilt: 0.012, headZ: -0.015, headX: 0.01,
    bodyLeanX: 0.012, lsZ: 0.0, rsZ: 0.0, fSpread: 0.18,
  },
];
let talkPresence = 0;
let talkGestureIdx = 0;
let talkGestureTimer = 0;
const curTalkPose = { ...TALK_GESTURES[4] };
let microBrowTimer = 4.2 + Math.random() * 4.5;
let microBrowVal = 0;
let lastPointerX = 0;
let lastPointerY = 0;
let fastCursorCooldown = 0;

// VRMA mocap loader & AnimationMixer crossfade state
const vrmaLoader = new GLTFLoader();
vrmaLoader.register((parser) => new VRMAnimationLoaderPlugin(parser));
const vrmaCatalog = new Map(); // key -> { name, vrmAnim }
const fbxCatalog = new Map(); // key -> { name, fbxEntry }
let vrmMixer = null;
let vrmaClips = new Map(); // key -> THREE.AnimationClip
let activeVrmaAction = null;
let vrmaActiveKey = null;
let vrmaOneShot = false;
let vrmRestHipsY = null;

async function loadVrmaFromUrl(url, name, keyOverride = null) {
  const gltf = await vrmaLoader.loadAsync(url);
  const vrmAnim = gltf.userData?.vrmAnimations?.[0];
  if (!vrmAnim) return null;
  const key = (keyOverride || name.replace(/\.vrma$/i, "")).toLowerCase().replace(/[^a-z0-9_]+/g, "");
  vrmaCatalog.set(key, { name, vrmAnim });
  if (currentVrm) {
    vrmaClips.set(key, createVRMAnimationClip(vrmAnim, currentVrm));
  }
  return key;
}

async function loadMixamoFromUrl(url, name, keyOverride = null) {
  const fbxEntry = await loadMixamoFbx(url);
  if (!fbxEntry) return null;
  const key = (keyOverride || name.replace(/\.fbx$/i, "")).toLowerCase().replace(/[^a-z0-9_]+/g, "");
  fbxCatalog.set(key, { name, fbxEntry });
  if (currentVrm) {
    const clip = createMixamoClip(fbxEntry, currentVrm, key);
    if (clip) vrmaClips.set(key, clip);
  }
  return key;
}

function bindCatalogVrmaToCurrentVrm() {
  vrmaClips.clear();
  if (!currentVrm) return;
  for (const [key, entry] of vrmaCatalog.entries()) {
    try {
      vrmaClips.set(key, createVRMAnimationClip(entry.vrmAnim, currentVrm));
    } catch (err) {
      console.warn("Could not bind VRMA clip:", entry.name, err.message);
    }
  }
  for (const [key, entry] of fbxCatalog.entries()) {
    try {
      const clip = createMixamoClip(entry.fbxEntry, currentVrm, key);
      if (clip) vrmaClips.set(key, clip);
    } catch (err) {
      console.warn("Could not bind Mixamo FBX clip:", entry.name, err.message);
    }
  }
}

function playVrmaClip(key, { loop = false, fade = 0.28 } = {}) {
  if (!vrmMixer || !vrmaClips.has(key)) return false;
  const clip = vrmaClips.get(key);
  const next = vrmMixer.clipAction(clip);
  next.reset();
  next.enabled = true;
  next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
  next.clampWhenFinished = !loop;
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  // Stop any other leftover fading actions so ghost weights can't pull bones crooked
  for (const [, otherClip] of vrmaClips.entries()) {
    const otherAction = vrmMixer.existingAction(otherClip);
    if (otherAction && otherAction !== next && otherAction !== activeVrmaAction && otherAction.isRunning()) {
      otherAction.stop();
    }
  }
  if (activeVrmaAction && activeVrmaAction !== next) {
    activeVrmaAction.crossFadeTo(next, fade, false);
  } else {
    next.fadeIn(fade);
  }
  next.play();
  activeVrmaAction = next;
  vrmaActiveKey = key;
  vrmaOneShot = !loop;
  return true;
}

function seedSpringsFromCurrentVrm(vrm) {
  const hum = vrm?.humanoid;
  if (!hum) return;
  const vrmSign = vrm.meta?.metaVersion === "0" ? -1 : 1;
  const head = hum.getNormalizedBoneNode("head");
  const neck = hum.getNormalizedBoneNode("neck");
  const lua = hum.getNormalizedBoneNode("leftUpperArm");
  const rua = hum.getNormalizedBoneNode("rightUpperArm");
  const lla = hum.getNormalizedBoneNode("leftLowerArm");
  const rla = hum.getNormalizedBoneNode("rightLowerArm");
  const lHand = hum.getNormalizedBoneNode("leftHand");
  const rHand = hum.getNormalizedBoneNode("rightHand");
  if (head) {
    const nx = neck ? neck.rotation.x : 0;
    const ny = neck ? neck.rotation.y : 0;
    const nz = neck ? neck.rotation.z : 0;
    vrmSprings.headX = { v: vrmSign * (head.rotation.x + nx), vel: 0 };
    vrmSprings.headY = { v: head.rotation.y + ny, vel: 0 };
    vrmSprings.headZ = { v: vrmSign * (head.rotation.z + nz), vel: 0 };
  }
  if (lua) {
    lua.rotation.order = "YXZ";
    vrmSprings.luaZ = { v: vrmSign * lua.rotation.z, vel: 0 };
  }
  if (rua) {
    rua.rotation.order = "YXZ";
    vrmSprings.ruaZ = { v: vrmSign * rua.rotation.z, vel: 0 };
  }
  if (lla) {
    lla.rotation.order = "ZXY";
    vrmSprings.llaZ = { v: vrmSign * lla.rotation.z, vel: 0 };
    vrmSprings.llaY = { v: lla.rotation.y, vel: 0 };
  }
  if (rla) {
    rla.rotation.order = "ZXY";
    vrmSprings.rlaZ = { v: vrmSign * rla.rotation.z, vel: 0 };
    vrmSprings.rlaY = { v: rla.rotation.y, vel: 0 };
  }
  if (lHand) {
    vrmSprings.wristRollL = { v: vrmSign * lHand.rotation.x, vel: 0 };
    vrmSprings.wristL = { v: vrmSign * lHand.rotation.z, vel: 0 };
  }
  if (rHand) {
    vrmSprings.wristRoll = { v: vrmSign * rHand.rotation.x, vel: 0 };
    vrmSprings.wristWave = { v: vrmSign * rHand.rotation.z, vel: 0 };
  }
  vrmSprings.bounceY = { v: 0, vel: 0 };
  vrmSprings.swayX = { v: currentVrm?.scene?.position?.x || 0, vel: 0 };
}

const HUMANOID_BONE_KEYS = [
  "hips", "spine", "chest", "upperChest", "neck", "head",
  "leftShoulder", "leftUpperArm", "leftLowerArm", "leftHand",
  "rightShoulder", "rightUpperArm", "rightLowerArm", "rightHand",
  "leftUpperLeg", "leftLowerLeg", "leftFoot", "leftToes",
  "rightUpperLeg", "rightLowerLeg", "rightFoot", "rightToes",
  "leftThumbMetacarpal", "leftThumbProximal", "leftThumbDistal",
  "leftIndexProximal", "leftIndexIntermediate", "leftIndexDistal",
  "leftMiddleProximal", "leftMiddleIntermediate", "leftMiddleDistal",
  "leftRingProximal", "leftRingIntermediate", "leftRingDistal",
  "leftLittleProximal", "leftLittleIntermediate", "leftLittleDistal",
  "rightThumbMetacarpal", "rightThumbProximal", "rightThumbDistal",
  "rightIndexProximal", "rightIndexIntermediate", "rightIndexDistal",
  "rightMiddleProximal", "rightMiddleIntermediate", "rightMiddleDistal",
  "rightRingProximal", "rightRingIntermediate", "rightRingDistal",
  "rightLittleProximal", "rightLittleIntermediate", "rightLittleDistal",
];

function stopVrmaToIdle() {
  if (!vrmMixer || !activeVrmaAction) return;
  // Snapshot ONLY humanoid bone poses before stopAllAction() so Three.js doesn't snap back to bind pose
  // and NEVER rewrite currentVrm.scene.quaternion (which flips VRM 0.x Y=π into XYZ Euler (±π, 0, ±π)!)
  const savedQuats = [];
  let savedHipsPos = null;
  const hum = currentVrm?.humanoid;
  if (hum) {
    for (const boneKey of HUMANOID_BONE_KEYS) {
      const node = hum.getNormalizedBoneNode(boneKey);
      if (node) savedQuats.push([node, node.quaternion.clone()]);
    }
    const hips = hum.getNormalizedBoneNode("hips");
    if (hips) savedHipsPos = [hips, hips.position.clone()];
  }
  vrmMixer.stopAllAction();
  for (const [node, q] of savedQuats) {
    node.quaternion.copy(q);
  }
  if (savedHipsPos) {
    savedHipsPos[0].position.copy(savedHipsPos[1]);
  }
  activeVrmaAction = null;
  vrmaActiveKey = null;
  vrmaOneShot = false;
  if (currentVrm) {
    seedSpringsFromCurrentVrm(currentVrm);
  }
}

const FIXED_SPRING_DT = 1 / 60;
let springPhysicsAcc = 0;

function stepVrmStable(vrm, dt) {
  if (!vrm) return;
  vrm.humanoid?.update();
  vrm.lookAt?.update(dt);
  vrm.expressionManager?.update();
  vrm.nodeConstraintManager?.update();
  if (vrm.springBoneManager) {
    // Fixed 1/60s Verlet timestep so varying frame intervals never inject artificial hair/sleeve shaking!
    const clamped = Math.min(Math.max(dt, 0), 0.05);
    springPhysicsAcc = Math.min(springPhysicsAcc + clamped, FIXED_SPRING_DT * 2.5);
    let steps = 0;
    while (springPhysicsAcc >= FIXED_SPRING_DT && steps < 2) {
      vrm.springBoneManager.update(FIXED_SPRING_DT);
      springPhysicsAcc -= FIXED_SPRING_DT;
      steps++;
    }
  }
}

function springTo(key, target, dt, stiffness = 95, damping = 14) {
  const s = vrmSprings[key];
  const clamped = Math.min(Math.max(dt, 0), 0.05);
  const steps = Math.max(1, Math.ceil(clamped / (1 / 60)));
  const stepDt = clamped / steps;
  for (let i = 0; i < steps; i++) {
    const acc = (target - s.v) * stiffness - s.vel * damping;
    s.vel += acc * stepDt;
    s.v += s.vel * stepDt;
  }
  return s.v;
}

function resetVrmSprings() {
  vrmSprings.headX = { v: 0, vel: 0 };
  vrmSprings.headY = { v: 0, vel: 0 };
  vrmSprings.headZ = { v: 0, vel: 0 };
  vrmSprings.luaZ = { v: -1.28, vel: 0 };
  vrmSprings.ruaZ = { v: 1.28, vel: 0 };
  vrmSprings.llaZ = { v: 0, vel: 0 };
  vrmSprings.rlaZ = { v: 0, vel: 0 };
  vrmSprings.llaY = { v: -0.18, vel: 0 };
  vrmSprings.rlaY = { v: 0.18, vel: 0 };
  vrmSprings.bounceY = { v: 0, vel: 0 };
  vrmSprings.swayX = { v: 0, vel: 0 };
  vrmSprings.wristWave = { v: 0, vel: 0 };
  vrmSprings.wristRoll = { v: 0, vel: 0 };
  vrmSprings.wristL = { v: 0, vel: 0 };
  vrmSprings.wristRollL = { v: 0, vel: 0 };
}

function smoothstep01(t) {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

// --- Frieren Floating Parchment Reaction Badge (?, !, ^_^, >_<, ♥, ♪, zZz, ✦, etc.) ---
const frierenRxCanvas = document.createElement("canvas");
frierenRxCanvas.width = 256;
frierenRxCanvas.height = 160;
const frierenRxCtx = frierenRxCanvas.getContext("2d");
const frierenRxTexture = new THREE.CanvasTexture(frierenRxCanvas);
frierenRxTexture.colorSpace = THREE.SRGBColorSpace;
const frierenRxMat = new THREE.SpriteMaterial({
  map: frierenRxTexture,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  depthTest: false,
});
const frierenRxSprite = new THREE.Sprite(frierenRxMat);
frierenRxSprite.position.set(0.24, 1.48, 0.3);
frierenRxSprite.scale.set(0.32, 0.2, 1);
frierenRxSprite.renderOrder = 20;
frierenRxSprite.visible = false;
scene.add(frierenRxSprite);

let frierenFaceMeshes = [];
let isMaomaoModelLoaded = false;
const EXTRA_MORPH_KEYS = [
  "Fcl_BRW_Angry",
  "Fcl_BRW_Fun",
  "Fcl_BRW_Joy",
  "Fcl_BRW_Sorrow",
  "Fcl_BRW_Surprised",
  "Fcl_EYE_Spread",
  "Fcl_EYE_Highlight_Hide",
  "Fcl_MTH_Up",
  "Fcl_MTH_Down",
  "Fcl_MTH_Small",
  "Fcl_MTH_Large",
  "Fcl_MTH_Fun",
  "Fcl_MTH_Angry",
  "Fcl_MTH_Surprised",
  "Fcl_MTH_SkinFung",
];
const extraMorphValues = Object.fromEntries(EXTRA_MORPH_KEYS.map((k) => [k, 0]));
let vrmWinkTimer = 4.5;
let vrmWinkProgress = 0;
let happyVariant = "natural";
const HAPPY_VARIANTS = ["natural", "smirk", "wink", "kiss"];
let happyVariantIdx = 0;

function collectFrierenFaceMeshes(vrm) {
  const list = [];
  if (!vrm?.scene) return list;
  vrm.scene.traverse((obj) => {
    if (obj.isMesh && obj.morphTargetDictionary && obj.morphTargetInfluences) {
      if ("Fcl_BRW_Angry" in obj.morphTargetDictionary || "Fcl_MTH_Up" in obj.morphTargetDictionary) {
        list.push(obj);
      }
    }
  });
  return list;
}

function applyExtraMorphs(targets, dt) {
  if (!frierenFaceMeshes.length) return;
  for (const key of EXTRA_MORPH_KEYS) {
    const goal = targets[key] || 0;
    extraMorphValues[key] = damp(extraMorphValues[key], goal, key === "Fcl_EYE_Highlight_Hide" ? 12 : 8.5, dt);
    const val = extraMorphValues[key];
    for (const mesh of frierenFaceMeshes) {
      const idx = mesh.morphTargetDictionary[key];
      if (idx !== undefined) mesh.morphTargetInfluences[idx] = val;
    }
  }
}

const FINGER_NAMES = ["Index", "Middle", "Ring", "Little"];
function applyFingerCurl(hum, side, curl, spread, dt, vrmSign = 1) {
  const sign = (side === "left" ? -1 : 1) * vrmSign; // VRM 1.0: left -Z curls in; VRM 0.x: flipped Z axis!
  for (let i = 0; i < FINGER_NAMES.length; i++) {
    const fname = FINGER_NAMES[i];
    const prox = hum.getNormalizedBoneNode(`${side}${fname}Proximal`);
    const inter = hum.getNormalizedBoneNode(`${side}${fname}Intermediate`);
    const dist = hum.getNormalizedBoneNode(`${side}${fname}Distal`);
    const c = curl * (0.78 + i * 0.11);
    if (prox) {
      prox.rotation.x = damp(prox.rotation.x, 0, 8, dt);
      prox.rotation.z = damp(prox.rotation.z, sign * c, 8, dt);
      prox.rotation.y = damp(prox.rotation.y, sign * spread * (1.5 - i) * 0.12, 8, dt);
    }
    if (inter) {
      inter.rotation.x = damp(inter.rotation.x, 0, 8, dt);
      inter.rotation.y = damp(inter.rotation.y, 0, 8, dt);
      inter.rotation.z = damp(inter.rotation.z, sign * c * 0.85, 8, dt);
    }
    if (dist) {
      dist.rotation.x = damp(dist.rotation.x, 0, 8, dt);
      dist.rotation.y = damp(dist.rotation.y, 0, 8, dt);
      dist.rotation.z = damp(dist.rotation.z, sign * c * 0.55, 8, dt);
    }
  }
}

function applyThumbPose(hum, side, thumbUp, dt, vrmSign = 1) {
  const sign = (side === "left" ? -1 : 1) * vrmSign;
  const meta = hum.getNormalizedBoneNode(`${side}ThumbMetacarpal`);
  const prox = hum.getNormalizedBoneNode(`${side}ThumbProximal`);
  const dist = hum.getNormalizedBoneNode(`${side}ThumbDistal`);
  if (thumbUp) {
    if (meta) {
      meta.rotation.x = damp(meta.rotation.x, 0, 10, dt);
      meta.rotation.y = damp(meta.rotation.y, 0, 10, dt);
      meta.rotation.z = damp(meta.rotation.z, 0, 10, dt);
    }
    if (prox) {
      prox.rotation.x = damp(prox.rotation.x, 0, 10, dt);
      prox.rotation.y = damp(prox.rotation.y, 0, 10, dt);
      prox.rotation.z = damp(prox.rotation.z, 0, 10, dt);
    }
    if (dist) {
      dist.rotation.x = damp(dist.rotation.x, 0, 10, dt);
      dist.rotation.y = damp(dist.rotation.y, 0, 10, dt);
      dist.rotation.z = damp(dist.rotation.z, 0, 10, dt);
    }
  } else {
    const relax = 0.08;
    if (meta) {
      meta.rotation.x = damp(meta.rotation.x, 0, 8, dt);
      meta.rotation.y = damp(meta.rotation.y, 0, 8, dt);
      meta.rotation.z = damp(meta.rotation.z, sign * relax * 0.5, 8, dt);
    }
    if (prox) {
      prox.rotation.x = damp(prox.rotation.x, 0, 8, dt);
      prox.rotation.y = damp(prox.rotation.y, 0, 8, dt);
      prox.rotation.z = damp(prox.rotation.z, sign * relax, 8, dt);
    }
    if (dist) {
      dist.rotation.x = damp(dist.rotation.x, 0, 8, dt);
      dist.rotation.y = damp(dist.rotation.y, 0, 8, dt);
      dist.rotation.z = damp(dist.rotation.z, sign * relax * 0.6, 8, dt);
    }
  }
}

const FRIEREN_MOOD_REACTIONS = {
  thinking: { sym: "?", color: "#2d7d72" },
  surprised: { sym: "!", color: "#d96b38" },
  happy: { sym: "^_^", color: "#2d7d72" },
  proud: { sym: "^‿^", color: "#b6862e" },
  excited: { sym: "✦", color: "#c97b18" },
  love: { sym: "♥", color: "#d95c88" },
  pout: { sym: ">_<", color: "#c95b6e" },
  shy: { sym: "///", color: "#d97a96" },
  smug: { sym: "¬‿¬", color: "#2d7d72" },
  sad: { sym: "T_T", color: "#587594" },
  sleepy: { sym: "zZz", color: "#607d9c" },
  hype: { sym: "🎤", color: "#d97706" },
  chill: { sym: "☕", color: "#2d7d72" },
  vibing: { sym: "🎧", color: "#2d7d72" },
};
const FRIEREN_ACTION_REACTIONS = {
  tilt: { sym: "?", color: "#2d7d72" },
  wave: { sym: "^_^", color: "#2d7d72" },
  bounce: { sym: "!", color: "#c97b18" },
  jump: { sym: "\\o/", color: "#c97b18" },
  dance: { sym: "♪", color: "#2d7d72" },
  dj_time: { sym: "🎧", color: "#c97b18" },
  hype: { sym: "🎤", color: "#d97706" },
  hiphop: { sym: "🎤", color: "#d97706" },
  headbang: { sym: "⚡", color: "#d96b38" },
  sway: { sym: "♪", color: "#2d7d72" },
  pout: { sym: ">_<", color: "#c95b6e" },
  shake: { sym: "o_O", color: "#d96b38" },
  nod: { sym: "👍", color: "#2d7d72" },
  thumbsup: { sym: "👍", color: "#2d7d72" },
  agree: { sym: "👍", color: "#2d7d72" },
  rainbow: { sym: "✦", color: "#c97b18" },
  spin: { sym: "✧", color: "#2d7d72" },
  cast: { sym: "✦", color: "#2d7d72" },
  kiss: { sym: "♥", color: "#d95c88" },
  wink: { sym: "^_~", color: "#2d7d72" },
  smirk: { sym: "¬‿¬", color: "#2d7d72" },
  sleep: { sym: "zZz", color: "#607d9c" },
  peace: { sym: "✌", color: "#2d7d72" },
  pose: { sym: "✦", color: "#c97b18" },
  shoot: { sym: "★", color: "#d95c88" },
  show: { sym: "✧", color: "#2d7d72" },
  greeting: { sym: "^_^", color: "#2d7d72" },
  clap: { sym: "👏", color: "#c97b18" },
  bow: { sym: "🙇", color: "#2d7d72" },
  laugh: { sym: "😂", color: "#c97b18" },
  shrug: { sym: "¯\\_(ツ)_/¯", color: "#2d7d72" },
  facepalm: { sym: "🤦", color: "#c95b6e" },
  salute: { sym: "🫡", color: "#2d7d72" },
  backflip: { sym: "🌀", color: "#c97b18" },
  flip: { sym: "🌀", color: "#c97b18" },
  sit: { sym: "🪑", color: "#2d7d72" },
  disco: { sym: "🪩", color: "#c97b18" },
  breakdance: { sym: "🔥", color: "#d96b38" },
  uprock: { sym: "🎤", color: "#d97706" },
  samba: { sym: "💃", color: "#d95c88" },
  wavedance: { sym: "♪", color: "#2d7d72" },
  catwalk: { sym: "✨", color: "#c97b18" },
  bashful: { sym: "///", color: "#d97a96" },
  armscrossed: { sym: "¬‿¬", color: "#2d7d72" },
  wave2: { sym: "🙌", color: "#2d7d72" },
  stretch: { sym: "~", color: "#2d7d72" },
  cheer: { sym: "\\o/", color: "#c97b18" },
  fistpump: { sym: "✊", color: "#d97706" },
  point: { sym: "👉", color: "#2d7d72" },
  drink: { sym: "☕", color: "#2d7d72" },
  bored: { sym: "-_-", color: "#607d9c" },
  guitar: { sym: "🎸", color: "#d96b38" },
  salsa: { sym: "💃", color: "#d95c88" },
  jazz: { sym: "🎷", color: "#c97b18" },
  typing: { sym: "⌨", color: "#2d7d72" },
  victory: { sym: "✌", color: "#c97b18" },
  layingsleep: { sym: "zZz", color: "#89add6" },
  sleeping: { sym: "zZz", color: "#89add6" },
  gettingup: { sym: "☀", color: "#c97b18" },
  waking: { sym: "☀", color: "#89add6" },
  yawn: { sym: "zZz", color: "#607d9c" },
  drowsy: { sym: "zZz", color: "#607d9c" },
};

let frierenRxText = "";
let frierenRxColor = "#2d7d72";
let frierenRxTimer = 0;
let frierenRxElapsed = 0;
const frierenRxScaleSpr = { v: 0, vel: 0 };

function drawFrierenReactionBadge(sym, color) {
  const w = frierenRxCanvas.width;
  const h = frierenRxCanvas.height;
  frierenRxCtx.clearRect(0, 0, w, h);
  if (!sym) {
    frierenRxTexture.needsUpdate = true;
    return;
  }

  const bx = 24;
  const by = 18;
  const bw = w - 48;
  const bh = h - 48;
  const r = 34;

  frierenRxCtx.save();
  frierenRxCtx.fillStyle = "rgba(252, 248, 240, 0.94)";
  frierenRxCtx.strokeStyle = color;
  frierenRxCtx.lineWidth = 5;
  frierenRxCtx.shadowColor = "rgba(45, 125, 114, 0.35)";
  frierenRxCtx.shadowBlur = 14;

  frierenRxCtx.beginPath();
  frierenRxCtx.moveTo(bx + r, by);
  frierenRxCtx.lineTo(bx + bw - r, by);
  frierenRxCtx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  frierenRxCtx.lineTo(bx + bw, by + bh - r);
  frierenRxCtx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  frierenRxCtx.lineTo(bx + 54, by + bh);
  frierenRxCtx.lineTo(bx + 26, by + bh + 22);
  frierenRxCtx.lineTo(bx + 32, by + bh);
  frierenRxCtx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  frierenRxCtx.lineTo(bx, by + r);
  frierenRxCtx.quadraticCurveTo(bx, by, bx + r, by);
  frierenRxCtx.closePath();
  frierenRxCtx.fill();
  frierenRxCtx.stroke();

  const fontSize = sym.length <= 2 ? 78 : sym.length === 3 ? 62 : 50;
  frierenRxCtx.font = `700 ${fontSize}px "Segoe UI Symbol", "Segoe UI Emoji", "Segoe UI", system-ui, sans-serif`;
  frierenRxCtx.textAlign = "center";
  frierenRxCtx.textBaseline = "middle";
  frierenRxCtx.fillStyle = color;
  frierenRxCtx.shadowBlur = 0;
  frierenRxCtx.fillText(sym, w / 2, by + bh / 2 + 2);
  frierenRxCtx.restore();
  frierenRxTexture.needsUpdate = true;
}

function showFrierenReaction(symbol, duration = 2.6, colorHex = "#2d7d72") {
  if (activePersona === "jarvis") return;
  const sym = String(symbol || "").trim().slice(0, 8);
  if (!sym) return;
  const col = colorHex || "#2d7d72";
  if (sym !== frierenRxText || col !== frierenRxColor) {
    frierenRxText = sym;
    frierenRxColor = col;
    drawFrierenReactionBadge(sym, col);
  }
  frierenRxTimer = Math.max(0.5, duration);
  frierenRxElapsed = 0;
  if (frierenRxScaleSpr.v < 0.2) frierenRxScaleSpr.v = 0.01;
  frierenRxScaleSpr.vel = 6.5;
}

function updateFrierenReactionBadge(dt) {
  if (activePersona === "jarvis" || jarvisCore || frierenRxTimer <= 0) {
    frierenRxSprite.visible = false;
    frierenRxMat.opacity = 0;
    if (activePersona === "jarvis" || jarvisCore) {
      frierenRxTimer = 0;
      frierenRxScaleSpr.v = 0;
      frierenRxScaleSpr.vel = 0;
    }
    return;
  }
  frierenRxTimer = Math.max(0, frierenRxTimer - dt);
  frierenRxElapsed += dt;
  const fadeOut = smoothstep01(frierenRxTimer / 0.45);
  const targetScale = frierenRxTimer > 0.12 ? 1.0 : 0.0;
  const h = Math.min(dt, 0.035);
  frierenRxScaleSpr.vel += ((targetScale - frierenRxScaleSpr.v) * 165 - frierenRxScaleSpr.vel * 14) * h;
  frierenRxScaleSpr.v = Math.max(0, frierenRxScaleSpr.v + frierenRxScaleSpr.vel * h);
  const s = frierenRxScaleSpr.v;
  frierenRxSprite.visible = s > 0.02;
  const baseY = isSleepMode ? 1.05 : currentVrm ? vrmHeight * 0.89 : 1.46;
  const baseX = isSleepMode ? 0.28 : 0.23;
  const baseZ = isSleepMode ? -0.65 : 0.32;
  frierenRxSprite.scale.set(0.31 * s, 0.195 * s, 1);
  frierenRxSprite.position.set(
    baseX + Math.sin(frierenRxElapsed * 2.1) * 0.01,
    baseY + Math.sin(frierenRxElapsed * 2.9) * 0.016,
    baseZ
  );
  frierenRxMat.opacity = Math.min(1, fadeOut * 0.96);
}

// --- Ambient & Seasonal 3D Particles (December snow, Frieren mana, Birthday confetti) ---
const AMBIENT_COUNT = 72;
const ambientPositions = new Float32Array(AMBIENT_COUNT * 3);
const ambientColors = new Float32Array(AMBIENT_COUNT * 3);
const ambientVelY = new Float32Array(AMBIENT_COUNT);
const ambientPhase = new Float32Array(AMBIENT_COUNT);
const CONFETTI_PALETTE = [
  new THREE.Color(0xff5f87),
  new THREE.Color(0xffcf56),
  new THREE.Color(0x52e5d4),
  new THREE.Color(0x7aa7ff),
  new THREE.Color(0xc58cff),
];
const MANA_PALETTE = [
  new THREE.Color(0x7ff5dc),
  new THREE.Color(0xb8fff0),
  new THREE.Color(0xffe79e),
];

function resetAmbientParticle(i, mode, randomY = true) {
  ambientPositions[i * 3] = (Math.random() - 0.5) * 3.8;
  ambientPositions[i * 3 + 1] = randomY
    ? Math.random() * 2.4 - 0.1
    : mode === "mana"
    ? -0.15
    : 2.35;
  ambientPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.8 - 0.2;
  ambientPhase[i] = Math.random() * Math.PI * 2;
  if (mode === "confetti") {
    ambientVelY[i] = -(0.42 + Math.random() * 0.45);
    const c = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];
    ambientColors[i * 3] = c.r;
    ambientColors[i * 3 + 1] = c.g;
    ambientColors[i * 3 + 2] = c.b;
  } else if (mode === "mana") {
    ambientVelY[i] = 0.28 + Math.random() * 0.42;
    const c = MANA_PALETTE[i % MANA_PALETTE.length];
    ambientColors[i * 3] = c.r;
    ambientColors[i * 3 + 1] = c.g;
    ambientColors[i * 3 + 2] = c.b;
  } else {
    ambientVelY[i] = -(0.16 + Math.random() * 0.2);
    ambientColors[i * 3] = 0.96;
    ambientColors[i * 3 + 1] = 0.98;
    ambientColors[i * 3 + 2] = 1.0;
  }
}

const ambientGeo = new THREE.BufferGeometry();
ambientGeo.setAttribute("position", new THREE.BufferAttribute(ambientPositions, 3));
ambientGeo.setAttribute("color", new THREE.BufferAttribute(ambientColors, 3));
const ambientMat = new THREE.PointsMaterial({
  size: 0.048,
  transparent: true,
  opacity: 0.85,
  vertexColors: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const ambientParticles = new THREE.Points(ambientGeo, ambientMat);
ambientParticles.visible = false;
scene.add(ambientParticles);

let lastAmbientMode = "";
function getDesiredAmbientMode() {
  if (isBirthday) return "confetti";
  if (isSleepMode && activePersona === "frieren") return "mana"; // cozy twinkling stars/fireflies over the bed!
  if (
    activePersona === "frieren" &&
    (activeAction === "cast" || activeMood === "excited" || activeMood === "love")
  ) {
    return "mana";
  }
  if (isDecember) return "snow";
  return "";
}

function updateAmbientParticles(dt, elapsedNow) {
  const mode = getDesiredAmbientMode();
  if (!mode) {
    ambientParticles.visible = false;
    lastAmbientMode = "";
    return;
  }
  ambientParticles.visible = true;
  if (mode !== lastAmbientMode) {
    lastAmbientMode = mode;
    for (let i = 0; i < AMBIENT_COUNT; i++) resetAmbientParticle(i, mode, true);
    ambientGeo.attributes.color.needsUpdate = true;
    ambientMat.size = mode === "confetti" ? 0.062 : mode === "mana" ? 0.046 : 0.036;
    ambientMat.opacity = mode === "confetti" ? 0.92 : mode === "mana" ? 0.88 : 0.68;
    ambientMat.blending = mode === "confetti" ? THREE.NormalBlending : THREE.AdditiveBlending;
  }
  for (let i = 0; i < AMBIENT_COUNT; i++) {
    const ph = ambientPhase[i];
    const drift = mode === "mana" ? 0.36 : mode === "confetti" ? 0.42 : 0.14;
    ambientPositions[i * 3] += Math.sin(elapsedNow * (mode === "confetti" ? 2.6 : 1.1) + ph) * drift * dt;
    ambientPositions[i * 3 + 1] += ambientVelY[i] * dt;
    if (mode === "mana" && ambientPositions[i * 3 + 1] > 2.35) {
      resetAmbientParticle(i, mode, false);
    } else if (mode !== "mana" && ambientPositions[i * 3 + 1] < -0.25) {
      resetAmbientParticle(i, mode, false);
    }
  }
  ambientGeo.attributes.position.needsUpdate = true;
}

function resize() {
  const rect = stage.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (jarvisCore) {
    // Keep J.A.R.V.I.S. core + rainbow orbiting atoms comfortably inside narrow or wide windows
    const baseZ = camera.aspect < 1 ? 3.95 / Math.max(0.75, camera.aspect) : 3.95;
    camera.position.set(0, 1.0, Math.min(5.2, baseZ));
    camera.lookAt(0, 1.0, 0);
  } else if (isSleepMode && activePersona === "frieren") {
    const bc = getBedCameraTransform();
    camera.position.set(bc.x, bc.y, bc.z);
    camera.lookAt(-0.04, 0.56, -0.44);
  }
}
window.addEventListener("resize", resize);
resize();

// --- Avatar Management ---
const avatarRoot = new THREE.Group();
scene.add(avatarRoot);

function clearCurrentModel() {
  if (vrmMixer) {
    vrmMixer.stopAllAction();
    vrmMixer = null;
  }
  vrmaClips.clear();
  activeVrmaAction = null;
  vrmaActiveKey = null;
  vrmaOneShot = false;
  vrmRestHipsY = null;
  while (avatarRoot.children.length > 0) {
    avatarRoot.remove(avatarRoot.children[0]);
  }
  if (currentVrm) {
    VRMUtils.deepDispose(currentVrm.scene);
    currentVrm = null;
  }
  frierenFaceMeshes = [];
  isMaomaoModelLoaded = false;
  currentGlb = null;
  builtinAvatar = null;
  jarvisCore = null;
}

const PERSONA_DISPLAY_NAMES = { frieren: "Frieren", maomao: "Maomao", jarvis: "J.A.R.V.I.S." };
let selectedTunePersona = "frieren";
let cachedVoiceSettings = {
  frieren: { rate: 0, pitch: 0 },
  maomao: { rate: 0, pitch: 0 },
  jarvis: { rate: 0, pitch: 0 },
};

function applyPersonaTheme(persona) {
  activePersona =
    persona === "jarvis" ? "jarvis" : persona === "maomao" ? "maomao" : "frieren";
  appEl.classList.toggle("theme-jarvis", activePersona === "jarvis");
  appEl.classList.toggle("theme-maomao", activePersona === "maomao");
  if (typeof renderVoiceTuneSliders === "function") {
    renderVoiceTuneSliders(activePersona);
  }
  companionTitle.textContent =
    activePersona === "jarvis" ? "J.A.R.V.I.S." : activePersona === "maomao" ? "Maomao" : "Frieren";
  chatInput.placeholder =
    activePersona === "jarvis"
      ? "Command J.A.R.V.I.S. or type / ..."
      : activePersona === "maomao"
      ? "Ask Maomao or type / ..."
      : "Ask Frieren or type / ...";
  requestAnimationFrame(resize);
}

function useJarvisMode(announce = true) {
  stopSpeaking();
  clearCurrentModel();
  applyPersonaTheme("jarvis");
  jarvisCore = createJarvisCore();
  jarvisCore.setMood("neutral");
  avatarRoot.add(jarvisCore.group);
  const z = camera.aspect < 1 ? 3.95 / Math.max(0.75, camera.aspect) : 3.95;
  camera.position.set(0, 1.0, Math.min(5.2, z));
  camera.lookAt(0, 1.0, 0);
  modelBadge.textContent = "Core";
  if (announce) {
    const line = "Good evening, sir. All systems are online and awaiting your instructions.";
    setBubble(line, "neutral");
    triggerAction("pulse", 2.0);
    if (voiceEnabled) speakReply(line);
  }
}

function useBuiltinAvatar() {
  clearCurrentModel();
  builtinAvatar = createFrierenAvatar();
  builtinAvatar.setMood(activeMood);
  avatarRoot.add(builtinAvatar.group);
  camera.position.set(0, 1.18, 3.15);
  camera.lookAt(0, 0.98, 0);
  modelBadge.textContent = "Built-in";
}

function frameLoadedObject(obj, targetHeight = 1.65) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  obj.scale.multiplyScalar(scale);

  box.setFromObject(obj);
  box.getCenter(center);
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= box.min.y;
  vrmHeight = targetHeight;

  // Closer portrait/upper-body framing so Frieren's facial expressions & hands pop clearly!
  camera.position.set(0, targetHeight * 0.76, 1.72);
  camera.lookAt(0, targetHeight * 0.71, 0);
}

// Real-time self-collision resolver: keeps hands from clipping through each other (e.g. clapping)
// and keeps hands/palms/elbows from clipping into torso, clothes, skirt, or head (VRMA + procedural!).
const _colV1 = new THREE.Vector3();
const _colV2 = new THREE.Vector3();
const _colV3 = new THREE.Vector3();
const _colV4 = new THREE.Vector3();
const _colDirA = new THREE.Vector3();
const _colDirB = new THREE.Vector3();
const _colAxis = new THREE.Vector3();
const _colLeftAxis = new THREE.Vector3();
const _colFwdAxis = new THREE.Vector3();
const _colUpAxis = new THREE.Vector3(0, 1, 0);
const _colQWorld = new THREE.Quaternion();
const _colQParent = new THREE.Quaternion();
const _colQCur = new THREE.Quaternion();
const _colQInv = new THREE.Quaternion();
const _colPtL = new THREE.Vector3();
const _colPtR = new THREE.Vector3();
const _colShL = new THREE.Vector3();
const _colShR = new THREE.Vector3();

function rotateBoneWorldPivot(bone, pivotPos, pointPos, pushWorldDir, pushDist, maxAngle = 0.45) {
  if (!bone || !bone.parent || pushDist <= 0.0005) return false;
  _colDirA.subVectors(pointPos, pivotPos);
  const armLen = _colDirA.length();
  if (armLen < 0.05) return false;
  _colDirA.divideScalar(armLen);

  // Target direction nudged outward along pushWorldDir
  _colDirB.copy(pointPos).addScaledVector(pushWorldDir, pushDist).sub(pivotPos);
  const newLen = _colDirB.length();
  if (newLen < 0.05) return false;
  _colDirB.divideScalar(newLen);

  _colAxis.crossVectors(_colDirA, _colDirB);
  const sinA = _colAxis.length();
  if (sinA < 0.0001) return false;
  const angle = Math.min(maxAngle, Math.asin(Math.min(1, sinA)));
  _colAxis.divideScalar(sinA);

  _colQWorld.setFromAxisAngle(_colAxis, angle);
  bone.parent.getWorldQuaternion(_colQParent);
  _colQInv.copy(_colQParent).invert();

  // Apply world-space delta quaternion in bone's local parent space
  bone.getWorldQuaternion(_colQCur);
  _colQCur.premultiply(_colQWorld);
  bone.quaternion.copy(_colQInv).multiply(_colQCur);
  bone.updateMatrixWorld(true);
  return true;
}

function getPalmPoint(handNode, midNode, factor, out) {
  handNode.getWorldPosition(out);
  if (midNode) {
    midNode.getWorldPosition(_colV4);
    out.lerp(_colV4, factor);
  }
  return out;
}

function resolveSelfCollisions(vrm) {
  const hum = vrm?.humanoid;
  if (!hum || !vrm?.scene) return;

  const lua = hum.getNormalizedBoneNode("leftUpperArm");
  const rua = hum.getNormalizedBoneNode("rightUpperArm");
  const lla = hum.getNormalizedBoneNode("leftLowerArm");
  const rla = hum.getNormalizedBoneNode("rightLowerArm");
  const lHand = hum.getNormalizedBoneNode("leftHand");
  const rHand = hum.getNormalizedBoneNode("rightHand");
  const lMid = hum.getNormalizedBoneNode("leftMiddleProximal");
  const rMid = hum.getNormalizedBoneNode("rightMiddleProximal");
  if (!lua || !rua || !lHand || !rHand) return;

  const hips = hum.getNormalizedBoneNode("hips");
  const spine = hum.getNormalizedBoneNode("spine");
  const chest = hum.getNormalizedBoneNode("upperChest") || hum.getNormalizedBoneNode("chest");
  const neck = hum.getNormalizedBoneNode("neck");
  const head = hum.getNormalizedBoneNode("head");
  const lLeg = hum.getNormalizedBoneNode("leftUpperLeg");
  const rLeg = hum.getNormalizedBoneNode("rightUpperLeg");

  vrm.scene.updateMatrixWorld(true);

  lua.getWorldPosition(_colShL);
  rua.getWorldPosition(_colShR);
  _colLeftAxis.subVectors(_colShL, _colShR);
  const shoulderW = _colLeftAxis.length();
  if (shoulderW < 0.05) return;
  _colLeftAxis.divideScalar(shoulderW);
  const s = shoulderW / 0.2;

  // Character forward direction in right-handed Y-up space: left (+X) × up (+Y) = forward (+Z)!
  _colFwdAxis.crossVectors(_colLeftAxis, _colUpAxis);
  _colFwdAxis.y = 0;
  if (_colFwdAxis.lengthSq() > 1e-6) {
    _colFwdAxis.normalize();
  } else {
    _colFwdAxis.set(0, 0, 1);
  }

  // Slightly wider clearance margins for robes/kimono/cape sleeves
  const sleeveExtra = activePersona === "maomao" ? 0.012 * s : 0.008 * s;

  // Calibrated body/clothing collision spheres (tight enough that natural hanging idle arms never collide)
  const bodySpheres = [];
  const pushSphere = (node, r, yOff = 0) => {
    if (!node) return;
    const p = _colV1.set(0, 0, 0);
    node.getWorldPosition(p);
    bodySpheres.push({ x: p.x, y: p.y + yOff * s, z: p.z, r: r * s + sleeveExtra });
  };
  pushSphere(hips, 0.125, -0.02);
  pushSphere(spine, 0.112, 0.02);
  pushSphere(chest, 0.12, 0.03);
  pushSphere(neck, 0.065, 0.0);
  pushSphere(head, 0.128, 0.07);
  pushSphere(lLeg, 0.088, -0.08);
  pushSphere(rLeg, 0.088, -0.08);

  const armSpecs = [
    { upper: lua, lower: lla, hand: lHand, mid: lMid, sh: _colShL, sideSign: 1 },
    { upper: rua, lower: rla, hand: rHand, mid: rMid, sh: _colShR, sideSign: -1 },
  ];

  // 2 fast iterations keep palms separated AND clear of torso/clothes cleanly
  for (let iter = 0; iter < 2; iter++) {
    lua.getWorldPosition(_colShL);
    rua.getWorldPosition(_colShR);
    // --- Pass 1: Hand-to-hand & forearm-to-forearm (prevents clapping pass-through!) ---
    const pairChecks = [
      { factor: 0.0, minGap: 0.068 * s },  // wrists
      { factor: 0.65, minGap: 0.056 * s }, // palms
      { factor: 1.45, minGap: 0.048 * s }, // fingertips
    ];
    for (const chk of pairChecks) {
      getPalmPoint(lHand, lMid, chk.factor, _colPtL);
      getPalmPoint(rHand, rMid, chk.factor, _colPtR);
      _colV2.subVectors(_colPtL, _colPtR);
      // Only separate along left/right midline when hands are near the same height & depth
      const dy = Math.abs(_colV2.y);
      const dz = Math.abs(_colV2.dot(_colFwdAxis));
      if (dy < 0.16 * s && dz < 0.16 * s) {
        const signedX = _colV2.dot(_colLeftAxis);
        if (signedX < chk.minGap && Math.abs(signedX) < 0.18 * s) {
          const pen = (chk.minGap - signedX) * 0.55;
          rotateBoneWorldPivot(lua, _colShL, _colPtL, _colLeftAxis, pen, 0.35);
          _colV3.copy(_colLeftAxis).negate();
          rotateBoneWorldPivot(rua, _colShR, _colPtR, _colV3, pen, 0.35);
        }
      }
    }

    if (lla && rla) {
      lla.getWorldPosition(_colPtL);
      rla.getWorldPosition(_colPtR);
      _colV2.subVectors(_colPtL, _colPtR);
      const dist = _colV2.length();
      const minElbowGap = 0.12 * s;
      if (dist < minElbowGap) {
        const pen = (minElbowGap - dist) * 0.5;
        rotateBoneWorldPivot(lua, _colShL, _colPtL, _colLeftAxis, pen, 0.25);
        _colV3.copy(_colLeftAxis).negate();
        rotateBoneWorldPivot(rua, _colShR, _colPtR, _colV3, pen, 0.25);
      }
    }

    // --- Pass 2: Hands, palms & forearms vs. body/clothes/head spheres (live positions!) ---
    for (const arm of armSpecs) {
      const checkSpecs = [
        { kind: "palm", factor: 0.0, pad: 0.026 * s },
        { kind: "palm", factor: 0.75, pad: 0.022 * s },
      ];
      if (arm.lower) {
        checkSpecs.push({ kind: "forearm", factor: 0.4, pad: 0.032 * s });
      }
      for (const cs of checkSpecs) {
        for (const sp of bodySpheres) {
          if (cs.kind === "palm") {
            getPalmPoint(arm.hand, arm.mid, cs.factor, _colV2);
          } else {
            arm.lower.getWorldPosition(_colV2);
            arm.hand.getWorldPosition(_colV3);
            _colV2.lerp(_colV3, cs.factor);
          }
          const dx = _colV2.x - sp.x;
          const dy = _colV2.y - sp.y;
          const dz = _colV2.z - sp.z;
          const minR = sp.r + cs.pad;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < minR * minR) {
            const d = Math.sqrt(dSq);
            const pen = minR - d;
            if (d > 0.0005) {
              _colV4.set(dx / d, (dy / d) * 0.35, dz / d);
              // Never shove a colliding arm backward behind the back — redirect outward to the side instead!
              const fwdComp = _colV4.dot(_colFwdAxis);
              if (fwdComp < 0) _colV4.addScaledVector(_colFwdAxis, -fwdComp);
              if (_colV4.lengthSq() > 1e-6) _colV4.normalize();
              else _colV4.copy(_colLeftAxis).multiplyScalar(arm.sideSign);
            } else {
              _colV4.copy(_colLeftAxis).multiplyScalar(arm.sideSign);
            }
            // Bias slightly outward + forward so arms slide naturally in front of clothes instead of behind!
            _colV4.addScaledVector(_colLeftAxis, arm.sideSign * 0.35).addScaledVector(_colFwdAxis, 0.25).normalize();
            arm.upper.getWorldPosition(arm.sh);
            rotateBoneWorldPivot(arm.upper, arm.sh, _colV2, _colV4, pen * 1.1, 0.3);
          }
        }
      }
    }
  }
}

function applyNaturalIdlePose(vrm) {
  const hum = vrm.humanoid;
  if (!hum) return;
  const vrmSign = vrm.meta?.metaVersion === "0" ? -1 : 1;
  const ls = hum.getNormalizedBoneNode("leftShoulder");
  const rs = hum.getNormalizedBoneNode("rightShoulder");
  const lua = hum.getNormalizedBoneNode("leftUpperArm");
  const rua = hum.getNormalizedBoneNode("rightUpperArm");
  const lla = hum.getNormalizedBoneNode("leftLowerArm");
  const rla = hum.getNormalizedBoneNode("rightLowerArm");
  const leftHand = hum.getNormalizedBoneNode("leftHand");
  const rightHand = hum.getNormalizedBoneNode("rightHand");
  if (ls) ls.rotation.set(0, 0, -0.05 * vrmSign);
  if (rs) rs.rotation.set(0, 0, 0.05 * vrmSign);
  if (lua) {
    lua.rotation.order = "YXZ";
    lua.rotation.set(0, 0, -1.18 * vrmSign);
  }
  if (rua) {
    rua.rotation.order = "YXZ";
    rua.rotation.set(0, 0, 1.18 * vrmSign);
  }
  if (lla) {
    lla.rotation.order = "ZXY";
    lla.rotation.set(0, -0.18, 0);
  }
  if (rla) {
    rla.rotation.order = "ZXY";
    rla.rotation.set(0, 0.18, 0);
  }
  if (leftHand) leftHand.rotation.set(0, 0, 0);
  if (rightHand) rightHand.rotation.set(0, 0, 0);
}

const gltfLoader = new GLTFLoader();
gltfLoader.register((parser) => new VRMLoaderPlugin(parser));

async function loadExternalModel(url, displayName) {
  setBubble(`Loading ${displayName}...`, "thinking", true);
  try {
    const gltf = await gltfLoader.loadAsync(url);
    clearCurrentModel();

    const vrm = gltf.userData?.vrm;
    if (vrm) {
      const isMaomaoModel = /maomao/i.test(String(displayName || "")) || /maomao/i.test(String(url || ""));
      isMaomaoModelLoaded = isMaomaoModel;
      vrm.scene.traverse((o) => {
        o.frustumCulled = false;
        // Tone down blinding white VRoid hair emissive & soften bright skin albedo for crisp facial readability
        if (o.isMesh && o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          if (isMaomaoModel && mats.some((m) => /Tops_01_CLOTH_03/i.test(String(m?.name || "")))) {
            // Hide broken overlapping diagonal sawtooth trim mesh baked in maomao.vrm
            o.visible = false;
            return;
          }
          for (const mat of mats) {
            const mname = String(mat.name || "");
            if (isMaomaoModel && /FaceBrow/i.test(mname)) {
              // Keep Maomao's eyebrows softly visible through her straight bangs
              mat.depthTest = false;
              mat.transparent = true;
              mat.opacity = 0.78;
              o.renderOrder = 25;
            }
            if (/hair/i.test(mname) && mat.emissive) {
              mat.emissiveIntensity = Math.min(mat.emissiveIntensity ?? 1, 0.22);
            }
            if (/face_00_skin|facemouth|body_00_skin/i.test(mname) && mat.color) {
              mat.color.multiplyScalar(0.84);
            }
            if (mat.uniforms?.emissiveIntensity && /hair/i.test(mname)) {
              mat.uniforms.emissiveIntensity.value = 0.22;
            }
            if (mat.uniforms?.litFactor && /face_00_skin|facemouth|body_00_skin/i.test(mname)) {
              mat.uniforms.litFactor.value.multiplyScalar(0.84);
            }
          }
        }
      });
      // Stabilize VRoid hair/cloth spring joints so they stay calm & silky with zero trembling or 180° flips
      if (vrm.springBoneManager?.joints) {
        for (const joint of vrm.springBoneManager.joints) {
          if (!joint?.settings) continue;
          const bName = String(joint.bone?.name || "");
          const isUpwardSingularity =
            joint._boneAxis &&
            Math.abs(joint._boneAxis.y) > 0.96 &&
            (joint.settings.gravityPower || 0) > 0.1 &&
            !(joint.colliderGroups && joint.colliderGroups.length > 0);
          if (isUpwardSingularity || /J_Sec_Hair1_10/i.test(bName)) {
            // Prevents degenerate vertical strands (e.g. Frieren's Hair1_10) from flipping ~174° every frame
            joint.settings.stiffness = 1.0;
            joint.settings.dragForce = 1.0;
            joint.settings.gravityPower = 0;
            continue;
          }
          if (/TipSleeve/i.test(bName)) {
            // Keep wide sleeve cuffs calm so they don't whip at idle
            joint.settings.stiffness = Math.max(joint.settings.stiffness || 0, 0.78);
            joint.settings.dragForce = Math.max(joint.settings.dragForce || 0, 0.88);
            joint.settings.gravityPower = 0;
            continue;
          }
          if (typeof joint.settings.stiffness === "number" && joint.settings.stiffness < 0.58) {
            joint.settings.stiffness = 0.58;
          }
          if (typeof joint.settings.dragForce === "number" && joint.settings.dragForce < 0.8) {
            joint.settings.dragForce = 0.8;
          }
          if (typeof joint.settings.gravityPower === "number" && joint.settings.gravityPower > 0.16) {
            joint.settings.gravityPower = 0.16;
          }
        }
      }
      // VRM 0.x is rotated to face +Z; use YXZ order so Y=π never flips into XYZ (±π, 0, ±π)!
      vrm.scene.rotation.order = "YXZ";
      VRMUtils.rotateVRM0(vrm);
      vrm.scene.rotation.set(0, vrm.meta?.metaVersion === "0" ? Math.PI : 0, 0);
      applyNaturalIdlePose(vrm);
      springPhysicsAcc = 0;
      vrm.springBoneManager?.reset?.();
      resetVrmSprings();
      // Maomao's VRM Fcl_ALL_* expressions already move brows/eyes/mouth together;
      // stacking Frieren's additive Fcl_BRW_*/Fcl_MTH_* morphs causes jaw/brow clipping.
      frierenFaceMeshes = isMaomaoModel ? [] : collectFrierenFaceMeshes(vrm);
      currentVrm = vrm;
      vrmRestHipsY = vrm.humanoid?.getNormalizedBoneNode("hips")?.position?.y ?? null;
      vrmMixer = new THREE.AnimationMixer(vrm.scene);
      vrmMixer.addEventListener("finished", (e) => {
        if (vrmaOneShot && e.action === activeVrmaAction) {
          if (vrmaActiveKey === "sitdown" && vrmaClips.has("sittingidle")) {
            playVrmaClip("sittingidle", { loop: true, fade: 0.35 });
          } else if (vrmaActiveKey === "gettingup") {
            // Finished getting up -> transition smoothly into dizzy wobble & brace beside the bed!
            stopVrmaToIdle(0.28);
            startDizzyWakeBesideBed();
          } else if (isStretchingByBed && (vrmaActiveKey === "stretch" || vrmaActiveKey === "yawn")) {
            isStretchingByBed = false;
            frierenBedGroup.visible = false;
            restoreDefaultLighting();
            avatarRoot.rotation.set(0, 0, 0);
            avatarRoot.position.set(0, 0, 0);
            camera.position.set(0, vrmHeight * 0.76, 1.72);
            camera.lookAt(0, vrmHeight * 0.71, 0);
            stopVrmaToIdle(0.35);
          } else {
            stopVrmaToIdle(0.32);
          }
        }
      });
      bindCatalogVrmaToCurrentVrm();
      // Default to our organic, symmetric procedural idle (avoids static/crooked idle.vrma pose)
      avatarRoot.add(vrm.scene);
      frameLoadedObject(vrm.scene, 1.65);
      modelBadge.textContent = displayName.replace(/\.(vrm|glb|gltf)$/i, "");
      if (activePersona === "maomao") {
        setBubble("Another specimen? Need a tonic or a mystery solved?", "neutral");
      } else {
        setBubble("You're awake. Need a quiet spell or just some company?", "neutral");
      }
      triggerAction("nod", 1.8);
    } else {
      currentGlb = gltf.scene;
      avatarRoot.add(currentGlb);
      frameLoadedObject(currentGlb, 1.65);
      modelBadge.textContent = displayName.replace(/\.(vrm|glb|gltf)$/i, "");
      setBubble(`Loaded ${displayName}.`, "happy");
    }
  } catch (err) {
    console.error("Model load error:", err);
    useBuiltinAvatar();
    setBubble(`Couldn't load ${displayName}. Using the built-in avatar instead.`, "sad");
  }
}

function setBubble(text, mood = "neutral", thinking = false) {
  const prevMood = activeMood;
  bubbleText.textContent = text;
  activeMood = mood || "neutral";
  moodTag.textContent = activeMood;
  speechBubble.classList.toggle("thinking", Boolean(thinking));
  if (!thinking && text) {
    const readMs = Math.max(2800, Math.min(7500, String(text).length * 55));
    dialogueHoldUntil = performance.now() + readMs;
    recordCompanionLine(text);
  }
  if (builtinAvatar) builtinAvatar.setMood(activeMood);
  if (jarvisCore) {
    jarvisCore.setMood(activeMood);
  } else {
    if (activeMood === "happy") {
      happyVariant = HAPPY_VARIANTS[happyVariantIdx % HAPPY_VARIANTS.length];
      happyVariantIdx++;
      if (happyVariant === "kiss" && actionTimer <= 0) {
        triggerAction("kiss", 2.4);
      } else if (happyVariant === "wink") {
        vrmWinkProgress = 1;
        vrmWinkTimer = 3.8;
        showFrierenReaction("^_~", 2.6, "#2d7d72");
      } else if (happyVariant === "smirk") {
        showFrierenReaction("¬‿¬", 2.6, "#2d7d72");
      } else {
        showFrierenReaction("^_^", 2.6, "#2d7d72");
      }
    } else {
      const rx = FRIEREN_MOOD_REACTIONS[activeMood];
      if (rx && activeMood !== prevMood) {
        showFrierenReaction(rx.sym, activeMood === "sleepy" ? 4.0 : 2.8, rx.color);
      }
    }
  }
}

// Map companion actions/moods to downloaded .vrma clip keys (keeps nod/thumbsup/agree procedural!)
const VRMA_ACTION_ALIASES = {
  wave: "wave",
  wave2: "wavewithbothhands",
  greet: "greeting",
  greeting: "greeting",
  bye: "goodbye",
  goodbye: "goodbye",
  pout: "angry",
  angry: "angry",
  shy: "bashful",
  blush: "blush",
  bashful: "bashful",
  bounce: "clap",
  clap: "clap",
  clapping: "clapping",
  dance: "dance",
  disco: "disco",
  samba: "samba",
  wavedance: "wavedance",
  hiphop: "hiphop",
  hype: "hiphop",
  uprock: "uprock",
  breakdance: "breakdance",
  catwalk: "catwalk",
  happy: "happy",
  laugh: "laugh",
  bow: "bow",
  salute: "salute",
  shrug: "shrug",
  facepalm: "facepalm",
  shake: "shakeheadno",
  sit: "sitdown",
  sitdown: "sitdown",
  sitting: "sittingidle",
  stand: "idle",
  backflip: "backflip",
  flip: "backflip",
  runandflip: "runandflip",
  arms: "armscrossed",
  armscrossed: "armscrossed",
  weightshift: "weightshift",
  happyidle: "happyidle",
  jump: "jump",
  peace: "peace",
  pose: "pose",
  shoot: "shoot",
  show: "show",
  spin: "spin",
  tilt: "thinking",
  thinking: "thinking",
  talking: "talking",
  sleep: "sleepy",
  sleepy: "sleepy",
  sad: "sad",
  surprised: "surprised",
  lookaround: "lookaround",
  relax: "relax",
  agree: "thumbsup",
  nod: "thumbsup",
  kiss: "blowkiss",
  standup: "standup",
  stretch: "stretch",
  cheer: "cheer",
  fistpump: "fistpump",
  point: "point",
  drink: "drink",
  bored: "bored",
  guitar: "guitar",
  salsa: "salsa",
  jazz: "jazz",
  hiphop2: "hiphop2",
  locking: "locking",
  typing: "typing",
  excited2: "excited2",
  victory: "victory",
  layingsleep: "layingsleep",
  sleeping: "sleeping",
  nap: "sleeping",
  gettingup: "gettingup",
  getup: "gettingup",
  waking: "waking",
  yawn: "yawn",
  drowsy: "yawn",
};

const VRMA_LOOP_KEYS = new Set([
  "dance", "talking", "sittingidle", "layingsleep", "sleeping",
  "hiphop", "hiphop2", "locking", "disco", "samba", "salsa", "jazz", "wavedance", "uprock", "breakdance",
  "guitar", "typing",
]);

function resolveVrmaKey(action) {
  const act = String(action || "").toLowerCase().replace(/[^a-z0-9_]+/g, "");
  // When seated in sitting-idle, swap thumbs-up to the seated version!
  if (vrmaActiveKey === "sittingidle" && (act === "nod" || act === "thumbsup" || act === "agree") && vrmaClips.has("sittingthumbsup")) {
    return "sittingthumbsup";
  }
  if (vrmaClips.has(act)) return act;
  const alias = VRMA_ACTION_ALIASES[act];
  if (alias && vrmaClips.has(alias)) return alias;
  return null;
}

function triggerAction(action, duration = 2.2) {
  activeAction = action || "idle";
  actionTimer = duration;
  actionDuration = Math.max(0.1, duration);
  if (builtinAvatar) builtinAvatar.triggerAction(activeAction, duration);
  if (jarvisCore) {
    jarvisCore.triggerAction(activeAction, duration);
  } else {
    if (vrmMixer && vrmaClips.size > 0) {
      if (activeAction === "idle") {
        stopVrmaToIdle(0.32);
      } else if (activeAction === "stand" && vrmaActiveKey === "sittingidle" && vrmaClips.has("standup")) {
        playVrmaClip("standup", { loop: false, fade: 0.25 });
        const clipDur = vrmaClips.get("standup")?.duration || 2.2;
        actionTimer = Math.min(8.0, clipDur);
        actionDuration = actionTimer;
      } else if (activeAction === "stand") {
        stopVrmaToIdle(0.32);
      } else {
        const clipKey = resolveVrmaKey(activeAction);
        if (clipKey) {
          const isLoop = (clipKey === "sleepy" && isSleepMode) || VRMA_LOOP_KEYS.has(clipKey);
          playVrmaClip(clipKey, { loop: isLoop, fade: 0.28 });
          if (!isLoop) {
            const clipDur = vrmaClips.get(clipKey)?.duration || duration;
            const syncedDur = Math.min(14.0, Math.max(duration, clipDur));
            actionTimer = syncedDur;
            actionDuration = syncedDur;
          } else if (clipKey === "sittingidle") {
            actionTimer = 0;
          }
        } else if (activeVrmaAction) {
          // Switching to a procedural-only move (e.g., nod/thumbsup, dj_time, headbang, cast, kiss): return cleanly to procedural pose!
          stopVrmaToIdle(0.24);
        }
      }
    }
    const rx = FRIEREN_ACTION_REACTIONS[activeAction];
    if (rx) {
      showFrierenReaction(rx.sym, Math.max(1.8, actionDuration), rx.color);
    }
  }
}

function startTalking(text) {
  talkText = String(text || "");
  talkElapsed = 0;
  speechBeatPulse = 0.45;
  speechBeatCooldown = 0.35;
  // Pick a fresh conversational starting gesture (avoid pause on first beat)
  const starters = [0, 1, 2, 3].filter((i) => i !== talkGestureIdx);
  talkGestureIdx = starters[Math.floor(Math.random() * starters.length)] ?? 0;
  talkGestureTimer = 2.0 + Math.random() * 1.1;
  if (/\?\s*$/.test(talkText)) {
    speechPunctMood = "question";
    microBrowVal = Math.max(microBrowVal, 0.42);
  } else if (/!\s*$/.test(talkText)) {
    speechPunctMood = "exclaim";
    speechBeatPulse = 0.72;
  } else if (/^\.\.\.|\.\.\.\s*$/.test(talkText)) {
    speechPunctMood = "ellipsis";
  } else {
    speechPunctMood = "neutral";
  }
  const duration = Math.min(5.5, Math.max(1.1, talkText.length * 0.05));
  talkTimer = duration;
  if (builtinAvatar) builtinAvatar.startTalking(duration);
}

// Track mouse across the overlay window (+ fast-cursor glance reaction!)
window.addEventListener("pointermove", (e) => {
  const now = performance.now();
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  const speed = Math.hypot(dx, dy);
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  lookTarget.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  lookTarget.y = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
  lastPointerMoveAt = now;
  if (speed > 42 && fastCursorCooldown <= 0 && !isSleepMode && actionTimer <= 0) {
    fastCursorCooldown = 2.5;
    microBrowVal = Math.max(microBrowVal, 0.3);
    if (vrmBlinkProgress <= 0 && Math.random() < 0.4) vrmBlinkProgress = 1;
  }
});

// Right-click menu
window.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  window.frierenAPI.showContextMenu();
});

// Drag-and-drop .vrm / .glb directly onto the window
window.addEventListener("dragover", (e) => {
  e.preventDefault();
  stage.classList.add("dragover");
});
window.addEventListener("dragleave", (e) => {
  if (e.relatedTarget === null) stage.classList.remove("dragover");
});
window.addEventListener("drop", async (e) => {
  e.preventDefault();
  stage.classList.remove("dragover");
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (/\.vrma$/i.test(file.name)) {
    if (!currentVrm) {
      setBubble("Load a .vrm avatar first to preview .vrma animations.", "surprised");
      return;
    }
    try {
      const blobUrl = URL.createObjectURL(file);
      const key = await loadVrmaFromUrl(blobUrl, file.name);
      if (key) {
        playVrmaClip(key, { loop: false, fade: 0.25 });
        setBubble(`Playing mocap animation: ${file.name}`, "happy");
      } else {
        setBubble(`No VRM animation data found in ${file.name}.`, "sad");
      }
    } catch (err) {
      setBubble(`Couldn't load ${file.name}: ${err.message}`, "sad");
    }
    return;
  }
  if (/\.fbx$/i.test(file.name)) {
    if (!currentVrm) {
      setBubble("Load a .vrm avatar first to preview Mixamo .fbx animations.", "surprised");
      return;
    }
    try {
      const blobUrl = URL.createObjectURL(file);
      const key = await loadMixamoFromUrl(blobUrl, file.name);
      if (key) {
        playVrmaClip(key, { loop: false, fade: 0.25 });
        setBubble(`Playing Mixamo animation: ${file.name}`, "happy");
      } else {
        setBubble(`No Mixamo animation track found in ${file.name}.`, "sad");
      }
    } catch (err) {
      setBubble(`Couldn't load ${file.name}: ${err.message}`, "sad");
    }
    return;
  }
  if (!/\.(vrm|glb|gltf)$/i.test(file.name)) {
    setBubble("Only .vrm, .glb, .gltf, .vrma, or Mixamo .fbx files work here.", "surprised");
    return;
  }
  if (file.size > 100 * 1024 * 1024) {
    setBubble("That model file is over 100 MB — try a lighter one for smooth Iris Xe performance.", "surprised");
    return;
  }
  const blobUrl = URL.createObjectURL(file);
  await loadExternalModel(blobUrl, file.name);
});

// --- VRM Expression Helper ---
const MOOD_TO_VRM = {
  happy: "happy",
  proud: "happy",
  smug: "relaxed",
  shy: "happy",
  sleepy: "relaxed",
  sad: "sad",
  surprised: "surprised",
  thinking: "neutral",
  neutral: "neutral",
  hype: "happy",
  chill: "relaxed",
  vibing: "relaxed",
};

function updateVrm(dt, elapsed) {
  if (!currentVrm) return;
  const em = currentVrm.expressionManager;
  const hum = currentVrm.humanoid;
  const prof = getMotionProfile();
  const lateNight = isLateNightHour();

  if (fastCursorCooldown > 0) fastCursorCooldown = Math.max(0, fastCursorCooldown - dt);
  if (speechBeatCooldown > 0) speechBeatCooldown = Math.max(0, speechBeatCooldown - dt);
  speechBeatPulse = damp(speechBeatPulse, 0, 5.5, dt);

  // Subtle random facial micro-brow lift so face feels alive even while quiet
  microBrowTimer -= dt;
  if (microBrowTimer <= 0) {
    microBrowVal = Math.random() < 0.72 ? 0.16 + Math.random() * 0.2 : 0;
    microBrowTimer = 3.8 + Math.random() * 5.2;
  } else {
    microBrowVal = damp(microBrowVal, 0, 2.2, dt);
  }

  // 1. Natural eyelid blinking (persona-tuned speed + late-night drowsy blinks + double-blink!)
  vrmBlinkTimer -= dt;
  if (vrmBlinkTimer <= 0 && vrmBlinkProgress <= 0) {
    vrmBlinkProgress = 1;
    if (vrmDoubleBlinkQueued) {
      vrmDoubleBlinkQueued = false;
      vrmBlinkTimer = prof.blinkMin + Math.random() * prof.blinkRange;
    } else if (Math.random() < 0.2) {
      vrmDoubleBlinkQueued = true;
      vrmBlinkTimer = 0.22; // quick second blink
    } else {
      const nightBonus = lateNight ? 0.9 : 0;
      vrmBlinkTimer = prof.blinkMin + nightBonus + Math.random() * prof.blinkRange;
    }
  }
  let blinkVal = 0;
  if (vrmBlinkProgress > 0) {
    // Fast close (first 35%), slightly softer natural reopen (last 65%)
    const blinkRate = prof.blinkSpeed * (lateNight || activeMood === "sleepy" ? 0.72 : 1);
    vrmBlinkProgress = Math.max(0, vrmBlinkProgress - dt * blinkRate);
    const p = 1 - vrmBlinkProgress;
    blinkVal = p < 0.35 ? Math.sin((p / 0.35) * (Math.PI * 0.5)) : Math.cos(((p - 0.35) / 0.65) * (Math.PI * 0.5));
    blinkVal = Math.max(0, blinkVal);
  }

  // 2. Spontaneous human eye saccades (eyes glance first, head gently lags behind)
  const pointerIdleSec = (performance.now() - lastPointerMoveAt) / 1000;
  eyeSaccadeTimer -= dt;
  if (eyeSaccadeTimer <= 0) {
    if (pointerIdleSec > 2.2 && !isAudioPlaying && actionTimer <= 0) {
      // Natural idle glance slightly left/right/up/down, occasionally returning straight at you
      const returnCenter = Math.random() < 0.48;
      eyeWanderX = returnCenter ? 0 : (Math.random() - 0.5) * 0.85 * prof.saccadeScale;
      eyeWanderY = returnCenter ? 0 : (Math.random() - 0.45) * 0.45 * prof.saccadeScale;
      eyeSaccadeTimer = returnCenter ? 2.4 + Math.random() * 2.8 : (1.1 + Math.random() * 2.2) / prof.saccadeScale;
      // Humans often blink softly right as their gaze shifts far
      if (Math.abs(eyeWanderX) > 0.35 && vrmBlinkProgress <= 0 && Math.random() < 0.45) {
        vrmBlinkProgress = 1;
      }
    } else {
      // Attentive micro-saccade while listening/talking/tracking cursor
      eyeWanderX = (Math.random() - 0.5) * 0.14;
      eyeWanderY = (Math.random() - 0.5) * 0.1;
      eyeSaccadeTimer = 1.4 + Math.random() * 2.0;
    }
  }

  const isThinkingNow = activeMood === "thinking" || btnSend.disabled;
  const targetGazeX = isThinkingNow
    ? 0.34 + eyeWanderX * 0.35
    : pointerIdleSec > 2.2
      ? eyeWanderX
      : lookTarget.x + eyeWanderX;
  const targetGazeY = isThinkingNow
    ? 0.24 + eyeWanderY * 0.35
    : pointerIdleSec > 2.2
      ? eyeWanderY
      : lookTarget.y + eyeWanderY;
  // Eyes dart quickly (~16 lambda), head follows smoothly behind (persona-tuned lag!)
  smoothEyeX = damp(smoothEyeX, THREE.MathUtils.clamp(targetGazeX, -1, 1), 16, dt);
  smoothEyeY = damp(smoothEyeY, THREE.MathUtils.clamp(targetGazeY, -1, 1), 14, dt);
  smoothLookX = damp(smoothLookX, THREE.MathUtils.clamp(targetGazeX, -1, 1), prof.headLag, dt);
  smoothLookY = damp(smoothLookY, THREE.MathUtils.clamp(targetGazeY, -1, 1), Math.max(2.8, prof.headLag * 0.88), dt);

  const isTalking = isAudioPlaying || (talkTimer > 0 && !voiceEnabled);
  const liveLevel = isAudioPlaying ? getAudioMouthLevel() : 0;
  mouthSmooth = damp(mouthSmooth, liveLevel, 20, dt);

  // Detect speech energy spikes to trigger natural alternating beat gestures!
  if (isAudioPlaying && speechBeatCooldown <= 0 && liveLevel - prevAudioLevel > 0.14 && liveLevel > 0.26) {
    speechBeatPulse = THREE.MathUtils.clamp(0.45 + liveLevel * 0.45, 0.45, 0.92);
    speechBeatSide *= -1;
    speechBeatCooldown = 0.56 + Math.random() * 0.28;
    if (Math.random() < 0.5) microBrowVal = Math.max(microBrowVal, 0.24);
  }
  prevAudioLevel = damp(prevAudioLevel, liveLevel, 10, dt);

  // Playful single-eye wink timer during proud/smug/wave/rainbow
  vrmWinkTimer -= dt;
  const wantsWink =
    activeMood === "smug" ||
    activeMood === "proud" ||
    (activeMood === "happy" && happyVariant === "wink") ||
    (actionTimer > 0 && (activeAction === "wave" || activeAction === "rainbow" || activeAction === "spin" || activeAction === "wink"));
  if (wantsWink && vrmWinkTimer <= 0 && vrmWinkProgress <= 0) {
    vrmWinkProgress = 1;
    vrmWinkTimer = 3.2 + Math.random() * 2.6;
  }
  let winkVal = 0;
  if (vrmWinkProgress > 0) {
    vrmWinkProgress = Math.max(0, vrmWinkProgress - dt * 1.9);
    winkVal = Math.sin(vrmWinkProgress * Math.PI);
  }

  // Extra raw VRoid morph targets (brows, eye spread, deadpan eyes, smug fang, mouth corners!)
  const extraTargets = {};

  if (em) {
    // Beat 2-4 after Mixamo `gettingup`: Stand & wobble -> Dizzy brace beside bed -> Steady & recover
    if (isDizzyWake) {
      dizzyWakeElapsed += dt;
      const t = dizzyWakeElapsed;
      const sgn = currentVrm.meta?.metaVersion === "0" ? -1 : 1;

      const wobbleIn = smoothstep01(t / 0.55);
      const recoverOut = smoothstep01((t - 4.35) / 1.15);
      const swayEnv = wobbleIn * (1 - recoverOut);
      const dipEnv = Math.sin(smoothstep01(t / 1.85) * Math.PI); // Small knee/hip recovery dip
      const braceIn = smoothstep01((t - 1.15) / 0.85);
      const braceOut = smoothstep01((t - 4.0) / 0.85);
      const braceEnv = braceIn * (1 - braceOut);
      const camBack = smoothstep01((t - 4.55) / 1.65);

      // Stand firmly on floor rug beside bed
      avatarRoot.rotation.x = damp(avatarRoot.rotation.x, 0, 7, dt);
      avatarRoot.position.x = THREE.MathUtils.lerp(BED_SIDE_X, 0, camBack);
      avatarRoot.position.y = 0;
      avatarRoot.position.z = THREE.MathUtils.lerp(BED_SIDE_Z, 0, camBack);
      currentVrm.scene.position.set(0, 0, 0);
      currentVrm.scene.rotation.set(0, sgn < 0 ? Math.PI : 0, 0);

      // Smoothly warm lighting back up
      hemiLight.intensity = damp(hemiLight.intensity, 0.55, 2.5, dt);
      keyLight.intensity = damp(keyLight.intensity, 0.72, 2.5, dt);

      const camRoll = applyDizzyStandPose({
        em,
        hum,
        dt,
        u: t,
        swayEnv,
        braceEnv,
        dipEnv,
        sgn,
        camRollEnv: swayEnv,
      });

      // Soft blink & warm sleepy smile during final recovery beat
      if (t >= 4.45) {
        const recP = smoothstep01((t - 4.45) / 1.2);
        const softBlink = (t > 4.6 && t < 4.82) ? 0.92 : 0.14 * (1 - recP);
        if (em.expressionMap?.blinkLeft && em.expressionMap?.blinkRight) {
          em.setValue("blink", 0);
          em.setValue("blinkLeft", softBlink);
          em.setValue("blinkRight", softBlink);
        } else {
          em.setValue("blink", softBlink);
          em.setValue("blinkLeft", softBlink);
          em.setValue("blinkRight", softBlink);
        }
        em.setValue("happy", damp(em.getValue("happy") || 0, 0.34 * recP, 5, dt));
      }

      if (!dizzyWakeIconShown && t >= 1.1) {
        dizzyWakeIconShown = true;
        showFrierenReaction("@_@", 3.0, "#d8a24a");
        setBubble(
          activePersona === "maomao"
            ? "Whoa... stood up too fast."
            : "Whoa... the room's spinning for a second.",
          "sleepy",
          false
        );
      }

      if (!dizzyWakeGreeted && t >= 4.65) {
        dizzyWakeGreeted = true;
        playChime("happy", true);
        const greetEn = getTimeOfDayGreeting(activePersona);
        setBubble(greetEn, "sleepy", false);
        showFrierenReaction("^_^", 2.4, activePersona === "maomao" ? "#2e6b54" : "#2d7d72");
        if (voiceEnabled && !focusPaused) speakSubtitled(greetEn, getTimeOfDayGreetingJp(activePersona), "sleepy");
        queueMorningTodoFollowUp();
      }

      // Camera frames the bed + dizzy wobble, then eases cleanly back to desktop view
      camera.position.set(
        THREE.MathUtils.lerp(0.68, 0, camBack),
        THREE.MathUtils.lerp(1.08, vrmHeight * 0.76, camBack),
        THREE.MathUtils.lerp(3.25, 1.72, camBack)
      );
      camera.lookAt(
        THREE.MathUtils.lerp(0.62, 0, camBack),
        THREE.MathUtils.lerp(0.92, vrmHeight * 0.71, camBack),
        THREE.MathUtils.lerp(-0.05, 0, camBack)
      );
      camera.rotation.z += camRoll;

      if (t >= DIZZY_WAKE_DURATION) {
        resetWakeCameraAndState();
        frierenBedGroup.visible = false;
        restoreDefaultLighting();
        avatarRoot.rotation.set(0, 0, 0);
        avatarRoot.position.set(0, 0, 0);
        camera.position.set(0, vrmHeight * 0.76, 1.72);
        camera.lookAt(0, vrmHeight * 0.71, 0);
      }
      resolveSelfCollisions(currentVrm);
      stepVrmStable(currentVrm, dt);
      return;
    }

    // Human-like 4-beat procedural wake-up (fallback when no Mixamo gettingup clip is loaded):
    // 1) Lie-to-sit + edge pause -> 2) Stand & wobble (knee dip) -> 3) Dizzy settle & brace -> 4) Steady & recover
    if (isWakingUp) {
      wakeUpElapsed += dt;
      const t = wakeUpElapsed;
      const sgn = currentVrm.meta?.metaVersion === "0" ? -1 : 1;

      const pSit = smoothstep01(t / 1.45); // Push up with right arm & sit up
      const pSwing = smoothstep01((t - 0.9) / 0.95); // Swing legs toward bed edge & pause briefly
      const pStand = smoothstep01((t - 2.3) / 1.25); // Shift forward & rise slightly slower onto floor
      const pRecover = smoothstep01((t - 6.6) / 1.2); // Straighten up & steady
      const pCamBack = smoothstep01((t - 6.75) / 1.65); // Return smoothly to desktop view

      // Rotate avatarRoot upright while sitting up, pause on edge (1.85–2.3s), then step onto floor (y=0)
      avatarRoot.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.485, 0, pSit);
      const sitY = THREE.MathUtils.lerp(0.56, 0.34, pSit);
      const sitZ = THREE.MathUtils.lerp(0.78, 0.28, pSit);
      const edgeX = THREE.MathUtils.lerp(0, 0.48, pSwing);
      const baseX = THREE.MathUtils.lerp(edgeX, BED_SIDE_X, pStand);
      avatarRoot.position.x = THREE.MathUtils.lerp(baseX, 0, pCamBack);
      avatarRoot.position.y = THREE.MathUtils.lerp(sitY, 0, pStand);
      avatarRoot.position.z = THREE.MathUtils.lerp(sitZ, BED_SIDE_Z, pStand) * (1 - pCamBack);

      // Quilt gently slides down as she gets out of bed
      if (sleepBlanketMesh) {
        sleepBlanketMesh.position.z = THREE.MathUtils.lerp(-0.04, 0.32, pSit);
        sleepBlanketMesh.scale.y = THREE.MathUtils.lerp(1.02, 0.72, pSwing);
      }
      if (sleepCuffMesh) {
        sleepCuffMesh.position.z = THREE.MathUtils.lerp(-0.14, 0.22, pSit);
        sleepCuffMesh.scale.y = THREE.MathUtils.lerp(1.035, 0.72, pSwing);
      }

      // Softly warm bedroom lighting back up as she rises
      hemiLight.intensity = THREE.MathUtils.lerp(0.56, 0.55, pCamBack);
      keyLight.intensity = THREE.MathUtils.lerp(0.62, 0.72, pCamBack);

      const bc = getBedCameraTransform();
      const camMix = smoothstep01(t / 2.6);
      const midX = THREE.MathUtils.lerp(bc.x, 0.68, camMix);
      const midY = THREE.MathUtils.lerp(bc.y, 1.08, camMix);
      const midZ = THREE.MathUtils.lerp(bc.z, 3.25, camMix);
      camera.position.set(
        THREE.MathUtils.lerp(midX, 0, pCamBack),
        THREE.MathUtils.lerp(midY, vrmHeight * 0.76, pCamBack),
        THREE.MathUtils.lerp(midZ, 1.72, pCamBack)
      );
      camera.lookAt(
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.04, 0.62, camMix), 0, pCamBack),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.56, 0.92, camMix), vrmHeight * 0.71, pCamBack),
        THREE.MathUtils.lerp(THREE.MathUtils.lerp(-0.44, -0.05, camMix), 0, pCamBack)
      );

      if (t < 3.45) {
        // Beat 1 & early rise: drowsy eyes opening, right arm pushes off bed to sit up
        const blinkTarget = THREE.MathUtils.clamp(0.9 * (1 - pSit * 0.55) + (t > 1.85 && t < 2.08 ? 0.45 : 0), 0.35, 0.95);
        if (em.expressionMap?.blinkLeft && em.expressionMap?.blinkRight) {
          em.setValue("blink", 0);
          em.setValue("blinkLeft", blinkTarget);
          em.setValue("blinkRight", blinkTarget);
        } else {
          em.setValue("blink", blinkTarget);
          em.setValue("blinkLeft", blinkTarget);
          em.setValue("blinkRight", blinkTarget);
        }
        em.setValue("relaxed", damp(em.getValue("relaxed") || 0, 0.78, 6, dt));
        em.setValue("happy", damp(em.getValue("happy") || 0, 0.05, 5, dt));
        applyExtraMorphs({ Fcl_BRW_Sorrow: 0.38, Fcl_MTH_Up: 0.08 }, dt);

        if (hum && !(vrmMixer && vrmaActiveKey === "layingsleep")) {
          const headNode = hum.getNormalizedBoneNode("head");
          const spine = hum.getNormalizedBoneNode("spine");
          const chest = hum.getNormalizedBoneNode("upperChest") || hum.getNormalizedBoneNode("chest");
          const lua = hum.getNormalizedBoneNode("leftUpperArm");
          const rua = hum.getNormalizedBoneNode("rightUpperArm");
          const lla = hum.getNormalizedBoneNode("leftLowerArm");
          const rla = hum.getNormalizedBoneNode("rightLowerArm");
          const lUpperLeg = hum.getNormalizedBoneNode("leftUpperLeg");
          const rUpperLeg = hum.getNormalizedBoneNode("rightUpperLeg");
          const lLowerLeg = hum.getNormalizedBoneNode("leftLowerLeg");
          const rLowerLeg = hum.getNormalizedBoneNode("rightLowerLeg");
          const sitBend = pSit * (1 - pStand);
          const pushUp = Math.sin(smoothstep01(t / 1.55) * Math.PI);
          if (lUpperLeg) lUpperLeg.rotation.x = damp(lUpperLeg.rotation.x, sgn * (-0.16 * (1 - pSit) - 1.12 * sitBend), 6, dt);
          if (rUpperLeg) rUpperLeg.rotation.x = damp(rUpperLeg.rotation.x, sgn * (-0.1 * (1 - pSit) - 1.12 * sitBend), 6, dt);
          if (lLowerLeg) lLowerLeg.rotation.x = damp(lLowerLeg.rotation.x, sgn * (0.28 * (1 - pSit) + 1.05 * sitBend), 6, dt);
          if (rLowerLeg) rLowerLeg.rotation.x = damp(rLowerLeg.rotation.x, sgn * (0.18 * (1 - pSit) + 1.05 * sitBend), 6, dt);
          // Push up off mattress with right arm while shifting forward to stand
          if (rua) {
            rua.rotation.order = "YXZ";
            rua.rotation.z = damp(rua.rotation.z, sgn * (1.26 - pushUp * 0.28), 6, dt);
            rua.rotation.y = damp(rua.rotation.y, -0.35 * pushUp + 0.18 * pStand, 6, dt);
          }
          if (rla) {
            rla.rotation.order = "ZXY";
            rla.rotation.z = damp(rla.rotation.z, sgn * (-0.25 * pushUp), 6, dt);
            rla.rotation.y = damp(rla.rotation.y, 0.25, 6, dt);
          }
          if (lua) {
            lua.rotation.order = "YXZ";
            lua.rotation.z = damp(lua.rotation.z, sgn * (-1.18 + pushUp * 0.12), 6, dt);
          }
          if (lla) {
            lla.rotation.order = "ZXY";
            lla.rotation.y = damp(lla.rotation.y, -0.25, 6, dt);
          }
          if (spine) spine.rotation.x = damp(spine.rotation.x, sgn * (0.18 * pStand), 5, dt);
          if (chest) chest.rotation.x = damp(chest.rotation.x, sgn * (0.08 * pStand - 0.08 * pushUp), 5, dt);
          if (headNode) {
            headNode.rotation.x = damp(headNode.rotation.x, sgn * (0.14 * sitBend), 5, dt);
            headNode.rotation.z = damp(headNode.rotation.z, sgn * (-0.08 * sitBend), 5, dt);
          }
        }
      } else {
        // Beat 2-4: Stand wobble -> Dizzy brace & camera tilt -> Straighten & recover
        const dtDizzy = t - 3.45;
        const swayEnv = smoothstep01(dtDizzy / 0.55) * (1 - pRecover);
        const dipEnv = Math.sin(smoothstep01(dtDizzy / 1.55) * Math.PI);
        const braceEnv = smoothstep01((dtDizzy - 0.55) / 0.75) * (1 - smoothstep01((t - 6.05) / 0.85));
        const camRoll = applyDizzyStandPose({
          em,
          hum,
          dt,
          u: dtDizzy,
          swayEnv,
          braceEnv,
          dipEnv,
          sgn,
          camRollEnv: swayEnv,
        });
        camera.rotation.z += camRoll;

        if (t >= 6.65) {
          const recP = smoothstep01((t - 6.65) / 1.2);
          const softBlink = (t > 6.8 && t < 7.02) ? 0.92 : 0.14 * (1 - recP);
          if (em.expressionMap?.blinkLeft && em.expressionMap?.blinkRight) {
            em.setValue("blink", 0);
            em.setValue("blinkLeft", softBlink);
            em.setValue("blinkRight", softBlink);
          } else {
            em.setValue("blink", softBlink);
            em.setValue("blinkLeft", softBlink);
            em.setValue("blinkRight", softBlink);
          }
          em.setValue("happy", damp(em.getValue("happy") || 0, 0.34 * recP, 5, dt));
        }

        if (!wakeUpDizzyShown && t >= 4.0) {
          wakeUpDizzyShown = true;
          showFrierenReaction("@_@", 2.8, "#d8a24a");
          setBubble(
            activePersona === "maomao"
              ? "Whoa... stood up too fast."
              : "Whoa... the room's spinning for a second.",
            "sleepy",
            false
          );
        }
      }

      if (!wakeUpGreeted && t >= 6.85) {
        wakeUpGreeted = true;
        playChime("happy", true);
        const line = getTimeOfDayGreeting(activePersona);
        setBubble(line, "sleepy", false);
        showFrierenReaction("^_^", 2.4, activePersona === "maomao" ? "#2e6b54" : "#2d7d72");
        if (voiceEnabled && !focusPaused) speakSubtitled(line, getTimeOfDayGreetingJp(activePersona), "sleepy");
        queueMorningTodoFollowUp();
      }

      if (t >= WAKE_UP_DURATION) {
        resetWakeCameraAndState();
        frierenBedGroup.visible = false;
        restoreDefaultLighting();
        avatarRoot.rotation.set(0, 0, 0);
        avatarRoot.position.set(0, 0, 0);
        camera.position.set(0, vrmHeight * 0.76, 1.72);
        camera.lookAt(0, vrmHeight * 0.71, 0);
      }
      if (vrmMixer && vrmaActiveKey === "layingsleep") {
        vrmMixer.update(dt);
      }
      stepVrmStable(currentVrm, dt);
      return;
    }

    // Peaceful sleeping face while tucked in bed!
    if (isSleepMode) {
      for (const key of ["happy", "sad", "surprised", "angry"]) {
        em.setValue(key, damp(em.getValue(key) || 0, 0, 5, dt));
      }
      em.setValue("relaxed", damp(em.getValue("relaxed") || 0, 0.92, 5, dt));
      em.setValue("blink", 1.0);
      em.setValue("blinkLeft", 1.0);
      em.setValue("blinkRight", 1.0);
      for (const key of ["aa", "ih", "ou", "ee", "oh"]) {
        em.setValue(key, damp(em.getValue(key) || 0, key === "ou" ? 0.14 : 0, 8, dt));
      }
      applyExtraMorphs({ Fcl_MTH_Up: 0.28, Fcl_BRW_Sorrow: 0.25 }, dt);

      const sleepBreath = Math.sin(elapsed * 1.15);
      // Dynamic bedroom life: flickering bedside lantern + breathing quilt + gentle camera drift!
      if (sleepBlanketMesh) {
        sleepBlanketMesh.scale.y = 1.0 + sleepBreath * 0.055;
      }
      if (sleepCuffMesh) {
        sleepCuffMesh.scale.y = 1.035 + sleepBreath * 0.055;
      }
      if (sleepLanternLight) {
        const flicker = Math.sin(elapsed * 5.2) * 0.08 + Math.sin(elapsed * 11.7) * 0.05;
        sleepLanternLight.intensity = 1.28 + flicker;
      }
      if (sleepLanternGlow) {
        const gs = 0.95 + Math.sin(elapsed * 4.1) * 0.06;
        sleepLanternGlow.scale.setScalar(gs);
      }
      sleepCameraT += dt * 0.18;
      const bc = getBedCameraTransform();
      camera.position.set(
        bc.x + Math.sin(sleepCameraT) * 0.18,
        bc.y + Math.sin(sleepCameraT * 0.65) * 0.06,
        bc.z + Math.cos(sleepCameraT) * 0.14
      );
      camera.lookAt(-0.04, 0.56, -0.44);

      if (hum && !(vrmMixer && vrmaActiveKey === "layingsleep")) {
        const headNode = hum.getNormalizedBoneNode("head");
        const chest = hum.getNormalizedBoneNode("upperChest") || hum.getNormalizedBoneNode("chest");
        const lua = hum.getNormalizedBoneNode("leftUpperArm");
        const rua = hum.getNormalizedBoneNode("rightUpperArm");
        const lla = hum.getNormalizedBoneNode("leftLowerArm");
        const rla = hum.getNormalizedBoneNode("rightLowerArm");
        const lUpperLeg = hum.getNormalizedBoneNode("leftUpperLeg");
        const rUpperLeg = hum.getNormalizedBoneNode("rightUpperLeg");
        const lLowerLeg = hum.getNormalizedBoneNode("leftLowerLeg");
        const rLowerLeg = hum.getNormalizedBoneNode("rightLowerLeg");
        const sgn = currentVrm.meta?.metaVersion === "0" ? -1 : 1;
        if (headNode) {
          // Turn head gently toward the camera side (+X) so you clearly see her sleeping face!
          headNode.rotation.y = damp(headNode.rotation.y, 0.34, 3.5, dt);
          headNode.rotation.z = damp(headNode.rotation.z, sgn * -0.1, 3.5, dt);
          headNode.rotation.x = damp(headNode.rotation.x, sgn * (0.08 + sleepBreath * 0.02), 3.5, dt);
        }
        if (chest) chest.rotation.x = damp(chest.rotation.x, sgn * sleepBreath * 0.036, 3.5, dt);
        if (lua) {
          lua.rotation.order = "YXZ";
          lua.rotation.z = damp(lua.rotation.z, sgn * -1.36, 4, dt);
          lua.rotation.y = damp(lua.rotation.y, 0.1, 4, dt);
        }
        if (rua) {
          rua.rotation.order = "YXZ";
          rua.rotation.z = damp(rua.rotation.z, sgn * 1.36, 4, dt);
          rua.rotation.y = damp(rua.rotation.y, -0.1, 4, dt);
        }
        if (lla) {
          lla.rotation.order = "ZXY";
          lla.rotation.y = damp(lla.rotation.y, -0.45, 4, dt);
          lla.rotation.z = damp(lla.rotation.z, sgn * 0.18, 4, dt);
        }
        if (rla) {
          rla.rotation.order = "ZXY";
          rla.rotation.y = damp(rla.rotation.y, 0.45, 4, dt);
          rla.rotation.z = damp(rla.rotation.z, sgn * -0.18, 4, dt);
        }
        if (lUpperLeg) lUpperLeg.rotation.x = damp(lUpperLeg.rotation.x, sgn * -0.16, 4, dt);
        if (rUpperLeg) rUpperLeg.rotation.x = damp(rUpperLeg.rotation.x, sgn * -0.1, 4, dt);
        if (lLowerLeg) lLowerLeg.rotation.x = damp(lLowerLeg.rotation.x, sgn * 0.28, 4, dt);
        if (rLowerLeg) rLowerLeg.rotation.x = damp(rLowerLeg.rotation.x, sgn * 0.18, 4, dt);
      }
      const usingLayingSleepClip = Boolean(vrmMixer && vrmaActiveKey === "layingsleep");
      currentVrm.scene.position.set(0, 0, 0);
      currentVrm.scene.rotation.set(0, currentVrm.meta?.metaVersion === "0" ? Math.PI : 0, 0);
      if (usingLayingSleepClip) {
        // layingsleep.fbx already lies flat on her back (head toward -Z, face toward +X, feet toward +Z)
        // with baked hips.y ≈ 1.0866 * vrmRestHipsY — DO NOT add the procedural -87° bed tilt on top!
        const layingRootY = 0.62 - 1.0866 * (vrmRestHipsY || 0.85);
        avatarRoot.position.x = damp(avatarRoot.position.x, 0, 6, dt);
        avatarRoot.position.y = damp(avatarRoot.position.y, layingRootY + sleepBreath * 0.006, 6, dt);
        avatarRoot.position.z = damp(avatarRoot.position.z, -0.14, 6, dt);
        avatarRoot.rotation.x = damp(avatarRoot.rotation.x, 0, 8, dt);
        avatarRoot.rotation.y = 0;
        avatarRoot.rotation.z = 0;
      } else {
        // Procedural fallback: rotate avatarRoot around +X so BOTH VRM 1.0 & VRM 0.x lie FACE-UP!
        avatarRoot.position.x = damp(avatarRoot.position.x, 0, 5, dt);
        avatarRoot.position.y = damp(avatarRoot.position.y, 0.56 + sleepBreath * 0.008, 5, dt);
        avatarRoot.position.z = damp(avatarRoot.position.z, 0.78, 5, dt);
        avatarRoot.rotation.x = damp(avatarRoot.rotation.x, -Math.PI * 0.485, 4.5, dt);
      }
      frierenBedGroup.visible = true;
      if (usingLayingSleepClip) {
        vrmMixer.update(dt);
      }
      stepVrmStable(currentVrm, dt);
      return;
    }
    if (vrmMixer && (vrmaActiveKey === "gettingup" || (isStretchingByBed && (vrmaActiveKey === "stretch" || vrmaActiveKey === "yawn"))) && frierenBedGroup.visible) {
      // Stand firmly on the floor rug on the right SIDE of the bed (NOT on top of the mattress!)
      avatarRoot.rotation.x = damp(avatarRoot.rotation.x, 0, 8, dt);
      avatarRoot.position.x = damp(avatarRoot.position.x, BED_SIDE_X, 6, dt);
      avatarRoot.position.y = damp(avatarRoot.position.y, 0, 6, dt);
      avatarRoot.position.z = damp(avatarRoot.position.z, BED_SIDE_Z, 6, dt);
      currentVrm.scene.position.set(0, 0, 0);
      currentVrm.scene.rotation.set(0, currentVrm.meta?.metaVersion === "0" ? Math.PI : 0, 0);
      camera.position.x = damp(camera.position.x, 0.68, 2.5, dt);
      camera.position.y = damp(camera.position.y, 1.08, 2.5, dt);
      camera.position.z = damp(camera.position.z, 3.25, 2.5, dt);
      camera.lookAt(0.62, 0.92, -0.05);
    } else {
      avatarRoot.rotation.x = damp(avatarRoot.rotation.x, 0, 6, dt);
      avatarRoot.position.x = damp(avatarRoot.position.x, 0, 6, dt);
      avatarRoot.position.y = damp(avatarRoot.position.y, 0, 6, dt);
      avatarRoot.position.z = damp(avatarRoot.position.z, 0, 6, dt);
      currentVrm.scene.rotation.x = 0;
      currentVrm.scene.position.z = 0;
    }
    if (drowsyAfterWakeTimer > 0) drowsyAfterWakeTimer = Math.max(0, drowsyAfterWakeTimer - dt);
    // Bold, unmistakably visible anime expressions tailored to Frieren!
    const microSmile = 0.08 + Math.max(0, Math.sin(elapsed * 0.45)) * 0.06;
    const targets = { happy: microSmile, sad: 0, surprised: 0, relaxed: 0.08, angry: 0 };
    let extraOu = 0;
    let extraBlinkMin = 0;
    let kissWink = 0;
    extraTargets.Fcl_MTH_Up = 0.14;

    if (activeAction === "kiss" && actionTimer > 0) {
      const kProg = 1 - actionTimer / actionDuration;
      if (kProg < 0.5) {
        // Pursed lips & cute wink as hand lifts to lips
        targets.relaxed = 0.6;
        extraOu = 0.78;
        extraTargets.Fcl_MTH_Small = 0.72;
        extraTargets.Fcl_BRW_Joy = 0.6;
        kissWink = 0.96;
      } else {
        // Soft warm natural smile as the flying kiss drifts outward!
        targets.happy = 0.55;
        targets.relaxed = 0.45;
        extraTargets.Fcl_BRW_Joy = 0.65;
        extraTargets.Fcl_MTH_Up = 0.62;
        kissWink = Math.max(0, (1 - (kProg - 0.5) / 0.35)) * 0.85;
      }
    } else if (activeAction === "wink" && actionTimer > 0) {
      targets.happy = 0.6;
      targets.relaxed = 0.4;
      extraTargets.Fcl_BRW_Joy = 0.72;
      extraTargets.Fcl_MTH_Up = 0.65;
      kissWink = 0.98;
    } else if (activeAction === "smirk" && actionTimer > 0) {
      targets.relaxed = 0.82;
      targets.happy = 0.28;
      extraTargets.Fcl_BRW_Fun = 0.92;
      extraTargets.Fcl_MTH_Up = 0.82;
      extraTargets.Fcl_MTH_SkinFung = 0.95; // signature Frieren cat-mouth smirk!
    } else if (activeMood === "happy") {
      if (happyVariant === "smirk") {
        // Cheeky smirk
        targets.relaxed = 0.78;
        targets.happy = 0.24;
        extraTargets.Fcl_BRW_Fun = 0.88;
        extraTargets.Fcl_MTH_Up = 0.78;
        extraTargets.Fcl_MTH_SkinFung = 0.92;
      } else if (happyVariant === "wink") {
        // Playful wink + soft smile
        targets.happy = 0.56;
        targets.relaxed = 0.38;
        extraTargets.Fcl_BRW_Joy = 0.65;
        extraTargets.Fcl_MTH_Up = 0.6;
        kissWink = Math.max(winkVal, 0.94);
      } else {
        // Natural gentle smile (no wide blinding grin!)
        targets.happy = 0.46;
        targets.relaxed = 0.36;
        extraTargets.Fcl_BRW_Joy = 0.48;
        extraTargets.Fcl_MTH_Up = 0.58;
      }
    } else if (activeMood === "proud") {
      targets.happy = 0.82;
      targets.relaxed = 0.48;
      extraTargets.Fcl_BRW_Fun = 0.85;
      extraTargets.Fcl_MTH_Up = 0.72;
      extraTargets.Fcl_MTH_SkinFung = 0.65; // cute smug grin!
    } else if (activeMood === "excited") {
      targets.happy = 1.0;
      targets.surprised = 0.28;
      extraTargets.Fcl_EYE_Spread = 0.75;
      extraTargets.Fcl_BRW_Surprised = 0.55;
      extraTargets.Fcl_MTH_Large = 0.7;
      extraTargets.Fcl_MTH_Up = 0.7;
    } else if (activeMood === "pout" || (actionTimer > 0 && activeAction === "pout")) {
      if (isMaomaoModelLoaded) {
        targets.angry = 0.75;
        targets.sad = 0;
        extraOu = 0;
      } else {
        targets.angry = 0.9;
        targets.sad = 0.35;
        extraTargets.Fcl_BRW_Angry = 1.0;
        extraTargets.Fcl_MTH_Small = 0.9;
        extraTargets.Fcl_MTH_Down = 0.75;
        extraTargets.Fcl_MTH_Angry = 0.75;
        extraOu = 0.54; // puffed anime pout lips!
      }
    } else if (activeMood === "smug") {
      targets.relaxed = 0.95;
      targets.happy = 0.35;
      extraTargets.Fcl_BRW_Fun = 0.9;
      extraTargets.Fcl_MTH_Up = 0.8;
      extraTargets.Fcl_MTH_SkinFung = 0.95; // signature Frieren cat-mouth smirk!
    } else if (activeMood === "shy" || activeMood === "love") {
      targets.happy = 0.62;
      targets.relaxed = 0.78;
      extraTargets.Fcl_BRW_Sorrow = 0.62;
      extraTargets.Fcl_MTH_Small = 0.35;
      extraTargets.Fcl_MTH_Up = 0.45;
    } else if (activeMood === "sleepy") {
      targets.relaxed = 0.88;
      extraBlinkMin = 0.72 + Math.sin(elapsed * 0.7) * 0.08;
      extraTargets.Fcl_BRW_Sorrow = 0.38;
      extraOu = 0.16;
    } else if (activeMood === "sad") {
      targets.sad = 1.0;
      targets.happy = 0;
      extraTargets.Fcl_BRW_Sorrow = 0.95;
      extraTargets.Fcl_MTH_Down = 0.9;
      extraTargets.Fcl_EYE_Highlight_Hide = 0.75; // iconic Frieren dull deadpan eyes!
    } else if (activeMood === "surprised") {
      targets.surprised = 1.0;
      extraTargets.Fcl_EYE_Spread = 1.0;
      extraTargets.Fcl_BRW_Surprised = 1.0;
      extraTargets.Fcl_MTH_Surprised = 0.95;
      extraTargets.Fcl_MTH_Large = 0.55;
      extraOu = 0.38;
    } else if (activeMood === "thinking") {
      targets.relaxed = 0.25;
      targets.happy = 0;
      extraTargets.Fcl_BRW_Angry = 0.48;
      extraTargets.Fcl_BRW_Sorrow = 0.38;
      extraTargets.Fcl_MTH_Small = 0.6;
      extraTargets.Fcl_MTH_Down = 0.28;
    }

    for (const key of ["happy", "sad", "surprised", "relaxed", "angry"]) {
      const cur = em.getValue(key) || 0;
      em.setValue(key, damp(cur, targets[key], key === "surprised" ? 12 : 7.5, dt));
    }
    // Support VRM 0.x custom "Surprised" blendshape (e.g. Maomao's presetName="unknown")
    if (em.expressionMap?.Surprised) {
      const curS = em.getValue("Surprised") || 0;
      em.setValue("Surprised", damp(curS, targets.surprised, 12, dt));
    }
    const baseBlink = Math.max(extraBlinkMin, blinkVal, drowsyAfterWakeTimer > 0 ? 0.34 : 0);
    // Avoid combining `blink` with `blinkLeft`/`blinkRight` (double-closes eyelids on both VRM 0.x & 1.0!)
    if (em.expressionMap?.blinkLeft && em.expressionMap?.blinkRight) {
      em.setValue("blink", 0);
      em.setValue("blinkRight", Math.max(baseBlink, winkVal, kissWink));
      em.setValue("blinkLeft", baseBlink);
    } else {
      em.setValue("blink", baseBlink);
      em.setValue("blinkRight", Math.max(baseBlink, winkVal, kissWink));
      em.setValue("blinkLeft", baseBlink);
    }

    // Smooth real-time audio amplitude lip-sync (falls back to char timing when muted)
    const vowels = { aa: 0, ih: 0, ou: extraOu, ee: 0, oh: 0 };
    if (isAudioPlaying) {
      talkElapsed += dt;
      const charIdx = Math.min(talkText.length - 1, Math.floor(talkElapsed * 14));
      const ch = (talkText[charIdx] || "").toLowerCase();
      if (ch === "i" || ch === "y") vowels.ih = mouthSmooth * 0.9;
      else if (ch === "u" || ch === "w") vowels.ou = Math.max(extraOu, mouthSmooth * 0.92);
      else if (ch === "e") vowels.ee = mouthSmooth * 0.86;
      else if (ch === "o") vowels.oh = mouthSmooth * 0.95;
      else vowels.aa = Math.min(1, mouthSmooth * 1.08);
    } else if (talkTimer > 0 && !voiceEnabled) {
      talkTimer = Math.max(0, talkTimer - dt);
      talkElapsed += dt;
      const charIdx = Math.min(talkText.length - 1, Math.floor(talkElapsed * 15));
      const ch = (talkText[charIdx] || "").toLowerCase();
      const amp = 0.4 + Math.abs(Math.sin(elapsed * 14.5)) * 0.45;
      if (ch === "a") vowels.aa = amp;
      else if (ch === "i" || ch === "y") vowels.ih = amp * 0.88;
      else if (ch === "u" || ch === "w") vowels.ou = Math.max(extraOu, amp * 0.9);
      else if (ch === "e") vowels.ee = amp * 0.85;
      else if (ch === "o") vowels.oh = amp * 0.92;
      else if (/[bcdfghjklmnpqrstvxz]/.test(ch)) vowels.aa = amp * 0.36;
    }
    for (const key of ["aa", "ih", "ou", "ee", "oh"]) {
      const cur = em.getValue(key) || 0;
      em.setValue(key, damp(cur, vowels[key], 20, dt));
    }
  }
  // Subtle organic facial micro-expressions (brow lift & tiny warm mouth corner in neutral idle)
  if (microBrowVal > 0.01) {
    extraTargets.Fcl_BRW_Surprised = Math.max(extraTargets.Fcl_BRW_Surprised || 0, microBrowVal * 0.65);
    extraTargets.Fcl_BRW_Fun = Math.max(extraTargets.Fcl_BRW_Fun || 0, microBrowVal * 0.45);
  }
  if (activeMood === "neutral" && !isTalking) {
    const idleSmile = Math.max(0, 0.08 + fbm1D(elapsed * 0.16, 41) * 0.12);
    extraTargets.Fcl_MTH_Up = Math.max(extraTargets.Fcl_MTH_Up || 0, idleSmile);
  }
  applyExtraMorphs(extraTargets, dt);

  // If a real .vrma mocap clip is playing, drive skeleton via AnimationMixer
  // while keeping our procedural eyes, blinking, lip-sync & micro-expressions on top!
  if (vrmMixer && activeVrmaAction && !isWakingUp && !isDizzyWake) {
    vrmMixer.update(dt);
    if (hum) {
      const vrmSign = currentVrm.meta?.metaVersion === "0" ? -1 : 1;
      const leftEye = hum.getNormalizedBoneNode("leftEye");
      const rightEye = hum.getNormalizedBoneNode("rightEye");
      const eyeYaw = THREE.MathUtils.clamp(smoothEyeX * 0.25, -0.15, 0.15);
      const eyePitch = THREE.MathUtils.clamp(-smoothEyeY * 0.13, -0.09, 0.09);
      if (leftEye) {
        leftEye.rotation.y = eyeYaw;
        leftEye.rotation.x = vrmSign * eyePitch;
      }
      if (rightEye) {
        rightEye.rotation.y = eyeYaw;
        rightEye.rotation.x = vrmSign * eyePitch;
      }
    }
    if (actionTimer > 0) {
      actionTimer = Math.max(0, actionTimer - dt);
      if (actionTimer <= 0) activeAction = "idle";
    }
    // Smoothly return scene root to neutral so prior procedural moves never leave VRMA offset/crooked
    const baseRotY = currentVrm.meta?.metaVersion === "0" ? Math.PI : 0;
    currentVrm.scene.position.x = damp(currentVrm.scene.position.x, 0, 7.5, dt);
    currentVrm.scene.position.y = damp(currentVrm.scene.position.y, 0, 7.5, dt);
    currentVrm.scene.position.z = damp(currentVrm.scene.position.z, 0, 7.5, dt);
    currentVrm.scene.rotation.x = damp(currentVrm.scene.rotation.x, 0, 7.5, dt);
    currentVrm.scene.rotation.y = damp(currentVrm.scene.rotation.y, baseRotY, 7.5, dt);
    currentVrm.scene.rotation.z = damp(currentVrm.scene.rotation.z, 0, 7.5, dt);
    resolveSelfCollisions(currentVrm);
    stepVrmStable(currentVrm, dt);
    return;
  }

  // Rotate idle resting postures every 18-34s when calm so stance stays dynamic
  if (actionTimer <= 0 && !isTalking && !isSleepMode && !isWakingUp && !isDizzyWake) {
    idlePostureTimer -= dt;
    if (idlePostureTimer <= 0) {
      const pool = lateNight
        ? ["relaxed", "sleepy_slouch", "poised"]
        : activePersona === "maomao"
          ? ["relaxed", "hip_shift", "attentive", "poised"]
          : ["relaxed", "poised", "hip_shift", "attentive"];
      const candidates = pool.filter((p) => p !== idlePostureName);
      idlePostureName = candidates[Math.floor(Math.random() * candidates.length)] || "relaxed";
      idlePostureTimer = 18 + Math.random() * 16;
    }
  }
  const targetPosture = IDLE_POSTURES[idlePostureName] || IDLE_POSTURES.relaxed;
  for (const k of Object.keys(curPosture)) {
    curPosture[k] = damp(curPosture[k], targetPosture[k], 1.15, dt);
  }

  // 3. Asymmetric organic breathing (quicker inhale, gentler exhale/pause) + non-repeating 1D noise drift
  const breathSpeed = lateNight ? 0.23 : 0.28 + fbm1D(elapsed * 0.06, 3) * 0.03;
  const breathCycle = (elapsed * breathSpeed) % 1;
  const breath = breathCycle < 0.42
    ? Math.sin((breathCycle / 0.42) * Math.PI * 0.5)
    : Math.pow(Math.cos(((breathCycle - 0.42) / 0.58) * Math.PI * 0.5), 1.45);
  const weightShift = fbm1D(elapsed * 0.14, 7) * 1.15 * prof.swayScale;
  const microHeadYaw = fbm1D(elapsed * 0.24, 17) * 0.052;
  const microHeadTilt = fbm1D(elapsed * 0.21, 23) * 0.055;
  const microHeadPitch = fbm1D(elapsed * 0.26, 29) * 0.032;
  const fingerNoiseL = fbm1D(elapsed * 0.35, 37) * 0.06;
  const fingerNoiseR = fbm1D(elapsed * 0.35, 53) * 0.06;

  // VRM 1.0 normalized bones: +Z forward, +X left arm, -X right arm
  let luaZ = curPosture.luaZ - breath * 0.032 + weightShift * 0.025;
  let ruaZ = curPosture.ruaZ + breath * 0.032 + weightShift * 0.025;
  let luaY = 0.06 + fbm1D(elapsed * 0.12, 11) * 0.04;
  let ruaY = -0.06 + fbm1D(elapsed * 0.12, 13) * 0.04;
  let llaZ = curPosture.llaZ;
  let rlaZ = curPosture.rlaZ;
  let rlaY = curPosture.rlaY + breath * 0.03;
  let llaY = curPosture.llaY - breath * 0.03;
  let lsZ = -0.04 - breath * 0.035;
  let rsZ = 0.04 + breath * 0.035;
  let headX = -smoothLookY * 0.13 + (breath - 0.3) * 0.024 + microHeadPitch;
  let headY = smoothLookX * 0.28 + microHeadYaw;
  let headZ = microHeadTilt + curPosture.headZ - weightShift * 0.042;
  let chestTwist = weightShift * 0.055;
  let hipsTwist = -weightShift * 0.04;
  let bodyLeanX = prof.leanBase + curPosture.bodyLeanX;
  let bounceY = 0;
  let swayX = weightShift * 0.024;
  let rootRotY = weightShift * 0.03;
  let wristWave = 0;
  let wristRoll = 0;
  let wristL = 0;
  let wristRollL = 0;
  let thumbUpR = false;
  let hipTilt = curPosture.hipTilt + weightShift * 0.034;
  let kneeL = 0.03 + Math.max(0, -hipTilt) * 0.8;
  let kneeR = 0.03 + Math.max(0, hipTilt) * 0.8;
  let fingerCurlL = THREE.MathUtils.clamp(curPosture.fCurlL + fingerNoiseL, 0.04, 0.95);
  let fingerCurlR = THREE.MathUtils.clamp(curPosture.fCurlR + fingerNoiseR, 0.04, 0.95);
  let fingerSpread = 0.12;

  // Smooth conversational body language: restrained alternating hand gestures, torso turns, weight shift & calm pauses
  talkPresence = damp(talkPresence, isTalking ? 1 : 0, isTalking ? 4.4 : 2.8, dt);
  if (isTalking) {
    talkGestureTimer -= dt;
    if (talkGestureTimer <= 0) {
      const nextPool = activePersona === "frieren"
        ? [0, 1, 2, 4, 4] // Frieren stays calmer with extra brief rest pauses
        : [0, 1, 2, 3, 4];
      const candidates = nextPool.filter((i) => i !== talkGestureIdx);
      talkGestureIdx = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
      talkGestureTimer = talkGestureIdx === 4
        ? 1.5 + Math.random() * 1.1
        : 2.3 + Math.random() * 1.5;
    }
  }
  const targetTalkPose = TALK_GESTURES[talkGestureIdx] || TALK_GESTURES[4];
  const talkLerpRate = activePersona === "frieren" ? 2.6 : 3.4;
  for (const k of Object.keys(curTalkPose)) {
    curTalkPose[k] = damp(curTalkPose[k], targetTalkPose[k], talkLerpRate, dt);
  }
  if (talkPresence > 0.01) {
    const personaAmp = activePersona === "frieren" ? 0.78 : activePersona === "maomao" ? 0.92 : 0.86;
    const actionScale = actionTimer > 0 ? 0.12 : 1.0;
    const p = talkPresence * personaAmp * actionScale;
    const talkAmp = isAudioPlaying ? 0.55 + mouthSmooth * 0.55 : 0.72;
    const beat = speechBeatPulse;
    const punctTilt = speechPunctMood === "question" ? 0.085 : speechPunctMood === "ellipsis" ? -0.045 : 0;
    const punctEnergy = speechPunctMood === "exclaim" ? 1.14 : speechPunctMood === "ellipsis" ? 0.62 : 1.0;
    const microFlow = Math.sin(elapsed * 2.55) * 0.032 * talkAmp;
    const microFlowAlt = Math.cos(elapsed * 2.1) * 0.026 * talkAmp;

    // Subtle conversational posture, weight shift & head phrasing
    headX += (curTalkPose.headX + beat * 0.035 * punctEnergy + fbm1D(elapsed * 0.8, 61) * 0.028 * talkAmp) * talkPresence;
    headZ += (curTalkPose.headZ + punctTilt + fbm1D(elapsed * 0.52, 67) * 0.04 * talkAmp) * talkPresence;
    headY += (fbm1D(elapsed * 0.42, 71) * 0.045 * talkAmp) * talkPresence;
    chestTwist += (curTalkPose.chestTwist + beat * 0.024 * speechBeatSide * punctEnergy) * p;
    hipsTwist += curTalkPose.hipsTwist * p;
    bodyLeanX += curTalkPose.bodyLeanX * p;
    swayX += (curTalkPose.swayX + Math.sin(elapsed * 1.15) * 0.008) * p;
    hipTilt += curTalkPose.hipTilt * p;
    lsZ += curTalkPose.lsZ * p;
    rsZ += curTalkPose.rsZ * p;

    // Restrained, fluid hand & forearm gestures with gentle syllable beats layered on top
    const beatR = speechBeatSide >= 0 ? beat * punctEnergy : 0;
    const beatL = speechBeatSide < 0 ? beat * punctEnergy : 0;
    luaZ += (curTalkPose.luaZ + beatL * 0.065) * p;
    luaY += (curTalkPose.luaY - beatL * 0.05) * p;
    llaY += (curTalkPose.llaY - beatL * 0.09 - microFlowAlt) * p;
    llaZ += (curTalkPose.llaZ + beatL * 0.08 + microFlow * 0.7) * p;
    wristL += (curTalkPose.wristL - beatL * 0.055 - microFlow * 0.8) * p;
    wristRollL += curTalkPose.wristRollL * p;

    ruaZ += (curTalkPose.ruaZ - beatR * 0.065) * p;
    ruaY += (curTalkPose.ruaY + beatR * 0.05) * p;
    rlaY += (curTalkPose.rlaY + beatR * 0.09 + microFlow) * p;
    rlaZ += (curTalkPose.rlaZ - beatR * 0.08 - microFlowAlt * 0.7) * p;
    wristWave += (curTalkPose.wristWave + beatR * 0.055 + microFlow * 0.8) * p;
    wristRoll += curTalkPose.wristRoll * p;

    // Keep fingers naturally relaxed & softly open rather than stiff flat palms
    fingerCurlL = THREE.MathUtils.lerp(fingerCurlL, curTalkPose.fCurlL, Math.min(1, p));
    fingerCurlR = THREE.MathUtils.lerp(fingerCurlR, curTalkPose.fCurlR, Math.min(1, p));
    fingerSpread = THREE.MathUtils.lerp(fingerSpread, curTalkPose.fSpread + beat * 0.08, Math.min(1, p));
  }

  if (activeMood === "pout") {
    headY = -0.34 + microHeadYaw * 0.5;
    headZ = -0.15;
    hipsTwist = -0.18;
    luaZ = -1.16;
    ruaZ = 1.16;
    llaY = -0.48;
    rlaY = 0.48;
    lsZ = -0.1;
    rsZ = 0.1;
    fingerCurlL = 0.95;
    fingerCurlR = 0.95;
  } else if (activeMood === "excited") {
    const eb = Math.pow(Math.abs(Math.sin(elapsed * 7.2)), 1.25);
    bounceY = eb * 0.062;
    luaZ = -0.9 + Math.sin(elapsed * 7.2) * 0.14;
    ruaZ = 0.9 - Math.sin(elapsed * 7.2) * 0.14;
    kneeL = (1 - eb) * 0.2;
    kneeR = (1 - eb) * 0.2;
    fingerCurlL = 0.05;
    fingerCurlR = 0.05;
    fingerSpread = 0.55;
  } else if (activeMood === "shy" || activeMood === "love") {
    headY += 0.2;
    headZ += 0.13;
    headX += 0.07;
    lsZ = -0.09;
    rsZ = 0.09;
    llaY = -0.42;
    rlaY = 0.42;
    swayX += Math.sin(elapsed * 2.2) * 0.02;
    fingerCurlL = 0.45;
    fingerCurlR = 0.45;
  } else if (activeMood === "thinking") {
    headZ -= 0.13;
    headX -= 0.06;
    headY += 0.1;
    ruaZ = 0.92;
    rlaZ = -1.25;
    rlaY = 0.45;
    fingerCurlR = 0.55;
  } else if (activeMood === "sleepy") {
    headX += 0.12;
    headZ += Math.sin(elapsed * 0.65) * 0.065;
    bodyLeanX = 0.05;
    kneeL = 0.08;
    kneeR = 0.08;
  }

  // Smooth ease-in / ease-out dynamic FULL-BODY choreography for every action!
  if (actionTimer > 0) {
    actionTimer = Math.max(0, actionTimer - dt);
    const prog = THREE.MathUtils.clamp(1 - actionTimer / actionDuration, 0, 1);
    const easeIn = smoothstep01(prog / 0.18);
    const easeOut = smoothstep01((1 - prog) / 0.24);
    const env = easeIn * easeOut;

    // Brief human anticipation dip/inhale before big expressive gestures
    if (prog < 0.13 && (activeAction === "wave" || activeAction === "nod" || activeAction === "thumbsup" || activeAction === "agree" || activeAction === "cast")) {
      const ant = Math.sin((prog / 0.13) * Math.PI);
      bodyLeanX -= 0.035 * ant;
      lsZ -= 0.035 * ant;
      rsZ += 0.035 * ant;
      bounceY -= 0.015 * ant;
    }

    if (activeAction === "wave") {
      // Big energetic two-arm wave with torso lean & wrist follow-through!
      const wOsc = Math.sin(elapsed * 8.6);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.42, env);
      ruaY = THREE.MathUtils.lerp(ruaY, 0.24, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -1.68 + wOsc * 0.3, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.1, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -1.04, env);
      rsZ = THREE.MathUtils.lerp(rsZ, 0.18, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, 0.16, env);
      hipTilt = THREE.MathUtils.lerp(hipTilt, -0.07, env);
      headZ = THREE.MathUtils.lerp(headZ, 0.12 + wOsc * 0.04, env);
      wristWave = wOsc * 0.34 * env;
      fingerCurlR = 0.02;
      fingerSpread = 0.72;
    } else if (activeAction === "jump") {
      // Explosive deep knee crouch -> high joyful V-arm hop -> soft knee landing!
      let hop = 0;
      let crouch = 0;
      if (prog < 0.16) {
        crouch = Math.sin((prog / 0.16) * Math.PI);
        hop = -crouch * 0.1;
      } else {
        const hp = (prog - 0.16) / 0.84;
        const arc = Math.abs(Math.sin(hp * Math.PI * 2));
        hop = arc * Math.sin(hp * Math.PI) * 0.28;
        crouch = Math.max(0, 1 - arc * 2.2) * 0.55;
      }
      bounceY = hop;
      const lift = Math.max(0, hop / 0.28);
      kneeL = THREE.MathUtils.lerp(kneeL, crouch * 0.65 + lift * 0.25, env);
      kneeR = THREE.MathUtils.lerp(kneeR, crouch * 0.65 + lift * 0.25, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -0.45 - (1 - lift) * 0.55, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.45 + (1 - lift) * 0.55, env);
      bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, crouch * 0.16 - lift * 0.08, env);
      headX = THREE.MathUtils.lerp(headX, -0.14 * lift + 0.08 * crouch, env);
      fingerCurlL = 0.04;
      fingerCurlR = 0.04;
      fingerSpread = 0.75;
    } else if (activeAction === "pout") {
      // Dramatic stubborn turn away, hunched shoulders, crossed arms & tiny stomp!
      const stomp = Math.abs(Math.sin(prog * Math.PI * 4)) * (prog < 0.45 ? 1 : 0);
      headY = THREE.MathUtils.lerp(headY, -0.48, env);
      headZ = THREE.MathUtils.lerp(headZ, -0.18, env);
      headX = THREE.MathUtils.lerp(headX, 0.12, env);
      hipsTwist = THREE.MathUtils.lerp(hipsTwist, -0.24, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, -0.16, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -1.16, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 1.16, env);
      llaY = THREE.MathUtils.lerp(llaY, -0.58, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.58, env);
      llaZ = THREE.MathUtils.lerp(llaZ, 0.26, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.26, env);
      lsZ = THREE.MathUtils.lerp(lsZ, -0.15, env);
      rsZ = THREE.MathUtils.lerp(rsZ, 0.15, env);
      bounceY = -stomp * 0.035;
      kneeL = stomp * 0.22;
      fingerCurlL = 1.0;
      fingerCurlR = 1.0;
    } else if (activeAction === "dance") {
      // Lively full-body groove: hip sway, alternating knees, pumping arms!
      const tempoScale = currentSongBpm ? THREE.MathUtils.clamp(currentSongBpm / 120, 0.72, 1.45) : 1;
      const beat = Math.sin(elapsed * 7.0 * tempoScale);
      const halfBeat = Math.cos(elapsed * 7.0 * tempoScale);
      swayX = THREE.MathUtils.lerp(swayX, beat * 0.095, env);
      bounceY = Math.abs(beat) * 0.08 * env;
      headZ = THREE.MathUtils.lerp(headZ, beat * 0.18, env);
      headY = THREE.MathUtils.lerp(headY, -beat * 0.14, env);
      hipTilt = THREE.MathUtils.lerp(hipTilt, -beat * 0.09, env);
      hipsTwist = THREE.MathUtils.lerp(hipsTwist, beat * 0.18, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, -beat * 0.16, env);
      kneeL = THREE.MathUtils.lerp(kneeL, Math.max(0, beat) * 0.32, env);
      kneeR = THREE.MathUtils.lerp(kneeR, Math.max(0, -beat) * 0.32, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -0.75 + halfBeat * 0.35, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.75 + halfBeat * 0.35, env);
      llaZ = THREE.MathUtils.lerp(llaZ, 0.28 + beat * 0.22, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.28 + beat * 0.22, env);
      fingerSpread = 0.5;
    } else if (activeAction === "dj_time") {
      // DJ booth groove: scratching right hand + left hand poised on headphones/deck + beat bounce!
      const tempoScale = currentSongBpm ? THREE.MathUtils.clamp(currentSongBpm / 120, 0.78, 1.45) : 1;
      const beat = Math.sin(elapsed * 7.8 * tempoScale);
      const scratch = Math.sin(elapsed * 15.5 * tempoScale);
      swayX = THREE.MathUtils.lerp(swayX, beat * 0.06, env);
      bounceY = Math.abs(beat) * 0.065 * env;
      headX += Math.pow(Math.max(0, beat), 1.2) * 0.16 * env;
      headZ = THREE.MathUtils.lerp(headZ, beat * 0.14, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, beat * 0.12, env);
      hipsTwist = THREE.MathUtils.lerp(hipsTwist, -beat * 0.14, env);
      kneeL = THREE.MathUtils.lerp(kneeL, Math.max(0, beat) * 0.2, env);
      kneeR = THREE.MathUtils.lerp(kneeR, Math.max(0, -beat) * 0.2, env);
      // Left arm up near ear/headphone cueing track
      luaZ = THREE.MathUtils.lerp(luaZ, -0.68, env);
      luaY = THREE.MathUtils.lerp(luaY, -0.35, env);
      llaZ = THREE.MathUtils.lerp(llaZ, 1.15, env);
      llaY = THREE.MathUtils.lerp(llaY, -0.65, env);
      // Right hand scratching forward on imaginary deck
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.88, env);
      ruaY = THREE.MathUtils.lerp(ruaY, 0.42 + scratch * 0.18, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.92 + scratch * 0.22, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.25, env);
      wristWave = scratch * 0.28 * env;
      fingerCurlR = 0.28;
      fingerSpread = 0.35;
    } else if (activeAction === "hype" || activeAction === "hiphop") {
      // Hip-hop swagger: boom-bap head nod, alternating shoulder pop, relaxed low bounce!
      const tempoScale = currentSongBpm ? THREE.MathUtils.clamp(currentSongBpm / 95, 0.78, 1.35) : 1;
      const beat = Math.sin(elapsed * 5.8 * tempoScale);
      const nod = Math.pow(Math.max(0, beat), 1.3);
      swayX = THREE.MathUtils.lerp(swayX, Math.sin(elapsed * 2.9 * tempoScale) * 0.055, env);
      bounceY = nod * 0.055 * env;
      headX += nod * 0.22 * env;
      headZ = THREE.MathUtils.lerp(headZ, -0.09 + Math.sin(elapsed * 2.9 * tempoScale) * 0.08, env);
      headY = THREE.MathUtils.lerp(headY, Math.sin(elapsed * 2.9 * tempoScale) * 0.12, env);
      bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, 0.08, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, Math.sin(elapsed * 2.9 * tempoScale) * 0.16, env);
      hipsTwist = THREE.MathUtils.lerp(hipsTwist, -Math.sin(elapsed * 2.9 * tempoScale) * 0.18, env);
      kneeL = THREE.MathUtils.lerp(kneeL, 0.12 + nod * 0.18, env);
      kneeR = THREE.MathUtils.lerp(kneeR, 0.12 + (1 - nod) * 0.1, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -0.96, env);
      llaY = THREE.MathUtils.lerp(llaY, -0.62, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.78 - nod * 0.18, env);
      ruaY = THREE.MathUtils.lerp(ruaY, 0.42, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.85, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.35 - nod * 0.28, env);
      fingerCurlL = 0.72;
      fingerCurlR = 0.85;
    } else if (activeAction === "headbang") {
      // Energetic rock/metal headbang + bounce!
      const tempoScale = currentSongBpm ? THREE.MathUtils.clamp(currentSongBpm / 130, 0.82, 1.4) : 1;
      const beat = Math.sin(elapsed * 10.5 * tempoScale);
      headX += beat * 0.36 * env;
      bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, 0.14 + beat * 0.08, env);
      bounceY = Math.abs(beat) * 0.06 * env;
      kneeL = THREE.MathUtils.lerp(kneeL, 0.18 + Math.max(0, beat) * 0.2, env);
      kneeR = kneeL;
      luaZ = THREE.MathUtils.lerp(luaZ, -0.65, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.65, env);
      llaZ = THREE.MathUtils.lerp(llaZ, 0.45, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.45, env);
      fingerCurlL = 0.92;
      fingerCurlR = 0.92;
    } else if (activeAction === "sway") {
      // Smooth slow-dance sway for R&B, lo-fi, acoustic & ballads
      const tempoScale = currentSongBpm ? THREE.MathUtils.clamp(currentSongBpm / 85, 0.75, 1.25) : 1;
      const wave = Math.sin(elapsed * 2.1 * tempoScale);
      swayX = THREE.MathUtils.lerp(swayX, wave * 0.055, env);
      headZ = THREE.MathUtils.lerp(headZ, wave * 0.13, env);
      headY = THREE.MathUtils.lerp(headY, -wave * 0.08, env);
      hipTilt = THREE.MathUtils.lerp(hipTilt, -wave * 0.065, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, wave * 0.08, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -1.04, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 1.04, env);
      llaY = THREE.MathUtils.lerp(llaY, -0.38, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.38, env);
      fingerSpread = 0.18;
    } else if (activeAction === "spin" || activeAction === "rainbow" || activeAction === "atoms") {
      // Dramatic full 360 twirl with flared arms & graceful hop apex!
      const twirl = smoothstep01(prog);
      rootRotY += twirl * Math.PI * 2;
      luaZ = THREE.MathUtils.lerp(luaZ, -0.72, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.72, env);
      bounceY = Math.sin(prog * Math.PI) * 0.12;
      kneeL = THREE.MathUtils.lerp(kneeL, Math.sin(prog * Math.PI) * 0.18, env);
      kneeR = kneeL;
      fingerSpread = 0.68;
    } else if (activeAction === "shake") {
      // Startled recoil with raised shoulders & defensive hands
      headY += Math.sin(prog * Math.PI * 6) * 0.34 * env;
      luaZ = THREE.MathUtils.lerp(luaZ, -0.95, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.95, env);
      llaZ = THREE.MathUtils.lerp(llaZ, 0.45, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.45, env);
      lsZ = THREE.MathUtils.lerp(lsZ, -0.14, env);
      rsZ = THREE.MathUtils.lerp(rsZ, 0.14, env);
      bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, -0.08, env);
    } else if (activeAction === "nod" || activeAction === "thumbsup" || activeAction === "agree") {
      // Warm agreeing nod + clear chest-high thumbs-up gesture (works on VRM 1.0 & VRM 0.x!)
      headX += Math.sin(prog * Math.PI * 3.2) * 0.18 * env;
      headZ = THREE.MathUtils.lerp(headZ, 0.08, env);
      bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, 0.05, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, 0.08, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.72, env);
      ruaY = THREE.MathUtils.lerp(ruaY, 0.35, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.45, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 1.15, env);
      wristRoll = THREE.MathUtils.lerp(wristRoll, -1.15, env);
      fingerCurlR = 1.0;
      fingerSpread = 0.0;
      thumbUpR = env > 0.25;
    } else if (activeAction === "tilt") {
      // Curious lean + hand lifted thoughtfully
      headZ = THREE.MathUtils.lerp(headZ, 0.26, env);
      headX = THREE.MathUtils.lerp(headX, -0.06, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, 0.09, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.96, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -1.18, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.36, env);
    } else if (activeAction === "cast") {
      // Grand Frieren spellcast! Right arm swept forward-up, left hand poised on chest!
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.34, env);
      ruaY = THREE.MathUtils.lerp(ruaY, 1.15, env);
      rlaZ = THREE.MathUtils.lerp(rlaZ, -0.16, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.22, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -1.06, env);
      llaY = THREE.MathUtils.lerp(llaY, -0.58, env);
      rsZ = THREE.MathUtils.lerp(rsZ, 0.16, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, 0.22, env);
      hipsTwist = THREE.MathUtils.lerp(hipsTwist, -0.14, env);
      bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, 0.08, env);
      headY += 0.12 * env;
      headX -= 0.06 * env;
      fingerCurlR = 0.02;
      fingerSpread = 0.78;
    } else if (activeAction === "sleep") {
      headX = THREE.MathUtils.lerp(headX, 0.24 + Math.sin(elapsed * 1.4) * 0.04, env);
      headZ = THREE.MathUtils.lerp(headZ, -0.16, env);
      bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, 0.09, env);
      luaZ = THREE.MathUtils.lerp(luaZ, -1.18, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 1.18, env);
    } else if (activeAction === "bounce" || activeAction === "pulse") {
      const bb = Math.abs(Math.sin(prog * Math.PI * 3));
      bounceY = bb * 0.1 * env;
      luaZ = THREE.MathUtils.lerp(luaZ, -0.82, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 0.82, env);
      kneeL = THREE.MathUtils.lerp(kneeL, (1 - bb) * 0.22, env);
      kneeR = kneeL;
      fingerSpread = 0.52;
    } else if (activeAction === "kiss") {
      // Adorable flying kiss: hand rises to lips -> sweeps gracefully out toward you!
      if (prog < 0.48) {
        const up = smoothstep01(prog / 0.42);
        ruaZ = THREE.MathUtils.lerp(ruaZ, 0.68, up);
        ruaY = THREE.MathUtils.lerp(ruaY, 0.82, up);
        rlaZ = THREE.MathUtils.lerp(rlaZ, -1.62, up);
        rlaY = THREE.MathUtils.lerp(rlaY, 0.84, up);
        luaZ = THREE.MathUtils.lerp(luaZ, -1.12, up);
        llaY = THREE.MathUtils.lerp(llaY, -0.35, up);
        chestTwist = THREE.MathUtils.lerp(chestTwist, 0.1, up);
        bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, 0.08, up);
        headZ = THREE.MathUtils.lerp(headZ, 0.12, up);
        fingerCurlR = 0.12;
        fingerSpread = 0.2;
      } else {
        const out = smoothstep01((prog - 0.48) / 0.28);
        const fade = smoothstep01((1 - prog) / 0.24);
        const w = out * fade;
        ruaZ = THREE.MathUtils.lerp(ruaZ, 0.62, w);
        ruaY = THREE.MathUtils.lerp(ruaY, 1.18, w);
        rlaZ = THREE.MathUtils.lerp(rlaZ, -0.22, w);
        rlaY = THREE.MathUtils.lerp(rlaY, 0.26, w);
        rsZ = THREE.MathUtils.lerp(rsZ, 0.14, w);
        chestTwist = THREE.MathUtils.lerp(chestTwist, 0.16, w);
        bodyLeanX = THREE.MathUtils.lerp(bodyLeanX, 0.1, w);
        headZ = THREE.MathUtils.lerp(headZ, 0.14, w);
        wristWave = Math.sin((prog - 0.48) * Math.PI * 3) * 0.22 * w;
        fingerCurlR = 0.02;
        fingerSpread = 0.78;
      }
    } else if (activeAction === "wink" || activeAction === "smirk") {
      headZ = THREE.MathUtils.lerp(headZ, activeAction === "wink" ? 0.14 : -0.1, env);
      headY = THREE.MathUtils.lerp(headY, activeAction === "wink" ? 0.12 : -0.12, env);
      chestTwist = THREE.MathUtils.lerp(chestTwist, activeAction === "wink" ? 0.08 : -0.08, env);
      ruaZ = THREE.MathUtils.lerp(ruaZ, 1.08, env);
      rlaY = THREE.MathUtils.lerp(rlaY, 0.4, env);
      fingerSpread = 0.25;
    }
    if (actionTimer <= 0) activeAction = "idle";
  }

  // 4. Overlapping spring follow-through (shoulder -> upperArm -> lowerArm -> wrist!)
  const spHeadX = springTo("headX", headX, dt, 92 * prof.springMul, 14 * prof.dampMul);
  const spHeadY = springTo("headY", headY, dt, 84 * prof.springMul, 13 * prof.dampMul);
  const spHeadZ = springTo("headZ", headZ, dt, 80 * prof.springMul, 13 * prof.dampMul);
  const spLuaZ = springTo("luaZ", luaZ, dt, 96 * prof.springMul, 14 * prof.dampMul);
  const spRuaZ = springTo("ruaZ", ruaZ, dt, 96 * prof.springMul, 14 * prof.dampMul);
  // Forearms & wrists run slightly softer/lagged behind upper arms for real secondary motion
  const spLlaZ = springTo("llaZ", llaZ, dt, 76 * prof.springMul, 11.5 * prof.dampMul);
  const spRlaZ = springTo("rlaZ", rlaZ, dt, 76 * prof.springMul, 11.5 * prof.dampMul);
  const spLlaY = springTo("llaY", llaY, dt, 72 * prof.springMul, 11.2 * prof.dampMul);
  const spRlaY = springTo("rlaY", rlaY, dt, 72 * prof.springMul, 11.2 * prof.dampMul);
  const spWristWave = springTo("wristWave", wristWave, dt, 62 * prof.springMul, 9.8 * prof.dampMul);
  const spWristRoll = springTo("wristRoll", wristRoll, dt, 78 * prof.springMul, 11.5 * prof.dampMul);
  const spWristL = springTo("wristL", wristL, dt, 62 * prof.springMul, 9.8 * prof.dampMul);
  const spWristRollL = springTo("wristRollL", wristRollL, dt, 78 * prof.springMul, 11.5 * prof.dampMul);
  const spBounceY = springTo("bounceY", bounceY, dt, 155, 16);
  const spSwayX = springTo("swayX", swayX, dt, 68 * prof.springMul, 12);

  if (hum) {
    // VRM 0.x normalized bones face -Z (left=-X, right=+X), so X & Z rotation signs invert vs VRM 1.0!
    const vrmSign = currentVrm.meta?.metaVersion === "0" ? -1 : 1;
    const headNode = hum.getNormalizedBoneNode("head");
    const neckNode = hum.getNormalizedBoneNode("neck");
    const upperChest = hum.getNormalizedBoneNode("upperChest") || hum.getNormalizedBoneNode("chest");
    const spine = hum.getNormalizedBoneNode("spine");
    const hips = hum.getNormalizedBoneNode("hips");
    const ls = hum.getNormalizedBoneNode("leftShoulder");
    const rs = hum.getNormalizedBoneNode("rightShoulder");
    const lua = hum.getNormalizedBoneNode("leftUpperArm");
    const rua = hum.getNormalizedBoneNode("rightUpperArm");
    const lla = hum.getNormalizedBoneNode("leftLowerArm");
    const rla = hum.getNormalizedBoneNode("rightLowerArm");
    const lHand = hum.getNormalizedBoneNode("leftHand");
    const rHand = hum.getNormalizedBoneNode("rightHand");
    const leftEye = hum.getNormalizedBoneNode("leftEye");
    const rightEye = hum.getNormalizedBoneNode("rightEye");
    const lUpperLeg = hum.getNormalizedBoneNode("leftUpperLeg");
    const rUpperLeg = hum.getNormalizedBoneNode("rightUpperLeg");
    const lLowerLeg = hum.getNormalizedBoneNode("leftLowerLeg");
    const rLowerLeg = hum.getNormalizedBoneNode("rightLowerLeg");
    const lFoot = hum.getNormalizedBoneNode("leftFoot");
    const rFoot = hum.getNormalizedBoneNode("rightFoot");

    if (leftEye || rightEye) {
      const eyeYaw = THREE.MathUtils.clamp((smoothEyeX * 0.25 - spHeadY * 0.6), -0.15, 0.15);
      const eyePitch = THREE.MathUtils.clamp((-smoothEyeY * 0.13 - spHeadX * 0.45), -0.09, 0.09);
      if (leftEye) {
        leftEye.rotation.y = eyeYaw;
        leftEye.rotation.x = vrmSign * eyePitch;
      }
      if (rightEye) {
        rightEye.rotation.y = eyeYaw;
        rightEye.rotation.x = vrmSign * eyePitch;
      }
    }

    if (headNode) {
      headNode.rotation.y = damp(headNode.rotation.y, spHeadY * 0.68, 12, dt);
      headNode.rotation.x = damp(headNode.rotation.x, vrmSign * spHeadX * 0.72, 12, dt);
      headNode.rotation.z = damp(headNode.rotation.z, vrmSign * spHeadZ * 0.85, 12, dt);
    }
    if (neckNode) {
      neckNode.rotation.y = damp(neckNode.rotation.y, spHeadY * 0.32, 12, dt);
      neckNode.rotation.x = damp(neckNode.rotation.x, vrmSign * spHeadX * 0.28, 12, dt);
      neckNode.rotation.z = damp(neckNode.rotation.z, vrmSign * spHeadZ * 0.25, 12, dt);
    }
    const chestBone = hum.getNormalizedBoneNode("chest");
    if (chestBone && chestBone !== upperChest) {
      chestBone.rotation.x = damp(chestBone.rotation.x, 0, 6.5, dt);
      chestBone.rotation.y = damp(chestBone.rotation.y, 0, 6.5, dt);
      chestBone.rotation.z = damp(chestBone.rotation.z, 0, 6.5, dt);
    }
    if (upperChest) {
      upperChest.rotation.x = damp(upperChest.rotation.x, vrmSign * ((breath - 0.35) * 0.032 + bodyLeanX * 0.55), 6.5, dt);
      upperChest.rotation.y = damp(upperChest.rotation.y, chestTwist + spHeadY * 0.14, 5.5, dt);
      upperChest.rotation.z = damp(upperChest.rotation.z, 0, 6.5, dt);
    }
    if (spine) {
      spine.rotation.z = damp(spine.rotation.z, vrmSign * (-hipTilt * 0.75 + spSwayX * 0.5), 5.5, dt);
      spine.rotation.x = damp(spine.rotation.x, vrmSign * ((breath - 0.35) * 0.018 + bodyLeanX * 0.45), 5.5, dt);
      spine.rotation.y = damp(spine.rotation.y, chestTwist * 0.5, 5.5, dt);
    }
    if (hips) {
      hips.rotation.x = damp(hips.rotation.x, 0, 6.5, dt);
      hips.rotation.z = damp(hips.rotation.z, vrmSign * hipTilt, 5.2, dt);
      hips.rotation.y = damp(hips.rotation.y, hipsTwist, 5.2, dt);
      // Grounded foot height compensation + re-center X/Z after any VRMA/Mixamo clip
      hips.position.x = damp(hips.position.x, 0, 8, dt);
      hips.position.z = damp(hips.position.z, 0, 8, dt);
      if (vrmRestHipsY !== null) {
        const legDrop = 0.44 * (((1 - Math.cos(kneeL)) + (1 - Math.cos(kneeR))) * 0.5);
        hips.position.y = damp(hips.position.y, vrmRestHipsY - legDrop, 10, dt);
      }
    }
    if (ls) {
      ls.rotation.x = damp(ls.rotation.x, 0, 7, dt);
      ls.rotation.y = damp(ls.rotation.y, 0, 7, dt);
      ls.rotation.z = damp(ls.rotation.z, vrmSign * lsZ, 7, dt);
    }
    if (rs) {
      rs.rotation.x = damp(rs.rotation.x, 0, 7, dt);
      rs.rotation.y = damp(rs.rotation.y, 0, 7, dt);
      rs.rotation.z = damp(rs.rotation.z, vrmSign * rsZ, 7, dt);
    }

    if (lua) {
      lua.rotation.order = "YXZ";
      lua.rotation.z = damp(lua.rotation.z, vrmSign * spLuaZ, 12, dt);
      lua.rotation.y = damp(lua.rotation.y, luaY, 7, dt);
      lua.rotation.x = damp(lua.rotation.x, 0, 7, dt);
    }
    if (rua) {
      rua.rotation.order = "YXZ";
      rua.rotation.z = damp(rua.rotation.z, vrmSign * spRuaZ, 12, dt);
      rua.rotation.y = damp(rua.rotation.y, ruaY, 7, dt);
      rua.rotation.x = damp(rua.rotation.x, 0, 7, dt);
    }
    if (lla) {
      lla.rotation.order = "ZXY";
      lla.rotation.y = damp(lla.rotation.y, spLlaY, 12, dt);
      lla.rotation.z = damp(lla.rotation.z, vrmSign * spLlaZ, 12, dt);
      lla.rotation.x = damp(lla.rotation.x, 0, 7, dt);
    }
    if (rla) {
      rla.rotation.order = "ZXY";
      rla.rotation.z = damp(rla.rotation.z, vrmSign * spRlaZ, 12, dt);
      rla.rotation.y = damp(rla.rotation.y, spRlaY, 12, dt);
      rla.rotation.x = damp(rla.rotation.x, 0, 7, dt);
    }
    if (lHand) {
      lHand.rotation.x = damp(lHand.rotation.x, vrmSign * spWristRollL, 12, dt);
      lHand.rotation.y = damp(lHand.rotation.y, 0, 10, dt);
      lHand.rotation.z = damp(lHand.rotation.z, vrmSign * spWristL, 12, dt);
    }
    if (rHand) {
      rHand.rotation.x = damp(rHand.rotation.x, vrmSign * spWristRoll, 12, dt);
      rHand.rotation.y = damp(rHand.rotation.y, 0, 10, dt);
      rHand.rotation.z = damp(rHand.rotation.z, vrmSign * spWristWave, 12, dt);
    }

    // Dynamic leg/knee articulation (crouch on jump, bounce on dance, subtle weight balance) + reset Y/Z twists
    if (lUpperLeg) {
      lUpperLeg.rotation.x = damp(lUpperLeg.rotation.x, vrmSign * (-kneeL * 0.55), 8.5, dt);
      lUpperLeg.rotation.y = damp(lUpperLeg.rotation.y, 0, 8.5, dt);
      lUpperLeg.rotation.z = damp(lUpperLeg.rotation.z, 0, 8.5, dt);
    }
    if (rUpperLeg) {
      rUpperLeg.rotation.x = damp(rUpperLeg.rotation.x, vrmSign * (-kneeR * 0.55), 8.5, dt);
      rUpperLeg.rotation.y = damp(rUpperLeg.rotation.y, 0, 8.5, dt);
      rUpperLeg.rotation.z = damp(rUpperLeg.rotation.z, 0, 8.5, dt);
    }
    if (lLowerLeg) {
      lLowerLeg.rotation.x = damp(lLowerLeg.rotation.x, vrmSign * kneeL, 8.5, dt);
      lLowerLeg.rotation.y = damp(lLowerLeg.rotation.y, 0, 8.5, dt);
      lLowerLeg.rotation.z = damp(lLowerLeg.rotation.z, 0, 8.5, dt);
    }
    if (rLowerLeg) {
      rLowerLeg.rotation.x = damp(rLowerLeg.rotation.x, vrmSign * kneeR, 8.5, dt);
      rLowerLeg.rotation.y = damp(rLowerLeg.rotation.y, 0, 8.5, dt);
      rLowerLeg.rotation.z = damp(rLowerLeg.rotation.z, 0, 8.5, dt);
    }
    if (lFoot) {
      lFoot.rotation.x = damp(lFoot.rotation.x, vrmSign * (-kneeL * 0.45), 8.5, dt);
      lFoot.rotation.y = damp(lFoot.rotation.y, 0, 8.5, dt);
      lFoot.rotation.z = damp(lFoot.rotation.z, 0, 8.5, dt);
    }
    if (rFoot) {
      rFoot.rotation.x = damp(rFoot.rotation.x, vrmSign * (-kneeR * 0.45), 8.5, dt);
      rFoot.rotation.y = damp(rFoot.rotation.y, 0, 8.5, dt);
      rFoot.rotation.z = damp(rFoot.rotation.z, 0, 8.5, dt);
    }
    const lToes = hum.getNormalizedBoneNode("leftToes");
    const rToes = hum.getNormalizedBoneNode("rightToes");
    if (lToes) {
      lToes.rotation.x = damp(lToes.rotation.x, 0, 8.5, dt);
      lToes.rotation.y = damp(lToes.rotation.y, 0, 8.5, dt);
      lToes.rotation.z = damp(lToes.rotation.z, 0, 8.5, dt);
    }
    if (rToes) {
      rToes.rotation.x = damp(rToes.rotation.x, 0, 8.5, dt);
      rToes.rotation.y = damp(rToes.rotation.y, 0, 8.5, dt);
      rToes.rotation.z = damp(rToes.rotation.z, 0, 8.5, dt);
    }

    // Expressive finger poses
    applyFingerCurl(hum, "left", fingerCurlL, fingerSpread, dt, vrmSign);
    applyFingerCurl(hum, "right", fingerCurlR, fingerSpread, dt, vrmSign);
    applyThumbPose(hum, "left", false, dt, vrmSign);
    applyThumbPose(hum, "right", thumbUpR, dt, vrmSign);
  }

  currentVrm.scene.position.x = spSwayX;
  currentVrm.scene.position.y = (breath - 0.3) * 0.009 + spBounceY;
  currentVrm.scene.position.z = damp(currentVrm.scene.position.z, 0, 7.8, dt);
  currentVrm.scene.rotation.x = damp(currentVrm.scene.rotation.x, 0, 7.8, dt);
  currentVrm.scene.rotation.y = damp(
    currentVrm.scene.rotation.y,
    (currentVrm.meta?.metaVersion === "0" ? Math.PI : 0) + rootRotY,
    7.8,
    dt
  );
  currentVrm.scene.rotation.z = damp(currentVrm.scene.rotation.z, 0, 7.8, dt);
  resolveSelfCollisions(currentVrm);
  stepVrmStable(currentVrm, dt);
}

// --- Render Loop (30 FPS idle, 60 FPS active for Intel Iris Xe efficiency) ---
let lastTime = performance.now();
let elapsed = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - lastTime) / 1000;
  const pointerActive = now - lastPointerMoveAt < 1600;
  const isBusy =
    pointerActive ||
    isWakingUp ||
    isDizzyWake ||
    frierenRxTimer > 0 ||
    isAudioPlaying ||
    talkTimer > 0 ||
    actionTimer > 0 ||
    (builtinAvatar && builtinAvatar.isActive()) ||
    (jarvisCore && jarvisCore.isActive());
  // Slightly forgiving thresholds so 60Hz VSync frames arriving ~0.2ms early don't skip to 50ms stutter spikes
  const minInterval = isBusy || jarvisCore ? 0.013 : 0.029;
  if (rawDt < minInterval) return;

  const dt = Math.min(rawDt, 0.05);
  lastTime = now;
  elapsed += dt;

  if (builtinAvatar) {
    builtinAvatar.update(dt, elapsed, lookTarget);
  } else if (jarvisCore) {
    let activeFreq = null;
    if (isAudioPlaying && analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      activeFreq = freqData;
    }
    jarvisCore.update(dt, elapsed, lookTarget, getAudioMouthLevel(), activeFreq);
  } else if (currentVrm) {
    updateVrm(dt, elapsed);
  } else if (currentGlb) {
    currentGlb.rotation.y = Math.sin(elapsed * 0.6) * 0.12 + lookTarget.x * 0.2;
    currentGlb.position.y = Math.sin(elapsed * 1.8) * 0.02;
  }

  updateFrierenReactionBadge(dt);
  updateAmbientParticles(dt, elapsed);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

// --- Chat & Window Controls ---
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message || btnSend.disabled) return;
  if (message.startsWith("/")) {
    const parts = message.slice(1).trim().split(/\s+/);
    const cmdName = parts[0].toLowerCase();
    const argText = parts.slice(1).join(" ").trim();
    chatInput.value = "";
    hideSlashMenu();
    if (cmdName === "play") {
      if (!argText) {
        chatInput.value = "/play ";
        chatInput.focus();
        setBubble("Type a song, artist, or playlist after /play.", "thinking", false);
      } else {
        await sendMessageToCompanion(`play ${argText}`);
      }
      return;
    }
    const ran = await executeSlashCommand(cmdName);
    if (!ran) {
      setBubble(`Unknown command "/${cmdName}". Type / to see options.`, "thinking", false);
    }
    return;
  }
  chatInput.value = "";
  hideSlashMenu();
  await sendMessageToCompanion(message);
});

btnMic.addEventListener("click", () => toggleManualMic());
btnWake.addEventListener("click", () => toggleWakeMode());
window.frierenAPI.onToggleWake(() => toggleWakeMode());

btnSwap.addEventListener("click", async () => {
  // Cycle cleanly: Frieren -> Maomao -> J.A.R.V.I.S. -> Frieren
  const nextPersona =
    activePersona === "frieren"
      ? cachedMaomaoModel
        ? "maomao"
        : "jarvis"
      : activePersona === "maomao"
      ? "jarvis"
      : "frieren";
  const info = await window.frierenAPI.setPersona(nextPersona);
  updateVoiceButton(info?.voiceEnabled ?? true);
  frierenBedGroup.visible = false;
  restoreDefaultLighting();
  resetWakeCameraAndState();
  avatarRoot.rotation.set(0, 0, 0);
  avatarRoot.position.set(0, 0, 0);
  if (nextPersona === "jarvis") {
    useJarvisMode(true);
    if (isSleepMode) enterSleepMode(false);
  } else if (nextPersona === "maomao" && cachedMaomaoModel) {
    stopSpeaking();
    applyPersonaTheme("maomao");
    await loadExternalModel(cachedMaomaoModel.fileUrl, cachedMaomaoModel.name);
    if (isSleepMode) enterSleepMode(false);
    else if (voiceEnabled) speakSubtitled("Need an apothecary?", "薬屋に御用かしら？", "neutral");
  } else {
    stopSpeaking();
    applyPersonaTheme("frieren");
    if (cachedAutoModel) {
      await loadExternalModel(cachedAutoModel.fileUrl, cachedAutoModel.name);
      if (isSleepMode) enterSleepMode(false);
      else if (voiceEnabled) speakSubtitled("...Back again. Ready for another quiet spell?", "…戻ったよ。また静かな時間を過ごそうか。", "neutral");
    } else {
      useBuiltinAvatar();
      if (isSleepMode) enterSleepMode(false);
      else {
        setBubble("...Back again. Ready for another quiet spell?", "neutral");
        if (voiceEnabled) speakSubtitled("...Back again. Ready for another quiet spell?", "…戻ったよ。また静かな時間を過ごそうか。", "neutral");
      }
    }
  }
  if (wakeEnabled) conversationActive = true;
  updateMicUI();
  // Re-react immediately with the new companion's thoughts, mood & actions if music is playing
  lastTrackName = "";
  currentSongAnalysis = null;
  pausedTrackKey = "";
  firedThoughtIdx = -1;
  setTimeout(() => { pollSpotifyNowPlaying(); }, 450);
});

btnVoice.addEventListener("click", async () => {
  const next = await window.frierenAPI.toggleVoice();
  updateVoiceButton(next);
});

btnPin.addEventListener("click", async () => {
  const pinned = await window.frierenAPI.toggleAlwaysOnTop();
  btnPin.classList.toggle("active", pinned);
});

btnClear.addEventListener("click", async () => {
  stopSpeaking();
  await window.frierenAPI.clearChat();
  const clearLine =
    activePersona === "jarvis"
      ? "Memory banks cleared, sir. Starting a fresh session."
      : activePersona === "maomao"
      ? "...Where were we? Ah, a fresh page in the notes."
      : "...Where were we? Ah, a fresh page in the grimoire.";
  const clearJp =
    activePersona === "maomao"
      ? "…どこまで話したかしら。まあ、新しく書き直しましょう。"
      : "…どこまで話したかな。まあ、新しいページにしよう。";
  setBubble(clearLine, "neutral");
  triggerAction("nod", 1.6);
  playChime("nod");
  if (voiceEnabled) speakSubtitled(clearLine, clearJp, "neutral");
});

btnLoadModel.addEventListener("click", async () => {
  const picked = await window.frierenAPI.pickModel();
  if (picked) {
    applyPersonaTheme("frieren");
    await window.frierenAPI.setPersona("frieren");
    await loadExternalModel(picked.fileUrl, picked.name);
  }
});

btnClose.addEventListener("click", () => {
  wakeEnabled = false;
  manualListening = false;
  closeMicIfIdle();
  stopSpeaking();
  window.frierenAPI.close();
});

window.frierenAPI.onAlwaysOnTopChange((v) => btnPin.classList.toggle("active", v));
window.frierenAPI.onGhostChange((enabled) => {
  const on = Boolean(enabled);
  if (ghostPill) ghostPill.classList.toggle("hidden", !on);
  if (optGhost) optGhost.checked = on;
});
window.frierenAPI.onVoiceToggle((v) => updateVoiceButton(v));
window.frierenAPI.onPersonaChange(async (persona, opts) => {
  const announce = !opts?.silent;
  const info = await window.frierenAPI.setPersona(persona);
  if (info?.personaVoices) Object.assign(personaVoicesMap, info.personaVoices);
  if (info?.voiceName) {
    currentVoiceName = info.voiceName;
    personaVoicesMap[persona] = info.voiceName;
  }
  updateVoiceButton(info?.voiceEnabled ?? true);
  frierenBedGroup.visible = false;
  restoreDefaultLighting();
  resetWakeCameraAndState();
  avatarRoot.rotation.set(0, 0, 0);
  avatarRoot.position.set(0, 0, 0);
  if (persona === "jarvis") {
    useJarvisMode(announce);
    if (isSleepMode) enterSleepMode(false);
  } else if (persona === "maomao" && cachedMaomaoModel) {
    stopSpeaking();
    applyPersonaTheme("maomao");
    await loadExternalModel(cachedMaomaoModel.fileUrl, cachedMaomaoModel.name);
    if (isSleepMode) enterSleepMode(false);
  } else {
    stopSpeaking();
    applyPersonaTheme("frieren");
    if (cachedAutoModel) {
      await loadExternalModel(cachedAutoModel.fileUrl, cachedAutoModel.name);
      if (isSleepMode) enterSleepMode(false);
    } else {
      useBuiltinAvatar();
      if (announce) setBubble("...Back again. Ready for another quiet spell?", "neutral");
    }
  }
  if (wakeEnabled) conversationActive = true;
  updateMicUI();
  // Re-react immediately with the new companion's thoughts, mood & actions if music is playing
  lastTrackName = "";
  currentSongAnalysis = null;
  pausedTrackKey = "";
  firedThoughtIdx = -1;
  setTimeout(() => { pollSpotifyNowPlaying(); }, 450);
});
window.frierenAPI.onTimerDone((alertText) => {
  playChime("timer");
  enqueueCompanionDialogue({
    tag: "timer",
    text: alertText,
    jp: activePersona === "maomao" ? "時間よ。タイマーが鳴ってるわ。" : undefined,
    mood: "surprised",
    action: "bounce",
    actionDur: 2.8,
    badge: { sym: "!", dur: 3.2, color: jarvisCore ? "#ff6b3d" : "#d96b38" },
    speak: true,
  });
});
window.frierenAPI.onHotkeyTalk(() => {
  // Instant barge-in: cut off current TTS & wake from sleep mode immediately before opening mic
  if (isSleepMode) exitSleepMode(false);
  stopSpeaking();
  playChime("wake");
  toggleManualMic();
});
window.frierenAPI.onWindowShake(() => {
  if (isSleepMode) return;
  if (activePersona === "jarvis") {
    playChime("shake", true);
    const line = "Noticeable turbulence detected, sir. Do mind the gyroscopes.";
    setBubble(line, "surprised", false);
    triggerAction("shake", 2.2);
    if (jarvisCore) jarvisCore.showReaction(">_<", 2.6, "#ff6b3d");
    if (voiceEnabled) speakReply(line, undefined, "surprised");
  } else if (activePersona === "maomao") {
    playChime("pout", true);
    const line = "Hey! You'll spill my tinctures if you shake me like that.";
    const jp = "ちょっと！そんなに揺らしたら薬瓶がこぼれるじゃない！";
    setBubble(line, "angry", false);
    triggerAction("facepalm", 2.8);
    showFrierenReaction(">_<", 2.6, "#c95b6e");
    if (voiceEnabled) speakSubtitled(line, jp, "pout");
  } else {
    playChime("pout", true);
    const line = "...Hey! Don't shake me like a mimic chest.";
    const jp = "…ちょっと。ミミックみたいに揺らさないでよ。";
    setBubble(line, "pout", false);
    triggerAction("pout", 2.2);
    showFrierenReaction(">_<", 2.6, "#c95b6e");
    if (voiceEnabled) speakSubtitled(line, jp, "pout");
  }
});

// --- Direct Touch Interactions (Poke, Double-Click, Head-Pats, Quick Emotes) ---
let lastPatDir = 0;
let lastPatX = null;
let patCount = 0;
let lastPatTrigger = 0;
let lastClickAt = 0;

stage.addEventListener("pointermove", (e) => {
  if (isSleepMode) return;
  const rect = stage.getBoundingClientRect();
  const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
  if (relY < 0.44 && rect.height > 100) {
    if (lastPatX !== null) {
      const dx = e.clientX - lastPatX;
      if (Math.abs(dx) > 10) {
        const dir = dx > 0 ? 1 : -1;
        if (lastPatDir && dir !== lastPatDir) {
          patCount++;
          const now = performance.now();
          if (patCount >= 5 && now - lastPatTrigger > 4500) {
            patCount = 0;
            lastPatTrigger = now;
            playChime("love", true);
            if (activePersona === "jarvis") {
              const patLine = "Are you polishing my holographic matrix, sir?";
              setBubble(patLine, "happy", false);
              triggerAction("pulse", 2.2);
              if (jarvisCore) jarvisCore.showReaction("♥", 2.8, "#ff4f9a");
              if (voiceEnabled) speakReply(patLine, undefined, "happy");
            } else if (activePersona === "maomao") {
              const patLine = "Treating me like a stray cat? ...Fine, I'll allow it this once.";
              const patJp = "野良猫扱い？…まあ、今回だけ許してあげるわ。";
              setBubble(patLine, "shy", false);
              triggerAction("bashful", 3.2);
              showFrierenReaction("///", 2.8, "#d97a96");
              if (voiceEnabled) speakSubtitled(patLine, patJp, "shy");
            } else {
              const patLine = "Okay, that's actually kind of nice.";
              const patJp = "まあ、ちょっと気持ちいいかも。";
              setBubble(patLine, "love", false);
              triggerAction("bounce", 2.2);
              showFrierenReaction("♥", 2.8, "#d95c88");
              if (voiceEnabled) speakSubtitled(patLine, patJp, "love");
            }
          }
        }
        lastPatDir = dir;
      }
    }
    lastPatX = e.clientX;
  } else {
    patCount = 0;
    lastPatX = null;
  }
});

stage.addEventListener("click", (e) => {
  if (e.target.closest(".slash-menu")) return;
  if (isWakingUp || isDizzyWake) return;
  if (isSleepMode) {
    exitSleepMode(true);
    return;
  }
  const now = performance.now();
  if (now - lastClickAt < 340) return;
  lastClickAt = now;
  setTimeout(() => {
    if (performance.now() - lastClickAt < 300) return;
    if (activePersona === "jarvis") {
      const lines = [
        ["Yes, Lindo? Systems nominal.", "happy", "pulse", "^_^"],
        ["At your service, sir.", "smug", "atoms", "¬‿¬"],
        ["That does tickle the lattice a bit.", "shy", "shake", "///"],
      ];
      const [txt, mood, act, sym] = pickFreshItem(lines, (x) => x[0]);
      playChime(mood, true);
      setBubble(txt, mood, false);
      triggerAction(act, 1.8);
      if (jarvisCore) jarvisCore.showReaction(sym, 2.2);
      if (voiceEnabled) speakReply(txt, undefined, mood);
    } else if (activePersona === "maomao") {
      const lines = [
        ["Yes? Find a rare poison?", "何？珍しい毒でも見つけた？", "neutral", "tilt", "?"],
        ["Careful — I've got needles in my sleeve.", "気をつけなさい。袖に針が入ってるわよ。", "smug", "armscrossed", "¬‿¬"],
        ["Don't poke the apothecary. Unless you brought snacks.", "薬屋をつつかないで。お菓子があるなら別だけど。", "pout", "shrug", ">_<"],
      ];
      const [txt, jp, mood, act, sym] = pickFreshItem(lines, (x) => x[0]);
      playChime(act === "tilt" ? "thinking" : mood, true);
      setBubble(txt, mood, false);
      triggerAction(act, 2.4);
      showFrierenReaction(sym, 2.2, sym === ">_<" ? "#c95b6e" : "#2d7d72");
      if (voiceEnabled) speakSubtitled(txt, jp, mood);
    } else {
      const lines = [
        ["Yes? Need a spell?", "魔法が必要？", "neutral", "tilt", "?"],
        ["Hey, don't poke me.", "ちょっと、つつかないでよ。", "pout", "pout", ">_<"],
        ["I'm awake. Barely.", "起きてるよ。たぶん。", "sleepy", "wave", "zZz"],
      ];
      const [txt, jp, mood, act, sym] = pickFreshItem(lines, (x) => x[0]);
      playChime(act === "tilt" ? "thinking" : mood, true);
      setBubble(txt, mood, false);
      triggerAction(act, 1.9);
      showFrierenReaction(sym, 2.2, sym === ">_<" ? "#c95b6e" : sym === "zZz" ? "#607d9c" : "#2d7d72");
      if (voiceEnabled) speakSubtitled(txt, jp, mood);
    }
  }, 310);
});

stage.addEventListener("dblclick", (e) => {
  if (e.target.closest(".slash-menu")) return;
  lastClickAt = 0;
  playChime("pat");
  if (activePersona === "jarvis") {
    playChime("rainbow", true);
    const line = "Rainbow overdrive engaged, sir!";
    setBubble(line, "excited", false);
    triggerAction("rainbow", 3.6);
    if (jarvisCore) jarvisCore.showReaction("✦", 3.6, "#ff72b6");
    if (voiceEnabled) speakReply(line, undefined, "excited");
  } else if (activePersona === "maomao") {
    playChime("excited", true);
    const line = "Did you find a toxic mushroom? Show me.";
    const jp = "えっ、毒キノコでも見つけたの？見せて！";
    setBubble(line, "excited", false);
    triggerAction("cheer", 2.8);
    showFrierenReaction("✦", 2.8, "#2d7d72");
    if (voiceEnabled) speakSubtitled(line, jp, "excited");
  } else {
    playChime("jump", true);
    const line = "...Fine, you win. Look at this hop.";
    const jp = "…しょうがないな。ほら、ジャンプ。";
    setBubble(line, "excited", false);
    triggerAction("jump", 2.4);
    if (voiceEnabled) speakSubtitled(line, jp, "excited");
  }
});

// --- Slash Commands (/, autocomplete suggestions, keyboard & click!) ---
const SLASH_COMMANDS = [
  { cmd: "kiss", glyph: "♥", desc: "Flying kiss" },
  { cmd: "wink", glyph: "^_~", desc: "Playful wink" },
  { cmd: "smirk", glyph: "¬‿¬", desc: "Cheeky smirk" },
  { cmd: "smile", glyph: "^_^", desc: "Soft natural smile" },
  { cmd: "jump", glyph: "\\o/", desc: "Double hop" },
  { cmd: "pout", glyph: ">_<", desc: "Stubborn pout" },
  { cmd: "dance", glyph: "♪", desc: "Dance groove" },
  { cmd: "dj", glyph: "🎧", desc: "DJ booth scratching & groove" },
  { cmd: "hype", glyph: "🎤", desc: "Rap / hip-hop swagger bounce" },
  { cmd: "headbang", glyph: "⚡", desc: "Rock / metal headbang" },
  { cmd: "sway", glyph: "♪", desc: "Smooth R&B / chill sway" },
  { cmd: "rainbow", glyph: "✦", desc: "Rainbow overdrive / sparkles" },
  { cmd: "spin", glyph: "✧", desc: "360° twirl" },
  { cmd: "wave", glyph: "^_^", desc: "Friendly greeting wave" },
  { cmd: "wave2", glyph: "🙌", desc: "Wave with both hands" },
  { cmd: "bow", glyph: "🙇", desc: "Polite Japanese bow" },
  { cmd: "laugh", glyph: "😂", desc: "Laughing mocap" },
  { cmd: "shrug", glyph: "🤷", desc: "Playful shrug" },
  { cmd: "facepalm", glyph: "🤦", desc: "Facepalm reaction" },
  { cmd: "salute", glyph: "🫡", desc: "Crisp salute" },
  { cmd: "flip", glyph: "🌀", desc: "Backflip!" },
  { cmd: "sit", glyph: "🪑", desc: "Sit down & chill" },
  { cmd: "stand", glyph: "🧍", desc: "Stand back up" },
  { cmd: "disco", glyph: "🪩", desc: "Disco dance" },
  { cmd: "breakdance", glyph: "🔥", desc: "Breakdance!" },
  { cmd: "uprock", glyph: "🎤", desc: "Hip-hop uprock" },
  { cmd: "samba", glyph: "💃", desc: "Samba dance" },
  { cmd: "wavedance", glyph: "♪", desc: "Smooth wave dance" },
  { cmd: "catwalk", glyph: "✨", desc: "Catwalk strut" },
  { cmd: "bashful", glyph: "///", desc: "Shy bashful pose" },
  { cmd: "arms", glyph: "¬‿¬", desc: "Crossed arms stance" },
  { cmd: "stretch", glyph: "~", desc: "Neck stretch" },
  { cmd: "cheer", glyph: "\\o/", desc: "Standing cheer!" },
  { cmd: "fistpump", glyph: "✊", desc: "Hype fist pump" },
  { cmd: "point", glyph: "👉", desc: "Pointing gesture" },
  { cmd: "drink", glyph: "☕", desc: "Take a sip" },
  { cmd: "bored", glyph: "-_-", desc: "Bored idle stance" },
  { cmd: "guitar", glyph: "🎸", desc: "Air guitar rock!" },
  { cmd: "salsa", glyph: "💃", desc: "Salsa dance" },
  { cmd: "jazz", glyph: "🎷", desc: "Smooth jazz dance" },
  { cmd: "typing", glyph: "⌨", desc: "Typing away" },
  { cmd: "victory", glyph: "✌", desc: "Victory pose!" },
  { cmd: "getup", glyph: "☀", desc: "Getting up out of bed" },
  { cmd: "yawn", glyph: "zZz", desc: "Sleepy yawn" },
  { cmd: "drowsy", glyph: "zZz", desc: "Drowsy / still wants to sleep" },
  { cmd: "nap", glyph: "zZz", desc: "Sleepy idle nap" },
  { cmd: "peace", glyph: "✌", desc: "Peace sign mocap" },
  { cmd: "pose", glyph: "✦", desc: "Model pose mocap" },
  { cmd: "shoot", glyph: "★", desc: "Playful finger-gun shoot" },
  { cmd: "show", glyph: "✧", desc: "Full-body showcase mocap" },
  { cmd: "clap", glyph: "👏", desc: "Clapping applause" },
  { cmd: "bye", glyph: "👋", desc: "Goodbye wave" },
  { cmd: "cast", glyph: "✦", desc: "Spellcast / scan" },
  { cmd: "shy", glyph: "///", desc: "Shy / blushing" },
  { cmd: "surprised", glyph: "!", desc: "Startled reaction" },
  { cmd: "sad", glyph: "T_T", desc: "Deadpan / sorrow" },
  { cmd: "sleep", glyph: "zZz", desc: "Bed sleep (Frieren) / Interstellar (Jarvis)" },
  { cmd: "wake", glyph: "☀", desc: "Wake up from sleep mode" },
  { cmd: "play", glyph: "♪", desc: "Play a song, artist, or playlist" },
  { cmd: "briefing", glyph: "☀", desc: "Time, date, location & weather" },
  { cmd: "swap", glyph: "⇄", desc: "Switch Frieren / J.A.R.V.I.S." },
  { cmd: "settings", glyph: "⚙", desc: "Open Settings & Memory drawer" },
  { cmd: "enroll", glyph: "🎙", desc: "Enroll your voice (Only My Voice lock)" },
  { cmd: "clearvoice", glyph: "✕", desc: "Clear saved voiceprint" },
  { cmd: "clear", glyph: "↺", desc: "Clear conversation" },
];

let slashFiltered = [];
let slashActiveIdx = 0;

function hideSlashMenu() {
  if (!slashMenu) return;
  slashMenu.classList.add("hidden");
  slashFiltered = [];
  slashActiveIdx = 0;
}

function renderSlashMenu(query = "") {
  if (!slashMenu) return;
  const q = String(query || "").toLowerCase().trim();
  slashFiltered = SLASH_COMMANDS.filter(
    (c) => !q || c.cmd.includes(q) || c.desc.toLowerCase().includes(q)
  );
  if (!slashFiltered.length) {
    hideSlashMenu();
    return;
  }
  slashActiveIdx = Math.min(slashActiveIdx, slashFiltered.length - 1);
  slashMenu.textContent = "";
  slashFiltered.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `slash-item${idx === slashActiveIdx ? " active" : ""}`;
    btn.setAttribute("role", "option");

    const glyph = document.createElement("span");
    glyph.className = "slash-glyph";
    glyph.textContent = item.glyph;

    const name = document.createElement("span");
    name.className = "slash-name";
    name.textContent = `/${item.cmd}`;

    const desc = document.createElement("span");
    desc.className = "slash-desc";
    desc.textContent = item.desc;

    btn.appendChild(glyph);
    btn.appendChild(name);
    btn.appendChild(desc);
    btn.addEventListener("mousedown", async (ev) => {
      ev.preventDefault();
      chatInput.value = "";
      hideSlashMenu();
      await executeSlashCommand(item.cmd);
    });
    slashMenu.appendChild(btn);
  });
  slashMenu.classList.remove("hidden");
}

function updateSlashHighlight() {
  if (!slashMenu) return;
  const items = slashMenu.querySelectorAll(".slash-item");
  items.forEach((el, idx) => {
    el.classList.toggle("active", idx === slashActiveIdx);
    if (idx === slashActiveIdx) el.scrollIntoView({ block: "nearest" });
  });
}

async function executeSlashCommand(cmdName) {
  const c = String(cmdName || "").toLowerCase().trim();
  const isJarvis = activePersona === "jarvis";
  if (c === "kiss") {
    playChime("kiss", true);
    const line = isJarvis ? "Consider that a flying kiss, sir." : "Don't get used to it.";
    setBubble(line, "love", false);
    triggerAction("kiss", 2.4);
    if (jarvisCore) jarvisCore.showReaction("♥", 2.8, "#ff4f9a");
    else showFrierenReaction("♥", 2.8, "#d95c88");
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "投げキッスよ。調子に乗らないでね。" : "あんまり慣れないでね。", "love");
    return true;
  }
  if (c === "wink") {
    playChime("wink", true);
    const line = isJarvis ? "Right on cue, sir." : "...Like that?";
    setBubble(line, "proud", false);
    triggerAction("wink", 2.2);
    if (jarvisCore) jarvisCore.showReaction("^_~", 2.4, "#ffcf5c");
    else showFrierenReaction("^_~", 2.4, "#2d7d72");
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…こういうのかしら。" : "…こんな感じ？", "happy");
    return true;
  }
  if (c === "smirk") {
    playChime("smirk", true);
    const line = isJarvis ? "Naturally, sir. Flawless execution." : "Easy.";
    setBubble(line, "smug", false);
    triggerAction("smirk", 2.4);
    if (jarvisCore) jarvisCore.showReaction("¬‿¬", 2.4, "#ffb84d");
    else showFrierenReaction("¬‿¬", 2.4, "#2d7d72");
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "造作もないわ。" : "簡単だったね。", "smug");
    return true;
  }
  if (c === "smile") {
    happyVariant = "natural";
    happyVariantIdx = 1; // Next auto-happy rotates to smirk
    playChime("happy", true);
    const line = isJarvis ? "Always glad to see you, Lindo." : "...Nice seeing you here.";
    setBubble(line, "neutral", false);
    activeMood = "happy";
    moodTag.textContent = "happy";
    triggerAction("nod", 1.8);
    if (jarvisCore) jarvisCore.showReaction("^_^", 2.5, "#ffcf5c");
    else showFrierenReaction("^_^", 2.5, "#2d7d72");
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…まあ、会えて悪くないわ。" : "…ここにいてくれて嬉しいよ。", "happy");
    return true;
  }
  if (c === "jump") {
    playChime("jump", true);
    const line = isJarvis ? "Hopping, sir." : "...Boing.";
    setBubble(line, "excited", false);
    triggerAction("jump", 2.0);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…ほら、跳んだわよ。" : "…ぴょん。", "excited");
    return true;
  }
  if (c === "pout") {
    playChime("pout", true);
    const line = isJarvis ? "I am not sulking, sir." : "I'm not sulking.";
    setBubble(line, "pout", false);
    triggerAction("pout", 2.6);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "別に怒ってないわ。" : "別に怒ってないよ。", "pout");
    return true;
  }
  if (c === "dance") {
    playChime("dance", true);
    const line = isJarvis ? "Engaging celebratory groove." : "...Okay, just a little sway.";
    setBubble(line, "happy", false);
    triggerAction("dance", 3.4);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…まあ、少しだけならね。" : "…少しだけなら、ね。", "happy");
    return true;
  }
  if (c === "dj") {
    playChime("excited", true);
    const line = isJarvis ? "DJ mode online — dropping the deck, sir." : "...DJ time. Hands on the deck.";
    setBubble(line, "vibing", false);
    triggerAction("dj_time", 4.6);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…ふうん、悪くないリズムね。" : "…DJタイム。いい感じだね。", "excited");
    return true;
  }
  if (c === "hype" || c === "hiphop") {
    playChime("proud", true);
    const line = isJarvis ? "Bars detected. Engaging hip-hop protocol, sir." : "...Yeah, this beat hits.";
    setBubble(line, "hype", false);
    triggerAction("hype", 4.2);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…この音、案外悪くないわ。" : "…うん、このビートいいね。", "hype");
    return true;
  }
  if (c === "headbang") {
    playChime("excited", true);
    const line = isJarvis ? "Cranking audio gains — headbang engaged, sir." : "...Alright, crank it up.";
    setBubble(line, "excited", false);
    triggerAction("headbang", 3.8);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…首が痛くなりそうだけど、まあいいわ。" : "…よし、もっと上げて。", "excited");
    return true;
  }
  if (c === "sway") {
    playChime("happy", true);
    const line = isJarvis ? "Switching to smooth groove, sir." : "...Nice and mellow.";
    setBubble(line, "chill", false);
    triggerAction("sway", 4.4);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…落ち着く曲ね。" : "…心地いいリズムだね。", "chill");
    return true;
  }
  if (c === "rainbow") {
    playChime("rainbow", true);
    const line = isJarvis ? "Full spectrum engaged, sir." : "Shiny.";
    setBubble(line, "excited", false);
    triggerAction("rainbow", 3.5);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "毒々しくて綺麗ね。" : "きらきらしてるね。", "excited");
    return true;
  }
  if (c === "spin") {
    playChime("spin", true);
    const line = isJarvis ? "Spinning up, sir." : "Whee... okay, dizzy.";
    setBubble(line, "happy", false);
    triggerAction("spin", 2.2);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…目が回るじゃない。" : "…ちょっと目が回るかも。", "happy");
    return true;
  }
  if (c === "wave") {
    playChime("happy", true);
    const line = isJarvis ? "Hello there, sir." : "Hey.";
    setBubble(line, "happy", false);
    triggerAction("wave", 2.2);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "ああ、どうも。" : "やっほー。", "happy");
    return true;
  }
  if (c === "peace") {
    playChime("happy", true);
    const line = isJarvis ? "Peace sign deployed, sir." : "...Peace.";
    setBubble(line, "happy", false);
    triggerAction("peace", 4.0);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…はい、ピース。" : "…ピース。", "happy");
    return true;
  }
  if (c === "pose") {
    playChime("proud", true);
    const line = isJarvis ? "Striking a pose, sir." : "...Like this?";
    setBubble(line, "proud", false);
    triggerAction("pose", 4.0);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…これで満足かしら？" : "…こんな感じ？", "proud");
    return true;
  }
  if (c === "shoot") {
    playChime("wink", true);
    const line = isJarvis ? "Bang, sir." : "...Bang.";
    setBubble(line, "smug", false);
    triggerAction("shoot", 4.0);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…ばんっ。毒針じゃないから安心しなさい。" : "…ばんっ。", "smug");
    return true;
  }
  if (c === "show") {
    playChime("spin", true);
    const line = isJarvis ? "Displaying full projection." : "...Want a better look?";
    setBubble(line, "happy", false);
    triggerAction("show", 4.5);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…よく見たいのかしら？" : "…よく見たい？", "happy");
    return true;
  }
  if (c === "clap") {
    playChime("excited", true);
    const line = isJarvis ? "Well done, sir." : "...Not bad at all.";
    setBubble(line, "excited", false);
    triggerAction("clap", 3.2);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…なるほど、悪くないわね。" : "…うん、なかなかいいね。", "excited");
    return true;
  }
  if (c === "bye") {
    playChime("happy", true);
    const line = isJarvis ? "Farewell for now, sir." : "...See you later.";
    setBubble(line, "happy", false);
    triggerAction("bye", 3.2);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "じゃあね、また後で。" : "またね。", "happy");
    return true;
  }
  const extraSlash = {
    wave2: ["...Hey, over here!", "こっちだよ、おーい！", "happy", 4.5],
    bow: ["...Thank you very much.", "ありがとうございます。", "proud", 4.5],
    laugh: ["Haha, alright, that was funny.", "ふふ、それは面白いわね。", "happy", 4.8],
    shrug: ["...Who knows?", "さあね、どうかな。", "smug", 4.2],
    facepalm: ["...Really?", "まったく、しょうがないわね。", "pout", 4.2],
    salute: ["Understood. Leaving it to you.", "了解したよ。", "proud", 4.0],
    flip: ["...Watch this.", "見てて。", "excited", 2.4],
    sit: ["...Taking a seat for a bit.", "少し座って休むね。", "chill", 5.0],
    stand: ["...Back on my feet.", "よし、立とうか。", "neutral", 1.2],
    disco: ["...Disco time.", "ディスコの時間だね。", "excited", 6.5],
    breakdance: ["...Alright, stand back.", "ちょっと下がってて。", "hype", 4.5],
    uprock: ["...Feel that groove.", "このリズム、いいね。", "hype", 4.8],
    samba: ["...Didn't expect samba today.", "まさかサンバとはね。", "excited", 6.5],
    wavedance: ["...Smooth flow.", "いい流れだね。", "vibing", 6.5],
    catwalk: ["...Just passing through.", "ちょっと歩いてみただけ。", "proud", 6.0],
    bashful: ["...Stop staring like that.", "そんなにジロジロ見ないでよ。", "shy", 6.0],
    arms: ["...Hm. Is that so?", "ふうん、そうなんだ。", "smug", 4.5],
    stretch: ["...Ah, stiff shoulders.", "ふぅ…肩が凝ったね。", "chill", 4.5],
    cheer: ["Nice! Well done!", "やったね、すごいよ！", "excited", 4.5],
    fistpump: ["...Let's go!", "よし、いい感じ！", "hype", 4.0],
    point: ["...Right there.", "そこ、見て。", "thinking", 3.5],
    drink: ["...A quick sip.", "ちょっと一口ね。", "chill", 4.5],
    bored: ["...Nothing happening today.", "今日は静かだね。", "sleepy", 5.0],
    guitar: ["...Rock on, I guess.", "たまにはこういうのもね。", "excited", 6.0],
    salsa: ["...Salsa? Fine, watch.", "サルサ？まあ、見てて。", "excited", 6.0],
    jazz: ["...Smooth jazz vibe.", "いい雰囲気だね。", "vibing", 6.0],
    typing: ["...Getting work done.", "ちょっと作業中。", "neutral", 5.5],
    victory: ["...Easy win.", "楽勝だったね。", "proud", 4.0],
    getup: ["Okay, getting up.", "起きるよ。", "sleepy", 4.5],
    waking: ["Five more minutes.", "あと5分だけ。", "sleepy", 4.5],
    yawn: ["So sleepy.", "眠いなあ。", "sleepy", 4.5],
    drowsy: ["I still want to sleep.", "まだ眠たいんだけど。", "sleepy", 6.0],
    nap: ["Just resting my eyes.", "ちょっと目を閉じてるだけ。", "sleepy", 5.0],
  };
  if (extraSlash[c]) {
    const [enLine, jpLine, m, dur] = extraSlash[c];
    if (c === "drowsy" || c === "yawn") drowsyAfterWakeTimer = 8.0;
    playChime(m === "hype" || m === "excited" ? "excited" : "happy", true);
    setBubble(enLine, m, false);
    triggerAction(c, dur);
    if (voiceEnabled) speakSubtitled(enLine, jpLine, m);
    return true;
  }
  if (c === "cast") {
    playChime(isJarvis ? "scan" : "cast", true);
    const line = isJarvis ? "Running full holographic scan." : "...Zoltraak? Just kidding.";
    setBubble(line, isJarvis ? "thinking" : "proud", false);
    triggerAction(isJarvis ? "scan" : "cast", 2.6);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…調合開始ね。冗談よ。" : "…ゾルトラーク？なんてね。", isJarvis ? "thinking" : "proud");
    return true;
  }
  if (c === "shy") {
    playChime("shy", true);
    const line = isJarvis ? "Oh, you're making my circuits blush, sir." : "...Stop looking at me like that.";
    setBubble(line, "shy", false);
    triggerAction("tilt", 2.2);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…何よ、ジロジロ見ないで。" : "…そんなにじっと見ないでよ。", "shy");
    return true;
  }
  if (c === "surprised") {
    playChime("surprised", true);
    const line = isJarvis ? "Whoa — didn't expect that!" : "...Wait, seriously?";
    setBubble(line, "surprised", false);
    triggerAction("bounce", 2.0);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…えっ、本当に？" : "…え、本当に？", "surprised");
    return true;
  }
  if (c === "sad") {
    playChime("sad", true);
    const line = isJarvis ? "Diagnostics indicate mild gloom, sir." : "...Well, that's disappointing.";
    setBubble(line, "sad", false);
    triggerAction("sleep", 2.4);
    if (voiceEnabled) speakSubtitled(line, activePersona === "maomao" ? "…やれやれ、がっかりだわ。" : "…ちょっと残念だな。", "sad");
    return true;
  }
  if (c === "sleep" || c === "nap") {
    enterSleepMode(true);
    return true;
  }
  if (c === "wake") {
    exitSleepMode(true);
    return true;
  }
  if (c === "play") {
    chatInput.value = "/play ";
    chatInput.focus();
    setBubble("Type a song, artist, or playlist name after /play.", "thinking", false);
    return true;
  }
  if (c === "briefing") {
    await sendMessageToCompanion("Give me my daily briefing");
    return true;
  }
  if (c === "swap") {
    btnSwap.click();
    return true;
  }
  if (c === "settings") {
    if (btnSettings) btnSettings.click();
    return true;
  }
  if (c === "enroll") {
    await startVoiceEnrollment();
    return true;
  }
  if (c === "clearvoice") {
    await window.frierenAPI.clearVoiceprint();
    enrolledVoiceprint = null;
    updateVoiceLockUI();
    setBubble("Cleared saved voiceprint. Listening to any voice again.", "neutral");
    return true;
  }
  if (c === "clear") {
    btnClear.click();
    return true;
  }
  return false;
}

if (btnSlash) {
  btnSlash.addEventListener("click", () => {
    if (slashMenu && !slashMenu.classList.contains("hidden")) {
      hideSlashMenu();
    } else {
      chatInput.value = "/";
      chatInput.focus();
      slashActiveIdx = 0;
      renderSlashMenu("");
    }
  });
}

chatInput.addEventListener("input", () => {
  const val = chatInput.value;
  if (val.startsWith("/")) {
    const q = val.slice(1).split(/\s+/)[0];
    slashActiveIdx = 0;
    renderSlashMenu(q);
  } else {
    hideSlashMenu();
  }
});

chatInput.addEventListener("keydown", async (e) => {
  if (!slashMenu || slashMenu.classList.contains("hidden")) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    slashActiveIdx = (slashActiveIdx + 1) % slashFiltered.length;
    updateSlashHighlight();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    slashActiveIdx = (slashActiveIdx - 1 + slashFiltered.length) % slashFiltered.length;
    updateSlashHighlight();
  } else if (e.key === "Tab") {
    e.preventDefault();
    const pick = slashFiltered[slashActiveIdx];
    if (pick) {
      chatInput.value = `/${pick.cmd}`;
      renderSlashMenu(pick.cmd);
    }
  } else if (e.key === "Enter") {
    const pick = slashFiltered[slashActiveIdx];
    if (pick) {
      e.preventDefault();
      chatInput.value = "";
      hideSlashMenu();
      await executeSlashCommand(pick.cmd);
    }
  } else if (e.key === "Escape") {
    e.preventDefault();
    hideSlashMenu();
  }
});

chatInput.addEventListener("blur", () => {
  setTimeout(() => hideSlashMenu(), 120);
});

// --- Spotify Now Playing Pill + Genre-Aware DJ Mood Engine + NIKI Fan Reaction ---
let lastTrackName = "";
let isSpotifyPlaying = false;
let currentSongVibe = null;
let currentSongBpm = null;

const SONG_VIBES = {
  rap_hiphop: {
    label: "Hip-Hop / Rap",
    icon: "🎤",
    mood: "hype",
    badgeColor: "#d97706",
    jarvisColor: "#ff9f1c",
    actions: ["hiphop", "hiphop2", "locking", "uprock", "breakdance", "fistpump", "dj_time", "shoot"],
    lines: {
      jarvis: (t) => `Heavy bars detected — ${t}. Switching to DJ hype mode, sir.`,
      maomao: (t) => `Rap — ${t}. Bold rhythm. Alright, I'm vibing.`,
      frieren: (t) => `...${t}. Good beat. Nodding along.`,
    },
  },
  party_dj: {
    label: "DJ / Club",
    icon: "🎧",
    mood: "vibing",
    badgeColor: "#c97b18",
    jarvisColor: "#ff72b6",
    actions: ["disco", "wavedance", "salsa", "locking", "excited2", "dj_time", "breakdance", "samba"],
    lines: {
      jarvis: (t) => `DJ time, sir — ${t}. Engaging full light show.`,
      maomao: (t) => `${t}? Quite lively. Let's spin the decks.`,
      frieren: (t) => `...DJ time. ${t} has energy.`,
    },
  },
  rock_metal: {
    label: "Rock / Metal",
    icon: "⚡",
    mood: "excited",
    badgeColor: "#d96b38",
    jarvisColor: "#ff6b3d",
    actions: ["guitar", "headbang", "jump", "backflip", "spin", "fistpump"],
    lines: {
      jarvis: (t) => `High-voltage track — ${t}. Brace for turbulence, sir.`,
      maomao: (t) => `Loud — ${t}. Gets the blood moving though.`,
      frieren: (t) => `...${t}. A bit loud, but fun.`,
    },
  },
  rnb_soul: {
    label: "R&B / Indie",
    icon: "♥",
    mood: "love",
    badgeColor: "#d95c88",
    jarvisColor: "#ff72b6",
    actions: ["jazz", "wavedance", "sway", "bashful", "pose", "relax"],
    lines: {
      jarvis: (t) => `Smooth selection, sir — ${t}. Dimming the vibe.`,
      maomao: (t) => `${t} — smooth. Not bad for human music.`,
      frieren: (t) => `...${t}. Feels warm and gentle.`,
    },
  },
  chill_lofi: {
    label: "Chill / Lo-Fi",
    icon: "☕",
    mood: "chill",
    badgeColor: "#2d7d72",
    jarvisColor: "#56cfe1",
    actions: ["sittingidle", "drink", "typing", "bored", "weightshift", "relax", "sway"],
    lines: {
      jarvis: (t) => `Optimal focus atmosphere — ${t}. Keeping things calm, sir.`,
      maomao: (t) => `${t} — good music for sorting herbs.`,
      frieren: (t) => `...Nice and quiet. ${t} is good for reading.`,
    },
  },
  sad_ballad: {
    label: "Ballad / Mood",
    icon: "💧",
    mood: "sad",
    badgeColor: "#587594",
    jarvisColor: "#7aa7d9",
    actions: ["sway", "sad", "relax"],
    lines: {
      jarvis: (t) => `Bittersweet choice, sir — ${t}. Here if you need company.`,
      maomao: (t) => `Heavy lyrics in ${t}. Take it easy, Lindo.`,
      frieren: (t) => `...${t}. Some memories linger like old songs.`,
    },
  },
  pop_dance: {
    label: "Pop / Upbeat",
    icon: "♪",
    mood: "happy",
    badgeColor: "#2d7d72",
    jarvisColor: "#6ee7b7",
    actions: ["dance", "disco", "salsa", "happy", "cheer", "victory", "catwalk"],
    lines: {
      jarvis: (t) => `Catchy frequency — ${t}. Engaging upbeat groove.`,
      maomao: (t) => `${t} — annoyingly catchy. Fine, I'll move a little.`,
      frieren: (t) => `...${t}. Pretty lively.`,
    },
  },
};

let currentSongAnalysis = null; // AI-analyzed { theme, mood, actions, reaction, jp, thoughts, icon, color }
let lastMusicAction = "";
let wasSpotifyPlaying = false;
let pausedTrackKey = "";
let currentSongProgressMs = 0;
let currentSongDurationMs = 0;
let lastSongPollAtMs = 0;
let firedThoughtIdx = -1;
let lastSongThoughtAt = 0;
let lastSongMoveAt = 0;
let lastSongTrackLabel = "";

const FALLBACK_MID_THOUGHTS = {
  rap_hiphop: {
    maomao: [
      ["That cadence is sharp. Like cutting herbs cleanly.", "テンポが鋭いわね。薬草を刻むみたい。"],
      ["Heavy bass. My tea cup's practically vibrating.", "低音が重いわね。茶碗が震えてる。"],
      ["Not bad at all. Keep it rolling.", "悪くないわ。続けてちょうだい。"],
    ],
    frieren: [
      ["...Strong rhythm. Easy to nod along to.", "…強いリズムだね。乗っちゃう。"],
      ["...They really mean every line here.", "…言葉に勢いがあるね。"],
      ["...That beat lingers nicely.", "…このビート、心地いいな。"],
    ],
    jarvis: [
      ["Crisp production on this verse, sir.", ""],
      ["Sub-bass levels remain admirably bold, sir.", ""],
      ["Shall I note this track as a staple?", ""],
    ],
  },
  party_dj: {
    maomao: [
      ["This drop could wake half the Rear Palace.", "このドロップ、後宮の半分が起きるわね。"],
      ["Fast tempo. Good energy for staying alert.", "速いテンポね。目が覚めるわ。"],
      ["Alright, this part really hits.", "…うん、この部分いいわね。"],
    ],
    frieren: [
      ["...Lots of lights in this sound.", "…にぎやかで明るい曲だね。"],
      ["...Even an elf can sway to this beat.", "…私でも体が動いちゃうね。"],
      ["...Feels like a festival evening.", "…お祭りの夜みたいだね。"],
    ],
    jarvis: [
      ["Tempo is climbing — engaging disco telemetry, sir.", ""],
      ["This chorus delivers quite the kick.", ""],
      ["Peak energy detected. Enjoying the set, sir.", ""],
    ],
  },
  rock_metal: {
    maomao: [
      ["Guitars like firecrackers. Kinda refreshing.", "爆竹みたいなギターね。悪くない。"],
      ["High adrenaline. Better than bitter tonics.", "血が騒ぐわね。苦い薬より効く。"],
      ["That riff sticks in your head.", "このリフ、耳に残るわね。"],
    ],
    frieren: [
      ["...Those guitars carry a lot of heart.", "…ギターに熱があるね。"],
      ["...Reminds me of loud tavern nights.", "…賑やかな酒場の夜を思い出すよ。"],
      ["...Good energy for finishing something tough.", "…気合が入る音だね。"],
    ],
    jarvis: [
      ["Guitar distortion reading delightfully high, sir.", ""],
      ["Solid chorus — morale sensors ticking upward.", ""],
      ["Quite the finale building here.", ""],
    ],
  },
  rnb_soul: {
    maomao: [
      ["Warm vocals... almost makes me soften up.", "温かい声ね…ちょっと緩んじゃう。"],
      ["Smooth chords. Nicely brewed melody.", "滑らかな和音ね。よく煎じられてる。"],
      ["This chorus really settles into your chest.", "このサビ、胸に染みるわね。"],
    ],
    frieren: [
      ["...Soft and honest. I like this part.", "…優しくて素直な響きだね。"],
      ["...Good song for staring out the window.", "…窓の外を眺めるのにぴったり。"],
      ["...The melody fades so gently.", "…静かに溶けていくね。"],
    ],
    jarvis: [
      ["Velvety arrangement on this section, sir.", ""],
      ["Subtle harmony — refined choice as always.", ""],
      ["Leaving a rather warm afterglow, wouldn't you say?", ""],
    ],
  },
  chill_lofi: {
    maomao: [
      ["Steady and calm. Ideal for grinding powders.", "落ち着く音ね。調合が捗るわ。"],
      ["Soft rhythm — keeps the mind sharp.", "穏やかなリズム。頭が冴えるわ。"],
      ["Quiet tracks like this never get old.", "こういう静かな曲は飽きないわね。"],
    ],
    frieren: [
      ["...Peaceful. Time moves gently here.", "…穏やかだね。時間がゆっくり進む。"],
      ["...Good background for a quiet chapter.", "…本を読むのにちょうどいいよ。"],
      ["...Almost sleepy in the best way.", "…心地よくて少し眠くなるね。"],
    ],
    jarvis: [
      ["Focus cadence holding steady, sir.", ""],
      ["Minimal distractions, calm ambient tone.", ""],
      ["An easy groove to wind down with.", ""],
    ],
  },
  sad_ballad: {
    maomao: [
      ["Quiet ache in the melody... listen closely.", "切ない旋律ね…つい聴き入っちゃう。"],
      ["Some feelings are harder to cure than poison.", "毒より厄介な感情ってあるわよね。"],
      ["Let it play out. No rush, Lindo.", "急がなくていいわ。最後まで聴きましょう。"],
    ],
    frieren: [
      ["...Old feelings echo in songs like this.", "…こういう曲、昔の記憶が蘇るね。"],
      ["...It hurts a little, but it's lovely.", "…少し切ないけど、きれいな歌だね。"],
      ["...I'm right here with you.", "…ちゃんとここにいるよ。"],
    ],
    jarvis: [
      ["A poignant turn in the lyrics, sir.", ""],
      ["Heavy atmosphere — take your time with it.", ""],
      ["Quietly lingering outro. Always here, sir.", ""],
    ],
  },
  pop_dance: {
    maomao: [
      ["Catchy hook... fine, I'm tapping my foot.", "耳に残るサビね…足が動いちゃう。"],
      ["Light and bright. Changes the mood fast.", "軽やかで明るいわね。気分転換になる。"],
      ["That chorus is annoyingly well-crafted.", "悔しいけど、よくできたサビね。"],
    ],
    frieren: [
      ["...Cheerful rhythm. Nice change of pace.", "…楽しいリズムだね。いい気分転換。"],
      ["...That hook keeps coming back.", "…このメロディ、ずっと残るね。"],
      ["...Ending on a bright note.", "…明るい余韻だね。"],
    ],
    jarvis: [
      ["Infectious chorus detected, sir.", ""],
      ["Upbeat energy holding strong.", ""],
      ["Splendid pick to keep momentum high.", ""],
    ],
  },
};

function setNowPlayingAccent(hexColor) {
  if (/^#[0-9a-f]{6}$/i.test(String(hexColor || ""))) {
    nowPlayingEl.style.setProperty("--np-accent", hexColor);
  } else {
    nowPlayingEl.style.removeProperty("--np-accent");
  }
}

function updateNowPlayingProgressBar() {
  if (!nowPlayingFill || !currentSongDurationMs || nowPlayingEl.classList.contains("hidden")) {
    return;
  }
  const extra = isSpotifyPlaying ? Math.max(0, performance.now() - lastSongPollAtMs) : 0;
  const estMs = Math.min(currentSongDurationMs, currentSongProgressMs + extra);
  const pct = Math.max(0, Math.min(100, (estMs / currentSongDurationMs) * 100));
  nowPlayingFill.style.width = `${pct.toFixed(1)}%`;
}

function isCompanionBusyForMusicTalk() {
  return (
    isSleepMode ||
    focusPaused ||
    isDialogueInProgress() ||
    btnSend.disabled ||
    manualListening
  );
}

function triggerSongThoughtMoment(milestoneIdx, speakOut = false) {
  if (!isSpotifyPlaying || isSleepMode || focusPaused || btnSend.disabled || manualListening) return;
  const trackKeySnapshot = lastTrackName;
  const personaSnapshot = activePersona;
  const vibeKey = currentSongVibe || "pop_dance";
  const vibe = SONG_VIBES[vibeKey] || SONG_VIBES.pop_dance;
  const aiThoughts = Array.isArray(currentSongAnalysis?.thoughts) ? currentSongAnalysis.thoughts : [];
  let text = "";
  let jp = "";
  let mood = currentSongAnalysis?.mood || vibe.mood;
  let action = "";

  if (aiThoughts[milestoneIdx]?.en) {
    const t = aiThoughts[milestoneIdx];
    text = t.en;
    jp = t.jp || "";
    mood = t.mood || mood;
    action = t.action || "";
  } else {
    const fallbackGroup = FALLBACK_MID_THOUGHTS[vibeKey] || FALLBACK_MID_THOUGHTS.pop_dance;
    const lines = fallbackGroup[activePersona] || fallbackGroup.frieren;
    const pair = lines[milestoneIdx % lines.length];
    if (pair) {
      text = pair[0];
      jp = pair[1] || "";
    }
  }
  if (!text) return;

  const pool = currentSongAnalysis?.actions?.length
    ? currentSongAnalysis.actions
    : vibe.actions;
  const nextMove = action || pickDistinctAction(pool);
  const badgeIcon = currentSongAnalysis?.icon || vibe.icon;
  const badgeColor = currentSongAnalysis?.color || (activePersona === "jarvis" ? vibe.jarvisColor : vibe.badgeColor);
  lastSongThoughtAt = performance.now();
  lastSongMoveAt = performance.now();

  enqueueCompanionDialogue({
    tag: "music-thought",
    text,
    jp,
    mood,
    action: nextMove,
    actionDur: 5.2,
    badge: { sym: badgeIcon, dur: 3.2, color: badgeColor },
    speak: speakOut,
    isValid: () => isSpotifyPlaying && lastTrackName === trackKeySnapshot && activePersona === personaSnapshot,
  });
}

function classifySongVibe(np) {
  const genreStr = (np.genres || []).join(" ").toLowerCase();
  const titleStr = `${np.name || ""} ${np.album || ""}`.toLowerCase();
  const metaStr = `${np.artists || ""} ${titleStr}`.toLowerCase();

  // Genre + artist match first
  if (/\b(?:phonk|edm|house|techno|dubstep|dnb|drum and bass|hardstyle|trance|club|rave|remix|afrobeat|reggaeton|funk|dj)\b/.test(genreStr) || /\b(?:remix|dj set|club mix|phonk|party|turn up|midnight club)\b/.test(metaStr)) {
    return "party_dj";
  }
  if (/\b(?:rap|hip ?hop|trap|drill|boom bap|grime|gangsta|pinoy hip hop|opm rap|cloud rap|mumble)\b/.test(genreStr) ||
      /\b(?:kendrick|drake|travis scott|j\.? cole|eminem|kanye|ye|future|21 savage|playboi carti|metro boomin|lil baby|lil uzi|snoop|tupac|biggie|nas|tyler, the creator|asap rocky|doechii|megan thee|nicki minaj|cardi b|hev abi|shanti dope|al james|flow g|skusta clee|loonie|gloc-9|ez mil|denise julia)\b/.test(metaStr)) {
    return "rap_hiphop";
  }
  if (/\b(?:metal|hard rock|punk|grunge|nu metal|alt rock|alternative rock|indie rock|emo|post-hardcore|shoegaze|rock)\b/.test(genreStr) ||
      /\b(?:metallica|nirvana|linkin park|paramore|green day|my chemical romance|slipknot|deftones|arctic monkeys|foo fighters|radiohead|system of a down|eraserheads|parokya)\b/.test(metaStr)) {
    return "rock_metal";
  }
  if (/\b(?:lo-?fi|ambient|acoustic|jazz|bossa|classical|piano|study|sleep|chillhop|downtempo|instrumental)\b/.test(genreStr) ||
      /\b(?:lofi|lo-fi|chill|study|acoustic|piano ver|instrumental|slowed|rain|coffee|3am|late night)\b/.test(titleStr)) {
    return "chill_lofi";
  }
  // Theme / meaning cues in song title when genre isn't explicit
  if (/\b(?:heartbreak|broken|goodbye|tears|cry|crying|lonely|alone|miss you|hurt|pain|grief|sorry|regret|backburner|ghost|leaving|gone|empty|sad)\b/.test(titleStr)) {
    return "sad_ballad";
  }
  if (/\b(?:r&b|rnb|neo soul|soul|bedroom pop|alt r&b|alternative r&b|contemporary r&b|indie pop|dream pop)\b/.test(genreStr) ||
      /\b(?:niki|nicole zefanya|sza|frank ocean|daniel caesar|the weeknd|giveon|brent faiyaz|h\.e\.r\.|joji|keshi|beabadoobee|clairo|laufey|khalid|summer walker|kehlani|dionela|arthur nery|zack tabudlo)\b/.test(metaStr) ||
      /\b(?:love|lover|darling|sweet|kiss|forever|yours|valentine|crush|adored?|butterflies|slow dance|moonlight)\b/.test(titleStr)) {
    return "rnb_soul";
  }
  if (/\b(?:ballad|sad|melanchol|slowcore|singer-songwriter|blues|folk)\b/.test(genreStr) ||
      (np.valence != null && np.valence < 0.3 && (np.energy == null || np.energy < 0.45))) {
    return "sad_ballad";
  }
  if (np.energy != null && np.energy > 0.78 && (np.tempo || 0) >= 120) {
    return "party_dj";
  }
  if (np.energy != null && np.energy < 0.4) {
    return "chill_lofi";
  }
  return "pop_dance";
}

const MOOD_PRIMARY_ACTION = {
  sad: "sad",
  angry: "angry",
  pout: "pout",
  shy: "bashful",
  love: "sway",
  happy: "happy",
  excited: "dance",
  hype: "hiphop",
  vibing: "disco",
  chill: "relax",
  sleepy: "yawn",
  surprised: "surprised",
  smug: "armscrossed",
  proud: "pose",
  thinking: "tilt",
  neutral: "relax",
};

function pickInitialSongAction(mood, actions) {
  const primary = MOOD_PRIMARY_ACTION[mood];
  if (primary && (vrmaClips.has(resolveVrmaKey(primary)) || !vrmaClips.size)) {
    lastMusicAction = primary;
    return primary;
  }
  const first = Array.isArray(actions) && actions.length ? actions[0] : "dance";
  lastMusicAction = first;
  return first;
}

function pickDistinctAction(list) {
  const arr = Array.isArray(list) && list.length ? list : ["dance"];
  if (arr.length === 1) {
    lastMusicAction = arr[0];
    return arr[0];
  }
  const pool = arr.filter((a) => a !== lastMusicAction);
  const chosen = pickRandom(pool.length ? pool : arr);
  lastMusicAction = chosen;
  return chosen;
}

async function pollSpotifyNowPlaying() {
  try {
    const np = await window.frierenAPI.getNowPlaying();
    if (np && np.name) {
      const vibeKey = classifySongVibe(np);
      const vibe = SONG_VIBES[vibeKey] || SONG_VIBES.pop_dance;
      const trackKey = `${np.name}::${np.artists || ""}`;
      const sameTrack = trackKey === lastTrackName;
      currentSongVibe = vibeKey;
      currentSongBpm = np.tempo || null;
      currentSongProgressMs = Number.isFinite(np.progressMs) ? Math.max(0, np.progressMs) : 0;
      currentSongDurationMs = Number.isFinite(np.durationMs) ? Math.max(0, np.durationMs) : 0;
      lastSongPollAtMs = performance.now();

      const label = np.artists ? `${np.name} — ${np.artists}` : np.name;
      lastSongTrackLabel = label;
      const npIcon = nowPlayingEl.querySelector(".np-icon");
      const activeTheme = currentSongAnalysis?.theme && sameTrack
        ? currentSongAnalysis.theme
        : vibe.label;
      if (npIcon) {
        npIcon.textContent = !np.isPlaying
          ? "⏸"
          : (currentSongAnalysis?.icon && sameTrack ? currentSongAnalysis.icon : vibe.icon);
      }
      setNowPlayingAccent(
        currentSongAnalysis?.color && sameTrack
          ? currentSongAnalysis.color
          : (activePersona === "jarvis" ? vibe.jarvisColor : vibe.badgeColor)
      );
      nowPlayingText.textContent = np.isPlaying
        ? `${label} · ${activeTheme}`
        : `${label} · Paused`;
      nowPlayingEl.classList.remove("hidden");
      nowPlayingEl.classList.toggle("paused", !np.isPlaying);
      isSpotifyPlaying = Boolean(np.isPlaying);
      updateNowPlayingProgressBar();

      // Pause transition (once per pause!)
      if (!np.isPlaying && wasSpotifyPlaying && sameTrack && pausedTrackKey !== trackKey) {
        pausedTrackKey = trackKey;
        wasSpotifyPlaying = false;
        const speakerPersona = activePersona;
        const pauseEn = speakerPersona === "jarvis"
          ? `Paused ${np.name}, sir. Standing by.`
          : speakerPersona === "maomao"
            ? `Paused ${np.name}? Quiet again — back to my herbs.`
            : `${np.name} paused. Quiet feels nice too.`;
        enqueueCompanionDialogue({
          tag: "music-state",
          text: pauseEn,
          mood: "chill",
          action: "relax",
          actionDur: 2.8,
          isValid: () => !isSpotifyPlaying && activePersona === speakerPersona && pausedTrackKey === trackKey,
        });
        return;
      }

      // Resume transition
      if (np.isPlaying && !wasSpotifyPlaying && sameTrack && pausedTrackKey === trackKey) {
        pausedTrackKey = "";
        wasSpotifyPlaying = true;
        const speakerPersona = activePersona;
        const resumeMood = currentSongAnalysis?.mood || vibe.mood;
        const resumeAction = pickDistinctAction(currentSongAnalysis?.actions || vibe.actions);
        const resumeEn = speakerPersona === "jarvis"
          ? `Resuming ${np.name}, sir.`
          : speakerPersona === "maomao"
            ? `Back on with ${np.name}. Alright, I'm listening.`
            : `...${np.name} is back. Nice.`;
        enqueueCompanionDialogue({
          tag: "music-state",
          text: resumeEn,
          mood: resumeMood,
          action: resumeAction,
          actionDur: 4.5,
          isValid: () => isSpotifyPlaying && activePersona === speakerPersona && lastTrackName === trackKey,
        });
        return;
      }

      wasSpotifyPlaying = Boolean(np.isPlaying);

      if (np.isPlaying && trackKey !== lastTrackName) {
        lastTrackName = trackKey;
        pausedTrackKey = "";
        currentSongAnalysis = null;
        firedThoughtIdx = -1;
        lastSongThoughtAt = performance.now();
        lastSongMoveAt = performance.now();
        // Stay completely silent & asleep if user is sleeping with music on!
        if (isSleepMode) return;
        const speakerPersona = activePersona;
        const isNiki = /niki|nicole zefanya/i.test(np.artists || "");

        // Instant Layer 1 mood & primary action matching the song's genre/theme (never interrupts an ongoing dialogue!)
        const initMood = vibe.mood;
        const initAction = pickInitialSongAction(initMood, vibe.actions);
        const badgeColor = speakerPersona === "jarvis" ? vibe.jarvisColor : vibe.badgeColor;

        if (isNiki) {
          const nikiLine =
            speakerPersona === "jarvis"
              ? `Excellent taste, Lindo — ${np.name} by NIKI. Checking the mood now.`
              : speakerPersona === "maomao"
                ? `Oh, ${np.name} by NIKI. Better than bitter herbs, Lindo.`
                : `Oh, it's NIKI — ${np.name}. Good pick, Lindo.`;
          const nikiJp =
            speakerPersona === "maomao"
              ? `へえ、NIKIの${np.name}ね。苦い薬よりずっといいわ、リンド。`
              : `あ、NIKIの${np.name}だね。いい選曲だよ、リンド。`;
          enqueueCompanionDialogue({
            tag: "music-opening",
            text: nikiLine,
            jp: nikiJp,
            mood: initMood,
            action: initAction,
            actionDur: 5.2,
            badge: { sym: vibe.icon, dur: 3.6, color: badgeColor },
            speak: true,
            isValid: () => isSpotifyPlaying && lastTrackName === trackKey && activePersona === speakerPersona,
          });
        } else {
          const lineFn = vibe.lines[speakerPersona] || vibe.lines.frieren;
          enqueueCompanionDialogue({
            tag: "music-opening",
            text: lineFn(np.name),
            mood: initMood,
            action: initAction,
            actionDur: 5.2,
            badge: { sym: vibe.icon, dur: 3.6, color: badgeColor },
            chime: vibeKey === "chill_lofi" || vibeKey === "sad_ballad" ? "happy" : "dance",
            speak: false,
            isValid: () => isSpotifyPlaying && lastTrackName === trackKey && activePersona === speakerPersona,
          });
        }

        // Layer 2: Ask Gemini (cached permanently per song!) and queue it behind Layer 1 so she finishes speaking first!
        window.frierenAPI.analyzeSong(np).then((analysis) => {
          if (!analysis || trackKey !== lastTrackName || isSleepMode || speakerPersona !== activePersona) return;
          currentSongAnalysis = analysis;
          if (npIcon && analysis.icon && isSpotifyPlaying) npIcon.textContent = analysis.icon;
          if (analysis.color) setNowPlayingAccent(analysis.color);
          if (analysis.theme && isSpotifyPlaying) nowPlayingText.textContent = `${label} · ${analysis.theme}`;
          if (!isSpotifyPlaying) return;

          const nextMood = analysis.mood || initMood;
          const nextAct = pickInitialSongAction(nextMood, analysis.actions);
          const aiColor = analysis.color || badgeColor;
          enqueueCompanionDialogue({
            tag: "music-ai",
            text: analysis.reaction || "",
            jp: analysis.jp || "",
            mood: nextMood,
            action: nextAct,
            actionDur: 6.0,
            badge: { sym: analysis.icon || vibe.icon, dur: 4.0, color: aiColor },
            speak: Boolean(analysis.reaction && !isNiki),
            onShow: !analysis.reaction
              ? () => {
                  activeMood = nextMood;
                  moodTag.textContent = nextMood;
                  if (builtinAvatar) builtinAvatar.setMood(nextMood);
                  if (jarvisCore) jarvisCore.setMood(nextMood);
                }
              : undefined,
            isValid: () => isSpotifyPlaying && lastTrackName === trackKey && activePersona === speakerPersona,
          });
        }).catch(() => {});
        return;
      }

      // Live mid-song milestone thoughts synced to actual track progress!
      if (np.isPlaying && sameTrack && currentSongDurationMs >= 45000) {
        const ratio = currentSongProgressMs / currentSongDurationMs;
        const milestones = [0.28, 0.56, 0.82];
        let targetIdx = -1;
        for (let i = milestones.length - 1; i >= 0; i--) {
          if (ratio >= milestones[i]) {
            targetIdx = i;
            break;
          }
        }
        if (targetIdx > firedThoughtIdx && (lastSongThoughtAt <= 0 || performance.now() - lastSongThoughtAt >= 12000)) {
          firedThoughtIdx = targetIdx;
          triggerSongThoughtMoment(targetIdx, false);
        }
      }
    } else {
      isSpotifyPlaying = false;
      wasSpotifyPlaying = false;
      pausedTrackKey = "";
      currentSongVibe = null;
      currentSongAnalysis = null;
      currentSongBpm = null;
      currentSongProgressMs = 0;
      currentSongDurationMs = 0;
      firedThoughtIdx = -1;
      nowPlayingEl.classList.remove("paused");
      nowPlayingEl.classList.add("hidden");
      if (nowPlayingFill) nowPlayingFill.style.width = "0%";
    }
  } catch {
    // Ignore polling hiccups
  }
}

// --- Proactive "Alive" Checks (Low Battery, Late Night, Birthday, Idle Micro-Life) ---
let lowBatWarned = false;
let lateNightWarned = false;
let lastInteractionAt = performance.now();
let lastKeystrokeAt = 0;
let lastSessionNudgeKey = "";
const recentCompanionLines = [];

function isUserTypingActively() {
  return performance.now() - lastKeystrokeAt < 8000;
}

function recordCompanionLine(text) {
  const clean = String(text || "").trim().toLowerCase();
  if (!clean) return;
  const idx = recentCompanionLines.indexOf(clean);
  if (idx !== -1) recentCompanionLines.splice(idx, 1);
  recentCompanionLines.push(clean);
  if (recentCompanionLines.length > 14) recentCompanionLines.shift();
}

function pickFreshItem(items, getText = (x) => String(x || "")) {
  if (!Array.isArray(items) || !items.length) return undefined;
  const unseen = items.filter((item) => !recentCompanionLines.includes(getText(item).trim().toLowerCase()));
  const chosen = pickRandom(unseen.length ? unseen : items);
  recordCompanionLine(getText(chosen));
  return chosen;
}

function queueMorningTodoFollowUp() {
  const hr = new Date().getHours();
  if (hr < 5 || hr >= 12 || !window.frierenAPI?.getContext) return;
  const personaSnapshot = activePersona;
  window.frierenAPI.getContext().then((ctx) => {
    const todos = Array.isArray(ctx?.pendingTodos) ? ctx.pendingTodos : [];
    if (!todos.length || activePersona !== personaSnapshot) return;
    const preview = todos.slice(0, 2).join(" and ");
    const extra = todos.length > 2 ? ` (+${todos.length - 2} more)` : "";
    const line = personaSnapshot === "jarvis"
      ? `When you're ready, sir, you have ${todos.length} pending item${todos.length === 1 ? "" : "s"}: ${preview}${extra}.`
      : personaSnapshot === "maomao"
        ? `Just so you know, you still have ${todos.length} task${todos.length === 1 ? "" : "s"} waiting: ${preview}${extra}.`
        : `You still have ${todos.length} thing${todos.length === 1 ? "" : "s"} on your list: ${preview}${extra}. No rush.`;
    enqueueCompanionDialogue({
      tag: "morning-todos",
      text: line,
      mood: "neutral",
      action: "nod",
      actionDur: 2.0,
      speak: false,
      isValid: () => !isSleepMode && activePersona === personaSnapshot,
    });
  }).catch(() => {});
}

window.addEventListener("keydown", () => {
  lastKeystrokeAt = performance.now();
  lastInteractionAt = performance.now();
});

["click", "keydown", "submit"].forEach((ev) =>
  window.addEventListener(ev, () => {
    lastInteractionAt = performance.now();
  })
);

async function refreshFocusState() {
  if (!autoFocusEnabled) {
    focusPaused = false;
    return;
  }
  try {
    const appName = await window.frierenAPI.checkFocusApp();
    focusPaused = Boolean(appName);
  } catch {
    focusPaused = false;
  }
}

setInterval(async () => {
  await refreshFocusState();
  if (isSleepMode || focusPaused) return;
  try {
    const bat = await window.frierenAPI.getBattery();
    if (bat && !bat.charging && bat.percent <= 20 && !lowBatWarned) {
      lowBatWarned = true;
      const line =
        activePersona === "jarvis"
          ? `Lindo, battery is down to ${bat.percent}%. I suggest plugging in shortly.`
          : `...Hey, battery's at ${bat.percent}%. Better plug in before I fall asleep.`;
      const jpLine =
        activePersona === "maomao"
          ? `…ねえ、充電が残り${bat.percent}パーセントよ。倒れる前に繋ぎなさい。`
          : `…ねえ、バッテリーが${bat.percent}パーセントだよ。寝ちゃう前に充電してね。`;
      enqueueCompanionDialogue({
        tag: "system",
        text: line,
        jp: jpLine,
        mood: "surprised",
        action: activePersona === "jarvis" ? "pulse" : "tilt",
        actionDur: 2.2,
        speak: true,
      });
    } else if (bat && bat.charging) {
      lowBatWarned = false;
    }
  } catch {
    // Ignore
  }

  const hr = new Date().getHours();
  if (activePersona === "jarvis" && hr >= 0 && hr < 4 && !lateNightWarned && performance.now() > 60000) {
    lateNightWarned = true;
    const line = "It's past midnight, Lindo. Even Stark takes a break eventually.";
    enqueueCompanionDialogue({
      tag: "system",
      text: line,
      mood: "sleepy",
      action: "sleep",
      actionDur: 2.6,
      speak: true,
      isValid: () => activePersona === "jarvis",
    });
  }

  // Situational session check-in (e.g., 90+ minutes continuously coding/working — never while typing!)
  if (!isUserTypingActively() && !isDialogueInProgress() && window.frierenAPI?.getContext) {
    try {
      const ctx = await window.frierenAPI.getContext();
      if (ctx?.appName && ["coding", "design", "docs", "terminal"].includes(ctx.category) && ctx.minutes >= 90) {
        const nudgeKey = `${ctx.category}:${ctx.appName}:${Math.floor(ctx.minutes / 90)}`;
        if (nudgeKey !== lastSessionNudgeKey) {
          lastSessionNudgeKey = nudgeKey;
          const nudgeLine = activePersona === "jarvis"
            ? `You've been deep in ${ctx.appName} for about ${ctx.minutes} minutes, sir. Might be a good moment for water.`
            : activePersona === "maomao"
              ? `You've been staring at ${ctx.appName} for ${ctx.minutes} minutes. Drink some water before you wilt.`
              : `You've been in ${ctx.appName} for ${ctx.minutes} minutes already. Want to stretch for a second?`;
          const nudgeJp = activePersona === "maomao"
            ? `もう${ctx.minutes}分も${ctx.appName}を見つめてるわよ。枯れる前に水を飲みなさい。`
            : `もう${ctx.minutes}分も${ctx.appName}だね。ちょっと伸びでもする？`;
          enqueueCompanionDialogue({
            tag: "session-checkin",
            text: nudgeLine,
            jp: nudgeJp,
            mood: "chill",
            action: vrmaClips.has("stretch") ? "stretch" : "tilt",
            actionDur: 3.6,
            speak: true,
            isValid: () => !isSleepMode && !focusPaused && !isUserTypingActively(),
          });
        }
      }
    } catch {
      // Ignore context check error
    }
  }
}, 120000);

// Dynamic music-meaning performance loop (keeps companion lively between milestones!)
setInterval(() => {
  if (!isSpotifyPlaying || isCompanionBusyForMusicTalk() || actionTimer > 0) {
    return;
  }
  const now = performance.now();
  // Fallback timed thoughts if Spotify didn't provide track duration
  if (currentSongDurationMs < 45000 && firedThoughtIdx < 2 && now - lastSongThoughtAt >= 24000) {
    firedThoughtIdx += 1;
    triggerSongThoughtMoment(firedThoughtIdx, false);
    return;
  }
  if (now - lastSongMoveAt < 14000) return;
  lastSongMoveAt = now;
  const pool = currentSongAnalysis?.actions?.length
    ? currentSongAnalysis.actions
    : (currentSongVibe && SONG_VIBES[currentSongVibe]?.actions) || ["dance"];
  const nextMove = pickDistinctAction(pool);
  triggerAction(nextMove, 4.8);
}, 5000);

// Smooth client-side song progress bar tick
setInterval(updateNowPlayingProgressBar, 1000);

// Gentle idle micro-life when quiet for > 90s (paused during Focus Mode games/OBS)
setInterval(() => {
  if (
    isSleepMode ||
    focusPaused ||
    isAudioPlaying ||
    isSpotifyPlaying ||
    btnSend.disabled ||
    actionTimer > 0 ||
    manualListening ||
    performance.now() - lastInteractionAt < 90000
  ) {
    return;
  }
  const idlePool = activePersona === "jarvis"
    ? ["atoms", "scan", "pulse"]
    : vrmaClips.has("stretch")
      ? ["weightshift", "stretch", "drink", "bored", "armscrossed", "lookaround", "relax", "shrug", "tilt", "nod"]
      : vrmaClips.has("weightshift")
      ? ["weightshift", "armscrossed", "lookaround", "relax", "shrug", "tilt", "nod"]
      : vrmaClips.has("lookaround") && vrmaClips.has("relax")
        ? ["lookaround", "relax", "tilt", "nod", "cast"]
        : ["tilt", "nod", "cast"];
  triggerAction(pickRandom(idlePool), 2.0);
}, 45000);

// --- 30m / 60m Global PC Idle Call-Outs + Auto-Sleep With You ---
let idle30Warned = false;
let idle60Warned = false;
let autoIdleSleeping = false;

setInterval(async () => {
  try {
    const idleSec = await window.frierenAPI.getIdleTime();
    if (!Number.isFinite(idleSec)) return;

    // User returned to the PC (moved mouse or typed anywhere on Windows)
    if (idleSec < 60) {
      if (autoIdleSleeping && isSleepMode) {
        autoIdleSleeping = false;
        exitSleepMode(false);
        const backEn = activePersona === "jarvis"
          ? "Welcome back, sir. Resuming active standby."
          : activePersona === "maomao"
            ? "You're back. Thought I'd have to brew smelling salts."
            : "You're back. Nice little nap.";
        const backJp = activePersona === "maomao"
          ? "あら、戻ったのね。気付け薬を用意するところだったわ。"
          : "あ、おかえり。いいお昼寝だったよ。";
        setBubble(backEn, "happy", false);
        triggerAction(activePersona === "jarvis" ? "pulse" : "stretch", 3.6);
        if (voiceEnabled && !focusPaused) speakSubtitled(backEn, backJp, "happy");
      }
      idle30Warned = false;
      idle60Warned = false;
      return;
    }

    // Never disturb focus mode (games/OBS) or manual /sleep mode
    if (focusPaused || (isSleepMode && !autoIdleSleeping) || manualListening || isTranscribing || btnSend.disabled) {
      return;
    }

    const lateNight = isLateNightHour();

    // Late night + idle >= 30 min: quietly assume you fell asleep and sleep together! (music stays on)
    if (lateNight && idleSec >= 1800 && !isSleepMode) {
      idle30Warned = true;
      idle60Warned = true;
      autoIdleSleeping = true;
      enterSleepMode(false);
      setBubble(
        activePersona === "jarvis"
          ? "... (Quiet standby — looks like you drifted off, sir.)"
          : "zZz... (looks like you fell asleep, sleeping too...)",
        "sleepy",
        false
      );
      return;
    }

    // 30 minutes idle call-out
    if (idleSec >= 1800 && !idle30Warned && !isSleepMode) {
      idle30Warned = true;
      const msgEn = activePersona === "jarvis"
        ? "You've been inactive for thirty minutes, sir. Still with me?"
        : activePersona === "maomao"
          ? "Thirty minutes of silence... Should I check your pulse, or are you daydreaming?"
          : "...Hey. You've been idle for 30 minutes. Still there?";
      const msgJp = activePersona === "maomao"
        ? "30分も静かね。脈を見ようかしら、それともぼーっとしてるだけ？"
        : "ねえ、30分くらい静かだね。まだいるの？";
      const act = activePersona === "jarvis"
        ? "scan"
        : activePersona === "maomao"
          ? pickRandom(["bored", "armscrossed", "shrug"])
          : pickRandom(["bored", "stretch", "lookaround"]);
      enqueueCompanionDialogue({
        tag: "idle",
        text: msgEn,
        jp: msgJp,
        mood: "thinking",
        action: act,
        actionDur: 4.5,
        chime: "tilt",
        chimeQuiet: true,
        speak: true,
      });
      return;
    }

    // 60 minutes idle: playful hour call-out -> cozy auto-sleep until you return!
    if (idleSec >= 3600 && !idle60Warned && !isSleepMode) {
      idle60Warned = true;
      const msgEn = activePersona === "jarvis"
        ? "An entire hour idle, sir. Entering low-power standby until you return."
        : activePersona === "maomao"
          ? "A whole hour... Alright, I'm napping too until you get back."
          : "...A whole hour already. I'll take a nap too until you're back.";
      const msgJp = activePersona === "maomao"
        ? "もう1時間ね…分かったわ、戻るまで私も寝てる。"
        : "もう1時間か…戻るまで私も寝てるね。";
      enqueueCompanionDialogue({
        tag: "idle",
        text: msgEn,
        jp: msgJp,
        mood: "sleepy",
        action: activePersona === "jarvis" ? "sleep" : "sleepy",
        actionDur: 3.6,
        speak: true,
      });
      setTimeout(() => {
        if (!idle60Warned || isSleepMode) return;
        autoIdleSleeping = true;
        enterSleepMode(false);
        setBubble(
          activePersona === "jarvis"
            ? "... (idle standby · move mouse to wake)"
            : "zZz... (napping until you're back)",
          "sleepy",
          false
        );
      }, 4200);
    }
  } catch {
    // Ignore idle poll hiccups
  }
}, 30000);

// --- Material 3 Glass Drawer (Settings, Memory/To-Dos, Profile, History) ---
function renderVoiceTuneSliders(who = selectedTunePersona) {
  selectedTunePersona = ["frieren", "maomao", "jarvis"].includes(who) ? who : "frieren";
  const cur = cachedVoiceSettings[selectedTunePersona] || { rate: 0, pitch: 0 };
  const rate = Number.isFinite(Number(cur.rate)) ? Math.round(Number(cur.rate)) : 0;
  const pitch = Number.isFinite(Number(cur.pitch)) ? Math.round(Number(cur.pitch)) : 0;
  const label = PERSONA_DISPLAY_NAMES[selectedTunePersona] || "Frieren";
  if (tunePersonaLabel) tunePersonaLabel.textContent = label;
  if (tunePersonaLabelPitch) tunePersonaLabelPitch.textContent = label;
  if (optRate) optRate.value = String(rate);
  if (valRate) valRate.textContent = `${rate >= 0 ? "+" : ""}${rate}%`;
  if (optPitch) optPitch.value = String(pitch);
  if (valPitch) valPitch.textContent = `${pitch >= 0 ? "+" : ""}${pitch}Hz`;
  if (voiceTuneTabs) {
    voiceTuneTabs.querySelectorAll(".tune-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.persona === selectedTunePersona);
    });
  }
}

function applySettingsToControls(settings, ghostMode) {
  if (settings) {
    const baseRate = Number.isFinite(Number(settings.rate)) ? Number(settings.rate) : 0;
    const basePitch = Number.isFinite(Number(settings.pitch)) ? Number(settings.pitch) : 0;
    const vs = settings.voiceSettings && typeof settings.voiceSettings === "object" ? settings.voiceSettings : {};
    cachedVoiceSettings = {
      frieren: {
        rate: Number.isFinite(Number(vs.frieren?.rate)) ? Number(vs.frieren.rate) : baseRate,
        pitch: Number.isFinite(Number(vs.frieren?.pitch)) ? Number(vs.frieren.pitch) : basePitch,
      },
      maomao: {
        rate: Number.isFinite(Number(vs.maomao?.rate)) ? Number(vs.maomao.rate) : 0,
        pitch: Number.isFinite(Number(vs.maomao?.pitch)) ? Number(vs.maomao.pitch) : 0,
      },
      jarvis: {
        rate: Number.isFinite(Number(vs.jarvis?.rate)) ? Number(vs.jarvis.rate) : 0,
        pitch: Number.isFinite(Number(vs.jarvis?.pitch)) ? Number(vs.jarvis.pitch) : 0,
      },
    };
    renderVoiceTuneSliders(selectedTunePersona);
    if (optAutoStart) optAutoStart.checked = Boolean(settings.autoStart);
    autoFocusEnabled = settings.focusModeAuto !== false;
    if (optFocusAuto) optFocusAuto.checked = autoFocusEnabled;
    if (typeof settings.speakerLock === "boolean") speakerLockEnabled = settings.speakerLock;
    updateVoiceLockUI();
  }
  if (typeof ghostMode === "boolean") {
    if (optGhost) optGhost.checked = ghostMode;
    if (ghostPill) ghostPill.classList.toggle("hidden", !ghostMode);
  }
}

function renderMemories(items) {
  if (!memList) return;
  memList.textContent = "";
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "empty-hint";
    li.textContent = "No saved memories yet.";
    memList.appendChild(li);
    return;
  }
  for (const m of list.slice().reverse()) {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.textContent = String(m.fact || "");
    const del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "×";
    del.title = "Delete memory";
    del.addEventListener("click", async () => {
      const next = await window.frierenAPI.deleteMemory(m.id);
      renderMemories(next);
    });
    li.appendChild(span);
    li.appendChild(del);
    memList.appendChild(li);
  }
}

function renderTodos(items) {
  if (!todoList) return;
  todoList.textContent = "";
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "empty-hint";
    li.textContent = "No tasks yet.";
    todoList.appendChild(li);
    return;
  }
  for (const t of list) {
    const li = document.createElement("li");
    if (t.done) li.classList.add("done");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = Boolean(t.done);
    cb.addEventListener("change", async () => {
      const next = await window.frierenAPI.toggleTodo(t.id);
      renderTodos(next);
    });
    const span = document.createElement("span");
    span.textContent = String(t.title || "");
    const del = document.createElement("button");
    del.type = "button";
    del.className = "del-btn";
    del.textContent = "×";
    del.title = "Delete task";
    del.addEventListener("click", async () => {
      const next = await window.frierenAPI.deleteTodo(t.id);
      renderTodos(next);
    });
    li.appendChild(cb);
    li.appendChild(span);
    li.appendChild(del);
    todoList.appendChild(li);
  }
}

function renderHistory(items) {
  if (!historyList) return;
  historyList.textContent = "";
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    const empty = document.createElement("div");
    empty.className = "hist-item";
    empty.textContent = "No chat history recorded yet.";
    historyList.appendChild(empty);
    return;
  }
  for (const h of list.slice().reverse()) {
    const item = document.createElement("div");
    item.className = `hist-item ${h.role === "user" ? "user" : "assistant"}`;
    const meta = document.createElement("div");
    meta.className = "hist-meta";
    const who = h.role === "user" ? "You" : h.persona === "jarvis" ? "J.A.R.V.I.S." : "Frieren";
    meta.textContent = `${who} · ${String(h.at || "")}`;
    const body = document.createElement("div");
    body.textContent = String(h.text || "");
    item.appendChild(meta);
    item.appendChild(body);
    historyList.appendChild(item);
  }
}

async function refreshDrawerData() {
  const data = await window.frierenAPI.getAllData();
  if (!data) return;
  applySettingsToControls(data.settings, data.ghostMode);
  renderMemories(data.memories);
  renderTodos(data.todos);
  renderHistory(data.history);
  const p = data.profile || {};
  if (profName) profName.value = p.name || "";
  if (profNick) profNick.value = p.nickname || "";
  if (profAge) profAge.value = p.age != null ? String(p.age) : "";
  if (profBirth) profBirth.value = p.birthdate || "";
  if (profArtist) profArtist.value = p.favorite_artist || "";
  if (profCrush) profCrush.value = p.crush || "";
}

if (btnSettings && drawerEl) {
  btnSettings.addEventListener("click", async () => {
    const opening = drawerEl.classList.contains("hidden");
    drawerEl.classList.toggle("hidden", !opening);
    if (opening) await refreshDrawerData();
  });
}

if (btnCloseDrawer && drawerEl) {
  btnCloseDrawer.addEventListener("click", () => drawerEl.classList.add("hidden"));
}

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && drawerEl && !drawerEl.classList.contains("hidden")) {
    drawerEl.classList.add("hidden");
  }
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.panel === tab);
    });
  });
});

if (voiceTuneTabs) {
  voiceTuneTabs.querySelectorAll(".tune-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      renderVoiceTuneSliders(btn.dataset.persona);
    });
  });
}

if (btnResetVoiceTune) {
  btnResetVoiceTune.addEventListener("click", async () => {
    cachedVoiceSettings[selectedTunePersona] = { rate: 0, pitch: 0 };
    renderVoiceTuneSliders(selectedTunePersona);
    const saved = await window.frierenAPI.saveSettings({
      voiceSettings: { [selectedTunePersona]: { rate: 0, pitch: 0 } },
    });
    applySettingsToControls(saved);
  });
}

if (optRate) {
  optRate.addEventListener("input", () => {
    const v = Number(optRate.value);
    if (valRate) valRate.textContent = `${v >= 0 ? "+" : ""}${v}%`;
  });
  optRate.addEventListener("change", async () => {
    const rate = Number(optRate.value);
    cachedVoiceSettings[selectedTunePersona] = { ...(cachedVoiceSettings[selectedTunePersona] || { pitch: 0 }), rate };
    const saved = await window.frierenAPI.saveSettings({
      voiceSettings: { [selectedTunePersona]: { rate } },
    });
    applySettingsToControls(saved);
  });
}

if (optPitch) {
  optPitch.addEventListener("input", () => {
    const v = Number(optPitch.value);
    if (valPitch) valPitch.textContent = `${v >= 0 ? "+" : ""}${v}Hz`;
  });
  optPitch.addEventListener("change", async () => {
    const pitch = Number(optPitch.value);
    cachedVoiceSettings[selectedTunePersona] = { ...(cachedVoiceSettings[selectedTunePersona] || { rate: 0 }), pitch };
    const saved = await window.frierenAPI.saveSettings({
      voiceSettings: { [selectedTunePersona]: { pitch } },
    });
    applySettingsToControls(saved);
  });
}

if (optAutoStart) {
  optAutoStart.addEventListener("change", async () => {
    const saved = await window.frierenAPI.saveSettings({ autoStart: optAutoStart.checked });
    applySettingsToControls(saved);
  });
}

if (optFocusAuto) {
  optFocusAuto.addEventListener("change", async () => {
    const saved = await window.frierenAPI.saveSettings({ focusModeAuto: optFocusAuto.checked });
    applySettingsToControls(saved);
    await refreshFocusState();
  });
}

if (optGhost) {
  optGhost.addEventListener("change", async () => {
    const current = await window.frierenAPI.toggleGhostMode();
    applySettingsToControls(null, current);
  });
}

if (optSpeakerLock) {
  optSpeakerLock.addEventListener("change", async () => {
    speakerLockEnabled = optSpeakerLock.checked;
    const saved = await window.frierenAPI.saveSettings({ speakerLock: speakerLockEnabled });
    applySettingsToControls(saved);
    if (speakerLockEnabled && !enrolledVoiceprint) {
      setBubble("Enroll your voice first so I know who you are! (Type /enroll or click Enroll Voice.)", "thinking");
    }
  });
}

if (btnEnrollVoice) {
  btnEnrollVoice.addEventListener("click", () => startVoiceEnrollment());
}

if (btnClearVoice) {
  btnClearVoice.addEventListener("click", async () => {
    await window.frierenAPI.clearVoiceprint();
    enrolledVoiceprint = null;
    updateVoiceLockUI();
    setBubble("Voiceprint cleared.", "neutral");
  });
}

if (btnTestVoice) {
  btnTestVoice.addEventListener("click", () => {
    const enLine =
      activePersona === "jarvis"
        ? "Voice calibration check, sir. All frequencies nominal."
        : activePersona === "maomao"
        ? "Hm. How does my voice sound with these settings?"
        : "Hello Lindo. How does my voice sound with these settings?";
    const jpLine =
      activePersona === "maomao"
        ? "ふうん、この設定でどうかしら。まあ、悪くはないわ。"
        : "リンド、この設定で私の声はどう聞こえる？";
    speakSubtitled(enLine, jpLine, "neutral");
  });
}

if (btnHideTray) {
  btnHideTray.addEventListener("click", () => {
    if (drawerEl) drawerEl.classList.add("hidden");
    stopSpeaking();
    window.frierenAPI.hideToTray();
  });
}

async function submitNewMemory() {
  const val = String(memInput?.value || "").trim();
  if (!val) return;
  memInput.value = "";
  const next = await window.frierenAPI.addMemory(val);
  renderMemories(next);
}
if (btnAddMem) btnAddMem.addEventListener("click", submitNewMemory);
if (memInput) {
  memInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitNewMemory();
    }
  });
}

async function submitNewTodo() {
  const val = String(todoInput?.value || "").trim();
  if (!val) return;
  todoInput.value = "";
  const next = await window.frierenAPI.addTodo(val);
  renderTodos(next);
}
if (btnAddTodo) btnAddTodo.addEventListener("click", submitNewTodo);
if (todoInput) {
  todoInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitNewTodo();
    }
  });
}

if (btnSaveProfile) {
  btnSaveProfile.addEventListener("click", async () => {
    const res = await window.frierenAPI.saveProfile({
      name: profName?.value || "",
      nickname: profNick?.value || "",
      age: profAge?.value || "",
      birthdate: profBirth?.value || "",
      favorite_artist: profArtist?.value || "",
      crush: profCrush?.value || "",
    });
    if (res?.ok) {
      const orig = btnSaveProfile.textContent;
      btnSaveProfile.textContent = "Saved ✓";
      setTimeout(() => (btnSaveProfile.textContent = orig), 1400);
    }
  });
}

if (btnClearHistory) {
  btnClearHistory.addEventListener("click", async () => {
    const next = await window.frierenAPI.clearHistory();
    renderHistory(next);
  });
}
function populateVoiceSelects(presets, voices) {
  const map = [
    ["frieren", optVoiceFrieren],
    ["maomao", optVoiceMaomao],
    ["jarvis", optVoiceJarvis],
  ];
  for (const [persona, sel] of map) {
    if (!sel) continue;
    const list = presets?.[persona] || [];
    if (list.length) {
      sel.textContent = "";
      for (const item of list) {
        const opt = document.createElement("option");
        opt.value = item.id;
        opt.textContent = item.label;
        sel.appendChild(opt);
      }
    }
    if (voices?.[persona]) sel.value = voices[persona];
  }
}

for (const [persona, sel] of [
  ["frieren", optVoiceFrieren],
  ["maomao", optVoiceMaomao],
  ["jarvis", optVoiceJarvis],
]) {
  if (!sel) continue;
  sel.addEventListener("change", async () => {
    const voiceId = sel.value;
    personaVoicesMap[persona] = voiceId;
    await window.frierenAPI.setVoice(voiceId, persona);
    if (persona === activePersona) {
      currentVoiceName = voiceId;
      stopSpeaking();
      if (/^ja-JP/i.test(voiceId) || voiceId.startsWith("voicevox:") || voiceId === "gemini-design:maomao" || voiceId === "gemini-replicated:maomao") {
        speakReply(
          persona === "maomao"
            ? "ふうん、この声にするのかしら。まあ、悪くはないけどね。"
            : "この声、どうかな。悪くないと思うよ。",
          "ja",
          "neutral"
        );
      } else {
        speakReply(
          persona === "jarvis"
            ? "Voice calibration complete, sir. How does this sound?"
            : "Hello. How does this voice sound?"
        );
      }
    }
  });
}

window.frierenAPI.onVoiceChange((voiceId, targetPersona) => {
  const who = targetPersona || activePersona;
  personaVoicesMap[who] = voiceId;
  const sel = who === "maomao" ? optVoiceMaomao : who === "jarvis" ? optVoiceJarvis : optVoiceFrieren;
  if (sel) sel.value = voiceId;
  if (who === activePersona) {
    currentVoiceName = voiceId;
    stopSpeaking();
    setBubble(`Switched voice to ${voiceId}. How does it sound?`, "neutral");
    if (/^ja-JP/i.test(voiceId) || voiceId.startsWith("voicevox:") || voiceId === "gemini-design:maomao" || voiceId === "gemini-replicated:maomao") {
      speakReply(
        who === "maomao"
          ? "ふうん、この声でいいのかしら。まあ、悪くはないわ。"
          : "この声、どうかな。悪くないと思うよ。",
        "ja",
        "neutral"
      );
    } else {
      speakReply(
        who === "jarvis"
          ? "Voice calibration complete, sir. How does this sound?"
          : "Hello. How does this voice sound?"
      );
    }
  }
});
window.frierenAPI.onLoadModel((info) => {
  applyPersonaTheme("frieren");
  loadExternalModel(info.fileUrl, info.name);
});
window.frierenAPI.onResetBuiltin(() => {
  applyPersonaTheme("frieren");
  useBuiltinAvatar();
  setBubble("Back to my simple form.", "neutral");
});
window.frierenAPI.onChatCleared(() => {
  stopSpeaking();
  setBubble(
    activePersona === "jarvis"
      ? "Memory banks cleared, sir. Starting a fresh session."
      : "...Where were we? Ah, a fresh page in the grimoire.",
    "neutral"
  );
});

// --- Startup ---
function updateClock() {
  if (!clockTimeEl) return;
  const now = new Date();
  clockTimeEl.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  clockTimeEl.dateTime = now.toISOString();
  clockTimeEl.title = now.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric", year: "numeric" });
}
updateClock();
setInterval(updateClock, 15000);

(async () => {
  const status = await window.frierenAPI.getStatus();
  cachedAutoModel = status.autoModel;
  cachedMaomaoModel = status.maomaoModel || null;
  enrolledVoiceprint = await window.frierenAPI.getVoiceprint().catch(() => null);
  updateVoiceLockUI();
  if (status.personaVoices) Object.assign(personaVoicesMap, status.personaVoices);
  if (status.voiceName) currentVoiceName = status.voiceName;
  populateVoiceSelects(status.voicePresets, personaVoicesMap);
  if (Array.isArray(status.animations) && status.animations.length) {
    await Promise.allSettled(
      status.animations.map((a) =>
        a.kind === "fbx"
          ? loadMixamoFromUrl(a.fileUrl, a.name, a.key)
          : loadVrmaFromUrl(a.fileUrl, a.name, a.key)
      )
    );
  }
  isDecember = Boolean(status.isDecember);
  isBirthday = Boolean(status.isBirthday);
  applySettingsToControls(status.settings, Boolean(status.ghostMode));
  btnPin.classList.toggle("active", status.alwaysOnTop);
  updateVoiceButton(status.voiceEnabled ?? true);
  applyPersonaTheme(status.persona || "frieren");
  if (status.persona === "jarvis") {
    useJarvisMode(false);
  } else if (status.persona === "maomao" && cachedMaomaoModel) {
    await loadExternalModel(cachedMaomaoModel.fileUrl, cachedMaomaoModel.name);
  } else if (status.autoModel) {
    await loadExternalModel(status.autoModel.fileUrl, status.autoModel.name);
  } else {
    useBuiltinAvatar();
  }
  if (status.isBirthday) {
    playChime("pat");
    setBubble(
      activePersona === "jarvis"
        ? "Happy Birthday, Lindo! All systems are in celebratory mode today, sir."
        : "...Happy Birthday, Lindo. I brought you a spell for a good year.",
      "excited",
      false
    );
    triggerAction(activePersona === "jarvis" ? "rainbow" : "jump", 4.0);
  } else if (!status.hasApiKey) {
    statusDot.classList.add("warn");
    setBubble(
      "Add your free GEMINI_API_KEY in .env to wake up my grimoire. (Drop a .vrm file on me anytime!)",
      "sleepy"
    );
  } else if (!status.autoModel) {
    triggerAction("wave", 2.0);
  }
  if (status.spotifyConnected) {
    pollSpotifyNowPlaying();
  }
  refreshFocusState();
  setInterval(pollSpotifyNowPlaying, 3500);
})();

// --- Gemini Live Free-Tier Bidirectional WebSocket Voice Mode (gemini-4-live) ---
let liveModeActive = false;
let liveMicStream = null;
let liveMicCtx = null;
let liveWorkletNode = null;
let liveNextPlayTime = 0;
let liveActiveSources = [];
let liveTurnResetTimer = null;

function setLiveUiState(active) {
  liveModeActive = Boolean(active);
  if (btnLive) {
    btnLive.classList.toggle("active", liveModeActive);
    btnLive.title = liveModeActive
      ? "End Gemini Live voice call"
      : "Gemini Live voice call (Free tier gemini-4-live)";
  }
  if (optLiveMode) optLiveMode.checked = liveModeActive;
}

function bytesToBase64(uint8) {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < uint8.length; i += chunk) {
    bin += String.fromCharCode(...uint8.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function stopLivePlayback() {
  for (const src of liveActiveSources) {
    try {
      src.stop();
      src.disconnect();
    } catch {
      // Already stopped
    }
  }
  liveActiveSources = [];
  liveNextPlayTime = 0;
  if (liveTurnResetTimer) {
    clearTimeout(liveTurnResetTimer);
    liveTurnResetTimer = null;
  }
  if (liveModeActive) {
    isAudioPlaying = false;
    isSpeakingActive = false;
    talkTimer = 0;
  }
}

function scheduleLivePcm24k(b64) {
  if (!b64 || isSleepMode) return;
  try {
    const ctx = ensureAudioContext();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const bin = atob(b64);
    const sampleCount = Math.floor(bin.length / 2);
    if (!sampleCount) return;
    const pcm = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      const lo = bin.charCodeAt(i * 2);
      const hi = bin.charCodeAt(i * 2 + 1);
      let s = (hi << 8) | lo;
      if (s >= 0x8000) s -= 0x10000;
      pcm[i] = s / 0x8000;
    }
    const audioBuf = ctx.createBuffer(1, sampleCount, 24000);
    audioBuf.copyToChannel(pcm, 0);
    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(analyser);

    const startAt = Math.max(ctx.currentTime + 0.02, liveNextPlayTime || ctx.currentTime + 0.02);
    src.start(startAt);
    liveNextPlayTime = startAt + audioBuf.duration;
    liveActiveSources.push(src);
    isAudioPlaying = true;
    isSpeakingActive = true;
    talkTimer = Math.max(talkTimer, liveNextPlayTime - ctx.currentTime);
    if (builtinAvatar) builtinAvatar.startTalking(audioBuf.duration);

    src.onended = () => {
      liveActiveSources = liveActiveSources.filter((s) => s !== src);
      if (!liveActiveSources.length && liveNextPlayTime <= ctx.currentTime + 0.08) {
        isAudioPlaying = false;
        isSpeakingActive = false;
        talkTimer = 0;
        lastTtsEndedAt = performance.now();
      }
    };
  } catch (err) {
    console.warn("Live PCM playback error:", err);
  }
}

async function stopLiveMic() {
  if (liveWorkletNode) {
    try { liveWorkletNode.port.onmessage = null; liveWorkletNode.disconnect(); } catch { /* ignore */ }
    liveWorkletNode = null;
  }
  if (liveMicCtx) {
    try { await liveMicCtx.close(); } catch { /* ignore */ }
    liveMicCtx = null;
  }
  if (liveMicStream) {
    liveMicStream.getTracks().forEach((t) => t.stop());
    liveMicStream = null;
  }
}

async function startLiveVoiceCall() {
  if (liveModeActive) return;
  if (isSleepMode) exitSleepMode(false);
  stopSpeaking();
  // Temporarily yield normal push-to-talk/wake mic so there's zero device conflict
  manualListening = false;
  conversationActive = false;
  closeMicIfIdle();

  setBubble(
    activePersona === "jarvis" ? "Establishing Gemini Live audio link, sir..." : "Connecting Gemini Live...",
    "thinking",
    true
  );

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch {
    setLiveUiState(false);
    setBubble("Couldn't access your microphone for Live mode.", "surprised", false);
    return;
  }

  const res = await window.frierenAPI.liveStart();
  if (!res?.ok) {
    stream.getTracks().forEach((t) => t.stop());
    setLiveUiState(false);
    setBubble(`Live mode unavailable: ${res?.message || "connection error"}`, "sad", false);
    return;
  }

  try {
    liveMicStream = stream;
    liveMicCtx = new (window.AudioContext || window.webkitAudioContext)();
    await liveMicCtx.audioWorklet.addModule("./pcm-worklet.js");
    const source = liveMicCtx.createMediaStreamSource(stream);
    const worklet = new AudioWorkletNode(liveMicCtx, "pcm-16k-processor");
    worklet.port.onmessage = (ev) => {
      if (!liveModeActive || !ev.data) return;
      const b64 = bytesToBase64(new Uint8Array(ev.data));
      window.frierenAPI.liveSendAudio(b64);
    };
    source.connect(worklet);
    // Do NOT connect worklet to destination (prevents mic feedback!)
    liveWorkletNode = worklet;
    setLiveUiState(true);
    setBubble(
      activePersona === "jarvis"
        ? "Live link established, sir. Go ahead whenever you're ready."
        : "Live voice connected. Go ahead and talk.",
      "happy",
      false
    );
    triggerAction("nod", 1.8);
    playChime("wake", true);
  } catch (err) {
    await stopLiveMic();
    await window.frierenAPI.liveStop();
    setLiveUiState(false);
    setBubble(`Live audio setup failed: ${String(err?.message || err).slice(0, 100)}`, "sad", false);
  }
}

async function stopLiveVoiceCall(announce = true) {
  const wasActive = liveModeActive || Boolean(liveMicStream);
  setLiveUiState(false);
  stopLivePlayback();
  await stopLiveMic();
  await window.frierenAPI.liveStop();
  if (wasActive && announce && !isSleepMode) {
    setBubble(
      activePersona === "jarvis"
        ? "Live link closed, sir. Standing by."
        : "Live call ended. Talk anytime.",
      "neutral",
      false
    );
  }
}

if (btnLive) {
  btnLive.addEventListener("click", () => {
    if (liveModeActive) stopLiveVoiceCall(true);
    else startLiveVoiceCall();
  });
}
if (optLiveMode) {
  optLiveMode.addEventListener("change", () => {
    if (optLiveMode.checked && !liveModeActive) startLiveVoiceCall();
    else if (!optLiveMode.checked && liveModeActive) stopLiveVoiceCall(true);
  });
}

window.frierenAPI.onLiveState((st) => {
  if (!st?.active && liveModeActive) {
    setLiveUiState(false);
    stopLivePlayback();
    stopLiveMic();
    if (st?.reason === "closed") {
      setBubble(
        activePersona === "jarvis"
          ? "Live session timed out after inactivity, sir."
          : "Live call paused after inactivity.",
        "neutral",
        false
      );
    }
  }
});
window.frierenAPI.onLiveAudio((b64) => {
  if (liveModeActive) scheduleLivePcm24k(b64);
});
window.frierenAPI.onLiveTranscript((payload) => {
  if (!liveModeActive || !payload?.text) return;
  if (payload.source === "user") {
    transcriptPill.textContent = payload.text;
    transcriptPill.classList.remove("hidden");
  } else if (payload.source === "model") {
    transcriptPill.classList.add("hidden");
    setBubble(payload.text, activeMood || "neutral", false);
  }
});
window.frierenAPI.onLiveInterrupted(() => {
  stopLivePlayback();
});
window.frierenAPI.onLiveTurnComplete(() => {
  if (liveTurnResetTimer) clearTimeout(liveTurnResetTimer);
  liveTurnResetTimer = setTimeout(() => {
    if (!liveActiveSources.length) {
      isAudioPlaying = false;
      isSpeakingActive = false;
      talkTimer = 0;
    }
  }, 400);
});
window.frierenAPI.onLiveAction((payload) => {
  if (!payload) return;
  if (payload.mood) {
    activeMood = payload.mood;
    moodTag.textContent = payload.mood;
    if (builtinAvatar) builtinAvatar.setMood(payload.mood);
    if (jarvisCore) jarvisCore.setMood(payload.mood);
  }
  if (payload.action) triggerAction(payload.action, 2.8);
});
window.frierenAPI.onLiveError((msg) => {
  if (!liveModeActive) return;
  setBubble(
    `Live error (${String(msg || "disconnected").slice(0, 80)}). Falling back to normal chat.`,
    "sad",
    false
  );
  setLiveUiState(false);
  stopLivePlayback();
  stopLiveMic();
});
