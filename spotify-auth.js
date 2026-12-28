const crypto = require("crypto");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { shell } = require("electron");

const TOKEN_PATH = path.join(__dirname, ".spotify-token.json");
const REDIRECT_PORT = 8888;
const REDIRECT_URI = `http://127.0.0.1:${REDIRECT_PORT}/callback`;
const SCOPES = [
  "user-modify-playback-state",
  "user-read-playback-state",
  "user-read-currently-playing",
  "playlist-read-private",
  "playlist-read-collaborative",
  "playlist-modify-private",
  "playlist-modify-public",
  "user-library-read",
  "user-library-modify",
  "user-top-read",
  "user-read-recently-played",
].join(" ");

let authServer = null;

function getClientId() {
  return (process.env.SPOTIFY_CLIENT_ID || "").trim();
}

function getClientSecret() {
  return (process.env.SPOTIFY_CLIENT_SECRET || "").trim();
}

function isConfigured() {
  return Boolean(getClientId());
}

function loadTokens() {
  try {
    if (!fs.existsSync(TOKEN_PATH)) return null;
    return JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
  } catch {
    return null;
  }
}

function saveTokens(tok) {
  const existing = loadTokens() || {};
  const merged = {
    access_token: tok.access_token || existing.access_token,
    refresh_token: tok.refresh_token || existing.refresh_token,
    expires_at: Date.now() + Math.max(60, Number(tok.expires_in || 3600) - 60) * 1000,
  };
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(merged, null, 2), "utf8");
  return merged;
}

function isConnected() {
  const tok = loadTokens();
  return Boolean(tok && (tok.access_token || tok.refresh_token));
}

function disconnect() {
  try {
    if (fs.existsSync(TOKEN_PATH)) fs.unlinkSync(TOKEN_PATH);
  } catch {
    // Ignore
  }
}

function base64Url(buf) {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function exchangeToken(params) {
  const clientId = getClientId();
  const clientSecret = getClientSecret();
  const headers = { "Content-Type": "application/x-www-form-urlencoded" };
  if (clientSecret) {
    headers.Authorization = `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`;
  } else {
    params.client_id = clientId;
  }
  const body = new URLSearchParams(params).toString();
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(8000),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error_description || data?.error || `HTTP ${res.status}`);
  }
  return saveTokens(data);
}

async function getAccessToken() {
  if (!isConfigured()) return null;
  let tok = loadTokens();
  if (!tok) return null;
  if (tok.access_token && Date.now() < (tok.expires_at || 0)) {
    return tok.access_token;
  }
  if (!tok.refresh_token) return null;
  tok = await exchangeToken({
    grant_type: "refresh_token",
    refresh_token: tok.refresh_token,
  });
  return tok.access_token;
}

