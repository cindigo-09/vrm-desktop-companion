const { shell, clipboard } = require("electron");
const { execFile } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const spotify = require("./spotify-auth");

const NOTES_PATH = path.join(__dirname, "notes.txt");
const TODOS_PATH = path.join(__dirname, "todos.json");
const LOCATION_CACHE_PATH = path.join(__dirname, "location-cache.json");
const HOME = os.homedir();
const actionHistory = [];

function recordHistory(summary) {
  actionHistory.push({ at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), summary });
  if (actionHistory.length > 20) actionHistory.shift();
}

function loadTodos() {
  try {
    if (!fs.existsSync(TODOS_PATH)) return [];
    const data = JSON.parse(fs.readFileSync(TODOS_PATH, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveTodos(list) {
  fs.writeFileSync(TODOS_PATH, JSON.stringify(list, null, 2), "utf8");
}

function getBrightness() {
  return new Promise((resolve) => {
    const cmd = "(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightness -ErrorAction SilentlyContinue).CurrentBrightness";
    execFile("powershell.exe", ["-NoProfile", "-Command", cmd], { windowsHide: true, timeout: 4000 }, (err, out) => {
      if (err || !out) return resolve(null);
      const val = parseInt(out.trim(), 10);
      resolve(Number.isFinite(val) ? val : null);
    });
  });
}

function setBrightness(level) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(level))));
  return new Promise((resolve) => {
    const cmd = `(Get-WmiObject -Namespace root/WMI -Class WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue).WmiSetBrightness(1, ${pct})`;
    execFile("powershell.exe", ["-NoProfile", "-Command", cmd], { windowsHide: true, timeout: 4000 }, (err) => {
      resolve(!err ? pct : null);
    });
  });
}

// Search roots for smart folder/file lookup
const SEARCH_ROOTS = [
  "C:\\Career\\Projects",
  "C:\\Career",
  path.join(HOME, "Downloads"),
  path.join(HOME, "Desktop"),
  path.join(HOME, "Documents"),
  path.join(HOME, "Pictures"),
  path.join(HOME, "Videos"),
  path.join(HOME, "Music"),
  HOME,
];

// Start Menu shortcut directories (finds any installed desktop app safely!)
const START_MENU_DIRS = [
  path.join(process.env.APPDATA || path.join(HOME, "AppData\\Roaming"), "Microsoft\\Windows\\Start Menu\\Programs"),
  "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs",
];

// Fast direct allowlist for common Windows apps & UWP protocols
const APP_TARGETS = {
  chrome: { kind: "exe", cmd: "chrome", fallbacks: ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"] },
  edge: { kind: "protocol", url: "microsoft-edge:" },
  brave: { kind: "exe", cmd: "brave", fallbacks: ["C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe"] },
  firefox: { kind: "exe", cmd: "firefox", fallbacks: ["C:\\Program Files\\Mozilla Firefox\\firefox.exe"] },
  vscode: { kind: "exe", cmd: "code", fallbacks: [path.join(HOME, "AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe")] },
  code: { kind: "exe", cmd: "code", fallbacks: [path.join(HOME, "AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe")] },
  "visual studio code": { kind: "exe", cmd: "code", fallbacks: [path.join(HOME, "AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe")] },
  spotify: { kind: "protocol", url: "spotify:" },
  discord: { kind: "protocol", url: "discord:" },
  steam: { kind: "protocol", url: "steam:" },
  telegram: { kind: "protocol", url: "tg:" },
  notepad: { kind: "exe", cmd: "notepad.exe" },
  calculator: { kind: "protocol", url: "calculator:" },
  calc: { kind: "protocol", url: "calculator:" },
  explorer: { kind: "exe", cmd: "explorer.exe" },
  files: { kind: "exe", cmd: "explorer.exe" },
  "file explorer": { kind: "exe", cmd: "explorer.exe" },
  taskmgr: { kind: "exe", cmd: "taskmgr.exe" },
  "task manager": { kind: "exe", cmd: "taskmgr.exe" },
  settings: { kind: "protocol", url: "ms-settings:" },
  clock: { kind: "protocol", url: "ms-clock:" },
  camera: { kind: "protocol", url: "microsoft.windows.camera:" },
  paint: { kind: "exe", cmd: "mspaint.exe" },
  terminal: { kind: "exe", cmd: "wt.exe", fallbacks: ["powershell.exe"] },
  powershell: { kind: "exe", cmd: "powershell.exe" },
  cmd: { kind: "exe", cmd: "cmd.exe" },
  "recycle bin": { kind: "exe", cmd: "explorer.exe", args: ["shell:RecycleBinFolder"] },
  snipping: { kind: "protocol", url: "ms-screenclip:" },
  screenshot: { kind: "protocol", url: "ms-screenclip:" },
};

const FOLDER_TARGETS = {
  home: HOME,
  downloads: path.join(HOME, "Downloads"),
  documents: path.join(HOME, "Documents"),
  desktop: path.join(HOME, "Desktop"),
  pictures: path.join(HOME, "Pictures"),
  videos: path.join(HOME, "Videos"),
  music: path.join(HOME, "Music"),
  career: "C:\\Career",
  projects: "C:\\Career\\Projects",
  bnangkal: path.join(HOME, "Downloads", "bnangkal"),
};

const SITE_SHORTCUTS = {
  youtube: "https://www.youtube.com",
  gmail: "https://mail.google.com",
  google: "https://www.google.com",
  github: "https://github.com",
  aistudio: "https://aistudio.google.com",
  facebook: "https://www.facebook.com",
  messenger: "https://www.messenger.com",
  instagram: "https://www.instagram.com",
  reddit: "https://www.reddit.com",
  twitter: "https://x.com",
  x: "https://x.com",
  twitch: "https://www.twitch.tv",
  netflix: "https://www.netflix.com",
  spotify: "https://open.spotify.com",
  chatgpt: "https://chatgpt.com",
  claude: "https://claude.ai",
  notion: "https://www.notion.so",
  figma: "https://www.figma.com",
  canva: "https://www.canva.com",
  linkedin: "https://www.linkedin.com",
  drive: "https://drive.google.com",
  docs: "https://docs.google.com",
  sheets: "https://sheets.google.com",
  calendar: "https://calendar.google.com",
  maps: "https://maps.google.com",
};

const SPOTIFY_SECTIONS = {
  home: "spotify:home",
  search: "spotify:search",
  library: "spotify:collection",
  playlists: "spotify:collection:playlists",
  playlist: "spotify:collection:playlists",
  liked: "spotify:collection:tracks",
  "liked songs": "spotify:collection:tracks",
  favorites: "spotify:collection:tracks",
  albums: "spotify:collection:albums",
  artists: "spotify:collection:artists",
  podcasts: "spotify:collection:podcasts",
};

const MEDIA_KEYS = {
  play_pause: 179,
  pause: 179,
  play: 179,
  next: 176,
  prev: 177,
  previous: 177,
  vol_up: 175,
  volume_up: 175,
  vol_down: 174,
  volume_down: 174,
  mute: 173,
};

const activeTimers = new Set();

function normalize(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function launchExe(target) {
  const args = Array.isArray(target.args) ? target.args : [];
  for (const p of target.fallbacks || []) {
    if (fs.existsSync(p)) {
      execFile(p, args, { windowsHide: false, detached: true }, () => {});
      return true;
    }
  }
  if (args.length) {
    execFile(target.cmd, args, { windowsHide: false, detached: true }, () => {});
    return true;
  }
  execFile("cmd.exe", ["/c", "start", "", target.cmd], { windowsHide: true }, () => {});
  return true;
}

// Safely find an installed Windows Start Menu shortcut (.lnk) matching the requested app name
function findStartMenuShortcut(query) {
  const needle = normalize(query);
  if (!needle) return null;
  let best = null;
  let bestScore = 0;

  function scan(dir, depth = 0) {
    if (depth > 3 || !fs.existsSync(dir)) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scan(full, depth + 1);
      } else if (/\.lnk$/i.test(entry.name)) {
        const base = normalize(entry.name.replace(/\.lnk$/i, ""));
        if (/uninstall|help|manual|readme|website|documentation/i.test(base)) continue;
        let score = 0;
        if (base === needle) score = 100;
        else if (base.startsWith(needle)) score = 70 - Math.min(30, base.length - needle.length);
        else if (base.includes(needle)) score = 50 - Math.min(25, base.length - needle.length);
        if (score > bestScore) {
          bestScore = score;
          best = full;
        }
      }
    }
  }

  for (const d of START_MENU_DIRS) scan(d);
  return best;
}

