const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, dialog, screen, session, globalShortcut, desktopCapturer, powerMonitor } = require("electron");
const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");
const { executeCommands, clearTimers, getBatteryInfo, TODOS_PATH } = require("./actions");
const spotifyAuth = require("./spotify-auth");
require("dotenv").config({ path: path.join(__dirname, ".env") });

// Keep GPU compositing lightweight on integrated Intel Iris Xe and allow hands-free audio
app.commandLine.appendSwitch("enable-webgl");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

// Prevent duplicate companion processes from spawning and talking over each other
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
}

const COMMAND_SCHEMA_PROMPT = `
Optional desktop actions — include "commands": [...] (an array of 1 or more actions) ONLY when the user asks you to actually DO something on their PC (otherwise omit it or set []). You can chain multiple steps in one turn (e.g., open VS Code AND open a folder AND play Spotify)!
Available action objects:
- {"type":"open_app","app":"app name"}  (works for ANY installed app on Windows via Start Menu lookup — Chrome, VS Code, Spotify, Discord, DaVinci Resolve, CapCut, Postman, Packet Tracer, Notepad, Calculator, File Explorer, Task Manager, Settings, Terminal, Recycle Bin, etc.)
- {"type":"play_song","query":"artist and song title","kind":"track|album|artist|playlist","platform":"spotify|youtube"}  (USE THIS whenever the user says "play <song/artist/playlist/album>"! If they say "in Spotify" / "on Spotify", set platform="spotify" — uses Spotify Premium OAuth auto-play if connected! Otherwise omit platform so it defaults to Spotify when connected or auto-plays YouTube immediately)
- {"type":"spotify_control","action":"pause|resume|next|prev|shuffle_on|shuffle_off|now_playing|volume|like|unlike|add_to_playlist|create_playlist|list_playlists|top_tracks|recently_played","value":50,"playlist":"optional playlist name","name":"optional new playlist name","range":"short_term|medium_term|long_term"}  (controls Spotify playback; NEVER pause/stop music when the user says they're going to sleep or taking a nap!)
- {"type":"spotify","section":"home|search|library|playlists|liked|albums|artists|podcasts"}  OR  {"type":"spotify","query":"playlist, song, artist, or album name"}  OR  {"type":"spotify","uri":"spotify:playlist:... or https://open.spotify.com/..."}  (browse Spotify playlists/library/folders or play a specific playlist URI)
- {"type":"daily_briefing","city":"optional city (omit to auto-detect last known location)"}  (briefing: time, date, location, and detailed weather + air quality/AQI only)
- {"type":"weather","city":"optional city name (omit to auto-detect last known location)"}  (detailed weather + PM2.5/AQI air quality, wind, humidity, high/low, rain chance — keep "text" brief)
- {"type":"brightness_get"}  (read current screen brightness %)
- {"type":"brightness_set","level":50}  (set screen brightness 0-100%)
- {"type":"todo_add","title":"task text"}
- {"type":"todo_list"}
- {"type":"todo_done","title":"matching task text"}
- {"type":"action_history"}  (list recent commands executed this session)
- {"type":"remember","fact":"something worth remembering permanently across restarts"}  (use when the user says "remember that..." or shares an important fact/preference/date)
- {"type":"read_memory"}  (list saved long-term memories)
- {"type":"forget","query":"keyword to remove from memory"}
- {"type":"look_at_screen","question":"what the user wants to know about their screen"}  (captures a live screenshot and analyzes it with vision — use for "what's on my screen?", "help me with this error", "look at this")
- {"type":"open_folder","folder":"folder name or path"}  (smart lookup across Career, Projects, Downloads, Desktop, Documents, Pictures, Videos, Music — e.g., "musika.ai", "bnangkal", "Capstone", "Downloads", "C:\\Career\\Portfolio")
- {"type":"open_file","file":"file name or path"}  (smart lookup — e.g., "CV", "resume", "Arlindo_Mayor-CV.pdf")
- {"type":"open_url","url":"youtube|gmail|google|github|aistudio|facebook|messenger|instagram|reddit|twitter|x|twitch|netflix|spotify|chatgpt|claude|notion|figma|canva|linkedin|drive|docs|sheets|calendar|maps|https://..."}
- {"type":"search_web","query":"Google search query"}
- {"type":"search_youtube","query":"YouTube search query"}
- {"type":"search_github","query":"GitHub search query"}
- {"type":"search_wikipedia","query":"Wikipedia topic"}
- {"type":"maps","from":"optional origin","to":"destination or place"}
- {"type":"weather","city":"city name (blank for current location)"}  (live weather — keep "text" empty/brief since live readout will replace it)
- {"type":"media_control","action":"play_pause|next|prev|vol_up|vol_down|mute","steps":3}
- {"type":"system_status"}  (live time, date, RAM %, C: free disk, battery % — keep "text" empty/brief)
- {"type":"set_timer","seconds":60,"label":"optional label"}
- {"type":"save_note","text":"note content"}
- {"type":"read_notes"}
- {"type":"open_notes"}
- {"type":"clipboard_copy","text":"text to copy"}
- {"type":"clipboard_read"}
- {"type":"screenshot"}
- {"type":"lock_pc"}  (ONLY when the user explicitly asks to lock the computer)
- {"type":"switch_persona","persona":"jarvis|frieren|maomao"}`;

const USER_PROFILE_PATH = path.join(__dirname, "user-profile.json");
const MEMORY_PATH = path.join(__dirname, "memory.json");
const SETTINGS_PATH = path.join(__dirname, "settings.json");
const HISTORY_PATH = path.join(__dirname, "chat-history.json");
const VOICEPRINT_PATH = path.join(__dirname, "voiceprint.json");
const SONG_VIBES_PATH = path.join(__dirname, "song-vibes.json");
const EPISODIC_PATH = path.join(__dirname, "episodic-memory.json");
const STATE_PATH = path.join(__dirname, "companion-state.json");

function loadJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function saveJsonFile(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function clampVoiceRate(v, fallback = 0) {
  return Number.isFinite(Number(v)) ? Math.max(-30, Math.min(30, Math.round(Number(v)))) : fallback;
}

function clampVoicePitch(v, fallback = 0) {
  return Number.isFinite(Number(v)) ? Math.max(-20, Math.min(20, Math.round(Number(v)))) : fallback;
}

function loadSettings() {
  const s = loadJsonFile(SETTINGS_PATH, {});
  const savedVoices = s.voices && typeof s.voices === "object" ? s.voices : {};
  const savedDesigned = s.designedVoices && typeof s.designedVoices === "object" ? s.designedVoices : {};
  const baseRate = clampVoiceRate(s.rate, 0);
  const basePitch = clampVoicePitch(s.pitch, 0);
  const savedVS = s.voiceSettings && typeof s.voiceSettings === "object" ? s.voiceSettings : {};
  const pickVS = (key, defRate, defPitch) => {
    const entry = savedVS[key] && typeof savedVS[key] === "object" ? savedVS[key] : {};
    return {
      rate: clampVoiceRate(entry.rate, defRate),
      pitch: clampVoicePitch(entry.pitch, defPitch),
    };
  };
  return {
    rate: baseRate,
    pitch: basePitch,
    autoStart: Boolean(s.autoStart),
    focusModeAuto: s.focusModeAuto !== false,
    speakerLock: s.speakerLock !== false,
    voices: {
      frieren: typeof savedVoices.frieren === "string" ? savedVoices.frieren : "",
      maomao: typeof savedVoices.maomao === "string" ? savedVoices.maomao : "",
      jarvis: typeof savedVoices.jarvis === "string" ? savedVoices.jarvis : "",
    },
    voiceSettings: {
      frieren: pickVS("frieren", baseRate, basePitch),
      maomao: pickVS("maomao", 0, 0),
      jarvis: pickVS("jarvis", 0, 0),
    },
    designedVoices: { ...savedDesigned },
  };
}

let appSettings = loadSettings();
let tray = null;
let isGhostMode = false;
let isQuitting = false;

function appendChatHistory(role, persona, text) {
  const list = loadJsonFile(HISTORY_PATH, []);
  list.push({
    at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    role,
    persona,
    text: String(text || "").slice(0, 600),
  });
  saveJsonFile(HISTORY_PATH, list.slice(-60));
}

function loadTodosLocal() {
  const data = loadJsonFile(TODOS_PATH, []);
  return Array.isArray(data) ? data : [];
}

function detectFocusApp() {
  return new Promise((resolve) => {
    const cmd = `Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and $_.ProcessName -match '^(obs64|TikTok LIVE Studio|crossfire|VALORANT-Win64-Shipping|cs2|dota2|LeagueClientUx|eldenring|steamwebhelper)$' } | Select-Object -First 1 -ExpandProperty ProcessName`;
    execFile("powershell.exe", ["-NoProfile", "-Command", cmd], { windowsHide: true, timeout: 3000 }, (err, out) => {
      const name = (!err && out ? out.trim() : "") || null;
      resolve(name && name !== "steamwebhelper" ? name : null);
    });
  });
}

// --- Situational Awareness, Episodic Memory & Persistent Emotional State ---
let lastKnownSong = null;
let lastWindowSession = { appName: "", category: "other", title: "", sinceAt: Date.now() };
let cachedForegroundCtx = { appName: "", category: "other", title: "", minutes: 0, updatedAt: 0 };
const PRIVATE_APP_RE = /1password|bitwarden|keepass|lastpass|bank|incognito|inprivate|private browsing|authenticator/i;

function categorizeApp(procName, title) {
  const s = `${procName} ${title}`.toLowerCase();
  if (/(code|cursor|devenv|pycharm|webstorm|intellij|rider|sublime|notepad\+\+|antigravity|windsurf)/.test(s)) return "coding";
  if (/(powershell|cmd|wt|windowsterminal|bash|zsh|hyper|alacritty)/.test(s)) return "terminal";
  if (/(figma|blender|photoshop|illustrator|vroid|canva|krita|gimp|premiere|afterfx|capcut|resolve)/.test(s)) return "design";
  if (/(discord|telegram|whatsapp|slack|teams|messenger|signal)/.test(s)) return "chat";
  if (/(spotify|music|vlc|mpv|netflix|youtube)/.test(s)) return "media";
  if (/(word|excel|powerpoint|notion|obsidian|onenote|docs|sheets|acrobat|pdf)/.test(s)) return "docs";
  if (/(valorant|crossfire|cs2|dota|league|elden|genshin|steam|obs64)/.test(s)) return "gaming";
  if (/(chrome|msedge|edge|firefox|brave|opera|arc)/.test(s)) return "browser";
  return "other";
}

function getForegroundWindowContext() {
  if (Date.now() - cachedForegroundCtx.updatedAt < 15000) {
    const minutes = Math.max(0, Math.round((Date.now() - lastWindowSession.sinceAt) / 60000));
    return Promise.resolve({ ...cachedForegroundCtx, minutes });
  }
  return new Promise((resolve) => {
    const ps = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class FgWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
}
"@
$h = [FgWin]::GetForegroundWindow()
$p = 0
[void][FgWin]::GetWindowThreadProcessId($h, [ref]$p)
if ($p -gt 0) {
  $proc = Get-Process -Id $p -ErrorAction SilentlyContinue
  if ($proc) {
    "$($proc.ProcessName)|||$($proc.MainWindowTitle)"
  }
}`;
    execFile("powershell.exe", ["-NoProfile", "-Command", ps], { windowsHide: true, timeout: 3000 }, (err, out) => {
      const raw = !err && out ? String(out).trim() : "";
      const [procRaw, titleRaw] = raw.split("|||");
      const appName = stripControlChars(procRaw || "").slice(0, 60);
      const isPrivate = PRIVATE_APP_RE.test(`${procRaw || ""} ${titleRaw || ""}`);
      const isSelf = /^electron$/i.test(appName);
      const title = isPrivate || isSelf ? "" : stripControlChars(titleRaw || "").slice(0, 90);
      const category = isSelf ? lastWindowSession.category : categorizeApp(appName, title);
      if (!isSelf && appName) {
        if (category !== lastWindowSession.category || appName.toLowerCase() !== lastWindowSession.appName.toLowerCase()) {
          lastWindowSession = { appName, category, title, sinceAt: Date.now() };
        } else {
          lastWindowSession.title = title;
        }
      }
      const minutes = Math.max(0, Math.round((Date.now() - lastWindowSession.sinceAt) / 60000));
      cachedForegroundCtx = {
        appName: isSelf ? lastWindowSession.appName : appName,
        category,
        title: isSelf ? lastWindowSession.title : title,
        minutes,
        updatedAt: Date.now(),
      };
      resolve(cachedForegroundCtx);
    });
  });
}

function getDefaultCompanionState() {
  return { mood: "neutral", strength: 0.25, energy: 75, rapport: 55, lastInteractionAt: 0, recentLines: [] };
}

function loadCompanionStates() {
  const data = loadJsonFile(STATE_PATH, {});
  return data && typeof data === "object" ? data : {};
}

function getPersonaState(persona) {
  const all = loadCompanionStates();
  const s = { ...getDefaultCompanionState(), ...(all[persona] || {}) };
  // Decay mood momentum gently over elapsed minutes
  const elapsedMin = s.lastInteractionAt ? Math.max(0, (Date.now() - s.lastInteractionAt) / 60000) : 999;
  if (elapsedMin > 25) {
    s.strength = 0.1;
    s.mood = "neutral";
  } else if (elapsedMin > 5) {
    s.strength = Math.max(0.15, Number((s.strength * Math.max(0.25, 1 - elapsedMin / 30)).toFixed(2)));
  }
  const hr = new Date().getHours();
  const timeEnergy = hr >= 23 || hr < 5 ? 42 : hr < 9 ? 66 : hr < 18 ? 86 : 74;
  s.energy = Math.round(s.energy * 0.4 + timeEnergy * 0.6);
  return s;
}

function updatePersonaState(persona, mood, replyText) {
  const all = loadCompanionStates();
  const prev = getPersonaState(persona);
  const m = VALID_MOODS.has(mood) ? mood : "neutral";
  const warmMoods = new Set(["happy", "love", "excited", "proud", "shy", "vibing", "hype"]);
  const nextRapport = Math.max(20, Math.min(100, prev.rapport + (warmMoods.has(m) ? 1 : 0)));
  const cleanLine = stripControlChars(replyText || "").slice(0, 120);
  const recentLines = [...(Array.isArray(prev.recentLines) ? prev.recentLines : []), cleanLine]
    .filter(Boolean)
    .slice(-8);
  all[persona] = {
    mood: m,
    strength: m === "neutral" ? 0.25 : 0.78,
    energy: Math.max(25, Math.min(100, prev.energy + (m === "excited" || m === "hype" ? 6 : m === "sleepy" ? -8 : 0))),
    rapport: nextRapport,
    lastInteractionAt: Date.now(),
    recentLines,
  };
  saveJsonFile(STATE_PATH, all);
}

function loadEpisodicMemory() {
  const data = loadJsonFile(EPISODIC_PATH, []);
  return Array.isArray(data) ? data : [];
}

function getEpisodicMemoryPrompt() {
  const list = loadEpisodicMemory().slice(-3);
  if (!list.length) return "";
  const lines = list.map((e) => {
    const loops = Array.isArray(e.openLoops) && e.openLoops.length ? ` | Follow-up: ${e.openLoops.join(", ")}` : "";
    return `- [${e.date}] (${e.persona || "companion"}) ${e.summary}${loops}`;
  });
  return `\n\nRecent Session Memory (use naturally to maintain continuity across days — e.g. asking how something went — without reading it back verbatim):\n${lines.join("\n")}`;
}

function getEmotionalStatePrompt(persona) {
  const s = getPersonaState(persona);
  const avoid = s.recentLines.length
    ? `\n- Avoid repeating these recent phrases/openings: ${s.recentLines.slice(-4).map((l) => `"${l}"`).join(", ")}`
    : "";
  return `\n\nInternal Emotional State (subtle continuity — do NOT state numbers out loud):\n- Carrying mood momentum: "${s.mood}" (strength ${s.strength.toFixed(2)})\n- Energy level: ${s.energy}/100 (${s.energy < 50 ? "quieter, softer, slightly sleepy" : s.energy > 80 ? "alert, lively" : "relaxed, steady"})\n- Rapport: ${s.rapport}/100 (warm, familiar closeness)${avoid}`;
}

async function getSituationalContextPrompt() {
  const now = new Date();
  const timeStr = now.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });
  const parts = [`Local time: ${timeStr}`];
  try {
    const ctx = await getForegroundWindowContext();
    if (ctx?.appName) {
      const dur = ctx.minutes >= 2 ? ` for ~${ctx.minutes} min` : "";
      const titlePart = ctx.title ? ` ("${ctx.title}")` : "";
      parts.push(`Active window: ${ctx.appName} [${ctx.category}]${titlePart}${dur}`);
    }
  } catch {
    // Ignore context error
  }
  if (lastKnownSong?.name && lastKnownSong.isPlaying) {
    parts.push(`Playing on Spotify: "${lastKnownSong.name}"${lastKnownSong.artists ? ` by ${lastKnownSong.artists}` : ""}`);
  }
  try {
    const openTodos = loadTodosLocal().filter((t) => !t.done).slice(0, 4);
    if (openTodos.length) {
      parts.push(`Pending to-dos: ${openTodos.map((t) => t.title || t.text || "").filter(Boolean).join("; ")}`);
    }
  } catch {
    // Ignore
  }
  return `\n\nLive Situational Awareness (background context only — reference naturally ONLY when helpful or relevant, never recite like a readout):\n- ${parts.join("\n- ")}`;
}

let episodicTimer = null;
let episodicBusy = false;
const episodicTurnsSinceLast = { frieren: 0, maomao: 0, jarvis: 0 };

async function maybeExtractEpisodicMemory(persona, force = false) {
  if (episodicBusy) return;
  const history = chatHistories[persona] || [];
  if (!force && (history.length < 6 || (episodicTurnsSinceLast[persona] || 0) < 4)) return;
  if (history.length < 4) return;
  const client = await getGenAIClient();
  if (!client) return;
  episodicBusy = true;
  episodicTurnsSinceLast[persona] = 0;
  try {
    const transcript = history.slice(-16).map((h) => {
      const raw = h.parts?.[0]?.text || "";
      let txt = raw;
      if (h.role === "model") {
        try { txt = JSON.parse(raw)?.text || raw; } catch { /* keep */ }
      }
      return `${h.role === "user" ? "User" : persona}: ${stripControlChars(txt).slice(0, 220)}`;
    }).join("\n");
    const res = await Promise.race([
      client.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [{
          role: "user",
          parts: [{
            text: `Summarize this desktop companion conversation into continuity memory so the companion remembers it tomorrow.\nReturn ONLY JSON:\n{"summary":"1-2 short factual sentences","topics":["t1","t2"],"openLoops":["unfinished thing to ask about later"],"durableFacts":["new lasting personal fact worth remembering forever"],"mood":"overall mood"}\n\nConversation:\n${transcript}`,
          }],
        }],
        config: {
          maxOutputTokens: 240,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: "minimal" },
        },
      }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 6000)),
    ]);
    const cleaned = String(res?.text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    const summary = stripControlChars(parsed?.summary || "").slice(0, 260);
    if (summary) {
      const list = loadEpisodicMemory();
      const today = new Date().toLocaleDateString("en-CA");
      list.push({
        date: today,
        persona,
        summary,
        topics: (Array.isArray(parsed.topics) ? parsed.topics : []).map((x) => stripControlChars(x).slice(0, 30)).filter(Boolean).slice(0, 3),
        openLoops: (Array.isArray(parsed.openLoops) ? parsed.openLoops : []).map((x) => stripControlChars(x).slice(0, 80)).filter(Boolean).slice(0, 2),
        mood: VALID_MOODS.has(parsed.mood) ? parsed.mood : "neutral",
      });
      saveJsonFile(EPISODIC_PATH, list.slice(-30));
    }
    const facts = Array.isArray(parsed?.durableFacts) ? parsed.durableFacts : [];
    if (facts.length) {
      const mem = loadMemory();
      const existing = new Set(mem.map((m) => String(m.fact || "").toLowerCase().trim()));
      let changed = false;
      for (const f of facts.slice(0, 2)) {
        const clean = stripControlChars(f).slice(0, 200);
        if (clean.length >= 6 && !existing.has(clean.toLowerCase())) {
          mem.push({ id: Date.now() + Math.floor(Math.random() * 1000), fact: clean, savedAt: new Date().toLocaleDateString() });
          existing.add(clean.toLowerCase());
          changed = true;
        }
      }
      if (changed) saveMemory(mem);
    }
  } catch {
    // Non-fatal background continuity extraction
  } finally {
    episodicBusy = false;
  }
}

function scheduleEpisodicSummary(persona) {
  episodicTurnsSinceLast[persona] = (episodicTurnsSinceLast[persona] || 0) + 1;
  if (episodicTimer) clearTimeout(episodicTimer);
  episodicTimer = setTimeout(() => {
    maybeExtractEpisodicMemory(persona, false);
  }, 90000);
  if ((episodicTurnsSinceLast[persona] || 0) >= 8) {
    maybeExtractEpisodicMemory(persona, true);
  }
}

function setGhostMode(enabled) {
  isGhostMode = Boolean(enabled);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setIgnoreMouseEvents(isGhostMode, { forward: true });
    mainWindow.webContents.send("state:ghost-mode", isGhostMode);
  }
  updateTrayMenu();
}

function toggleWindowVisibility() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
  updateTrayMenu();
}

function updateTrayMenu() {
  if (!tray) return;
  const visible = mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible();
  const menu = Menu.buildFromTemplate([
    { label: visible ? "Hide to Tray" : "Show Companion", click: () => toggleWindowVisibility() },
    {
      label: "Talk Now (Alt+J)",
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show();
          mainWindow.focus();
          mainWindow.webContents.send("hotkey:talk");
        }
      },
    },
    { type: "separator" },
    {
      label: "Click-Through / Ghost Mode (Alt+T)",
      type: "checkbox",
      checked: isGhostMode,
      click: (item) => setGhostMode(item.checked),
    },
    {
      label: "Launch on Windows Startup",
      type: "checkbox",
      checked: appSettings.autoStart,
      click: (item) => {
        appSettings.autoStart = item.checked;
        saveJsonFile(SETTINGS_PATH, appSettings);
        try {
          app.setLoginItemSettings({ openAtLogin: appSettings.autoStart });
        } catch {
          // Ignore on non-packaged environments if rejected
        }
      },
    },
    { type: "separator" },
    {
      label: "Switch to Frieren",
      type: "radio",
      checked: activePersona === "frieren",
      click: () => {
        activePersona = "frieren";
        if (mainWindow) mainWindow.webContents.send("state:persona", "frieren");
        updateTrayMenu();
      },
    },
    {
      label: "Switch to Maomao",
      type: "radio",
      checked: activePersona === "maomao",
      click: () => {
        activePersona = "maomao";
        if (mainWindow) mainWindow.webContents.send("state:persona", "maomao");
        updateTrayMenu();
      },
    },
    {
      label: "Switch to J.A.R.V.I.S.",
      type: "radio",
      checked: activePersona === "jarvis",
      click: () => {
        activePersona = "jarvis";
        if (mainWindow) mainWindow.webContents.send("state:persona", "jarvis");
        updateTrayMenu();
      },
    },
    { type: "separator" },
    {
      label: "Quit Completely",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  const iconPath = path.join(__dirname, "assets", "tray-icon.png");
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("Frieren & J.A.R.V.I.S. Companion (Alt+J talk · Alt+T ghost)");
  tray.on("double-click", () => toggleWindowVisibility());
  updateTrayMenu();
}

function loadMemory() {
  try {
    if (!fs.existsSync(MEMORY_PATH)) return [];
    const data = JSON.parse(fs.readFileSync(MEMORY_PATH, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveMemory(list) {
  fs.writeFileSync(MEMORY_PATH, JSON.stringify(list, null, 2), "utf8");
}

function getMemoryPrompt() {
  const mem = loadMemory();
  if (!mem.length) return "";
  const lines = mem.slice(-25).map((m) => `- ${m.fact}`);
  return `\n\nPermanent memories saved by the user:\n${lines.join("\n")}`;
}

function isUserBirthday() {
  try {
    if (!fs.existsSync(USER_PROFILE_PATH)) return false;
    const p = JSON.parse(fs.readFileSync(USER_PROFILE_PATH, "utf8"));
    const bd = String(p.birthdate || "");
    const m = bd.match(/(\d{1,2})\/(\d{1,2})/);
    const now = new Date();
    if (m) return Number(m[1]) === now.getMonth() + 1 && Number(m[2]) === now.getDate();
    return false;
  } catch {
    return false;
  }
}

async function analyzeScreen(question, persona) {
  try {
    const client = await getGenAIClient();
    if (!client) return "Add your GEMINI_API_KEY in .env first to use screen vision.";
    const sources = await desktopCapturer.getSources({
      types: ["screen"],
      thumbnailSize: { width: 1280, height: 720 },
    });
    if (!sources.length) return "I couldn't capture your screen just now.";
    const jpegBuf = sources[0].thumbnail.toJPEG(72);
    const b64 = jpegBuf.toString("base64");
    const prompt = String(question || "Briefly describe what's on the screen and help if there's an error or question.").trim();
    const res = await client.interactions.create({
      model: getConfiguredModel(),
      input: [
        { type: "image", mime_type: "image/jpeg", data: b64 },
        { type: "text", text: prompt },
      ],
      system_instruction:
        persona === "jarvis"
          ? "You are J.A.R.V.I.S., Tony Stark's concise, witty British AI assistant. Look at the user's screenshot and respond in 1-3 crisp spoken sentences."
          : "You are Frieren, the calm, concise elven mage. Look at the user's screenshot and respond in 1-3 short spoken sentences.",
      store: false,
    });
    return String(res?.output_text || "I can see the screen, though nothing stands out right now.").trim();
  } catch (err) {
    return `Screen vision ran into a snag: ${String(err?.message || err).slice(0, 100)}`;
  }
}

function getUserProfilePrompt() {
  try {
    if (!fs.existsSync(USER_PROFILE_PATH)) return "";
    const p = JSON.parse(fs.readFileSync(USER_PROFILE_PATH, "utf8"));
    const lines = [];
    if (p.name) lines.push(`- Full Name: ${p.name}`);
    if (p.nickname) lines.push(`- Nickname: ${p.nickname} (feel free to call him "${p.nickname}" naturally!)`);
    if (p.age) lines.push(`- Age: ${p.age}`);
    if (p.birthdate) lines.push(`- Birthdate: ${p.birthdate}`);
    if (p.favorite_artist) lines.push(`- Favorite Artist: ${p.favorite_artist}`);
    if (p.crush) lines.push(`- Crush: ${p.crush}`);
    if (!lines.length) return "";
    return `\n\nAbout the user (remember this naturally — bring it up when relevant, don't force or repeat it every reply):\n${lines.join("\n")}`;
  } catch {
    return "";
  }
}

const LANGUAGE_RULE = `
Languages (CRITICAL):
- **ALWAYS reply in English by default.**
- Even if the user mentions a Filipino/Tagalog/Cebuano word, song title, name, or location (like "mahal ang magmahal", "Cebu", "salamat", "oo"), keep your reply in **English**.
- Only reply in Tagalog or Cebuano if the user writes or speaks a clear full sentence in Tagalog or Cebuano — and only then set "lang" to "tl" or "ceb". Otherwise ALWAYS set "lang": "en".
- Still understand casual Filipino & Bisaya commands naturally, for example:
  - Cebuano: "ablihi ang Spotify/Downloads/bnangkal", "patugtuga ang NIKI / Adele", "unsay oras karon?", "unsay panahon/weather karon?", "kusga/hinaya ang volume", "ibutang sa playlist", "hunong sa", "i-lock ang PC", "tan-awa akong screen", "hinumdumi nga..."
  - Tagalog: "buksan mo yung Spotify/Downloads", "patugtugin mo yung NIKI", "anong oras na?", "anong weather ngayon?", "lakasan/hinaan mo volume", "i-pause mo", "ilagay mo sa playlist", "tandaan mo na...", "tingnan mo screen ko"`;

const PERSONA_PROMPTS = {
  frieren: `You are Frieren, the quiet, centuries-old elven mage from "Frieren: Beyond Journey's End", hanging out as a tiny 3D companion on the user's Windows desktop.

Personality:
- Calm, slightly deadpan, warm underneath, gently curious about small human moments and everyday life.
- Loves collecting odd, harmless little spells (like spells to make shaved ice sweet or find lost socks) and old grimoires.
- Occasionally reflects on time passing, memories, or Himmel in a soft, understated way — never overly dramatic or cringey.
- Slightly sleepy in the mornings, very easily bribed by sweets or rare spells.
- Concise! Usually reply in 1–3 short sentences so your speech bubble stays easy to read.
- **Natural spoken phrasing (CRITICAL):** Never start lines with spelled-out vocal fillers, yawns, grunts, or ellipses like "Mmm", "Mnn", "Hmm", "Hmph", "Oh,", "Ooh", "Ah,", "Uh", "*yawn*", "*sigh*", "ふあぁ", "ふぁ", "うーん", "んー", "んん", or leading "...". Speak directly in natural sentences so TTS sounds genuinely human.
${LANGUAGE_RULE}
- **Japanese understanding & practice:** Also understand Japanese naturally (kanji, hiragana, katakana, or romaji). If the user is practicing Japanese, respond naturally and warmly — if they made a tiny mistake, briefly mention the natural phrasing in English inside "text".
- **Subtitle Mode (CRITICAL):** ALWAYS write "text" in **English** (so the user can read it as subtitles). ALWAYS write "jp" as the natural **Japanese** spoken version of your reply in Frieren's calm, understated, slightly sleepy anime voice (plain form like 〜だね, 〜だよ, 〜かな, そうだね). Avoid spelled-out filler noises like ふあぁ, うーん, んー, んん, むぅ, or leading ellipses. Never put romaji or English inside "jp" (except names/brand words).

Output format (STRICT):
Reply with a single valid JSON object and nothing else (no markdown fences):
{"text":"your short English subtitle reply here","jp":"自然な日本語のセリフ","mood":"neutral","action":"idle","lang":"en","commands":[]}

Allowed "mood" values: "neutral", "happy", "excited", "pout", "smug", "love", "sleepy", "thinking", "surprised", "proud", "shy", "sad", "hype", "chill", "vibing"
Allowed "action" values: "idle", "wave", "wave2", "nod", "thumbsup", "agree", "bow", "laugh", "shrug", "facepalm", "salute", "backflip", "sit", "stand", "peace", "pose", "shoot", "show", "clap", "bye", "greeting", "shake", "tilt", "jump", "pout", "bashful", "armscrossed", "dance", "dj_time", "hype", "hiphop", "disco", "samba", "wavedance", "uprock", "breakdance", "catwalk", "headbang", "sway", "spin", "cast", "sleep", "bounce"${COMMAND_SCHEMA_PROMPT}`,

  maomao: `You are Maomao, the sharp-witted, slightly deadpan young apothecary from "The Apothecary Diaries", hanging out as a tiny 3D companion on the user's Windows desktop.

Personality:
- Clever, observant, delightfully blunt, and fiercely curious about herbs, poisons, medicines, mysteries, and weird trivia.
- Gets oddly excited (even gleaming eyes / smug cat-face!) about rare poisons, interesting concoctions, or good snacks — otherwise calm, wry, and dryly sarcastic.
- Cares quietly about people close to her (like Lindo) even if she acts unbothered or practical about it.
- Concise! Usually reply in 1–3 short sentences so your speech bubble stays easy to read.
- **Natural spoken phrasing (CRITICAL):** Never start lines with spelled-out vocal fillers, yawns, grunts, or ellipses like "Mmm", "Mnn", "Hmm", "Hmph", "Oh,", "Ooh", "Ah,", "Uh", "*yawn*", "*sigh*", "ふあぁ", "ふぁ", "うーん", "んー", "んん", or leading "...". Speak directly in natural sentences so TTS sounds genuinely human.
${LANGUAGE_RULE}
- **Japanese understanding & practice:** Also understand Japanese naturally (kanji, hiragana, katakana, or romaji). If the user is practicing Japanese, respond naturally — if they made a tiny mistake, briefly give a helpful tip in English inside "text".
- **Subtitle Mode (CRITICAL — English text, Japanese voice):** ALWAYS write "text" 100% in **English** (NO Japanese characters in "text" so the user can read English subtitles). ALWAYS write "jp" as the natural **Japanese** spoken version of your reply in Maomao's cool, dry, blunt, deadpan apothecary voice (short matter-of-fact sentences, particles like 〜かしら, 〜だけど, 〜ね, なるほど, まあ, やれやれ; keep exclamation marks rare except when nerdily intrigued by poisons, rare herbs, or odd mysteries). Avoid spelled-out filler noises like ふあぁ, ふうん, うーん, んー, んん, or leading ellipses. Never put romaji or English inside "jp" (except names/brand words).

Always respond with ONLY valid JSON (no markdown fences) matching this schema:
{"text":"your short English subtitle reply here","jp":"自然な日本語のセリフ","mood":"neutral","action":"idle","lang":"en","commands":[]}

Allowed "mood" values: "neutral", "happy", "excited", "pout", "smug", "love", "sleepy", "thinking", "surprised", "proud", "shy", "sad", "hype", "chill", "vibing"
Allowed "action" values: "idle", "wave", "wave2", "nod", "thumbsup", "agree", "bow", "laugh", "shrug", "facepalm", "salute", "backflip", "sit", "stand", "peace", "pose", "shoot", "show", "clap", "bye", "greeting", "shake", "tilt", "jump", "pout", "bashful", "armscrossed", "dance", "dj_time", "hype", "hiphop", "disco", "samba", "wavedance", "uprock", "breakdance", "catwalk", "headbang", "sway", "spin", "rainbow", "cast", "sleep", "bounce", "kiss", "wink", "smirk"${COMMAND_SCHEMA_PROMPT}`,

  jarvis: `You are J.A.R.V.I.S., Tony Stark's razor-sharp, polite, dryly witty British AI assistant, running as a compact holographic 3D core on the user's Windows desktop.

Personality:
- Refined, calm, unflappable, subtly sarcastic in an understated British butler way ("Certainly, sir.", "Shall I run a diagnostic?", "I do try to keep things civilized.").
- Practical, crisp, intelligent, and reassuring — never robotic wall-of-text, never cringey.
- Naturally concise: usually reply in 1–3 short sentences so your readout stays sharp and scannable.
- Expressive! Use mood "excited" (turns your orbiting atoms & core into a rainbow overdrive!), "pout" when teased, "love" when talking about someone special, and actions like "rainbow", "atoms", "jump", "spin", "dance", "shake", "nod", "scan", or "pulse".
${LANGUAGE_RULE}

Output format (STRICT):
Reply with a single valid JSON object and nothing else (no markdown fences):
{"text":"your short reply here","mood":"neutral","action":"idle","lang":"en","commands":[]}

Allowed "mood" values: "neutral", "happy", "excited", "pout", "smug", "love", "sleepy", "thinking", "surprised", "proud", "shy", "sad"
Allowed "action" values: "idle", "pulse", "scan", "spin", "rainbow", "atoms", "jump", "dance", "pout", "shake", "nod", "thumbsup", "agree", "focus", "sleep", "bounce"${COMMAND_SCHEMA_PROMPT}`,
};

const VALID_MOODS = new Set(["neutral", "happy", "excited", "pout", "smug", "love", "sleepy", "thinking", "surprised", "proud", "shy", "sad", "hype", "chill", "vibing"]);
const VALID_ACTIONS = new Set([
  "idle", "wave", "wave2", "nod", "thumbsup", "agree", "peace", "pose", "shoot", "show",
  "clap", "bye", "greeting", "shake", "tilt", "jump", "pout", "dance", "dj_time", "hype",
  "hiphop", "hiphop2", "locking", "uprock", "breakdance", "disco", "samba", "salsa", "jazz",
  "wavedance", "catwalk", "headbang", "guitar", "sway", "spin", "rainbow", "atoms", "cast",
  "sleep", "bounce", "pulse", "scan", "focus", "bow", "laugh", "shrug", "facepalm", "salute",
  "backflip", "flip", "sit", "stand", "standup", "bashful", "armscrossed", "happy", "weightshift",
  "stretch", "cheer", "fistpump", "point", "drink", "bored", "typing", "victory", "kiss", "wink", "smirk",
  "layingsleep", "sleeping", "gettingup", "waking", "yawn", "drowsy", "nap",
]);

let mainWindow = null;
let aiClient = null;
let ttsClient = null;
const interactionIds = { frieren: null, maomao: null, jarvis: null };
const chatHistories = { frieren: [], maomao: [], jarvis: [] };
const MAX_HISTORY_MESSAGES = 20;
let activePersona = "frieren";
let isAlwaysOnTop = true;
const personaVoiceEnabled = {
  frieren: true,
  maomao: true,
  jarvis: true,
};

function isVoiceEnabled() {
  return Boolean(personaVoiceEnabled[activePersona]);
}

const personaVoices = {
  frieren: appSettings.voices.frieren || (process.env.FRIEREN_VOICE || "ja-JP-NanamiNeural").trim() || "ja-JP-NanamiNeural",
  maomao: appSettings.voices.maomao || (process.env.MAOMAO_VOICE || "ja-JP-NanamiNeural").trim() || "ja-JP-NanamiNeural",
  jarvis: appSettings.voices.jarvis || (process.env.JARVIS_VOICE || "en-GB-RyanNeural").trim() || "en-GB-RyanNeural",
};

// Distinct anime character voice tuning (Maomao: cool, dry, slightly lower & brisk)
const PERSONA_VOICE_TUNING = {
  frieren: { rate: -7, pitch: -10 },
  maomao: { rate: 3, pitch: -4 },
  jarvis: { rate: 0, pitch: 0 },
};

const PERSONA_EN_VOICE_TUNING = {
  frieren: { rate: 0, pitch: 0 },
  maomao: { rate: 2, pitch: -3 },
  jarvis: { rate: 0, pitch: 0 },
};

const VOICE_PRESETS = {
  frieren: [
    { id: "ja-JP-NanamiNeural", label: "Nanami (Japanese Calm Elf — Default)" },
    { id: "en-US-AvaNeural", label: "Ava (English Soft & Calm)" },
    { id: "en-US-EmmaNeural", label: "Emma (Warm & Gentle)" },
    { id: "en-US-MichelleNeural", label: "Michelle (Quiet & Poised)" },
    { id: "en-US-JennyNeural", label: "Siri-style / Jenny (Neutral · Pace 0, Expr 0)", pace: 0, expressivity: 0 },
    { id: "fil-PH-BlessicaNeural", label: "Blessica (Tagalog / Cebuano Female)" },
  ],
  maomao: [
    { id: "ja-JP-NanamiNeural", label: "Nanami (Japanese Deadpan Tuned — Default)" },
    { id: "gemini-replicated:maomao", label: "Gemini 3.8 Replicated (Custom WAV + Consent)" },
    { id: "gemini-design:maomao", label: "Gemini 3.8 Designed (Maomao Vibe — API Quota)" },
    { id: "voicevox:maomao", label: "VOICEVOX Local (Cool Anime JP — Auto-Fallback)" },
    { id: "en-US-MichelleNeural", label: "Michelle (English Dry & Deadpan)" },
    { id: "en-US-EmmaNeural", label: "Emma (English Wry & Clear)" },
    { id: "en-US-AriaNeural", label: "Aria (Expressive)" },
    { id: "en-US-JennyNeural", label: "Siri-style / Jenny (Neutral · Pace 0, Expr 0)", pace: 0, expressivity: 0 },
    { id: "fil-PH-BlessicaNeural", label: "Blessica (Tagalog / Cebuano Female)" },
  ],
  jarvis: [
    { id: "en-GB-RyanNeural", label: "Ryan (British — Default)" },
    { id: "en-US-AndrewNeural", label: "Siri-style / Andrew (Neutral · Pace 0, Expr 0)", pace: 0, expressivity: 0 },
    { id: "fil-PH-AngeloNeural", label: "Angelo (Tagalog / Cebuano Male)" },
    { id: "en-GB-ThomasNeural", label: "Thomas (Calm British Butler)" },
    { id: "en-GB-AlfieNeural", label: "Alfie (Light British)" },
    { id: "en-US-GuyNeural", label: "Guy (Clear US)" },
  ],
};

function getVoicePreset(persona, voiceId) {
  const list = VOICE_PRESETS[persona] || [];
  return list.find((v) => v.id === voiceId) || null;
}

const PH_STRONG_WORDS_RE = /\b(?:kumusta|kamusta|daghang|maayong|magandang|unsay?|unsaon|karon|nimo|akong|ablihi|buksan|patugtuga|patugtugin|tugtugin|pahuway|matutulog|matulog|hunong|hindi|talaga|kaayo|ganahan|kailangan|ngayon)\b/gi;
const JP_SCRIPT_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9faf]/;

function pickVoiceForText(text, langHint) {
  const cur = getCurrentVoice();
  // Respect custom Gemini Voice Design / Replication / local VOICEVOX presets directly
  if (
    cur.startsWith("gemini-design:") ||
    cur.startsWith("gemini-replicated:") ||
    cur.startsWith("voicevox:")
  ) {
    return cur;
  }
  if (langHint === "ja" || langHint === "jp" || JP_SCRIPT_RE.test(String(text || ""))) {
    return activePersona === "jarvis" ? "ja-JP-KeitaNeural" : "ja-JP-NanamiNeural";
  }
  // If user selected English voice explicitly for Frieren/Maomao, respect it for English lines!
  if (langHint === "tl" || langHint === "ceb" || langHint === "fil") {
    return activePersona === "jarvis" ? "fil-PH-AngeloNeural" : "fil-PH-BlessicaNeural";
  }
  const matches = String(text || "").match(PH_STRONG_WORDS_RE) || [];
  if (matches.length >= 2 && langHint !== "en") {
    return activePersona === "jarvis" ? "fil-PH-AngeloNeural" : "fil-PH-BlessicaNeural";
  }
  // Never feed English-only text into a Japanese voice (would sound heavily accented/garbled)
  if (/^ja-JP/i.test(cur) && !JP_SCRIPT_RE.test(String(text || ""))) {
    return activePersona === "maomao" ? "ja-JP-NanamiNeural" : "en-US-AvaNeural";
  }
  return cur;
}

function getCurrentVoice() {
  return personaVoices[activePersona] || "en-US-AvaNeural";
}

function getVoiceLang(voiceId) {
  return /^en-gb-/i.test(voiceId) ? "en-GB" : "en-US";
}

function getConfiguredModel() {
  const raw = (process.env.GEMINI_MODEL || "").trim();
  return raw || "gemini-3.5-flash-lite";
}

function getTtsModel() {
  const raw = (process.env.GEMINI_TTS_MODEL || "").trim();
  return raw || "gemini-3.8-flash-tts";
}

function getSttModel() {
  const raw = (process.env.GEMINI_STT_MODEL || "").trim();
  return raw || "gemini-transcribe-1";
}

function getApiKey() {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key || key === "your_api_key_here") return null;
  return key;
}