// One-click OAuth PKCE flow on http://127.0.0.1:8888/callback
function startOAuthLogin() {
  return new Promise((resolve, reject) => {
    const clientId = getClientId();
    if (!clientId) {
      return reject(new Error("Add SPOTIFY_CLIENT_ID to your .env file first."));
    }
    if (authServer) {
      try {
        authServer.close();
      } catch {
        // Ignore
      }
      authServer = null;
    }

    const verifier = base64Url(crypto.randomBytes(48));
    const challenge = base64Url(crypto.createHash("sha256").update(verifier).digest());
    const state = base64Url(crypto.randomBytes(16));

    const timer = setTimeout(() => {
      if (authServer) {
        authServer.close();
        authServer = null;
      }
      reject(new Error("Spotify login timed out."));
    }, 120000);

    authServer = http.createServer(async (req, res) => {
      try {
        const host = String(req.headers.host || "").toLowerCase();
        if (host !== `127.0.0.1:${REDIRECT_PORT}` && host !== `localhost:${REDIRECT_PORT}`) {
          res.writeHead(403);
          res.end("Forbidden host");
          return;
        }
        const u = new URL(req.url, `http://127.0.0.1:${REDIRECT_PORT}`);
        if (u.pathname !== "/callback") {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const code = u.searchParams.get("code");
        const err = u.searchParams.get("error");
        const retState = u.searchParams.get("state");

        if (err || !code || retState !== state) {
          res.writeHead(400, { "Content-Type": "text/html" });
          res.end("<h2>Spotify login cancelled or failed. You can close this tab.</h2>");
          clearTimeout(timer);
          authServer.close();
          authServer = null;
          return reject(new Error(err || "Spotify login failed."));
        }

        await exchangeToken({
          grant_type: "authorization_code",
          code,
          redirect_uri: REDIRECT_URI,
          code_verifier: verifier,
        });

        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(
          "<body style='font-family:system-ui;background:#0d1420;color:#ffd98a;display:grid;place-items:center;height:100vh;margin:0'>" +
            "<div style='text-align:center'><h1>Spotify Connected!</h1><p>You can close this tab and return to J.A.R.V.I.S. / Frieren.</p></div></body>"
        );
        clearTimeout(timer);
        authServer.close();
        authServer = null;
        resolve({ ok: true });
      } catch (e) {
        clearTimeout(timer);
        if (authServer) {
          authServer.close();
          authServer = null;
        }
        reject(e);
      }
    });

    authServer.on("error", (err) => {
      clearTimeout(timer);
      authServer = null;
      reject(new Error(`Callback server error on port ${REDIRECT_PORT}: ${err.message}`));
    });

    authServer.listen(REDIRECT_PORT, "127.0.0.1", async () => {
      const authUrl =
        "https://accounts.spotify.com/authorize?" +
        new URLSearchParams({
          client_id: clientId,
          response_type: "code",
          redirect_uri: REDIRECT_URI,
          scope: SCOPES,
          state,
          code_challenge_method: "S256",
          code_challenge: challenge,
        }).toString();
      await shell.openExternal(authUrl);
    });
  });
}

async function spotifyApi(endpoint, { method = "GET", body } = {}) {
  const token = await getAccessToken();
  if (!token) throw new Error("NOT_CONNECTED");
  const opts = {
    method,
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(7000),
  };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`https://api.spotify.com/v1${endpoint}`, opts);
  if (res.status === 204 || res.status === 202) return null;
  const text = await res.text();
  if (!res.ok) {
    let msg = text;
    try {
      msg = JSON.parse(text)?.error?.message || text;
    } catch {
      // Keep raw text
    }
    const err = new Error(`Spotify API ${res.status}: ${msg}`);
    err.status = res.status;
    throw err;
  }
  return text ? JSON.parse(text) : null;
}

async function getActiveDeviceId() {
  const data = await spotifyApi("/me/player/devices");
  const devices = data?.devices || [];
  if (!devices.length) return null;
  const active = devices.find((d) => d.is_active);
  const computer = devices.find((d) => d.type === "Computer");
  return (active || computer || devices[0]).id;
}