const BLOCKED_FILE_EXTS = new Set([
  ".exe", ".bat", ".cmd", ".ps1", ".psm1", ".psd1", ".vbs", ".vbe", ".js", ".jse",
  ".cjs", ".mjs", ".wsf", ".wsh", ".msi", ".msp", ".scr", ".reg", ".lnk", ".hta",
  ".jar", ".com", ".pif", ".cpl", ".dll", ".sys", ".env",
]);
const SECRET_BASENAMES = new Set([
  ".env", ".spotify-token.json", "memory.json", "user-profile.json",
]);

function stripControlChars(str) {
  return String(str || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
}

function isWithinAllowedRoots(targetPath) {
  try {
    const real = fs.realpathSync(targetPath).toLowerCase();
    return SEARCH_ROOTS.some((root) => {
      if (!fs.existsSync(root)) return false;
      const realRoot = fs.realpathSync(root).toLowerCase();
      return real === realRoot || real.startsWith(realRoot + path.sep);
    });
  } catch {
    return false;
  }
}

function isSafeOpenableFile(filePath) {
  const base = path.basename(filePath).toLowerCase();
  const ext = path.extname(base).toLowerCase();
  if (SECRET_BASENAMES.has(base)) return false;
  if (BLOCKED_FILE_EXTS.has(ext)) return false;
  return isWithinAllowedRoots(filePath);
}

// Safely find a folder or file inside common user roots (no traversal, symlinks, executables, or secret files)
function findPathByName(query, wantKind = "folder") {
  const raw = stripControlChars(query);
  if (!raw) return null;

  // Direct absolute path ONLY if it resolves inside allowed user roots
  if (/^[a-zA-Z]:[\\/]/.test(raw) && fs.existsSync(raw)) {
    const stat = fs.lstatSync(raw);
    if (stat.isSymbolicLink()) return null;
    if (wantKind === "folder" && stat.isDirectory() && isWithinAllowedRoots(raw)) {
      return fs.realpathSync(raw);
    }
    if (wantKind === "file" && stat.isFile() && isSafeOpenableFile(raw)) {
      return fs.realpathSync(raw);
    }
    return null;
  }

  const needle = normalize(raw);
  if (!needle) return null;

  if (wantKind === "folder" && FOLDER_TARGETS[raw.toLowerCase()] && fs.existsSync(FOLDER_TARGETS[raw.toLowerCase()])) {
    return FOLDER_TARGETS[raw.toLowerCase()];
  }

  let best = null;
  let bestScore = 0;

  function scan(dir, depth = 0) {
    if (depth > 2 || !fs.existsSync(dir)) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      const full = path.join(dir, entry.name);
      const isDir = entry.isDirectory();
      const matchesKind = (wantKind === "folder" && isDir) || (wantKind === "file" && !isDir);
      if (matchesKind) {
        const base = normalize(wantKind === "file" ? path.parse(entry.name).name : entry.name);
        const fullNorm = normalize(entry.name);
        let score = 0;
        if (base === needle || fullNorm === needle) score = 100 - depth * 5;
        else if (base.startsWith(needle)) score = 75 - depth * 5 - Math.min(20, base.length - needle.length);
        else if (fullNorm.includes(needle)) score = 55 - depth * 5 - Math.min(20, fullNorm.length - needle.length);
        if (score > bestScore) {
          bestScore = score;
          best = full;
        }
      }
      if (isDir && depth < 2) {
        scan(full, depth + 1);
      }
    }
  }

  for (const root of SEARCH_ROOTS) scan(root, 0);
  return best;
}