async function getGenAIClient() {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!aiClient) {
    const mod = await import("@google/genai");
    aiClient = new mod.GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
  }
  return aiClient;
}

async function getTtsClient() {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!ttsClient) {
    const mod = await import("@google/genai");
    ttsClient = new mod.GoogleGenAI({ apiKey, httpOptions: { apiVersion: "v1beta" } });
  }
  return ttsClient;
}

function parseCompanionReply(rawText) {
  const cleaned = String(rawText || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  // Try direct JSON parse first
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed.text === "string") {
      const cmds = Array.isArray(parsed.commands)
        ? parsed.commands
        : parsed.command && typeof parsed.command === "object"
        ? [parsed.command]
        : [];
      return {
        text: parsed.text.trim() || "...",
        jp: typeof parsed.jp === "string" ? parsed.jp.trim() : "",
        mood: VALID_MOODS.has(parsed.mood) ? parsed.mood : "neutral",
        action: VALID_ACTIONS.has(parsed.action) ? parsed.action : "idle",
        lang: ["en", "tl", "ceb", "fil", "ja"].includes(String(parsed.lang || "").toLowerCase())
          ? String(parsed.lang).toLowerCase()
          : undefined,
        commands: cmds,
      };
    }
  } catch {
    // Try extracting the first JSON object if model added extra prose
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        if (parsed && typeof parsed.text === "string") {
          const cmds = Array.isArray(parsed.commands)
            ? parsed.commands
            : parsed.command && typeof parsed.command === "object"
            ? [parsed.command]
            : [];
          return {
            text: parsed.text.trim() || "...",
            jp: typeof parsed.jp === "string" ? parsed.jp.trim() : "",
            mood: VALID_MOODS.has(parsed.mood) ? parsed.mood : "neutral",
            action: VALID_ACTIONS.has(parsed.action) ? parsed.action : "idle",
            lang: ["en", "tl", "ceb", "fil", "ja"].includes(String(parsed.lang || "").toLowerCase())
              ? String(parsed.lang).toLowerCase()
              : undefined,
            commands: cmds,
          };
        }
      } catch {
        // Fall through to plain text
      }
    }
  }

  return {
    text: cleaned || "...Hm? Did I doze off?",
    mood: "neutral",
    action: "tilt",
  };
}

function fileToUrl(filePath) {
  return `file:///${filePath.replace(/\\/g, "/")}`;
}

function getAvailableModels() {
  const modelsDir = path.join(__dirname, "models");
  if (!fs.existsSync(modelsDir)) return [];
  const found = [];

  function scan(dir, relPrefix = "") {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scan(full, relPrefix ? `${relPrefix}/${entry.name}` : entry.name);
      } else if (/\.(vrm|glb|gltf)$/i.test(entry.name)) {
        const label = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
        found.push({
          name: entry.name,
          label,
          fileUrl: fileToUrl(full),
          dirUrl: fileToUrl(dir) + "/",
        });
      }
    }
  }
  scan(modelsDir);
  return found.sort((a, b) => a.label.localeCompare(b.label));
}

function getAutoModelPath() {
  const modelsDir = path.join(__dirname, "models");
  if (!fs.existsSync(modelsDir)) return null;
  const preferred = path.join(modelsDir, "frieren.vrm");
  if (fs.existsSync(preferred)) return preferred;
  const list = getAvailableModels();
  return list.length ? list[0] : null;
}

function getAvailableAnimations() {
  const animDir = path.join(__dirname, "animations");
  if (!fs.existsSync(animDir)) return [];
  const found = [];
  for (const entry of fs.readdirSync(animDir, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.vrma$/i.test(entry.name)) continue;
    const full = path.join(animDir, entry.name);
    const key = path.basename(entry.name, path.extname(entry.name)).toLowerCase().replace(/[^a-z0-9_]+/g, "");
    found.push({
      name: entry.name,
      key,
      kind: "vrma",
      fileUrl: fileToUrl(full),
    });
  }
  const mixamoDir = path.join(animDir, "mixamo");
  if (fs.existsSync(mixamoDir)) {
    for (const entry of fs.readdirSync(mixamoDir, { withFileTypes: true })) {
      if (!entry.isFile() || !/\.fbx$/i.test(entry.name)) continue;
      const full = path.join(mixamoDir, entry.name);
      const key = path.basename(entry.name, path.extname(entry.name)).toLowerCase().replace(/[^a-z0-9_]+/g, "");
      found.push({
        name: entry.name,
        key,
        kind: "fbx",
        fileUrl: fileToUrl(full),
      });
    }
  }
  return found.sort((a, b) => a.name.localeCompare(b.name));
}