function normName(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function cleanPlayQuery(query) {
  return String(query || "")
    .trim()
    .replace(/\b(?:on|in|using|via)\s+spotify\b/gi, "")
    .replace(/\b(?:please|pls|plz|po|lang|naman)\b/gi, "")
    .replace(/^\s*(?:my|the|a|an|yung|ang|ng)\s+/i, "")
    .replace(/\s+(?:playlist|song|track|album|music)\s*$/i, "")
    .replace(/^\s*(?:playlist|song|track|album)\s+/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^["'`]+|["'`]+$/g, "")
    .trim();
}

let cachedPlaylists = null;
let cachedPlaylistsAt = 0;

async function fetchAllMyPlaylists(maxItems = 150) {
  if (cachedPlaylists && Date.now() - cachedPlaylistsAt < 60000) {
    return cachedPlaylists;
  }
  const all = [];
  let offset = 0;
  while (offset < maxItems) {
    const data = await spotifyApi(`/me/playlists?limit=50&offset=${offset}`);
    const batch = (data?.items || []).filter(Boolean);
    all.push(...batch);
    if (batch.length < 50 || !data?.next) break;
    offset += 50;
  }
  cachedPlaylists = all;
  cachedPlaylistsAt = Date.now();
  return all;
}

function findBestPlaylistMatch(items, rawQuery, cleanQuery, strict) {
  const qRaw = String(rawQuery || "").toLowerCase().trim();
  const qClean = String(cleanQuery || "").toLowerCase().trim();
  const qNorm = normName(qClean || qRaw);
  if (!qNorm) return null;

  let best = null;
  let bestScore = 0;
  for (const p of items) {
    const pn = String(p?.name || "").toLowerCase().trim();
    const pnNorm = normName(pn);
    if (!pnNorm || !p?.uri) continue;
    let score = 0;
    if (pn === qRaw || pn === qClean || pnNorm === qNorm) score = 100;
    else if (pnNorm.startsWith(qNorm) && qNorm.length >= 2) score = 85;
    else if (pnNorm.includes(qNorm) && qNorm.length >= 2) score = strict ? 75 : 65;
    else if (strict && qNorm.includes(pnNorm) && pnNorm.length >= 3) score = 60;
    else if (strict) {
      const qWords = qNorm.split(" ").filter((w) => w.length >= 2);
      const pWords = new Set(pnNorm.split(" "));
      if (qWords.length) {
        const hits = qWords.filter((w) => pWords.has(w)).length;
        const ratio = hits / qWords.length;
        if (ratio >= 0.6) score = 50 * ratio;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore >= (strict ? 35 : 85) ? best : null;
}

async function playWithDeviceRetry(deviceId, body) {
  try {
    await spotifyApi(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
      method: "PUT",
      body,
    });
  } catch (err) {
    if (err?.status === 404 || err?.status === 502 || err?.status === 503) {
      try {
        await spotifyApi("/me/player", {
          method: "PUT",
          body: { device_ids: [deviceId], play: false },
        });
      } catch {
        // Ignore transfer error and still retry play once
      }
      await new Promise((r) => setTimeout(r, 450));
      await spotifyApi(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
        method: "PUT",
        body,
      });
    } else {
      throw err;
    }
  }
}

async function playQuery(query, kind = "track") {
  const deviceId = await getActiveDeviceId();
  if (!deviceId) {
    return { ok: false, reason: "NO_DEVICE" };
  }

  const rawQ = String(query || "").trim();
  const cleanedQ = cleanPlayQuery(rawQ) || rawQ;
  const searchType = ["track", "album", "artist", "playlist"].includes(kind) ? kind : "track";

  // 1. Check user's own playlists (exact match always wins; fuzzy match when kind === "playlist")
  try {
    const myPlaylists = await fetchAllMyPlaylists(150);
    const match = findBestPlaylistMatch(myPlaylists, rawQ, cleanedQ, searchType === "playlist");
    if (match?.uri) {
      await playWithDeviceRetry(deviceId, { context_uri: match.uri });
      return { ok: true, label: `playlist "${match.name.trim()}"`, uri: match.uri };
    }
  } catch {
    // Fall through to Spotify search
  }

  // 2. Search Spotify catalog (cross-type fallback if primary type has no hit)
  const typeOrder =
    searchType === "playlist"
      ? ["playlist", "track", "album", "artist"]
      : searchType === "album"
      ? ["album", "track"]
      : searchType === "artist"
      ? ["artist", "track"]
      : ["track", "playlist", "album", "artist"];

  for (const t of typeOrder) {
    const res = await spotifyApi(
      `/search?q=${encodeURIComponent(cleanedQ)}&type=${t}&limit=3`
    );
    if (t === "track") {
      const track = (res?.tracks?.items || []).find((x) => x?.uri);
      if (track?.uri) {
        await playWithDeviceRetry(deviceId, { uris: [track.uri] });
        const artist = track.artists?.map((a) => a.name).join(", ") || "";
        return { ok: true, label: artist ? `${track.name} by ${artist}` : track.name, uri: track.uri };
      }
    } else {
      const bucket = (res?.[`${t}s`]?.items || []).find((x) => x?.uri);
      if (bucket?.uri) {
        await playWithDeviceRetry(deviceId, { context_uri: bucket.uri });
        return { ok: true, label: `${t === "playlist" ? "playlist " : ""}${bucket.name}`, uri: bucket.uri };
      }
    }
  }

  return { ok: false, reason: "NOT_FOUND" };
}

async function playContextUri(uri) {
  const deviceId = await getActiveDeviceId();
  if (!deviceId) return { ok: false, reason: "NO_DEVICE" };
  const isTrack = /^spotify:track:/i.test(uri);
  await spotifyApi(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
    method: "PUT",
    body: isTrack ? { uris: [uri] } : { context_uri: uri },
  });
  return { ok: true };
}

async function controlPlayback(action, value) {
  const deviceId = await getActiveDeviceId();
  const q = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
  switch (action) {
    case "pause":
      await spotifyApi(`/me/player/pause${q}`, { method: "PUT" });
      return "Playback paused.";
    case "resume":
    case "play":
      await spotifyApi(`/me/player/play${q}`, { method: "PUT" });
      return "Playback resumed.";
    case "next":
      await spotifyApi(`/me/player/next${q}`, { method: "POST" });
      return "Skipped to the next track.";
    case "prev":
    case "previous":
      await spotifyApi(`/me/player/previous${q}`, { method: "POST" });
      return "Went back to the previous track.";
    case "shuffle_on":
      await spotifyApi(`/me/player/shuffle?state=true${deviceId ? `&device_id=${encodeURIComponent(deviceId)}` : ""}`, { method: "PUT" });
      return "Shuffle turned on.";
    case "shuffle_off":
      await spotifyApi(`/me/player/shuffle?state=false${deviceId ? `&device_id=${encodeURIComponent(deviceId)}` : ""}`, { method: "PUT" });
      return "Shuffle turned off.";
    case "volume": {
      const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 50)));
      await spotifyApi(`/me/player/volume?volume_percent=${pct}${deviceId ? `&device_id=${encodeURIComponent(deviceId)}` : ""}`, { method: "PUT" });
      return `Spotify volume set to ${pct}%.`;
    }
    default:
      return null;
  }
}