function sendMediaKey(vkCode, repeat = 1) {
  const count = Math.max(1, Math.min(10, Number(repeat) || 1));
  const script = `$ws = New-Object -ComObject WScript.Shell; 1..${count} | ForEach-Object { $ws.SendKeys([char]${vkCode}); Start-Sleep -Milliseconds 30 }`;
  return new Promise((resolve) => {
    execFile("powershell.exe", ["-NoProfile", "-Command", script], { windowsHide: true }, (err) => {
      resolve(!err);
    });
  });
}

function getBatteryInfo() {
  return new Promise((resolve) => {
    const cmd =
      "Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1 EstimatedChargeRemaining, BatteryStatus | ConvertTo-Json -Compress";
    execFile(
      "powershell.exe",
      ["-NoProfile", "-Command", cmd],
      { windowsHide: true, timeout: 4000 },
      (err, stdout) => {
        if (err || !stdout || !stdout.trim()) return resolve(null);
        try {
          const parsed = JSON.parse(stdout.trim());
          if (parsed && typeof parsed.EstimatedChargeRemaining === "number") {
            const charging = parsed.BatteryStatus === 2 || parsed.BatteryStatus === 6;
            return resolve({ percent: parsed.EstimatedChargeRemaining, charging });
          }
        } catch {
          // Ignore parse errors
        }
        resolve(null);
      }
    );
  });
}

function getDiskFreeGb() {
  return new Promise((resolve) => {
    const cmd = "[Math]::Round((Get-PSDrive C).Free / 1GB, 1)";
    execFile("powershell.exe", ["-NoProfile", "-Command", cmd], { windowsHide: true, timeout: 3000 }, (err, out) => {
      if (err || !out) return resolve(null);
      const num = parseFloat(out.trim());
      resolve(Number.isFinite(num) ? num : null);
    });
  });
}

async function getSystemStatusText(persona) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  const totalGb = os.totalmem() / 1024 ** 3;
  const usedGb = totalGb - os.freemem() / 1024 ** 3;
  const ramPct = Math.round((usedGb / totalGb) * 100);
  const [battery, diskFree] = await Promise.all([getBatteryInfo(), getDiskFreeGb()]);
  const batText = battery
    ? ` Battery is at ${battery.percent}%${battery.charging ? " and charging" : ""}.`
    : "";
  const diskText = diskFree != null ? ` ${diskFree} GB free on C drive.` : "";

  if (persona === "jarvis") {
    return `It is ${timeStr} on ${dateStr}. Memory usage is at ${ramPct}% (${usedGb.toFixed(1)} of ${totalGb.toFixed(1)} GB).${diskText}${batText}`;
  }
  return `It's ${timeStr} on ${dateStr}. Memory is ${ramPct}% full.${diskText}${batText}`;
}