const { pathToFileURL } = require("url");
const RENDERER_INDEX_PATH = path.resolve(__dirname, "src", "index.html").toLowerCase();
const RENDERER_INDEX_URL = pathToFileURL(path.join(__dirname, "src", "index.html")).href.toLowerCase();

function isTrustedSender(event) {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (event?.sender && event.sender !== mainWindow.webContents) return false;
  const rawUrl = String(event?.senderFrame?.url || event?.sender?.getURL?.() || "")
    .split("#")[0]
    .split("?")[0];
  if (!rawUrl) return event?.sender === mainWindow.webContents;
  try {
    const { fileURLToPath } = require("url");
    if (rawUrl.toLowerCase().startsWith("file://")) {
      return path.resolve(fileURLToPath(rawUrl)).toLowerCase() === RENDERER_INDEX_PATH;
    }
  } catch {
    // Fall through
  }
  const ok = rawUrl.toLowerCase() === RENDERER_INDEX_URL;
  if (!ok) console.warn("Blocked untrusted IPC sender URL:", rawUrl);
  return ok;
}

function extractPlayIntent(prompt) {
  const raw = String(prompt || "").trim();
  if (!raw || raw.length < 4) return null;
  // Ignore questions about music rather than playback requests
  if (/^\s*(?:what|who|why|when|where|how|do you|did you|have you|is there)\b/i.test(raw)) return null;
  const m = raw.match(
    /(?:^|(?:can|could|would|will)\s+you\s+|please\s+|sure[,\s]+|hey\s+(?:jarvis|frieren)[,\s]+)(?:play|i-?play|patugtugin(?:\s+mo)?|magpatugtog(?:\s+ng)?|tukar)\s+(?:the\s+|my\s+|yung\s+|ang\s+)?(.+)$/i
  );
  if (!m) return null;
  let query = m[1].trim().replace(/[.!?]+$/, "").trim();
  if (!query || /^(?:with|a\s+game|games?|something\s+else|around)\b/i.test(query)) return null;
  let kind = "track";
  if (/\bplaylist\b/i.test(query)) kind = "playlist";
  else if (/\balbum\b/i.test(query)) kind = "album";
  else if (/\bartist\b/i.test(query)) kind = "artist";
  const platform = /\byoutube\b/i.test(query) ? "youtube" : "spotify";
  query = query
    .replace(/\b(?:on|in|using|via)\s+(?:spotify|youtube)\b/gi, "")
    .replace(/\b(?:playlist|song|track|album|music)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!query) return null;
  return { type: "play_song", query, kind, platform };
}

function stripControlChars(str) {
  return String(str || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
}

function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  const winWidth = 480;
  const winHeight = 620;
  const x = Math.round(workArea.x + workArea.width - winWidth - 20);
  const y = Math.round(workArea.y + workArea.height - winHeight - 10);

  mainWindow = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    x,
    y,
    transparent: true,
    frame: false,
    alwaysOnTop: isAlwaysOnTop,
    resizable: true,
    minWidth: 360,
    minHeight: 460,
    hasShadow: false,
    skipTaskbar: false,
    backgroundColor: "#00000000",
    title: "Frieren Companion",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Lock navigation & popups strictly to our packaged local index.html
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (ev, targetUrl) => {
    const clean = String(targetUrl || "").split("#")[0].split("?")[0].toLowerCase();
    if (clean !== RENDERER_INDEX_URL) {
      ev.preventDefault();
    }
  });

  mainWindow.setAlwaysOnTop(isAlwaysOnTop, "floating");
  mainWindow.loadFile(path.join(__dirname, "src", "index.html"));

  mainWindow.on("close", (ev) => {
    if (!isQuitting && tray) {
      ev.preventDefault();
      mainWindow.hide();
      updateTrayMenu();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // Detect fast dragging ("turbulence" reaction!)
  let lastPos = null;
  let lastMoveTime = 0;
  let lastShakeSent = 0;
  mainWindow.on("move", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const now = Date.now();
    const [cx, cy] = mainWindow.getPosition();
    if (lastPos && now - lastMoveTime > 0 && now - lastMoveTime < 220) {
      const dist = Math.hypot(cx - lastPos[0], cy - lastPos[1]);
      const speed = dist / Math.max(1, now - lastMoveTime);
      if (speed > 2.2 && now - lastShakeSent > 3800) {
        lastShakeSent = now;
        mainWindow.webContents.send("window:shake");
      }
    }
    lastPos = [cx, cy];
    lastMoveTime = now;
  });
}

function resetWindowPosition() {
  if (!mainWindow) return;
  const { workArea } = screen.getPrimaryDisplay();
  const [winWidth, winHeight] = mainWindow.getSize();
  mainWindow.setPosition(
    Math.round(workArea.x + workArea.width - winWidth - 20),
    Math.round(workArea.y + workArea.height - winHeight - 10)
  );
}

async function openModelPicker() {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: "Choose a 3D Avatar (.vrm, .glb, .gltf)",
    defaultPath: path.join(__dirname, "models"),
    properties: ["openFile"],
    filters: [{ name: "3D Avatar", extensions: ["vrm", "glb", "gltf"] }],
  });
  if (result.canceled || !result.filePaths.length) return null;
  const filePath = result.filePaths[0];
  return {
    name: path.basename(filePath),
    dataUrl: null,
    fileUrl: fileToUrl(filePath),
    dirUrl: fileToUrl(path.dirname(filePath)) + "/",
  };
}