const artistGenreCache = new Map();
const audioFeaturesCache = new Map();
let audioFeaturesDisabled = false;

async function getArtistGenres(artistIds) {
  const ids = (artistIds || []).filter(Boolean).slice(0, 2);
  if (!ids.length) return [];
  const all = [];
  for (const id of ids) {
    if (artistGenreCache.has(id)) {
      all.push(...artistGenreCache.get(id));
      continue;
    }
    try {
      const a = await spotifyApi(`/artists/${encodeURIComponent(id)}`);
      const genres = Array.isArray(a?.genres) ? a.genres : [];
      artistGenreCache.set(id, genres);
      all.push(...genres);
    } catch {
      artistGenreCache.set(id, []);
    }
  }
  return [...new Set(all)];
}

async function getAudioFeaturesSafe(trackId) {
  if (!trackId || audioFeaturesDisabled) return null;
  if (audioFeaturesCache.has(trackId)) return audioFeaturesCache.get(trackId);
  try {
    const f = await spotifyApi(`/audio-features/${encodeURIComponent(trackId)}`);
    const out = f
      ? {
          tempo: Number.isFinite(f.tempo) ? Math.round(f.tempo) : null,
          energy: Number.isFinite(f.energy) ? f.energy : null,
          valence: Number.isFinite(f.valence) ? f.valence : null,
        }
      : null;
    audioFeaturesCache.set(trackId, out);
    return out;
  } catch (err) {
    if (err?.status === 403 || err?.status === 404) {
      audioFeaturesDisabled = true;
    }
    audioFeaturesCache.set(trackId, null);
    return null;
  }
}

async function getNowPlaying() {
  const data = await spotifyApi("/me/player/currently-playing");
  if (!data?.item) return null;
  const item = data.item;
  const name = item.name;
  const artistList = item.artists || [];
  const artists = artistList.map((a) => a.name).join(", ");
  const artistIds = artistList.map((a) => a.id).filter(Boolean);
  const [genres, features] = await Promise.all([
    getArtistGenres(artistIds),
    getAudioFeaturesSafe(item.id),
  ]);
  return {
    id: item.id,
    uri: item.uri,
    name,
    artists,
    album: item.album?.name || "",
    genres,
    tempo: features?.tempo || null,
    energy: features?.energy ?? null,
    valence: features?.valence ?? null,
    progressMs: Number.isFinite(data.progress_ms) ? Math.max(0, data.progress_ms) : 0,
    durationMs: Number.isFinite(item.duration_ms) ? Math.max(0, item.duration_ms) : 0,
    isPlaying: Boolean(data.is_playing),
  };
}