function focusSpotifyWindow() {
  return new Promise((resolve) => {
    const script = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinFocus {
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@
$p = Get-Process -Name "Spotify" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if ($p) {
  [WinFocus]::ShowWindowAsync($p.MainWindowHandle, 9) | Out-Null
  [WinFocus]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
}`;
    execFile("powershell.exe", ["-NoProfile", "-Command", script], { windowsHide: true, timeout: 4000 }, () => resolve());
  });
}

async function resolveSpotifyTrackUri(query) {
  const clientId = (process.env.SPOTIFY_CLIENT_ID || "").trim();
  const clientSecret = (process.env.SPOTIFY_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) return null;
  try {
    const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const tokRes = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(5000),
    });
    if (!tokRes.ok) return null;
    const tokData = await tokRes.json();
    const token = tokData?.access_token;
    if (!token) return null;

    const searchRes = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=1`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    return searchData?.tracks?.items?.[0]?.uri || null;
  } catch {
    return null;
  }
}

async function findYouTubeVideoId(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

const WMO_DESC = {
  0: "clear skies",
  1: "mostly clear",
  2: "partly cloudy",
  3: "overcast",
  45: "foggy",
  48: "rime fog",
  51: "light drizzle",
  53: "drizzle",
  55: "heavy drizzle",
  61: "light rain",
  63: "rain",
  65: "heavy rain",
  71: "light snow",
  73: "snow",
  80: "rain showers",
  81: "moderate showers",
  82: "heavy showers",
  95: "thunderstorms",
  96: "thunderstorms with hail",
};

function aqiLabel(aqi) {
  if (aqi == null) return null;
  if (aqi <= 50) return "good";
  if (aqi <= 100) return "moderate";
  if (aqi <= 150) return "unhealthy for sensitive groups";
  if (aqi <= 200) return "unhealthy";
  return "very unhealthy";
}

function loadCachedLocation() {
  try {
    if (!fs.existsSync(LOCATION_CACHE_PATH)) return null;
    const data = JSON.parse(fs.readFileSync(LOCATION_CACHE_PATH, "utf8"));
    if (data && data.name && Number.isFinite(Number(data.latitude)) && Number.isFinite(Number(data.longitude))) {
      return {
        name: String(data.name),
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
        detectedAt: data.detectedAt || null,
      };
    }
  } catch {
    // Ignore corrupt cache
  }
  return null;
}

function saveCachedLocation(loc) {
  try {
    fs.writeFileSync(
      LOCATION_CACHE_PATH,
      JSON.stringify(
        {
          name: loc.name,
          latitude: loc.latitude,
          longitude: loc.longitude,
          detectedAt: new Date().toISOString(),
        },
        null,
        2
      ),
      "utf8"
    );
  } catch {
    // Ignore write errors
  }
}

async function resolveLocation(cityHint) {
  const q = String(cityHint || "").trim();
  if (q) {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1`,
      { signal: AbortSignal.timeout(5000) }
    );
    const geo = await geoRes.json();
    const loc = geo?.results?.[0];
    if (!loc) throw new Error("Location not found");
    return {
      name: loc.name,
      latitude: loc.latitude,
      longitude: loc.longitude,
      source: "explicit",
    };
  }

  // Auto-detect via free HTTPS IP geolocation (no key), falling back to last cached location
  try {
    const r = await fetch("https://ipwho.is/", { signal: AbortSignal.timeout(4000) });
    if (r.ok) {
      const d = await r.json();
      if (d && d.success !== false && d.city && Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude))) {
        const loc = {
          name: [d.city, d.region].filter(Boolean).slice(0, 2).join(", "),
          latitude: Number(d.latitude),
          longitude: Number(d.longitude),
        };
        saveCachedLocation(loc);
        return { ...loc, source: "detected" };
      }
    }
  } catch {
    // Try secondary provider
  }

  try {
    const r = await fetch("https://ipapi.co/json/", { signal: AbortSignal.timeout(4000) });
    if (r.ok) {
      const d = await r.json();
      if (d && d.city && Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude))) {
        const loc = {
          name: [d.city, d.region].filter(Boolean).slice(0, 2).join(", "),
          latitude: Number(d.latitude),
          longitude: Number(d.longitude),
        };
        saveCachedLocation(loc);
        return { ...loc, source: "detected" };
      }
    }
  } catch {
    // Fall back to last cached location
  }

  const cached = loadCachedLocation();
  if (cached) return { ...cached, source: "cached" };

  // Final fallback if completely offline with no cache yet
  return { name: "Manila", latitude: 14.5995, longitude: 120.9842, source: "fallback" };
}

async function fetchWeatherDetails(city, persona) {
  let loc = null;
  try {
    loc = await resolveLocation(city);
    const { latitude: lat, longitude: lon, name } = loc;
    // Fetch detailed weather + air quality in parallel
    const [wRes, aqiRes] = await Promise.all([
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,uv_index&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`,
        { signal: AbortSignal.timeout(5000) }
      ),
      fetch(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5`,
        { signal: AbortSignal.timeout(5000) }
      ).catch(() => null),
    ]);
    const wData = await wRes.json();
    const cur = wData?.current;
    const daily = wData?.daily;
    if (!cur) throw new Error("No weather data");

    const desc = WMO_DESC[cur.weather_code] || "mixed skies";
    const temp = Math.round(cur.temperature_2m);
    const feels = Math.round(cur.apparent_temperature);
    const hi = daily?.temperature_2m_max?.[0] != null ? Math.round(daily.temperature_2m_max[0]) : null;
    const lo = daily?.temperature_2m_min?.[0] != null ? Math.round(daily.temperature_2m_min[0]) : null;
    const rainPct = daily?.precipitation_probability_max?.[0];

    let aqiPart = "";
    if (aqiRes && aqiRes.ok) {
      const aqiData = await aqiRes.json();
      const aqi = aqiData?.current?.us_aqi;
      const pm25 = aqiData?.current?.pm2_5;
      if (aqi != null) {
        aqiPart = ` Air quality is ${aqiLabel(aqi)} (AQI ${Math.round(aqi)}${pm25 != null ? `, PM2.5 ${Math.round(pm25)}` : ""}).`;
      }
    }
    const rangePart = hi != null && lo != null ? ` High ${hi}°C, low ${lo}°C` : "";
    const rainPart = rainPct != null ? `, ${rainPct}% rain chance.` : ".";

    const conditions =
      persona === "jarvis"
        ? `${temp}°C (feels ${feels}°C), ${desc}, ${cur.relative_humidity_2m}% humidity, wind ${Math.round(cur.wind_speed_10m)} km/h.${rangePart}${rainPart}${aqiPart}`
        : `${temp}°C (feels like ${feels}°C) with ${desc}.${rangePart}${rainPart}${aqiPart}`;

    return {
      location: name,
      source: loc.source,
      conditions,
      fullText: persona === "jarvis" ? `In ${name}: ${conditions}` : `${name}: ${conditions}`,
    };
  } catch {
    const fallbackName = String(city || "").trim() || loc?.name || loadCachedLocation()?.name || "Manila";
    // Graceful fallback to wttr.in
    try {
      const res = await fetch(`https://wttr.in/${encodeURIComponent(fallbackName)}?format=j1`, { signal: AbortSignal.timeout(5000) });
      const data = await res.json();
      const cur = data?.current_condition?.[0];
      if (!cur) throw new Error("No fallback");
      const conditions = `${cur.temp_C}°C (feels ${cur.FeelsLikeC}°C), ${cur.weatherDesc?.[0]?.value || ""}, ${cur.humidity}% humidity.`;
      return {
        location: fallbackName,
        source: loc?.source || "cached",
        conditions,
        fullText: `In ${fallbackName}: ${conditions}`,
      };
    } catch {
      const msg =
        persona === "jarvis"
          ? "Weather and air quality feeds are unreachable right now, sir."
          : "The weather scroll didn't load just now.";
      return {
        location: fallbackName,
        source: loc?.source || "cached",
        conditions: msg,
        fullText: msg,
      };
    }
  }
}

async function fetchWeatherText(city, persona) {
  const details = await fetchWeatherDetails(city, persona);
  return details.fullText;
}

async function buildDailyBriefing(city, persona) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  const details = await fetchWeatherDetails(city, persona);
  const locSuffix = details.source === "cached" ? " (last detected)" : "";
  return `It is ${timeStr} on ${dateStr} · ${details.location}${locSuffix}. ${details.conditions}`;
}

function formatDuration(seconds) {
  const s = Math.max(1, Math.round(seconds));
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem ? `${m}m ${rem}s` : `${m} minute${m === 1 ? "" : "s"}`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm ? `${h}h ${rm}m` : `${h} hour${h === 1 ? "" : "s"}`;
}

async function executeSingleCommand(command, { persona = "frieren", onTimerDone, onSwitchPersona } = {}) {
  if (!command || typeof command !== "object" || !command.type) {
    return { executed: false };
  }

  const type = String(command.type).toLowerCase().trim();

  if (type === "open_app") {
    const appKey = String(command.app || command.name || "").trim();
    const target = APP_TARGETS[appKey.toLowerCase()];
    if (target) {
      if (target.kind === "protocol") {
        await shell.openExternal(target.url);
      } else {
        launchExe(target);
      }
      return { executed: true };
    }
    // Dynamic Start Menu shortcut lookup for ANY installed app!
    const shortcut = findStartMenuShortcut(appKey);
    if (shortcut) {
      await shell.openPath(shortcut);
      return { executed: true, matched: path.basename(shortcut, ".lnk") };
    }
    return { executed: false, note: `Couldn't find an app named "${appKey}".` };
  }

  if (type === "play_song" || type === "play_music") {
    const query = String(command.query || command.song || command.name || "").trim();
    const kind = String(command.kind || "track").toLowerCase().trim();
    const platform = String(command.platform || (spotify.isConnected() ? "spotify" : "youtube")).toLowerCase().trim();
    if (!query) return { executed: false };

    if (platform === "spotify") {
      // 1. Best: Spotify Premium OAuth background auto-play (zero clicks!)
      if (spotify.isConnected()) {
        try {
          let played = await spotify.playQuery(query, kind);
          if (!played.ok && played.reason === "NO_DEVICE") {
            // Wake Spotify Desktop and poll up to ~5s for the active device, then auto-play!
            await shell.openExternal("spotify:");
            for (let attempt = 0; attempt < 5; attempt++) {
              await new Promise((r) => setTimeout(r, 1000));
              const dev = await spotify.getActiveDeviceId().catch(() => null);
              if (dev) {
                played = await spotify.playQuery(query, kind);
                break;
              }
            }
          }
          if (played.ok) {
            recordHistory(`Played ${played.label} on Spotify`);
            return {
              executed: true,
              overrideText:
                persona === "jarvis"
                  ? `Now playing ${played.label} on Spotify, sir.`
                  : `Playing ${played.label} on Spotify now.`,
            };
          }
          if (played.reason === "NO_DEVICE") {
            return {
              executed: true,
              overrideText:
                persona === "jarvis"
                  ? "Spotify is still waking up, sir — no active device responded yet. Try again in a moment."
                  : "Spotify is still waking up. Try asking me again in a second.",
            };
          }
          if (played.reason === "NOT_FOUND") {
            await shell.openExternal(`spotify:search:${encodeURIComponent(query)}`);
            await focusSpotifyWindow();
            return {
              executed: false,
              overrideText:
                persona === "jarvis"
                  ? `I couldn't find "${query}" on Spotify, sir, so I opened search for you.`
                  : `Couldn't find "${query}" on Spotify — opened search instead.`,
            };
          }
        } catch (err) {
          if (err.status === 403) {
            // Non-Premium account: fall back cleanly to opening track/search
            const exactUri = await resolveSpotifyTrackUri(query);
            await shell.openExternal(exactUri || `spotify:search:${encodeURIComponent(query)}`);
            await focusSpotifyWindow();
            return {
              executed: true,
              overrideText:
                persona === "jarvis"
                  ? `Opened "${query}" in Spotify, sir. Spotify requires Premium for background auto-play, so just tap play.`
                  : `Opened "${query}" in Spotify — tap play to start.`,
            };
          }
          const detail = String(err?.message || err || "").slice(0, 120);
          return {
            executed: false,
            overrideText:
              persona === "jarvis"
                ? `Spotify couldn't start playback, sir: ${detail}`
                : `Spotify had trouble playing that: ${detail}`,
          };
        }
      }

      // 2. Fallback: exact track URI if Client ID/Secret set, else search
      const exactUri = await resolveSpotifyTrackUri(query);
      await shell.openExternal(exactUri || `spotify:search:${encodeURIComponent(query)}`);
      await focusSpotifyWindow();
      return {
        executed: true,
        overrideText:
          persona === "jarvis"
            ? `Pulled up "${query}" in Spotify, sir. Right-click and choose "Connect Spotify" to enable zero-click auto-play.`
            : `Opened "${query}" in Spotify. Connect Spotify from the right-click menu for auto-play.`,
      };
    }

    const videoId = await findYouTubeVideoId(query);
    if (videoId) {
      await shell.openExternal(`https://www.youtube.com/watch?v=${videoId}&autoplay=1`);
      recordHistory(`Played "${query}" on YouTube`);
      return {
        executed: true,
        overrideText:
          persona === "jarvis" ? `Now playing ${query}, sir.` : `Playing ${query} now.`,
      };
    }

    await shell.openExternal(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`);
    return { executed: true, note: `Couldn't auto-pick a track, opened YouTube search for "${query}".` };
  }

  if (type === "spotify_control") {
    const act = String(command.action || "").toLowerCase().trim();
    if (spotify.isConnected()) {
      try {
        if (act === "now_playing") {
          const cur = await spotify.getNowPlaying();
          if (!cur) {
            return {
              executed: true,
              overrideText: persona === "jarvis" ? "Nothing is currently playing on Spotify, sir." : "Nothing's playing right now.",
            };
          }
          return {
            executed: true,
            overrideText: `${cur.isPlaying ? "Now playing" : "Paused on"} ${cur.name}${cur.artists ? ` by ${cur.artists}` : ""}.`,
          };
        }
        if (act === "like" || act === "save") {
          const r = await spotify.likeCurrentTrack();
          if (!r.ok) {
            return { executed: false, overrideText: "Nothing is currently playing to like." };
          }
          recordHistory(`Liked "${r.label}" on Spotify`);
          return {
            executed: true,
            overrideText:
              persona === "jarvis" ? `Saved ${r.label} to your Liked Songs, sir.` : `Liked ${r.label}.`,
          };
        }
        if (act === "unlike" || act === "unsave") {
          const r = await spotify.unlikeCurrentTrack();
          if (!r.ok) {
            return { executed: false, overrideText: "Nothing is currently playing to remove." };
          }
          recordHistory(`Unliked "${r.label}" on Spotify`);
          return {
            executed: true,
            overrideText:
              persona === "jarvis" ? `Removed ${r.label} from your Liked Songs, sir.` : `Removed ${r.label} from liked songs.`,
          };
        }
        if (act === "add_to_playlist") {
          const playlistName = String(command.playlist || command.name || command.value || "").trim();
          const r = await spotify.addCurrentTrackToPlaylist(playlistName);
          if (!r.ok) {
            return {
              executed: false,
              overrideText:
                r.reason === "NOTHING_PLAYING"
                  ? "Nothing is playing right now to add."
                  : `Couldn't find a playlist matching "${playlistName}".`,
            };
          }
          recordHistory(`Added "${r.track}" to playlist "${r.playlist}"`);
          return {
            executed: true,
            overrideText:
              persona === "jarvis"
                ? `Added ${r.track} to your "${r.playlist}" playlist, sir.`
                : `Added ${r.track} to "${r.playlist}".`,
          };
        }
        if (act === "create_playlist") {
          const title = String(command.name || command.playlist || command.value || "").trim();
          const r = await spotify.createPlaylist(title, Boolean(command.public));
          if (!r.ok) {
            return { executed: false, overrideText: "I need a playlist name to create one." };
          }
          recordHistory(`Created playlist "${r.name}"`);
          return {
            executed: true,
            overrideText:
              persona === "jarvis"
                ? `Created your new playlist "${r.name}", sir.`
                : `Made a new playlist called "${r.name}".`,
          };
        }
        if (act === "list_playlists") {
          const names = await spotify.listMyPlaylists(10);
          return {
            executed: true,
            overrideText: names.length
              ? `Your playlists: ${names.join(", ")}.`
              : "You don't have any playlists yet.",
          };
        }
        if (act === "top_tracks") {
          const tracks = await spotify.getTopTracks(command.range || "short_term", 5);
          return {
            executed: true,
            overrideText: tracks.length
              ? `Your top tracks: ${tracks.join("; ")}.`
              : "No top tracks found yet.",
          };
        }
        if (act === "recently_played") {
          const tracks = await spotify.getRecentlyPlayed(5);
          return {
            executed: true,
            overrideText: tracks.length
              ? `Recently played: ${tracks.join("; ")}.`
              : "No recently played tracks found.",
          };
        }
        const msg = await spotify.controlPlayback(act, command.value);
        if (msg) {
          recordHistory(`Spotify: ${msg}`);
          return { executed: true, overrideText: persona === "jarvis" ? `${msg.replace(/\.$/, "")}, sir.` : msg };
        }
      } catch (err) {
        return {
          executed: false,
          overrideText: persona === "jarvis" ? `Spotify control failed: ${err.message}` : `Spotify didn't respond: ${err.message}`,
        };
      }
    }
    return {
      executed: false,
      overrideText:
        persona === "jarvis"
          ? 'Spotify is not connected yet, sir. Add SPOTIFY_CLIENT_ID to .env and right-click → Connect Spotify.'
          : 'Connect Spotify first from the right-click menu.',
    };
  }

  if (type === "spotify") {
    const rawSection = String(command.section || "").toLowerCase().trim();
    const rawUri = String(command.uri || command.url || "").trim();
    const query = String(command.query || command.playlist || command.song || command.artist || "").trim();

    if (spotify.isConnected()) {
      try {
        if (/^spotify:(playlist|album|track|artist|show|episode|user):/i.test(rawUri)) {
          const played = await spotify.playContextUri(rawUri);
          if (played.ok) {
            recordHistory(`Played Spotify URI`);
            return { executed: true, overrideText: persona === "jarvis" ? "Playing that on Spotify now, sir." : "Playing it on Spotify." };
          }
        } else if (query) {
          const kind = command.playlist || /\bplaylist\b/i.test(query) ? "playlist" : command.artist ? "artist" : "track";
          let played = await spotify.playQuery(query, kind);
          if (!played.ok && played.reason === "NO_DEVICE") {
            await shell.openExternal("spotify:");
            for (let attempt = 0; attempt < 5; attempt++) {
              await new Promise((r) => setTimeout(r, 1000));
              const dev = await spotify.getActiveDeviceId().catch(() => null);
              if (dev) {
                played = await spotify.playQuery(query, kind);
                break;
              }
            }
          }
          if (played.ok) {
            recordHistory(`Played ${played.label} on Spotify`);
            return {
              executed: true,
              overrideText: persona === "jarvis" ? `Now playing ${played.label} on Spotify, sir.` : `Playing ${played.label}.`,
            };
          }
        }
      } catch (err) {
        const detail = String(err?.message || err || "").slice(0, 120);
        if (detail && err?.status !== 403) {
          return {
            executed: false,
            overrideText: persona === "jarvis" ? `Spotify playback failed, sir: ${detail}` : `Spotify couldn't play that: ${detail}`,
          };
        }
      }
    }

    if (/^spotify:(playlist|album|track|artist|show|episode|user):/i.test(rawUri)) {
      await shell.openExternal(rawUri);
      await focusSpotifyWindow();
      return { executed: true };
    }
    if (/^https?:\/\/open\.spotify\.com\//i.test(rawUri)) {
      await shell.openExternal(rawUri);
      return { executed: true };
    }
    if (rawSection && SPOTIFY_SECTIONS[rawSection]) {
      await shell.openExternal(SPOTIFY_SECTIONS[rawSection]);
      await focusSpotifyWindow();
      return { executed: true };
    }
    if (query) {
      await shell.openExternal(`spotify:search:${encodeURIComponent(query)}`);
      await focusSpotifyWindow();
      return { executed: true };
    }
    await shell.openExternal("spotify:");
    await focusSpotifyWindow();
    return { executed: true };
  }

  if (type === "open_folder") {
    const query = String(command.folder || command.path || command.name || "").trim();
    const folderPath = findPathByName(query, "folder");
    if (!folderPath) {
      return { executed: false, note: `Couldn't find a folder matching "${query}".` };
    }
    await shell.openPath(folderPath);
    return { executed: true, matched: folderPath };
  }

  if (type === "open_file") {
    const query = stripControlChars(command.file || command.path || command.name || "");
    const filePath = findPathByName(query, "file");
    if (!filePath || !isSafeOpenableFile(filePath)) {
      return { executed: false, note: `Couldn't safely open a file matching "${query}".` };
    }
    await shell.openPath(filePath);
    recordHistory(`Opened file "${path.basename(filePath)}"`);
    return { executed: true, matched: path.basename(filePath) };
  }

  if (type === "open_url") {
    const raw = stripControlChars(command.url || command.site || "");
    const shortcut = SITE_SHORTCUTS[raw.toLowerCase()];
    const candidate = shortcut || (/^[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(raw) ? `https://${raw}` : raw);
    let parsedUrl;
    try {
      parsedUrl = new URL(candidate);
    } catch {
      return { executed: false, note: "Invalid URL." };
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return { executed: false, note: "Blocked non-http(s) URL." };
    }
    if (parsedUrl.username || parsedUrl.password) {
      return { executed: false, note: "Blocked URL with embedded credentials." };
    }
    await shell.openExternal(parsedUrl.toString());
    return { executed: true };
  }

  if (type === "search_web") {
    const q = String(command.query || "").trim();
    if (!q) return { executed: false };
    await shell.openExternal(`https://www.google.com/search?q=${encodeURIComponent(q)}`);
    return { executed: true };
  }

  if (type === "search_youtube") {
    const q = String(command.query || "").trim();
    if (!q) return { executed: false };
    await shell.openExternal(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`);
    return { executed: true };
  }

  if (type === "search_github") {
    const q = String(command.query || "").trim();
    if (!q) return { executed: false };
    await shell.openExternal(`https://github.com/search?q=${encodeURIComponent(q)}`);
    return { executed: true };
  }

  if (type === "search_wikipedia") {
    const q = String(command.query || "").trim();
    if (!q) return { executed: false };
    await shell.openExternal(`https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}`);
    return { executed: true };
  }

  if (type === "maps") {
    const origin = String(command.from || "").trim();
    const dest = String(command.to || command.destination || command.query || "").trim();
    if (!dest) return { executed: false };
    if (origin) {
      await shell.openExternal(
        `https://www.google.com/maps/dir/${encodeURIComponent(origin)}/${encodeURIComponent(dest)}`
      );
    } else {
      await shell.openExternal(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dest)}`
      );
    }
    return { executed: true };
  }

  if (type === "weather") {
    const text = await fetchWeatherText(command.city || command.location || "", persona);
    return { executed: true, overrideText: text };
  }

  if (type === "media_control") {
    const act = String(command.action || command.key || "").toLowerCase().trim();
    const vk = MEDIA_KEYS[act];
    if (!vk) return { executed: false, note: `Unknown media action "${act}".` };
    const repeat = act.includes("up") || act.includes("down") ? Number(command.steps || 3) : 1;
    await sendMediaKey(vk, repeat);
    return { executed: true };
  }

  if (type === "system_status") {
    const summary = await getSystemStatusText(persona);
    return { executed: true, overrideText: summary };
  }

  if (type === "set_timer") {
    const rawSec = Number(command.seconds || 0);
    const rawMin = Number(command.minutes || 0);
    const totalSec = Math.max(1, Math.min(86400, Math.round(rawSec || rawMin * 60)));
    const label = String(command.label || "").trim().slice(0, 60);
    if (!totalSec) return { executed: false };
    const handle = setTimeout(() => {
      activeTimers.delete(handle);
      if (typeof onTimerDone === "function") {
        onTimerDone({ seconds: totalSec, label, human: formatDuration(totalSec) });
      }
    }, totalSec * 1000);
    activeTimers.add(handle);
    return { executed: true, note: `Timer set for ${formatDuration(totalSec)}.` };
  }

  if (type === "save_note") {
    const content = stripControlChars(command.text || command.note || "").slice(0, 500);
    if (!content) return { executed: false };
    const stamp = new Date().toLocaleString();
    fs.appendFileSync(NOTES_PATH, `[${stamp}] ${content}\n`, "utf8");
    return { executed: true };
  }

  if (type === "read_notes") {
    if (!fs.existsSync(NOTES_PATH)) {
      return {
        executed: true,
        overrideText:
          persona === "jarvis"
            ? "You don't have any saved notes yet, sir."
            : "Your notebook is still blank.",
      };
    }
    const lines = fs
      .readFileSync(NOTES_PATH, "utf8")
      .split(/\r?\n/)
      .filter(Boolean);
    const latest = lines.slice(-3).join(" / ");
    return {
      executed: true,
      overrideText: latest
        ? `Latest notes: ${latest}`
        : persona === "jarvis"
        ? "Your notes file is empty, sir."
        : "Your notebook is empty.",
    };
  }

  if (type === "open_notes") {
    if (!fs.existsSync(NOTES_PATH)) fs.writeFileSync(NOTES_PATH, "", "utf8");
    await shell.openPath(NOTES_PATH);
    return { executed: true };
  }

  if (type === "clipboard_copy") {
    const content = String(command.text || "").trim();
    if (!content) return { executed: false };
    clipboard.writeText(content);
    return { executed: true };
  }

  if (type === "clipboard_read") {
    const content = clipboard.readText().trim();
    return {
      executed: true,
      overrideText: content
        ? `Your clipboard says: ${content.slice(0, 220)}`
        : persona === "jarvis"
        ? "Your clipboard is currently empty, sir."
        : "There's nothing copied right now.",
    };
  }

  if (type === "screenshot") {
    await shell.openExternal("ms-screenclip:");
    return { executed: true };
  }

  if (type === "daily_briefing") {
    const text = await buildDailyBriefing(command.city || "", persona);
    recordHistory("Delivered daily briefing");
    return { executed: true, overrideText: text };
  }

  if (type === "brightness_get") {
    const lvl = await getBrightness();
    return {
      executed: lvl != null,
      overrideText:
        lvl != null
          ? persona === "jarvis"
            ? `Screen brightness is currently at ${lvl}%, sir.`
            : `Brightness is at ${lvl}%.`
          : "I couldn't read brightness on this display.",
    };
  }

  if (type === "brightness_set") {
    const lvl = await setBrightness(command.level ?? command.percent ?? 50);
    if (lvl != null) recordHistory(`Set brightness to ${lvl}%`);
    return {
      executed: lvl != null,
      overrideText:
        lvl != null
          ? persona === "jarvis"
            ? `Brightness adjusted to ${lvl}%, sir.`
            : `Set brightness to ${lvl}%.`
          : "Brightness control isn't supported on this monitor.",
    };
  }

  if (type === "todo_add") {
    const title = String(command.title || command.text || "").trim();
    if (!title) return { executed: false };
    const list = loadTodos();
    list.push({ id: Date.now(), title, done: false, createdAt: new Date().toLocaleDateString() });
    saveTodos(list);
    recordHistory(`Added task "${title}"`);
    return { executed: true };
  }

  if (type === "todo_list") {
    const list = loadTodos().filter((t) => !t.done);
    if (!list.length) {
      return {
        executed: true,
        overrideText: persona === "jarvis" ? "Your task list is completely clear, sir." : "No tasks left on your list.",
      };
    }
    const items = list.slice(0, 6).map((t, i) => `${i + 1}. ${t.title}`).join(", ");
    return { executed: true, overrideText: `Open tasks: ${items}.` };
  }

  if (type === "todo_done") {
    const q = String(command.title || command.text || "").toLowerCase().trim();
    const list = loadTodos();
    const hit = list.find((t) => !t.done && (!q || t.title.toLowerCase().includes(q)));
    if (!hit) {
      return {
        executed: false,
        overrideText: persona === "jarvis" ? "I couldn't find that task on your list, sir." : "Couldn't find that task.",
      };
    }
    hit.done = true;
    saveTodos(list);
    recordHistory(`Completed task "${hit.title}"`);
    return {
      executed: true,
      overrideText: persona === "jarvis" ? `Marked "${hit.title}" as complete, sir.` : `Checked off "${hit.title}".`,
    };
  }

  if (type === "action_history") {
    if (!actionHistory.length) {
      return { executed: true, overrideText: "I haven't executed any desktop actions in this session yet." };
    }
    const recent = actionHistory.slice(-4).map((h) => `${h.at} ${h.summary}`).join("; ");
    return { executed: true, overrideText: `Recent actions: ${recent}.` };
  }

  if (type === "lock_pc") {
    execFile("rundll32.exe", ["user32.dll,LockWorkStation"], { windowsHide: true }, () => {});
    return { executed: true };
  }

  if (type === "switch_persona") {
    const target = String(command.persona || "").toLowerCase().trim();
    if ((target === "jarvis" || target === "frieren" || target === "maomao") && typeof onSwitchPersona === "function") {
      onSwitchPersona(target);
      return { executed: true };
    }
    return { executed: false };
  }

  return { executed: false };
}

async function executeCommands(commands, context = {}) {
  const list = Array.isArray(commands) ? commands.filter(Boolean).slice(0, 6) : commands ? [commands] : [];
  let overrideText = null;
  const notes = [];
  for (const cmd of list) {
    const res = await executeSingleCommand(cmd, context);
    if (res?.overrideText) {
      overrideText = overrideText ? `${overrideText} ${res.overrideText}` : res.overrideText;
    } else if (res?.note && !res.executed) {
      notes.push(res.note);
    }
  }
  return { overrideText, notes };
}

function clearTimers() {
  for (const h of activeTimers) clearTimeout(h);
  activeTimers.clear();
}

module.exports = {
  executeCommand: executeSingleCommand,
  executeCommands,
  getSystemStatusText,
  getBatteryInfo,
  findStartMenuShortcut,
  findPathByName,
  findYouTubeVideoId,
  fetchWeatherText,
  buildDailyBriefing,
  getBrightness,
  setBrightness,
  clearTimers,
  NOTES_PATH,
  TODOS_PATH,
};