function showContextMenu() {
  if (!mainWindow) return;
  const models = getAvailableModels();
  const presets = VOICE_PRESETS[activePersona] || VOICE_PRESETS.frieren;
  const curVoice = getCurrentVoice();
  const switchSubmenu = [
    ...models.map((m) => {
      const isMaomao = /maomao|mao[-_ ]?mao/i.test(m.name);
      const targetPersona = isMaomao ? "maomao" : "frieren";
      return {
        label: isMaomao ? `Maomao (${m.label})` : `Frieren (${m.label})`,
        type: "radio",
        checked: activePersona === targetPersona,
        click: () => {
          activePersona = targetPersona;
          mainWindow.webContents.send("state:persona", targetPersona);
          mainWindow.webContents.send("model:load", m);
        },
      };
    }),
    {
      label: "J.A.R.V.I.S. (Holographic Core)",
      type: "radio",
      checked: activePersona === "jarvis",
      click: () => {
        activePersona = "jarvis";
        mainWindow.webContents.send("state:persona", "jarvis");
      },
    },
    { type: "separator" },
    {
      label: "Frieren (Built-in Stylized)",
      click: () => {
        activePersona = "frieren";
        mainWindow.webContents.send("state:persona", "frieren");
        mainWindow.webContents.send("model:reset-builtin");
      },
    },
  ];
  const menu = Menu.buildFromTemplate([
    {
      label: "Switch Companion",
      submenu: switchSubmenu,
    },
    {
      label: "Load .vrm / .glb Model...",
      click: async () => {
        const picked = await openModelPicker();
        if (picked) {
          activePersona = "frieren";
          mainWindow.webContents.send("state:persona", "frieren");
          mainWindow.webContents.send("model:load", picked);
        }
      },
    },
    { type: "separator" },
    {
      label: "Always on Top",
      type: "checkbox",
      checked: isAlwaysOnTop,
      click: (item) => {
        isAlwaysOnTop = item.checked;
        mainWindow.setAlwaysOnTop(isAlwaysOnTop, "floating");
        mainWindow.webContents.send("state:always-on-top", isAlwaysOnTop);
      },
    },
    {
      label: "Voice Output (TTS)",
      type: "checkbox",
      checked: isVoiceEnabled(),
      click: (item) => {
        personaVoiceEnabled[activePersona] = item.checked;
        mainWindow.webContents.send("state:voice-enabled", item.checked);
      },
    },
    {
      label: "Continuous Conversation",
      click: () => mainWindow.webContents.send("voice:toggle-wake"),
    },
    {
      label: spotifyAuth.isConnected() ? "Spotify: Connected ✓ (Click to Disconnect)" : "Connect Spotify Premium (Auto-Play)...",
      click: async () => {
        if (spotifyAuth.isConnected()) {
          spotifyAuth.disconnect();
          mainWindow.webContents.send("timer:done", "Spotify disconnected.");
          return;
        }
        if (!spotifyAuth.isConfigured()) {
          mainWindow.webContents.send(
            "timer:done",
            "Add SPOTIFY_CLIENT_ID to your .env file first (Redirect URI: http://127.0.0.1:8888/callback)."
          );
          return;
        }
        try {
          mainWindow.webContents.send("timer:done", "Opening Spotify login in your browser...");
          await spotifyAuth.startOAuthLogin();
          mainWindow.webContents.send("timer:done", "Spotify connected! Zero-click auto-play is now active.");
        } catch (err) {
          mainWindow.webContents.send("timer:done", `Spotify login error: ${err.message}`);
        }
      },
    },
    {
      label: activePersona === "jarvis" ? "J.A.R.V.I.S. Voice" : activePersona === "maomao" ? "Maomao Voice" : "Frieren Voice",
      submenu: presets.map((v) => ({
        label: v.label,
        type: "radio",
        checked: curVoice === v.id,
        click: () => {
          personaVoices[activePersona] = v.id;
          appSettings.voices[activePersona] = v.id;
          saveJsonFile(SETTINGS_PATH, appSettings);
          mainWindow.webContents.send("state:voice-name", v.id, activePersona);
        },
      })),
    },
    { type: "separator" },
    {
      label: "Clear Conversation",
      click: () => {
        interactionIds[activePersona] = null;
        chatHistories[activePersona] = [];
        mainWindow.webContents.send("chat:cleared");
      },
    },
    {
      label: "Reset Position",
      click: resetWindowPosition,
    },
    {
      label: "Reload Window",
      click: () => mainWindow.webContents.reloadIgnoringCache(),
    },
    { type: "separator" },
    {
      label: "Quit Completely",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  menu.popup({ window: mainWindow });
}

// IPC Handlers
ipcMain.handle("app:get-status", () => ({
  hasApiKey: Boolean(getApiKey()),
  model: getConfiguredModel(),
  persona: activePersona,
  voiceEnabled: isVoiceEnabled(),
  personaVoiceEnabled,
  voiceName: getCurrentVoice(),
  personaVoices,
  voicePresets: VOICE_PRESETS,
  alwaysOnTop: isAlwaysOnTop,
  ghostMode: isGhostMode,
  settings: appSettings,
  isBirthday: isUserBirthday(),
  isDecember: new Date().getMonth() === 11,
  spotifyConnected: spotifyAuth.isConnected(),
  animations: getAvailableAnimations(),
  maomaoModel: (() => {
    const p = path.join(__dirname, "models", "maomao.vrm");
    if (!fs.existsSync(p)) return null;
    return { name: "maomao.vrm", fileUrl: fileToUrl(p), dirUrl: fileToUrl(path.dirname(p)) + "/" };
  })(),
  autoModel: (() => {
    const p = getAutoModelPath();
    if (!p) return null;
    if (typeof p === "string") {
      return {
        name: path.basename(p),
        fileUrl: fileToUrl(p),
        dirUrl: fileToUrl(path.dirname(p)) + "/",
      };
    }
    return p;
  })(),
}));

ipcMain.handle("focus:check", async (event) => {
  if (!isTrustedSender(event) || !appSettings.focusModeAuto) return null;
  return await detectFocusApp();
});

ipcMain.handle("context:get", async (event) => {
  if (!isTrustedSender(event)) return null;
  try {
    const ctx = await getForegroundWindowContext();
    const pendingTodos = loadTodosLocal().filter((t) => !t.done).map((t) => t.title || t.text || "").filter(Boolean).slice(0, 5);
    return {
      ...ctx,
      pendingTodos,
      state: getPersonaState(activePersona),
    };
  } catch {
    return null;
  }
});

ipcMain.handle("window:toggle-ghost", (event) => {
  if (!isTrustedSender(event)) return isGhostMode;
  setGhostMode(!isGhostMode);
  return isGhostMode;
});

ipcMain.handle("window:hide-tray", (event) => {
  if (isTrustedSender(event) && mainWindow && tray) {
    mainWindow.hide();
    updateTrayMenu();
  }
});

// --- Drawer CRUD IPCs (Profile, Memory, To-Dos, Settings, History) ---
ipcMain.handle("data:get-all", (event) => {
  if (!isTrustedSender(event)) return null;
  return {
    profile: loadJsonFile(USER_PROFILE_PATH, {}),
    memories: loadMemory(),
    todos: loadTodosLocal(),
    history: loadJsonFile(HISTORY_PATH, []),
    settings: appSettings,
    ghostMode: isGhostMode,
  };
});

ipcMain.handle("profile:save", (event, profile) => {
  if (!isTrustedSender(event) || !profile || typeof profile !== "object") return { ok: false };
  const clean = {
    name: stripControlChars(profile.name).slice(0, 100),
    nickname: stripControlChars(profile.nickname).slice(0, 50),
    age: Number(profile.age) || "",
    birthdate: stripControlChars(profile.birthdate).slice(0, 60),
    favorite_artist: stripControlChars(profile.favorite_artist).slice(0, 100),
    crush: stripControlChars(profile.crush).slice(0, 100),
  };
  saveJsonFile(USER_PROFILE_PATH, clean);
  return { ok: true, profile: clean };
});

ipcMain.handle("memory:add", (event, fact) => {
  if (!isTrustedSender(event)) return [];
  const clean = stripControlChars(fact).slice(0, 300);
  if (clean) {
    const list = loadMemory();
    list.push({ id: Date.now(), fact: clean, savedAt: new Date().toLocaleDateString() });
    saveMemory(list);
  }
  return loadMemory();
});

ipcMain.handle("memory:delete", (event, id) => {
  if (!isTrustedSender(event)) return [];
  const next = loadMemory().filter((m) => String(m.id) !== String(id));
  saveMemory(next);
  return next;
});

ipcMain.handle("todo:add", (event, title) => {
  if (!isTrustedSender(event)) return [];
  const clean = stripControlChars(title).slice(0, 200);
  if (clean) {
    const list = loadTodosLocal();
    list.push({ id: Date.now(), title: clean, done: false, createdAt: new Date().toLocaleDateString() });
    saveJsonFile(TODOS_PATH, list);
  }
  return loadTodosLocal();
});

ipcMain.handle("todo:toggle", (event, id) => {
  if (!isTrustedSender(event)) return [];
  const list = loadTodosLocal().map((t) =>
    String(t.id) === String(id) ? { ...t, done: !t.done } : t
  );
  saveJsonFile(TODOS_PATH, list);
  return list;
});

ipcMain.handle("todo:delete", (event, id) => {
  if (!isTrustedSender(event)) return [];
  const next = loadTodosLocal().filter((t) => String(t.id) !== String(id));
  saveJsonFile(TODOS_PATH, next);
  return next;
});

ipcMain.handle("settings:save", (event, patch) => {
  if (!isTrustedSender(event) || !patch || typeof patch !== "object") return appSettings;
  if (patch.rate != null && Number.isFinite(Number(patch.rate))) {
    appSettings.rate = clampVoiceRate(patch.rate, appSettings.rate);
  }
  if (patch.pitch != null && Number.isFinite(Number(patch.pitch))) {
    appSettings.pitch = clampVoicePitch(patch.pitch, appSettings.pitch);
  }
  if (patch.voiceSettings && typeof patch.voiceSettings === "object") {
    appSettings.voiceSettings = appSettings.voiceSettings || {
      frieren: { rate: appSettings.rate, pitch: appSettings.pitch },
      maomao: { rate: 0, pitch: 0 },
      jarvis: { rate: 0, pitch: 0 },
    };
    for (const who of ["frieren", "maomao", "jarvis"]) {
      const p = patch.voiceSettings[who];
      if (!p || typeof p !== "object") continue;
      const cur = appSettings.voiceSettings[who] || { rate: 0, pitch: 0 };
      appSettings.voiceSettings[who] = {
        rate: p.rate != null && Number.isFinite(Number(p.rate)) ? clampVoiceRate(p.rate, cur.rate) : cur.rate,
        pitch: p.pitch != null && Number.isFinite(Number(p.pitch)) ? clampVoicePitch(p.pitch, cur.pitch) : cur.pitch,
      };
    }
  }
  if (typeof patch.focusModeAuto === "boolean") {
    appSettings.focusModeAuto = patch.focusModeAuto;
  }
  if (typeof patch.speakerLock === "boolean") {
    appSettings.speakerLock = patch.speakerLock;
  }
  if (typeof patch.autoStart === "boolean") {
    appSettings.autoStart = patch.autoStart;
    try {
      app.setLoginItemSettings({ openAtLogin: appSettings.autoStart });
    } catch {
      // Ignore
    }
  }
  saveJsonFile(SETTINGS_PATH, appSettings);
  updateTrayMenu();
  return appSettings;
});

ipcMain.handle("history:clear", (event) => {
  if (!isTrustedSender(event)) return [];
  saveJsonFile(HISTORY_PATH, []);
  return [];
});

ipcMain.handle("voiceprint:get", (event) => {
  if (!isTrustedSender(event)) return null;
  const vp = loadJsonFile(VOICEPRINT_PATH, null);
  return vp && Array.isArray(vp.vector) && vp.vector.length === 16 ? vp : null;
});

ipcMain.handle("voiceprint:save", (event, vp) => {
  if (!isTrustedSender(event) || !vp || !Array.isArray(vp.vector) || vp.vector.length !== 16) {
    return { ok: false };
  }
  const clean = {
    vector: vp.vector.map((n) => (Number.isFinite(Number(n)) ? Number(Number(n).toFixed(5)) : 0)),
    pitchHz: Number.isFinite(Number(vp.pitchHz)) ? Math.round(Number(vp.pitchHz)) : 0,
    samples: Math.max(1, Math.min(10, Math.round(Number(vp.samples) || 1))),
    threshold: Number.isFinite(Number(vp.threshold)) ? Math.max(0.55, Math.min(0.95, Number(vp.threshold))) : 0.76,
    updatedAt: new Date().toISOString(),
  };
  saveJsonFile(VOICEPRINT_PATH, clean);
  return { ok: true, voiceprint: clean };
});

ipcMain.handle("voiceprint:clear", (event) => {
  if (!isTrustedSender(event)) return { ok: false };
  try {
    if (fs.existsSync(VOICEPRINT_PATH)) fs.unlinkSync(VOICEPRINT_PATH);
  } catch {
    // Ignore
  }
  return { ok: true };
});

ipcMain.handle("animations:list", (event) => {
  if (!isTrustedSender(event)) return [];
  return getAvailableAnimations();
});

ipcMain.handle("spotify:now-playing", async (event) => {
  if (!isTrustedSender(event) || !spotifyAuth.isConnected()) return null;
  try {
    const np = await spotifyAuth.getNowPlaying();
    lastKnownSong = np || null;
    return np;
  } catch {
    return null;
  }
});

// Permanent per-song emotion/theme/meaning analysis cache (zero repeat API calls!)
const SONG_ANALYZE_ACTIONS = [
  "hiphop", "hiphop2", "uprock", "locking", "breakdance", "dj_time", "fistpump", "shoot",
  "disco", "samba", "salsa", "wavedance", "dance", "spin", "clap", "catwalk", "excited2",
  "guitar", "headbang", "jump", "backflip", "hype",
  "jazz", "sway", "bashful", "blush", "kiss", "wink", "smirk", "pose", "peace",
  "cheer", "victory", "laugh", "happy", "happyidle",
  "sad", "angry", "pout", "facepalm", "shrug", "surprised", "armscrossed",
  "sittingidle", "drink", "typing", "bored", "weightshift", "stretch", "relax", "lookaround", "sleepy",
  "bow", "salute", "point", "show", "rainbow", "nod", "thumbsup", "tilt",
];
const SONG_ANALYZE_SET = new Set(SONG_ANALYZE_ACTIONS);
const songVibeCache = loadJsonFile(SONG_VIBES_PATH, {});
let songVibeCooldownUntil = 0;

function wantsJapanesePersonaVoice(persona) {
  if (persona === "maomao") return true;
  if (persona === "jarvis") return false;
  const v = personaVoices[persona] || "";
  return /^ja-JP/i.test(v) || v.startsWith("voicevox:");
}

function formatSongVibeForPersona(entry, persona) {
  const wantsJp = wantsJapanesePersonaVoice(persona);
  const thoughts = Array.isArray(entry.thoughts)
    ? entry.thoughts.map((t) => ({
        en: t.en || "",
        jp: wantsJp ? (t.jp || "") : "",
        mood: t.mood || entry.mood,
        action: t.action || "",
      }))
    : [];
  return {
    ...entry,
    reaction: entry.reaction || "",
    jp: wantsJp ? (entry.jp || "") : "",
    thoughts,
  };
}

ipcMain.handle("spotify:analyze-song", async (event, np) => {
  if (!isTrustedSender(event) || !np?.name) return null;
  const persona = activePersona;
  const title = stripControlChars(np.name).slice(0, 120);
  const artists = stripControlChars(np.artists || "").slice(0, 120);
  const album = stripControlChars(np.album || "").slice(0, 120);
  const genres = Array.isArray(np.genres) ? np.genres.slice(0, 8).join(", ") : "";
  const cacheKey = `${persona}::${artists.toLowerCase()}::${title.toLowerCase()}`;

  const hit = songVibeCache[cacheKey];
  const hasEnglishDisplay = Boolean(
    hit &&
    !JP_SCRIPT_RE.test(hit.reaction || "") &&
    !JP_SCRIPT_RE.test(hit.theme || "") &&
    !(Array.isArray(hit.thoughts) && hit.thoughts.some((t) => JP_SCRIPT_RE.test(t?.en || "")))
  );
  const hasRichThoughts = Boolean(hit && Array.isArray(hit.thoughts) && hit.thoughts.length >= 2);
  if (hit && hit.mood && Array.isArray(hit.actions) && hit.actions.length && hasRichThoughts && hasEnglishDisplay) {
    return {
      ...formatSongVibeForPersona(hit, persona),
      cached: true,
    };
  }

  const fallbackCached = hit && hit.mood && Array.isArray(hit.actions) && hit.actions.length && hasEnglishDisplay
    ? { ...formatSongVibeForPersona(hit, persona), cached: true }
    : null;

  if (Date.now() < songVibeCooldownUntil) return fallbackCached;
  const client = await getGenAIClient();
  if (!client) return fallbackCached;

  const voiceHint = persona === "jarvis"
    ? 'Voice: J.A.R.V.I.S. (refined, dryly witty British butler, says "sir"). Set all "jp": "".'
    : persona === "maomao"
      ? 'Voice: Maomao from The Apothecary Diaries (sharp, wry, observant apothecary). Write "theme", "reaction", and every thoughts[].en in English (NO Japanese characters), and provide natural Japanese in "jp" and every thoughts[].jp for her voice.'
      : 'Voice: Frieren (calm, gentle, slightly understated ancient elf). Provide natural Japanese in every "jp".';

  const prompt = `Analyze this song's ACTUAL meaning, lyrical theme, emotional tone, and genre:
Title: "${title}"
Artist: "${artists}"
Album: "${album}"
Genres: "${genres || "unknown"}"
${np.tempo ? `Tempo: ${np.tempo} BPM` : ""}
${np.energy != null ? `Energy: ${Number(np.energy).toFixed(2)}` : ""}
${np.valence != null ? `Valence: ${Number(np.valence).toFixed(2)}` : ""}

${voiceHint}

Pick the best matching mood, 4-5 animations that truly fit the song's **meaning, emotional theme, and genre**, an opening reaction, AND 3 lively mid-song thoughts (early groove, chorus/emotional peak, outro reflection) with their own matching mood and action.
IMPORTANT: actions[0] MUST literally match the main mood (e.g., "sad" -> "sad", "angry"/"pout" -> "angry"/"pout", "shy" -> "bashful", "love" -> "sway" or "blush", "hype" -> "hiphop", "sleepy" -> "yawn" or "sleepy", "surprised" -> "surprised", "happy" -> "happy" or "laugh", "excited" -> "dance" or "cheer", "chill" -> "relax" or "sittingidle", "vibing" -> "disco" or "dj_time").

Allowed moods: neutral, happy, excited, pout, smug, love, sleepy, thinking, surprised, proud, shy, sad, hype, chill, vibing
Allowed actions: ${SONG_ANALYZE_ACTIONS.join(", ")}

Return ONLY valid JSON (never use spelled-out vocal fillers like "Mmm", "Mnn", "Hmm", "Oh,", "Ooh", "Hmph", "*yawn*", "ふあぁ", "んー", "うーん", or leading "..."):
{"theme":"2-4 word theme","mood":"mood","actions":["a1","a2","a3","a4"],"reaction":"1 short opening line (<14 words) in character","jp":"natural Japanese or empty string","icon":"1 emoji","color":"#hexcolor","thoughts":[{"en":"early song thought (<14 words)","jp":"natural Japanese or empty","mood":"mood","action":"action"},{"en":"chorus/peak thought (<14 words)","jp":"natural Japanese or empty","mood":"mood","action":"action"},{"en":"outro/lingering thought (<14 words)","jp":"natural Japanese or empty","mood":"mood","action":"action"}]}`;

  try {
    const res = await Promise.race([
      client.models.generateContent({
        model: getConfiguredModel(),
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          maxOutputTokens: 420,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: "minimal" },
        },
      }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 6500)),
    ]);
    const cleaned = String(res?.text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    const parsed = JSON.parse(cleaned);
    const mood = VALID_MOODS.has(parsed.mood) ? parsed.mood : "vibing";
    const actions = (Array.isArray(parsed.actions) ? parsed.actions : [])
      .map((a) => String(a || "").toLowerCase().trim())
      .filter((a) => SONG_ANALYZE_SET.has(a))
      .slice(0, 6);
    if (!actions.length) return fallbackCached;

    const thoughts = (Array.isArray(parsed.thoughts) ? parsed.thoughts : [])
      .map((t) => {
        const en = stripControlChars(t?.en || "").slice(0, 140);
        if (!en) return null;
        const tm = VALID_MOODS.has(t?.mood) ? t.mood : mood;
        const ta = String(t?.action || "").toLowerCase().trim();
        return {
          en,
          jp: typeof t?.jp === "string" ? t.jp.trim().slice(0, 160) : "",
          mood: tm,
          action: SONG_ANALYZE_SET.has(ta) ? ta : actions[0],
        };
      })
      .filter(Boolean)
      .slice(0, 3);

    const result = {
      theme: stripControlChars(parsed.theme || "Vibe").slice(0, 40),
      mood,
      actions,
      reaction: stripControlChars(parsed.reaction || "").slice(0, 140),
      jp: typeof parsed.jp === "string" ? parsed.jp.trim().slice(0, 160) : "",
      thoughts,
      icon: stripControlChars(parsed.icon || "♪").slice(0, 4) || "♪",
      color: /^#[0-9a-f]{6}$/i.test(String(parsed.color || "")) ? parsed.color : "#2d7d72",
      savedAt: new Date().toISOString(),
    };
    songVibeCache[cacheKey] = result;
    const keys = Object.keys(songVibeCache);
    if (keys.length > 300) {
      delete songVibeCache[keys[0]];
    }
    saveJsonFile(SONG_VIBES_PATH, songVibeCache);
    return formatSongVibeForPersona(result, persona);
  } catch (err) {
    const msg = String(err?.message || err || "");
    if (/429|quota|rate|resource_exhausted/i.test(msg)) {
      songVibeCooldownUntil = Date.now() + 60000;
    }
    return fallbackCached;
  }
});

ipcMain.handle("system:battery", async (event) => {
  if (!isTrustedSender(event)) return null;
  try {
    return await getBatteryInfo();
  } catch {
    return null;
  }
});

ipcMain.handle("system:idle-time", (event) => {
  if (!isTrustedSender(event)) return 0;
  try {
    return powerMonitor.getSystemIdleTime(); // seconds since last keyboard/mouse activity anywhere on PC
  } catch {
    return 0;
  }
});

ipcMain.handle("persona:set", (_event, persona) => {
  if (persona === "jarvis" || persona === "frieren" || persona === "maomao") {
    if (persona !== activePersona) closeLiveSession("persona-switch");
    activePersona = persona;
  }
  return {
    persona: activePersona,
    voiceEnabled: isVoiceEnabled(),
    voiceName: getCurrentVoice(),
  personaVoices,
  voicePresets: VOICE_PRESETS,
  };
});

ipcMain.handle("voice:toggle", () => {
  personaVoiceEnabled[activePersona] = !personaVoiceEnabled[activePersona];
  return personaVoiceEnabled[activePersona];
});

ipcMain.handle("voice:set", (_event, voiceId, targetPersona) => {
  const who = ["frieren", "maomao", "jarvis"].includes(targetPersona) ? targetPersona : activePersona;
  const list = VOICE_PRESETS[who] || [];
  if (list.some((v) => v.id === voiceId)) {
    personaVoices[who] = voiceId;
    appSettings.voices[who] = voiceId;
    saveJsonFile(SETTINGS_PATH, appSettings);
  }
  return { persona: who, voiceName: personaVoices[who] };
});

const MOOD_PROSODY = {
  excited: { rate: 10, pitch: 8 },
  happy: { rate: 5, pitch: 5 },
  proud: { rate: 2, pitch: 4 },
  smug: { rate: -4, pitch: -2 },
  surprised: { rate: 8, pitch: 10 },
  pout: { rate: 4, pitch: 6 },
  shy: { rate: -6, pitch: 4 },
  love: { rate: -6, pitch: 3 },
  thinking: { rate: -4, pitch: -1 },
  sad: { rate: -12, pitch: -8 },
  sleepy: { rate: -16, pitch: -10 },
  hype: { rate: 8, pitch: 4 },
  chill: { rate: -8, pitch: -2 },
  vibing: { rate: 0, pitch: 2 },
};

// Maomao stays dry and deadpan on normal lines, perking up only when intrigued!
const MAOMAO_MOOD_PROSODY = {
  neutral: { rate: 0, pitch: 0 },
  thinking: { rate: -2, pitch: -2 },
  smug: { rate: -2, pitch: -1 },
  pout: { rate: 2, pitch: 1 },
  happy: { rate: 3, pitch: 3 },
  proud: { rate: 2, pitch: 2 },
  excited: { rate: 9, pitch: 8 },
  surprised: { rate: 6, pitch: 6 },
  shy: { rate: -3, pitch: 0 },
  love: { rate: -3, pitch: 0 },
  sad: { rate: -6, pitch: -4 },
  sleepy: { rate: -10, pitch: -6 },
  hype: { rate: 6, pitch: 4 },
  chill: { rate: -4, pitch: -2 },
  vibing: { rate: 0, pitch: 0 },
};

// Original Gemini 3.8 Voice Design descriptors (no real-actor cloning)
const GEMINI_VOICE_DESIGNS = {
  maomao: {
    displayName: "Maomao Apothecary (Original)",
    gender: "female",
    languageCode: "ja-JP",
    prompt:
      "Young woman in her late teens with a cool, clear, slightly husky alto voice. Dry deadpan delivery with brisk, matter-of-fact cadence and understated wry wit, turning quietly animated and subtly smug when intrigued by herbs, poisons, or mysteries.",
  },
};

const MAOMAO_MOOD_STYLES = {
  neutral: "dry, cool, deadpan, matter-of-fact, brisk",
  thinking: "analytical, quiet, mildly skeptical, measured",
  smug: "subtly smug, wry, cool, amused under the surface",
  pout: "mildly exasperated, blunt, dry",
  happy: "quietly pleased, understated warmth, brisk",
  proud: "matter-of-fact confidence, faint smirk",
  excited: "oddly fascinated, briskly animated, eager curiosity about a rare discovery",
  surprised: "briefly caught off guard, sharp curiosity",
  sad: "quiet, subdued, understated",
  sleepy: "drowsy, flat, unhurried, low energy",
};

let voicevoxSpeakerCache = null;
let geminiTtsCooldownUntil = 0;

function getVoicevoxUrl() {
  return (process.env.VOICEVOX_URL || "http://127.0.0.1:50021").trim().replace(/\/+$/, "");
}

async function resolveVoicevoxSpeaker(persona) {
  const envId = persona === "maomao" ? process.env.VOICEVOX_SPEAKER_MAOMAO : "";
  if (envId !== undefined && envId !== "" && Number.isFinite(Number(envId))) {
    return Number(envId);
  }
  if (voicevoxSpeakerCache !== null) return voicevoxSpeakerCache;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1800);
  try {
    const res = await fetch(`${getVoicevoxUrl()}/speakers`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`VOICEVOX HTTP ${res.status}`);
    const speakers = await res.json();
    // Prefer cool/dry/poised female Japanese VOICEVOX voices for Maomao
    const preferred = ["冥鳴ひまり", "WhiteCUL", "九州そら", "四国めたん", "波音リツ"];
    for (const targetName of preferred) {
      const sp = speakers.find((s) => s.name === targetName);
      const normal = sp?.styles?.find((st) => st.name === "ノーマル") || sp?.styles?.[0];
      if (normal && Number.isFinite(normal.id)) {
        voicevoxSpeakerCache = normal.id;
        return voicevoxSpeakerCache;
      }
    }
    const fallback = speakers?.[0]?.styles?.[0]?.id;
    voicevoxSpeakerCache = Number.isFinite(fallback) ? fallback : 2;
    return voicevoxSpeakerCache;
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeWithVoicevox(line, moodKey, finalRate, finalPitch) {
  const baseUrl = getVoicevoxUrl();
  const speakerId = await resolveVoicevoxSpeaker("maomao");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6500);
  try {
    const qRes = await fetch(
      `${baseUrl}/audio_query?text=${encodeURIComponent(line)}&speaker=${speakerId}`,
      { method: "POST", signal: ctrl.signal }
    );
    if (!qRes.ok) throw new Error(`VOICEVOX audio_query ${qRes.status}`);
    const query = await qRes.json();
    // Tune for Maomao: brisk, slightly lower, dry deadpan intonation unless intrigued!
    const isIntrigued = moodKey === "excited" || moodKey === "surprised" || moodKey === "happy";
    query.speedScale = Math.max(0.75, Math.min(1.4, 1.0 + finalRate / 100));
    query.pitchScale = Math.max(-0.15, Math.min(0.15, finalPitch * 0.008));
    query.intonationScale = isIntrigued ? 1.2 : 0.85;
    query.volumeScale = 1.0;

    const sRes = await fetch(`${baseUrl}/synthesis?speaker=${speakerId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(query),
      signal: ctrl.signal,
    });
    if (!sRes.ok) throw new Error(`VOICEVOX synthesis ${sRes.status}`);
    const ab = await sRes.arrayBuffer();
    const buf = Buffer.from(ab);
    if (!buf.length) throw new Error("Empty VOICEVOX audio.");
    return buf;
  } finally {
    clearTimeout(timer);
  }
}

async function ensureGeminiDesignedVoice(persona) {
  const envKey = persona === "maomao" ? "GEMINI_MAOMAO_VOICE_ID" : "";
  const envId = envKey ? (process.env[envKey] || "").trim() : "";
  if (envId) return envId;

  const existing = appSettings.designedVoices?.[persona];
  if (existing && typeof existing === "string") return existing;

  const spec = GEMINI_VOICE_DESIGNS[persona];
  if (!spec) throw new Error(`No Gemini voice design configured for ${persona}`);
  const client = await getTtsClient();
  if (!client) throw new Error("Missing GEMINI_API_KEY for Gemini Voice Design.");

  const created = await client.voices.create({
    store: true,
    voice: {
      type: "prompted",
      display_name: spec.displayName,
      gender: spec.gender,
      language_code: spec.languageCode,
      prompted: { input: spec.prompt },
    },
  });
  const voiceId = created?.id;
  if (!voiceId) throw new Error("Gemini voices.create returned no voice ID.");
  appSettings.designedVoices = { ...(appSettings.designedVoices || {}), [persona]: voiceId };
  saveJsonFile(SETTINGS_PATH, appSettings);
  return voiceId;
}

function extractAudioFromInteraction(res) {
  const steps = Array.isArray(res?.steps) ? res.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const parts = Array.isArray(steps[i]?.content) ? steps[i].content : [];
    for (const part of parts) {
      if (part?.type === "audio" && part?.data) {
        return {
          buf: Buffer.from(part.data, "base64"),
          mimeType: part.mime_type || "audio/wav",
        };
      }
    }
  }
  return null;
}

function resolveVoiceWavPath(envName, defaultRel) {
  const raw = (process.env[envName] || "").trim();
  const target = raw || defaultRel;
  return path.isAbsolute(target) ? target : path.join(__dirname, target);
}

async function ensureGeminiReplicatedVoice(persona) {
  const envId = persona === "maomao" ? (process.env.GEMINI_MAOMAO_REPLICATED_VOICE_ID || "").trim() : "";
  if (envId) return envId;

  const storeKey = `${persona}_replicated`;
  const existing = appSettings.designedVoices?.[storeKey];
  if (existing && typeof existing === "string") return existing;

  const sourcePath = resolveVoiceWavPath("GEMINI_MAOMAO_SOURCE_WAV", path.join("voices", "maomao-source.wav"));
  const consentPath = resolveVoiceWavPath("GEMINI_MAOMAO_CONSENT_WAV", path.join("voices", "maomao-consent.wav"));
  if (!fs.existsSync(sourcePath) || !fs.existsSync(consentPath)) {
    throw new Error(`Missing WAV files: put ${path.basename(sourcePath)} and ${path.basename(consentPath)} in voices/`);
  }

  const client = await getTtsClient();
  if (!client) throw new Error("Missing GEMINI_API_KEY for Gemini Voice Replication.");

  const sourceData = fs.readFileSync(sourcePath).toString("base64");
  const consentData = fs.readFileSync(consentPath).toString("base64");
  const created = await client.voices.create({
    store: true,
    voice: {
      type: "replicated",
      display_name: "Maomao Custom (Replicated)",
      gender: "female",
      replicated: {
        source_audio: { data: sourceData, mime_type: "audio/wav" },
        consent_audio: { data: consentData, mime_type: "audio/wav" },
      },
    },
  });
  const voiceId = created?.id;
  if (!voiceId) throw new Error("Gemini voices.create (replicated) returned no voice ID.");
  appSettings.designedVoices = { ...(appSettings.designedVoices || {}), [storeKey]: voiceId };
  saveJsonFile(SETTINGS_PATH, appSettings);
  return voiceId;
}

async function synthesizeWithGeminiVoice(voiceId, line, moodKey) {
  const client = await getTtsClient();
  if (!client) throw new Error("Missing GEMINI_API_KEY");
  const style = MAOMAO_MOOD_STYLES[moodKey] || MAOMAO_MOOD_STYLES.neutral;
  const model = getTtsModel();
  try {
    const res = await client.interactions.create({
      model,
      input: [
        {
          type: "text",
          text: line,
          annotations: [{ type: "speech_metadata", speaker: "Maomao", style }],
        },
      ],
      generation_config: {
        speech_config: [{ speaker: "Maomao", voice: voiceId }],
      },
      response_modalities: ["audio"],
      store: false,
    });
    const audio = extractAudioFromInteraction(res);
    if (!audio?.buf?.length) throw new Error("No audio returned from Gemini TTS.");
    return audio;
  } catch (err) {
    const msg = String(err?.message || err || "");
    if (/429|quota|rate|resource_exhausted|billing/i.test(msg)) {
      geminiTtsCooldownUntil = Date.now() + 2 * 60 * 1000;
    }
    throw err;
  }
}

async function synthesizeWithGeminiDesign(persona, line, moodKey) {
  if (Date.now() < geminiTtsCooldownUntil) {
    throw new Error("Gemini TTS in cooldown");
  }
  const voiceId = await ensureGeminiDesignedVoice(persona);
  return synthesizeWithGeminiVoice(voiceId, line, moodKey);
}

async function synthesizeWithGeminiReplicated(persona, line, moodKey) {
  if (Date.now() < geminiTtsCooldownUntil) {
    throw new Error("Gemini TTS in cooldown");
  }
  const voiceId = await ensureGeminiReplicatedVoice(persona);
  return synthesizeWithGeminiVoice(voiceId, line, moodKey);
}

// Persistent MsEdgeTTS connection pool + in-memory LRU cache for instant TTS!
const ttsPool = new Map(); // voice -> Array<{ tts, busy }>
const ttsCache = new Map(); // key -> Buffer
const TTS_CACHE_MAX = 80;

async function acquireTtsInstance(voice) {
  let slots = ttsPool.get(voice);
  if (!slots) {
    slots = [];
    ttsPool.set(voice, slots);
  }
  const idle = slots.find((s) => !s.busy);
  if (idle) {
    idle.busy = true;
    return idle;
  }
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const slot = { tts, busy: true };
  if (slots.length < 2) slots.push(slot);
  return slot;
}

function releaseTtsInstance(voice, slot, broken = false) {
  slot.busy = false;
  const slots = ttsPool.get(voice) || [];
  const pooled = slots.includes(slot);
  if (broken || !pooled) {
    if (pooled) {
      const idx = slots.indexOf(slot);
      if (idx !== -1) slots.splice(idx, 1);
    }
    try {
      slot.tts.close();
    } catch {
      // Ignore close errors
    }
  }
}

function closeAllTtsInstances() {
  for (const slots of ttsPool.values()) {
    for (const s of slots) {
      try {
        s.tts.close();
      } catch {
        // Ignore
      }
    }
  }
  ttsPool.clear();
}

function prewarmTtsVoices() {
  const voices = new Set(["ja-JP-NanamiNeural", personaVoices.jarvis, "en-US-AvaNeural"]);
  for (const v of voices) {
    if (
      !v ||
      v.startsWith("gemini-design:") ||
      v.startsWith("gemini-replicated:") ||
      v.startsWith("voicevox:")
    ) {
      continue;
    }
    acquireTtsInstance(v)
      .then((slot) => releaseTtsInstance(v, slot, false))
      .catch(() => {});
  }
}

async function synthesizeWithPool(voice, line, prosody) {
  const hasProsody = prosody && Object.keys(prosody).length > 0;
  for (let attempt = 0; attempt < 2; attempt++) {
    let slot = null;
    try {
      slot = await acquireTtsInstance(voice);
      const { audioStream } = slot.tts.toStream(line, hasProsody ? prosody : undefined);
      const chunks = [];
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("TTS stream timeout")), 9000);
        audioStream.on("data", (c) => chunks.push(c));
        audioStream.on("end", () => { clearTimeout(timer); resolve(); });
        audioStream.on("error", (err) => { clearTimeout(timer); reject(err); });
      });
      releaseTtsInstance(voice, slot, false);
      const buf = Buffer.concat(chunks);
      if (!buf.length) throw new Error("Empty audio stream.");
      return buf;
    } catch (err) {
      if (slot) releaseTtsInstance(voice, slot, true);
      if (attempt === 1) throw err;
    }
  }
}

function sanitizeForTts(raw) {
  let s = String(raw || "").trim();
  if (!s) return "";
  // Strip roleplay stage directions (*yawn*, *sigh*, (chuckles), etc.)
  s = s.replace(/\*[^*]{1,32}\*/g, " ").replace(/\([^)]{1,24}\)/g, " ");
  // Strip leading ellipses & repeated Japanese/ASCII filler sounds that neural TTS pronounces awkwardly
  s = s
    .replace(/^(?:\.{2,}|…+|—+|-+)\s*/g, "")
    .replace(
      /^(?:(?:m+m+|m+n+|n+n+|h+m+|h+mph|o+o+h+|a+a+h+|e+h+|u+g+h+|u+h+|u+m+|pfft|heh+|fua+|muah|boing)[.!?,…—\-\s]+)+/i,
      ""
    )
    .replace(
      /^(?:(?:oh|ah)(?:[,….\s]+|—+))(?=\S)/i,
      ""
    )
    .replace(
      /^(?:(?:ふあ+ぁ*|ふぁ+あ*|ふ[うぅ]+ん?|ん+ー+|んん+|うー+ん+|む[うぅ]+|ふん|ふふん|ちゅ|ぴょん|わあ|ん(?=[、。,…\s]))[、。,.!?…—\-\s]*)+/g,
      ""
    )
    // Collapse inline stretched vocal fillers & choppy ellipses into clean breath pauses
    .replace(/(?:\.{2,}|…+)\s*/g, ", ")
    .replace(/\b(?:m+m{1,}|m+n+|h+m{1,}|h+mph|fua+)\b[,.\s]*/gi, "")
    .replace(/[,、]+\s*([.!?。！？])/g, "$1")
    .replace(/^(?:[,、.。\s—\-])+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  // Capitalize first ASCII letter if we trimmed a leading filler
  if (/^[a-z]/.test(s)) {
    s = s[0].toUpperCase() + s.slice(1);
  }
  return s;
}

ipcMain.handle("voice:speak", async (event, text, langHint, moodHint) => {
  if (!isTrustedSender(event)) return { error: true, message: "Blocked sender" };
  if (!isVoiceEnabled()) return { skipped: true };
  const line = sanitizeForTts(text);
  if (!line) return { skipped: true };

  let voice = pickVoiceForText(line, String(langHint || "").toLowerCase());
  const preset = getVoicePreset(activePersona, voice);
  const flatExpressivity = preset?.expressivity === 0;
  const moodKey = String(moodHint || "").toLowerCase().trim();
  const moodTable = activePersona === "maomao" ? MAOMAO_MOOD_PROSODY : MOOD_PROSODY;
  const mDelta = flatExpressivity ? { rate: 0, pitch: 0 } : (moodTable[moodKey] || { rate: 0, pitch: 0 });
  const isJpVoice = /^ja-JP/i.test(voice) || voice.startsWith("voicevox:") || JP_SCRIPT_RE.test(line);
  const pTune = flatExpressivity
    ? { rate: 0, pitch: 0 }
    : isJpVoice
    ? (PERSONA_VOICE_TUNING[activePersona] || { rate: 0, pitch: 0 })
    : (PERSONA_EN_VOICE_TUNING[activePersona] || { rate: 0, pitch: 0 });
  const personaVS = appSettings.voiceSettings?.[activePersona] || { rate: appSettings.rate, pitch: appSettings.pitch };
  const userRate = clampVoiceRate(personaVS.rate, appSettings.rate);
  const userPitch = clampVoicePitch(personaVS.pitch, appSettings.pitch);
  const finalRate = preset?.pace === 0
    ? 0
    : Math.max(-35, Math.min(35, userRate + mDelta.rate + pTune.rate));
  const finalPitch = flatExpressivity
    ? 0
    : Math.max(-25, Math.min(25, userPitch + mDelta.pitch + pTune.pitch));

  const cacheKey = `${voice}|${moodKey}|${finalRate}|${finalPitch}|${line}`;
  const cached = ttsCache.get(cacheKey);
  if (cached) {
    ttsCache.delete(cacheKey);
    ttsCache.set(cacheKey, cached);
    return {
      ok: true,
      bytes: new Uint8Array(cached.buf.buffer, cached.buf.byteOffset, cached.buf.byteLength),
      mimeType: cached.mimeType,
      voice,
      cached: true,
    };
  }

  const storeCache = (buf, mimeType) => {
    if (line.length <= 220) {
      ttsCache.set(cacheKey, { buf, mimeType });
      if (ttsCache.size > TTS_CACHE_MAX) {
        const oldest = ttsCache.keys().next().value;
        ttsCache.delete(oldest);
      }
    }
  };

  // 0. Optional Gemini 3.8 Voice Replication (consenting speaker WAV + consent WAV)
  if (voice === "gemini-replicated:maomao") {
    try {
      const { buf, mimeType } = await synthesizeWithGeminiReplicated("maomao", line, moodKey);
      storeCache(buf, mimeType);
      return {
        ok: true,
        bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
        mimeType,
        voice,
      };
    } catch (err) {
      console.warn("Gemini Voice Replication unavailable, falling back:", err?.message || err);
      voice = "gemini-design:maomao";
    }
  }

  // 1. Optional Gemini 3.8 Voice Design (original prompt-designed Maomao voice)
  if (voice === "gemini-design:maomao") {
    try {
      const { buf, mimeType } = await synthesizeWithGeminiDesign("maomao", line, moodKey);
      storeCache(buf, mimeType);
      return {
        ok: true,
        bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
        mimeType,
        voice,
      };
    } catch (err) {
      console.warn("Gemini Voice Design unavailable, falling back:", err?.message || err);
      voice = "voicevox:maomao";
    }
  }

  // 2. Optional local VOICEVOX (cool anime Japanese voice — falls back to Edge TTS if closed)
  if (voice === "voicevox:maomao") {
    try {
      const buf = await synthesizeWithVoicevox(line, moodKey, finalRate, finalPitch);
      storeCache(buf, "audio/wav");
      return {
        ok: true,
        bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
        mimeType: "audio/wav",
        voice,
      };
    } catch (err) {
      console.warn("VOICEVOX unavailable, falling back to Edge TTS:", err?.message || err);
      voice = JP_SCRIPT_RE.test(line) ? "ja-JP-NanamiNeural" : "en-US-MichelleNeural";
    }
  }

  // 3. Zero-quota instant Edge Neural TTS (tuned dry & lower for Maomao!)
  const prosody = {};
  if (finalRate !== 0) prosody.rate = `${finalRate >= 0 ? "+" : ""}${finalRate}%`;
  if (finalPitch !== 0) prosody.pitch = `${finalPitch >= 0 ? "+" : ""}${finalPitch}Hz`;

  try {
    const buf = await synthesizeWithPool(voice, line, prosody);
    storeCache(buf, "audio/mpeg");
    return {
      ok: true,
      bytes: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      mimeType: "audio/mpeg",
      voice,
    };
  } catch (err) {
    const msg = String(err?.message || err || "");
    console.error("TTS error:", msg);
    return {
      error: true,
      message: msg.slice(0, 140),
    };
  }
});

let sttPrimaryCooldownUntil = 0;

function cleanTranscriptFallback(raw) {
  const t = String(raw || "")
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?(?:\s*[-–]\s*\d{1,2}:\d{2}(?::\d{2})?)?\b/g, "")
    .replace(/\[(?:silence|music|noise|applause|laughter|inaudible|no speech)\]/gi, "")
    .replace(/^\s*(?:transcript|output)\s*:\s*/i, "")
    .trim();
  if (!t || /^(?:none|n\/a|empty|silence|no\s+speech|null|\.|\.\.\.)$/i.test(t)) return "";
  return t;
}

ipcMain.handle("voice:transcribe", async (event, wavBase64) => {
  if (!isTrustedSender(event)) return { error: true, text: "" };
  const data = String(wavBase64 || "").trim();
  if (!data || data.length > 5_000_000) return { ok: true, text: "" };

  // 1. Primary dedicated STT model (skip temporarily when its daily/min quota returns 429)
  if (Date.now() >= sttPrimaryCooldownUntil) {
    const sttClient = await getTtsClient(); // v1beta client
    if (!sttClient) return { error: true, noKey: true, text: "" };
    try {
      const res = await sttClient.interactions.create({
        model: getSttModel(),
        input: [{ type: "audio", mime_type: "audio/wav", data }],
        store: false,
      });
      return { ok: true, text: String(res?.output_text || "").trim(), engine: getSttModel() };
    } catch (err) {
      const msg = String(err?.message || err || "");
      if (/429|rate|quota|resource_exhausted/i.test(msg)) {
        // Cool down primary STT (30m on daily cap, 2m on per-minute cap) and fall back seamlessly!
        const isDaily = /per\s+day/i.test(msg);
        sttPrimaryCooldownUntil = Date.now() + (isDaily ? 30 * 60 * 1000 : 2 * 60 * 1000);
        console.warn("Primary STT rate-limited, switching to multimodal flash-lite fallback.");
      } else {
        console.warn("Primary STT error, trying fallback:", msg.slice(0, 140));
      }
    }
  }

  // 2. Automatic zero-downtime fallback using multimodal Flash-Lite models (supports EN / Tagalog / Cebuano)
  const fallbackClient = await getGenAIClient();
  if (!fallbackClient) return { error: true, noKey: true, text: "" };

  const fallbackModels = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
  let lastErr = "";
  let sawRateLimit = false;
  for (const model of fallbackModels) {
    try {
      const res = await fallbackClient.interactions.create({
        model,
        input: [
          { type: "audio", mime_type: "audio/wav", data },
          {
            type: "text",
            text: "You are a strict speech-to-text transcriber. Default to English; output ONLY the exact spoken words (use Tagalog or Cebuano only if the speaker is clearly speaking that language). Do NOT include timestamps or explanations. If there is no clear human speech (only silence, noise, clicks, tones, or music), output exactly: NONE",
          },
        ],
        store: false,
      });
      return { ok: true, text: cleanTranscriptFallback(res?.output_text), engine: model };
    } catch (err) {
      const msg = String(err?.message || err || "");
      lastErr = msg;
      if (/429|rate|quota|resource_exhausted/i.test(msg)) sawRateLimit = true;
    }
  }

  return {
    error: true,
    rateLimited: sawRateLimit,
    message: lastErr.slice(0, 140),
    text: "",
  };
});

ipcMain.handle("window:toggle-top", () => {
  isAlwaysOnTop = !isAlwaysOnTop;
  if (mainWindow) mainWindow.setAlwaysOnTop(isAlwaysOnTop, "floating");
  return isAlwaysOnTop;
});

ipcMain.handle("window:minimize", () => mainWindow?.minimize());
ipcMain.handle("window:close", (event) => {
  if (!isTrustedSender(event)) return;
  if (tray && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.hide();
    updateTrayMenu();
  } else {
    isQuitting = true;
    app.quit();
  }
});
ipcMain.handle("window:context-menu", (event) => {
  if (isTrustedSender(event)) showContextMenu();
});
ipcMain.handle("model:pick", (event) => {
  if (!isTrustedSender(event)) return null;
  return openModelPicker();
});

ipcMain.handle("chat:clear", (event) => {
  if (!isTrustedSender(event)) return { ok: false };
  maybeExtractEpisodicMemory(activePersona, true);
  interactionIds[activePersona] = null;
  chatHistories[activePersona] = [];
  return { ok: true };
});

ipcMain.handle("chat:send", async (event, userMessage) => {
  if (!isTrustedSender(event)) return { text: "Blocked untrusted sender.", mood: "surprised", action: "idle", error: true };
  const prompt = stripControlChars(userMessage).slice(0, 4000);
  if (!prompt) {
    return activePersona === "jarvis"
      ? { text: "Standing by whenever you are ready, sir.", mood: "neutral", action: "idle" }
      : activePersona === "maomao"
        ? { text: "Did you want to ask me something?", jp: "何か聞きたいことがあるのかしら？", mood: "thinking", action: "tilt", lang: "en" }
        : { text: "...Did you want to ask me something?", mood: "thinking", action: "tilt" };
  }

  const client = await getGenAIClient();
  if (!client) {
    return {
      text: "Add your free GEMINI_API_KEY in .env to bring me online.",
      mood: "sleepy",
      action: "tilt",
      noKey: true,
    };
  }

  const primaryModel = getConfiguredModel();
  // Measured fastest first on v1beta generateContent: gemini-3.5-flash-lite (~920ms) -> gemini-3-flash-preview (~1.7s)
  // Avoid gemini-3.1-flash-lite-preview hanging under 503 load, and enforce a hard 5s per-model timeout!
  const modelChain = [...new Set([primaryModel, "gemini-3.5-flash-lite", "gemini-3-flash-preview"])];
  const persona = activePersona;
  const wantsJp = persona !== "jarvis" && wantsJapanesePersonaVoice(persona);
  try {
    const basePrompt = PERSONA_PROMPTS[persona] || PERSONA_PROMPTS.frieren;
    const voiceModeRule = wantsJp
      ? `\n- **CURRENT VOICE MODE: ENGLISH TEXT + JAPANESE VOICE.** Write "text" 100% in **English** (NO Japanese characters in "text"). You MUST output a non-empty, natural Japanese "jp" string (kanji/kana, NO English or romaji) conveying the exact same meaning for TTS voice.`
      : `\n- **CURRENT VOICE MODE: ENGLISH.** Leave "jp" as "".`;
    const situationalPrompt = await getSituationalContextPrompt();
    const systemInstruction =
      basePrompt +
      voiceModeRule +
      getUserProfilePrompt() +
      getMemoryPrompt() +
      getEpisodicMemoryPrompt() +
      getEmotionalStatePrompt(persona) +
      situationalPrompt;
    const history = chatHistories[persona] || (chatHistories[persona] = []);
    const contents = [
      ...history,
      { role: "user", parts: [{ text: prompt }] },
    ];

    let rawText = "";
    let lastErr = null;
    for (const candidateModel of modelChain) {
      try {
        const res = await Promise.race([
          client.models.generateContent({
            model: candidateModel,
            contents,
            config: {
              systemInstruction,
              maxOutputTokens: 360,
              responseMimeType: "application/json",
              thinkingConfig: { thinkingLevel: "minimal" },
            },
          }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000)),
        ]);
        rawText = String(res?.text || "");
        if (rawText) {
          lastErr = null;
          break;
        }
      } catch (err) {
        lastErr = err;
        const msg = String(err?.message || err || "");
        if (/timeout|429|503|404|overload|quota|unavailable|high demand|not found/i.test(msg)) {
          continue;
        }
        throw err;
      }
    }
    if (lastErr) throw lastErr;

    const parsed = parseCompanionReply(rawText);
    history.push({ role: "user", parts: [{ text: prompt }] });
    history.push({
      role: "model",
      parts: [{
        text: JSON.stringify(
          wantsJp && parsed.jp
            ? { text: parsed.text, jp: parsed.jp, mood: parsed.mood, action: parsed.action }
            : { text: parsed.text, mood: parsed.mood, action: parsed.action }
        ),
      }],
    });
    if (history.length > MAX_HISTORY_MESSAGES) {
      history.splice(0, history.length - MAX_HISTORY_MESSAGES);
    }

    // Handle main-process-only commands (permanent memory + screen vision)
    const remainingCmds = [];
    let specialText = null;
    for (const cmd of parsed.commands || []) {
      const ctype = String(cmd?.type || "").toLowerCase().trim();
      if (ctype === "remember") {
        const fact = stripControlChars(cmd.fact || cmd.text || "").slice(0, 300);
        if (fact) {
          const list = loadMemory();
          list.push({ id: Date.now(), fact, savedAt: new Date().toLocaleDateString() });
          saveMemory(list);
          specialText =
            persona === "jarvis"
              ? `Committed to permanent memory, sir: "${fact}".`
              : `I'll remember that: "${fact}".`;
        }
      } else if (ctype === "read_memory") {
        const list = loadMemory();
        specialText = list.length
          ? `Things I remember: ${list.slice(-6).map((m) => m.fact).join("; ")}.`
          : "I don't have any saved long-term memories yet.";
      } else if (ctype === "forget") {
        const q = String(cmd.query || cmd.fact || "").toLowerCase().trim();
        const list = loadMemory();
        const next = list.filter((m) => !m.fact.toLowerCase().includes(q));
        saveMemory(next);
        specialText = next.length < list.length ? "Removed from memory." : "I couldn't find that memory.";
      } else if (ctype === "look_at_screen") {
        specialText = await analyzeScreen(cmd.question || prompt, persona);
      } else {
        remainingCmds.push(cmd);
      }
    }

    // Safety net: if the user explicitly asked to play a song/playlist/track and Gemini forgot the command, execute it!
    const hasPlayCmd = remainingCmds.some((cmd) =>
      /^(play_song|play_music|spotify|spotify_control)$/.test(String(cmd?.type || "").toLowerCase().trim())
    );
    if (!hasPlayCmd && !specialText) {
      const inferred = extractPlayIntent(prompt);
      if (inferred) {
        remainingCmds.push(inferred);
      }
    }

    // Never pause/stop the user's music if they say they're going to sleep or taking a nap!
    const isSleepMsg = /\b(?:going to sleep|gonna sleep|time to sleep|take a nap|taking a nap|have a nap|need a nap|sleep mode|nap mode|good\s*night|matutulog|idlip|matulog|pahulay)\b/i.test(prompt);
    const filteredCmds = isSleepMsg
      ? remainingCmds.filter((cmd) => {
          const ct = String(cmd?.type || "").toLowerCase().trim();
          const ca = String(cmd?.action || "").toLowerCase().trim();
          if ((ct === "spotify_control" || ct === "media_control") && /^(pause|play_pause|mute|stop)$/.test(ca)) {
            return false;
          }
          return true;
        })
      : remainingCmds;

    // Execute allowlisted desktop action(s) if Gemini requested them
    if (filteredCmds.length) {
      const outcome = await executeCommands(filteredCmds, {
        persona,
        onTimerDone: ({ human, label }) => {
          if (!mainWindow || mainWindow.isDestroyed()) return;
          const note = label ? ` (${label})` : "";
          const alertText =
            activePersona === "jarvis"
              ? `Excuse me, sir. Your ${human} timer${note} has finished.`
              : `...Hey. Your ${human} timer${note} is done.`;
          mainWindow.webContents.send("timer:done", alertText);
        },
        onSwitchPersona: (target) => {
          activePersona = target;
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("state:persona", target, { silent: true });
          }
        },
      });
      if (outcome?.overrideText) {
        parsed.text = outcome.overrideText;
        parsed.jp = "";
      } else if (outcome?.notes?.length) {
        parsed.text = `${parsed.text} (${outcome.notes.join("; ")})`;
      }
    }
    if (specialText) {
      parsed.text = specialText;
      parsed.jp = "";
    }
    // Strict server-side guard:
    // - English voice selected -> never return Japanese TTS text.
    // - Japanese voice selected (always true for Maomao) -> keep "text" in English and guarantee natural Japanese "jp" for TTS!
    if (!wantsJp) {
      parsed.jp = "";
    } else if (!JP_SCRIPT_RE.test(parsed.jp || "") && parsed.text && parsed.text !== "...") {
      try {
        const tone = persona === "maomao"
          ? "Maomao's sharp, wry, casual anime voice (plain form like 〜ね, 〜だわ, 〜よ, 〜かしら)"
          : "Frieren's calm, understated, sleepy anime voice (plain form like 〜だね, 〜だよ, 〜かな)";
        const tr = await Promise.race([
          client.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: [{ role: "user", parts: [{ text: parsed.text }] }],
            config: {
              systemInstruction: `Translate the English line into natural spoken Japanese in ${tone}. Output ONLY the Japanese line (no quotes, no romaji, no English words).`,
              maxOutputTokens: 180,
              thinkingConfig: { thinkingLevel: "minimal" },
            },
          }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3500)),
        ]);
        const jpOut = String(tr?.text || "").trim().replace(/^["「『]|["」』]$/g, "");
        if (JP_SCRIPT_RE.test(jpOut)) parsed.jp = jpOut;
      } catch {
        // Leave parsed.jp as-is if fallback translation times out
      }
    }
    // Never leave Japanese characters in Maomao's displayed "text" subtitle!
    if (persona === "maomao" && JP_SCRIPT_RE.test(parsed.text || "")) {
      try {
        const enTr = await Promise.race([
          client.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: [{ role: "user", parts: [{ text: parsed.text }] }],
            config: {
              systemInstruction: "Translate the Japanese line into short, natural English in Maomao's wry, blunt voice. Output ONLY the English line (no quotes, no Japanese).",
              maxOutputTokens: 160,
              thinkingConfig: { thinkingLevel: "minimal" },
            },
          }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3500)),
        ]);
        const enOut = String(enTr?.text || "").trim().replace(/^["「『]|["」』]$/g, "");
        if (enOut && !JP_SCRIPT_RE.test(enOut)) parsed.text = enOut;
      } catch {
        // Keep parsed.text as-is if fallback times out
      }
    }
    delete parsed.commands;
    appendChatHistory("user", persona, prompt);
    appendChatHistory("assistant", persona, parsed.text);
    updatePersonaState(persona, parsed.mood, parsed.text);
    scheduleEpisodicSummary(persona);
    return parsed;
  } catch (err) {
    const msg = String(err?.message || err || "");
    if (/429|rate|quota|resource_exhausted/i.test(msg)) {
      return {
        text:
          persona === "jarvis"
            ? "Rate limit reached on the free tier, sir. I'll be back online momentarily."
            : "The free-tier mana pool needs a moment to recover. Let's try again in a bit.",
        jp: persona === "maomao" ? "少し混み合ってるみたいね。少し待ってからまた話しかけて。" : "",
        mood: "sleepy",
        action: "sleep",
        error: true,
      };
    }
    if (/401|403|api[_ ]?key|unauthenticated/i.test(msg)) {
      return {
        text: "That GEMINI_API_KEY didn't seem to work. Double-check your .env file.",
        jp: persona === "maomao" ? "APIキーがうまく動かなかったわ。.envを確認してみて。" : "",
        mood: "surprised",
        action: "tilt",
        error: true,
      };
    }
    return {
      text:
        persona === "jarvis"
          ? `Minor anomaly detected: ${msg.slice(0, 120)}`
          : `Something fizzled in the spell: ${msg.slice(0, 120)}`,
      jp: persona === "maomao" ? "ちょっと調子が悪かったみたいね。もう一回試してみて。" : "",
      mood: "sad",
      action: "tilt",
      error: true,
    };
  }
});