async function likeCurrentTrack() {
  const cur = await getNowPlaying();
  if (!cur?.id) return { ok: false, reason: "NOTHING_PLAYING" };
  await spotifyApi(`/me/tracks?ids=${encodeURIComponent(cur.id)}`, { method: "PUT" });
  return { ok: true, label: cur.artists ? `${cur.name} by ${cur.artists}` : cur.name };
}

async function unlikeCurrentTrack() {
  const cur = await getNowPlaying();
  if (!cur?.id) return { ok: false, reason: "NOTHING_PLAYING" };
  await spotifyApi(`/me/tracks?ids=${encodeURIComponent(cur.id)}`, { method: "DELETE" });
  return { ok: true, label: cur.artists ? `${cur.name} by ${cur.artists}` : cur.name };
}

async function addCurrentTrackToPlaylist(playlistQuery) {
  const cur = await getNowPlaying();
  if (!cur?.uri) return { ok: false, reason: "NOTHING_PLAYING" };
  const q = String(playlistQuery || "").toLowerCase().trim();
  const data = await spotifyApi("/me/playlists?limit=50");
  const match = (data?.items || []).find((p) => p.name.toLowerCase().includes(q));
  if (!match?.id) return { ok: false, reason: "PLAYLIST_NOT_FOUND" };
  await spotifyApi(`/playlists/${encodeURIComponent(match.id)}/tracks`, {
    method: "POST",
    body: { uris: [cur.uri] },
  });
  return { ok: true, track: cur.name, playlist: match.name };
}

async function listMyPlaylists(limit = 10) {
  const data = await spotifyApi(`/me/playlists?limit=${Math.min(50, limit)}`);
  return (data?.items || []).map((p) => p.name);
}

async function createPlaylist(name, isPublic = false) {
  const title = String(name || "").trim();
  if (!title) return { ok: false, reason: "MISSING_NAME" };
  const me = await spotifyApi("/me");
  if (!me?.id) return { ok: false, reason: "NO_PROFILE" };
  const created = await spotifyApi(`/users/${encodeURIComponent(me.id)}/playlists`, {
    method: "POST",
    body: { name: title, public: Boolean(isPublic), description: "Created via J.A.R.V.I.S. / Frieren" },
  });
  return { ok: true, name: created?.name || title, uri: created?.uri };
}

async function getTopTracks(range = "short_term", limit = 5) {
  const validRange = ["short_term", "medium_term", "long_term"].includes(range) ? range : "short_term";
  const data = await spotifyApi(`/me/top/tracks?time_range=${validRange}&limit=${Math.min(10, limit)}`);
  return (data?.items || []).map((t) => {
    const artist = (t.artists || []).map((a) => a.name).join(", ");
    return artist ? `${t.name} by ${artist}` : t.name;
  });
}

async function getRecentlyPlayed(limit = 5) {
  const data = await spotifyApi(`/me/player/recently-played?limit=${Math.min(10, limit)}`);
  return (data?.items || []).map((entry) => {
    const t = entry?.track;
    if (!t) return null;
    const artist = (t.artists || []).map((a) => a.name).join(", ");
    return artist ? `${t.name} by ${artist}` : t.name;
  }).filter(Boolean);
}

module.exports = {
  REDIRECT_URI,
  isConfigured,
  isConnected,
  disconnect,
  startOAuthLogin,
  getActiveDeviceId,
  playQuery,
  playContextUri,
  controlPlayback,
  getNowPlaying,
  likeCurrentTrack,
  unlikeCurrentTrack,
  addCurrentTrackToPlaylist,
  listMyPlaylists,
  createPlaylist,
  getTopTracks,
  getRecentlyPlayed,
};
