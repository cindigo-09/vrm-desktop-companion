# Frieren Desktop 3D Companion

A lightweight, transparent, always-on-top desktop 3D companion built with **Electron**, **Three.js + `@pixiv/three-vrm`**, and the **Gemini API free tier** (`@google/genai`).

Tuned for smooth performance on **Intel Iris Xe** integrated graphics (capped DPR, no heavy shadows/post-processing, 30 FPS idle / 60 FPS active).

## Quick Start

1. **Install dependencies** (already done if scaffolded by Antigravity):
   ```powershell
   npm install
   ```
2. **Add your free Gemini API key**:
   Copy `.env.example` to `.env` and paste your key from [Google AI Studio](https://aistudio.google.com/apikey):
   ```env
   GEMINI_API_KEY=AIza...
   GEMINI_MODEL=gemini-helium
   ```
3. **Launch Frieren**:
   ```powershell
   npm start
   ```

## Using a Real Frieren `.vrm` or `.glb` Model

Out of the box, the app renders a lightweight built-in stylized 3D Frieren companion (white twin-tails, pointed elf ears, emerald eyes, gold-trimmed white cape, floating grimoire orb).

To switch to a full rigged **Frieren `.vrm` / `.glb` avatar** (e.g. made in **VRoid Studio**, or downloaded from **VRoid Hub / Booth / Sketchfab**):
- **Option 1:** Save it as `models/frieren.vrm` (it auto-loads on startup!).
- **Option 2:** Drag and drop any `.vrm` or `.glb` file directly onto the window.
- **Option 3:** Click the **📁** button or right-click the window → **Load .vrm / .glb model...**

When using a `.vrm` model, blinking, mouse eye/head look-at, mouth lip-sync bounce, and facial expressions (`happy`, `sad`, `surprised`, `relaxed`, `angry`) work automatically via `@pixiv/three-vrm`!

## Controls

- **Drag** the top handle or anywhere on the canvas above the chat bar to move her around your screen.
- **Type & press Enter** to talk to Frieren.
- **📌 button** toggles always-on-top.
- **↺ button** resets the conversation or reloads the default model (right-click menu).
- **Right-click** anywhere for quick actions (Always on Top, Load Model, Switch to Built-in Avatar, Clear Chat, Reset Position, Quit).
- **Chat bubbles** automatically react with matching animations & expressions returned by Gemini.

## Free-Tier Notes

- Interactions are stored server-side by default (`store: true`, retained for 1 day on the free tier) so multi-turn memory works seamlessly via `previous_interaction_id`.
- If you hit a rate limit (429), Frieren will stay calm and ask you to wait a moment before trying again.
- Keep your `.env` file private — it's already listed in `.gitignore`.