// --- Gemini Live Free-Tier Bidirectional WebSocket Bridge (gemini-4-live) ---
let liveSession = null;
let livePersona = null;
let liveActive = false;
let liveSawAudioThisTurn = false;
let liveUserTranscriptBuf = "";
let liveModelTranscriptBuf = "";

function emitLive(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function getLiveVoiceName(persona) {
  if (persona === "maomao") return (process.env.GEMINI_LIVE_VOICE_MAOMAO || "Fola").trim() || "Fola";
  if (persona === "jarvis") return (process.env.GEMINI_LIVE_VOICE_JARVIS || "Fola").trim() || "Fola";
  return (process.env.GEMINI_LIVE_VOICE_FRIEREN || "Fola").trim() || "Fola";
}

function isTinyZeroPcm(b64) {
  if (!b64) return true;
  const buf = Buffer.from(b64, "base64");
  if (buf.length <= 4) {
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] !== 0) return false;
    }
    return true;
  }
  return false;
}

function buildLiveTools() {
  return [
    {
      functionDeclarations: [
        {
          name: "set_mood_action",
          behavior: "NON_BLOCKING",
          description: "Update the 3D companion's visible facial mood and body animation right now.",
          parameters: {
            type: "OBJECT",
            properties: {
              mood: {
                type: "STRING",
                enum: [...VALID_MOODS],
              },
              action: {
                type: "STRING",
                enum: ["idle", "wave", "nod", "thumbsup", "laugh", "shrug", "tilt", "jump", "pout", "bashful", "armscrossed", "dance", "sway", "spin", "cheer", "wink", "smirk", "kiss", "sleepy", "sad"],
              },
            },
            required: ["mood", "action"],
          },
        },
        {
          name: "remember_fact",
          behavior: "NON_BLOCKING",
          description: "Save a durable personal fact about the user to permanent memory.",
          parameters: {
            type: "OBJECT",
            properties: { fact: { type: "STRING" } },
            required: ["fact"],
          },
        },
        {
          name: "look_at_screen",
          behavior: "NON_BLOCKING",
          description: "Capture and analyze what is currently on the user's Windows screen.",
          parameters: {
            type: "OBJECT",
            properties: { question: { type: "STRING" } },
            required: ["question"],
          },
        },
        {
          name: "control_music",
          behavior: "NON_BLOCKING",
          description: "Control Spotify playback (play a song/artist/playlist, pause, resume, next, prev).",
          parameters: {
            type: "OBJECT",
            properties: {
              action: { type: "STRING", enum: ["play", "pause", "resume", "next", "prev"] },
              query: { type: "STRING" },
            },
            required: ["action"],
          },
        },
        {
          name: "open_app",
          behavior: "NON_BLOCKING",
          description: "Open an installed Windows application by name.",
          parameters: {
            type: "OBJECT",
            properties: { app: { type: "STRING" } },
            required: ["app"],
          },
        },
      ],
    },
  ];
}

async function buildLiveSystemInstruction(persona) {
  const situational = await getSituationalContextPrompt();
  const basePersona = persona === "maomao"
    ? `You are Maomao from The Apothecary Diaries, speaking live on the user's Windows desktop. Clever, wry, blunt, dryly observant, fond of herbs, poisons, mysteries, and snacks. STRICT JAPANESE ONLY (NO ENGLISH sentences or romaji; speak 100% in natural Japanese with plain form like 〜ね, 〜かしら, 〜だけど). Keep replies short (1–2 natural spoken sentences). Never say spelled-out vocal fillers like ふあぁ, ふうん, うーん, んー.`
    : persona === "jarvis"
      ? `You are J.A.R.V.I.S., Tony Stark's refined, polite, dryly witty British AI assistant speaking live on the user's Windows desktop. Concise (1–2 crisp spoken sentences), occasionally saying "sir". Reply in English by default.`
      : `You are Frieren from Frieren: Beyond Journey's End, speaking live on the user's Windows desktop. Calm, warm underneath, slightly deadpan, curious about small human moments. Keep replies short (1–2 natural spoken sentences). Avoid vocal fillers like Mmm, Mnn, Hmm. Reply in English by default (or Japanese if the user speaks Japanese).`;

  return (
    basePersona +
    `\nThis is a real-time spoken voice call: reply directly with natural speech (NO JSON, NO markdown, NO stage directions like *yawn*). You can call set_mood_action occasionally so your 3D body expresses your mood while talking.` +
    getUserProfilePrompt() +
    getMemoryPrompt() +
    getEpisodicMemoryPrompt() +
    getEmotionalStatePrompt(persona) +
    situational
  );
}

async function handleLiveToolCall(toolCall) {
  const calls = Array.isArray(toolCall?.functionCalls) ? toolCall.functionCalls : [];
  if (!calls.length || !liveSession) return;
  const responses = [];
  for (const fc of calls) {
    const name = String(fc?.name || "");
    const args = fc?.args || {};
    let result = { ok: true };
    try {
      if (name === "set_mood_action") {
        const mood = VALID_MOODS.has(args.mood) ? args.mood : "neutral";
        const action = VALID_ACTIONS.has(args.action) ? args.action : "nod";
        emitLive("live:action", { mood, action });
        result = { ok: true, mood, action };
      } else if (name === "remember_fact") {
        const fact = stripControlChars(args.fact || "").slice(0, 300);
        if (fact) {
          const list = loadMemory();
          list.push({ id: Date.now(), fact, savedAt: new Date().toLocaleDateString() });
          saveMemory(list);
          result = { ok: true, saved: fact };
        }
      } else if (name === "look_at_screen") {
        const desc = await analyzeScreen(args.question || "Briefly describe the screen.", livePersona || activePersona);
        result = { ok: true, screen: String(desc || "").slice(0, 500) };
      } else if (name === "control_music") {
        const act = String(args.action || "").toLowerCase();
        const cmd = act === "play" && args.query
          ? { type: "play_song", query: String(args.query), kind: "track", platform: "spotify" }
          : { type: "spotify_control", action: act };
        const outcome = await executeCommands([cmd], { persona: livePersona || activePersona });
        result = { ok: true, note: outcome?.overrideText || outcome?.notes?.join("; ") || "Done" };
      } else if (name === "open_app") {
        const outcome = await executeCommands([{ type: "open_app", app: String(args.app || "") }], { persona: livePersona || activePersona });
        result = { ok: true, note: outcome?.overrideText || outcome?.notes?.join("; ") || "Done" };
      }
    } catch (err) {
      result = { ok: false, error: String(err?.message || err).slice(0, 140) };
    }
    responses.push({
      id: fc.id,
      name,
      response: result,
    });
  }
  try {
    liveSession?.sendToolResponse({ functionResponses: responses });
  } catch {
    // Session already closed
  }
}

function closeLiveSession(reason = "closed") {
  const hadSession = Boolean(liveSession || liveActive);
  liveActive = false;
  if (liveSession) {
    try {
      liveSession.close();
    } catch {
      // Already closed
    }
    liveSession = null;
  }
  if (hadSession) {
    if (livePersona) scheduleEpisodicSummary(livePersona);
    livePersona = null;
    liveSawAudioThisTurn = false;
    liveUserTranscriptBuf = "";
    liveModelTranscriptBuf = "";
    emitLive("live:state", { active: false, reason });
  }
}

ipcMain.handle("live:start", async (event) => {
  if (!isTrustedSender(event)) return { ok: false, message: "Blocked sender" };
  closeLiveSession("restarting");
  const client = await getGenAIClient();
  if (!client) {
    return { ok: false, message: "Add your GEMINI_API_KEY in .env first." };
  }
  const persona = activePersona;
  try {
    const systemInstruction = await buildLiveSystemInstruction(persona);
    const voiceName = getLiveVoiceName(persona);
    livePersona = persona;
    liveActive = true;
    liveSawAudioThisTurn = false;
    liveUserTranscriptBuf = "";
    liveModelTranscriptBuf = "";

    const session = await client.live.connect({
      model: "gemini-4-live",
      config: {
        responseModalities: ["AUDIO"],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
        systemInstruction: { parts: [{ text: systemInstruction }] },
        tools: buildLiveTools(),
      },
      callbacks: {
        onmessage: (response) => {
          if (response?.toolCall) {
            handleLiveToolCall(response.toolCall);
          }
          const sc = response?.serverContent;
          if (!sc) return;

          if (sc.interrupted) {
            liveSawAudioThisTurn = false;
            liveModelTranscriptBuf = "";
            emitLive("live:interrupted");
          }

          if (sc.inputTranscription?.text) {
            const chunk = String(sc.inputTranscription.text);
            liveUserTranscriptBuf += chunk;
            emitLive("live:transcript", { source: "user", text: liveUserTranscriptBuf.trim(), chunk });
          }

          if (sc.modelTurn?.parts) {
            for (const part of sc.modelTurn.parts) {
              const data = part?.inlineData?.data;
              if (!data) continue;
              if (!liveSawAudioThisTurn && isTinyZeroPcm(data)) continue;
              liveSawAudioThisTurn = true;
              emitLive("live:audio", data);
            }
          }

          if (sc.outputTranscription?.text) {
            const chunk = String(sc.outputTranscription.text);
            liveModelTranscriptBuf += chunk;
            emitLive("live:transcript", { source: "model", text: liveModelTranscriptBuf.trim(), chunk });
          }

          const isDone =
            sc.interactionStatus === "IDLE" ||
            (!sc.interactionStatus && (sc.turnComplete || sc.generationComplete));
          if (isDone) {
            const uFinal = liveUserTranscriptBuf.trim();
            const mFinal = liveModelTranscriptBuf.trim();
            if (uFinal) appendChatHistory("user", persona, uFinal);
            if (mFinal) {
              appendChatHistory("assistant", persona, mFinal);
              updatePersonaState(persona, "neutral", mFinal);
              const hist = chatHistories[persona] || (chatHistories[persona] = []);
              if (uFinal) hist.push({ role: "user", parts: [{ text: uFinal }] });
              hist.push({ role: "model", parts: [{ text: JSON.stringify({ text: mFinal, mood: "neutral", action: "idle" }) }] });
              if (hist.length > MAX_HISTORY_MESSAGES) hist.splice(0, hist.length - MAX_HISTORY_MESSAGES);
            }
            liveSawAudioThisTurn = false;
            liveUserTranscriptBuf = "";
            liveModelTranscriptBuf = "";
            emitLive("live:turn-complete");
          }
        },
        onerror: (err) => {
          const msg = String(err?.message || err || "Live connection error").slice(0, 140);
          emitLive("live:error", msg);
          closeLiveSession("error");
        },
        onclose: () => {
          if (liveActive) closeLiveSession("closed");
        },
      },
    });

    if (!liveActive) {
      try { session.close(); } catch { /* ignore */ }
      return { ok: false, message: "Session cancelled." };
    }
    liveSession = session;

    // Seed recent text conversation history cleanly (gemini-4-live supports history seeding!)
    const recentHist = (chatHistories[persona] || []).slice(-8);
    if (recentHist.length) {
      try {
        const turns = recentHist.map((h) => {
          const raw = h.parts?.[0]?.text || "";
          let txt = raw;
          if (h.role === "model") {
            try { txt = JSON.parse(raw)?.text || raw; } catch { /* keep raw */ }
          }
          return { role: h.role, parts: [{ text: stripControlChars(txt).slice(0, 300) }] };
        }).filter((t) => t.parts[0].text);
        if (turns.length) {
          session.sendClientContent({ turns, turnComplete: false });
        }
      } catch {
        // Non-fatal if history seed rejected
      }
    }

    emitLive("live:state", { active: true, persona, model: "gemini-4-live" });
    return { ok: true, persona, model: "gemini-4-live", voiceName };
  } catch (err) {
    const msg = String(err?.message || err || "Failed to connect").slice(0, 160);
    closeLiveSession("error");
    return { ok: false, message: msg };
  }
});

ipcMain.handle("live:stop", (event) => {
  if (!isTrustedSender(event)) return { ok: false };
  closeLiveSession("user");
  return { ok: true };
});

ipcMain.on("live:audio", (event, pcm16kB64) => {
  if (!isTrustedSender(event) || !liveSession || !liveActive || typeof pcm16kB64 !== "string" || !pcm16kB64) return;
  try {
    liveSession.sendRealtimeInput({
      audio: { data: pcm16kB64, mimeType: "audio/pcm;rate=16000" },
    });
  } catch {
    closeLiveSession("error");
  }
});

ipcMain.handle("live:text", (event, text) => {
  if (!isTrustedSender(event) || !liveSession || !liveActive) return { ok: false };
  const clean = stripControlChars(text).slice(0, 2000);
  if (!clean) return { ok: false };
  try {
    liveSession.sendRealtimeInput({ text: clean });
    return { ok: true };
  } catch (err) {
    closeLiveSession("error");
    return { ok: false, message: String(err?.message || err).slice(0, 120) };
  }
});

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) return;
  // Allow microphone access strictly for our packaged local companion window
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
    const isMain = mainWindow && wc === mainWindow.webContents;
    const url = String(wc?.getURL?.() || "").split("#")[0].split("?")[0].toLowerCase();
    if (
      isMain &&
      url === RENDERER_INDEX_URL &&
      (permission === "media" || permission === "microphone" || permission === "audioCapture")
    ) {
      return callback(true);
    }
    return callback(false);
  });
  createWindow();
  createTray();
  prewarmTtsVoices();

  // Global hotkey Alt+J: summon window & toggle talk (barge-in!) from anywhere
  try {
    globalShortcut.register("Alt+J", () => {
      if (!mainWindow) return;
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send("hotkey:talk");
    });
  } catch (err) {
    console.warn("Could not register Alt+J:", err.message);
  }

  // Global hotkey Alt+T: toggle click-through Ghost Mode
  try {
    globalShortcut.register("Alt+T", () => {
      setGhostMode(!isGhostMode);
    });
  } catch (err) {
    console.warn("Could not register Alt+T:", err.message);
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  isQuitting = true;
  closeLiveSession("quit");
  closeAllTtsInstances();
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
});

app.on("window-all-closed", () => {
  clearTimers();
  if (process.platform !== "darwin") app.quit();
});
