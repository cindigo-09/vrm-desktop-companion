import * as THREE from "three";

/**
 * Lightweight 3D holographic J.A.R.V.I.S. core inspired by Iron Man's amber-gold HUD.
 * Runs cleanly on Intel Iris Xe (zero textures, minimal geometry, additive glow layers).
 * Features orbiting atomic electron shells, prismatic rainbow mode when excited,
 * heartbeat love pulse, pout/sulking, jumping, dancing, scanning, and live audio reactivity.
 */
export function createJarvisCore() {
  const root = new THREE.Group();
  root.position.set(0, 1.0, 0);

  const MOOD_COLORS = {
    neutral: new THREE.Color(0xffae34),
    nominal: new THREE.Color(0xffae34),
    happy: new THREE.Color(0xffcf5c),
    proud: new THREE.Color(0xffd24a),
    excited: new THREE.Color(0xff6b9d),
    love: new THREE.Color(0xff4f9a),
    pout: new THREE.Color(0xff8aa1),
    smug: new THREE.Color(0xffb84d),
    thinking: new THREE.Color(0x3ce7ff),
    analyzing: new THREE.Color(0x3ce7ff),
    surprised: new THREE.Color(0xff6b3d),
    alert: new THREE.Color(0xff4828),
    shy: new THREE.Color(0xffb6c1),
    sleepy: new THREE.Color(0x5d82a6),
    standby: new THREE.Color(0x5d82a6),
    sad: new THREE.Color(0x4f739a),
    hype: new THREE.Color(0xff9f1c),
    chill: new THREE.Color(0x56cfe1),
    vibing: new THREE.Color(0x72efdd),
  };

  const currentColor = new THREE.Color(0xffae34);
  const accentColor = new THREE.Color(0xfff0c2);
  const tmpColor = new THREE.Color();

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.92,
  });

  const innerHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffae34,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const outerHaloMat = new THREE.MeshBasicMaterial({
    color: 0xff9b21,
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const latticeMat = new THREE.MeshBasicMaterial({
    color: 0xffcf70,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const ringBrightMat = new THREE.MeshBasicMaterial({
    color: 0xffb844,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const ringSoftMat = new THREE.MeshBasicMaterial({
    color: 0xffa028,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const tickMat = new THREE.LineBasicMaterial({
    color: 0xffd275,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
  });

  const particleMat = new THREE.PointsMaterial({
    color: 0xffd06a,
    size: 0.032,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 1. Inner plasma core + soft glow halos
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 2), coreMat);
  const innerHalo = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), innerHaloMat);
  const outerHalo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 20), outerHaloMat);
  root.add(core, innerHalo, outerHalo);

  // 2. Faceted neural wireframe lattice
  const latticeOuter = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), latticeMat);
  const latticeInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), latticeMat);
  root.add(latticeOuter, latticeInner);

  function createArcGroup(radius, tube, segments, arcLen, mat) {
    const group = new THREE.Group();
    const step = (Math.PI * 2) / segments;
    for (let i = 0; i < segments; i++) {
      const geo = new THREE.TorusGeometry(radius, tube, 6, 18, arcLen);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.z = i * step;
      group.add(mesh);
    }
    return group;
  }

  function createTickRing(innerR, outerR, count) {
    const verts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const major = i % 4 === 0 ? 1.0 : 0.45;
      const r1 = innerR;
      const r2 = innerR + (outerR - innerR) * major;
      verts.push(Math.cos(a) * r1, Math.sin(a) * r1, 0);
      verts.push(Math.cos(a) * r2, Math.sin(a) * r2, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    return new THREE.LineSegments(geo, tickMat);
  }

  // 3. Concentric gyroscopic gimbal rings
  const gimbal1 = new THREE.Group();
  gimbal1.add(createArcGroup(0.49, 0.011, 3, Math.PI * 0.48, ringBrightMat));
  gimbal1.add(new THREE.Mesh(new THREE.RingGeometry(0.46, 0.468, 48), ringSoftMat));
  root.add(gimbal1);

  const gimbal2 = new THREE.Group();
  gimbal2.add(createArcGroup(0.6, 0.0085, 4, Math.PI * 0.3, ringBrightMat));
  gimbal2.add(createTickRing(0.55, 0.59, 36));
  gimbal2.rotation.set(0.55, 0.4, 0);
  root.add(gimbal2);

  const gimbal3 = new THREE.Group();
  gimbal3.add(createArcGroup(0.71, 0.007, 2, Math.PI * 0.65, ringSoftMat));
  gimbal3.add(createTickRing(0.68, 0.74, 48));
  gimbal3.rotation.set(-0.6, 0.2, 0.3);
  root.add(gimbal3);

  const outerHud = new THREE.Group();
  outerHud.add(new THREE.Mesh(new THREE.RingGeometry(0.81, 0.816, 64), ringSoftMat));
  outerHud.add(createArcGroup(0.835, 0.009, 4, Math.PI * 0.14, ringBrightMat));
  root.add(outerHud);

  // 3b. True 48-Bar FFT Frequency Waveform Ring (dances to speech frequencies!)
  const barCount = 48;
  const waveBars = [];
  const waveGroup = new THREE.Group();
  const barGeo = new THREE.BoxGeometry(0.014, 1.0, 0.008);
  const barMat = new THREE.MeshBasicMaterial({
    color: 0xffe08a,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < barCount; i++) {
    const angle = (i / barCount) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.z = angle;
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.y = 0.88;
    bar.scale.y = 0.02;
    pivot.add(bar);
    waveGroup.add(pivot);
    waveBars.push(bar);
  }
  root.add(waveGroup);

  // 4. Atomic Electron Orbitals (3 tilted shells + glowing orbiting electrons!)
  const atomGroup = new THREE.Group();
  const electrons = [];
  const orbitAngles = [
    { rx: 0.35, ry: 0.0, rz: 0.0, r: 0.76, speed: 1.6 },
    { rx: 0.35, ry: 0.0, rz: Math.PI / 3, r: 0.76, speed: -2.0 },
    { rx: 0.35, ry: 0.0, rz: (Math.PI * 2) / 3, r: 0.76, speed: 1.8 },
  ];
  orbitAngles.forEach((cfg, idx) => {
    const shell = new THREE.Group();
    shell.rotation.set(cfg.rx, cfg.ry, cfg.rz);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, 0.0045, 6, 48), orbitMat);
    shell.add(orbitRing);

    const electronMat = new THREE.MeshBasicMaterial({
      color: 0xffe9a8,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const electron = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), electronMat);
    shell.add(electron);
    electrons.push({
      mesh: electron,
      mat: electronMat,
      orbitMat,
      shell,
      r: cfg.r,
      speed: cfg.speed,
      phase: idx * 2.1,
    });
    atomGroup.add(shell);
  });
  root.add(atomGroup);

  // 5. Orbiting spark particles
  const particleCount = 110;
  const baseRadii = new Float32Array(particleCount);
  const angles = new Float32Array(particleCount);
  const speeds = new Float32Array(particleCount);
  const tilts = new Float32Array(particleCount);
  const positions = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    baseRadii[i] = 0.4 + Math.random() * 0.56;
    angles[i] = Math.random() * Math.PI * 2;
    speeds[i] = (0.18 + Math.random() * 0.42) * (Math.random() > 0.5 ? 1 : -1);
    tilts[i] = (Math.random() - 0.5) * 1.15;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particles = new THREE.Points(particleGeo, particleMat);
  root.add(particles);

  // 5b. Interstellar Deep-Space Sleep Mode (Gargantua black hole, accretion disk, lensing halo & drifting starfield)
  const interstellarGroup = new THREE.Group();
  interstellarGroup.visible = false;

  const eventHorizonMat = new THREE.MeshBasicMaterial({
    color: 0x02030a,
    transparent: true,
    opacity: 0,
  });
  const eventHorizon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 28), eventHorizonMat);
  interstellarGroup.add(eventHorizon);

  const photonRingMat = new THREE.MeshBasicMaterial({
    color: 0xfff0cc,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const photonRing = new THREE.Mesh(new THREE.RingGeometry(0.245, 0.275, 64), photonRingMat);
  interstellarGroup.add(photonRing);

  const diskGroup = new THREE.Group();
  diskGroup.rotation.set(1.26, 0.08, -0.24);
  const diskInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffd58a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const diskMidMat = new THREE.MeshBasicMaterial({
    color: 0xff9d3b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const diskOuterMat = new THREE.MeshBasicMaterial({
    color: 0x5fbfff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const diskInner = new THREE.Mesh(new THREE.RingGeometry(0.29, 0.48, 72), diskInnerMat);
  const diskMid = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.72, 72), diskMidMat);
  const diskOuter = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.92, 72), diskOuterMat);
  diskGroup.add(diskInner, diskMid, diskOuter);
  interstellarGroup.add(diskGroup);

  // Gravitational lensing vertical arc curving over & under the event horizon
  const lensMat = new THREE.MeshBasicMaterial({
    color: 0xffcf78,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lensArc = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 10, 64), lensMat);
  lensArc.rotation.y = Math.PI * 0.08;
  interstellarGroup.add(lensArc);

  // Deep-space drifting starfield
  const starCount = 200;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const starSpeed = new Float32Array(starCount);
  const starPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbce7ff),
    new THREE.Color(0xffe1ad),
  ];
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 3.4;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 2.6;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 2.4 - 0.4;
    starSpeed[i] = 0.03 + Math.random() * 0.08;
    const sc = starPalette[i % starPalette.length];
    starCol[i * 3] = sc.r;
    starCol[i * 3 + 1] = sc.g;
    starCol[i * 3 + 2] = sc.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.034,
    transparent: true,
    opacity: 0,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  interstellarGroup.add(starField);
  root.add(interstellarGroup);

  let sleepMode = false;
  let interstellarMix = 0;

  // 6. Holographic Reaction Badge (?, !, ^_^, >_<, ♥, ♪, zZz, ✦, T_T, etc.)
  const rxCanvas = document.createElement("canvas");
  rxCanvas.width = 256;
  rxCanvas.height = 160;
  const rxCtx = rxCanvas.getContext("2d");
  const rxTexture = new THREE.CanvasTexture(rxCanvas);
  rxTexture.colorSpace = THREE.SRGBColorSpace;
  const rxMat = new THREE.SpriteMaterial({
    map: rxTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
  });
  const rxSprite = new THREE.Sprite(rxMat);
  rxSprite.position.set(0.58, 0.72, 0.35);
  rxSprite.scale.set(0.76, 0.48, 1);
  rxSprite.renderOrder = 20;
  root.add(rxSprite);

  const MOOD_REACTIONS = {
    thinking: { sym: "?", color: "#3ce7ff" },
    analyzing: { sym: "...", color: "#3ce7ff" },
    surprised: { sym: "!", color: "#ff6b3d" },
    alert: { sym: "!!", color: "#ff4828" },
    happy: { sym: "^_^", color: "#ffcf5c" },
    proud: { sym: "^‿^", color: "#ffd24a" },
    excited: { sym: "✦", color: "#ff72b6" },
    love: { sym: "♥", color: "#ff4f9a" },
    pout: { sym: ">_<", color: "#ff8aa1" },
    shy: { sym: "///", color: "#ffb6c1" },
    smug: { sym: "¬‿¬", color: "#ffb84d" },
    sad: { sym: "T_T", color: "#7aa7d9" },
    sleepy: { sym: "zZz", color: "#8fb3d9" },
    standby: { sym: "zZz", color: "#8fb3d9" },
    hype: { sym: "🎤", color: "#ff9f1c" },
    chill: { sym: "☕", color: "#56cfe1" },
    vibing: { sym: "🎧", color: "#72efdd" },
  };
  const ACTION_REACTIONS = {
    tilt: { sym: "?", color: "#3ce7ff" },
    pulse: { sym: "!", color: "#ffae34" },
    bounce: { sym: "!", color: "#ffcf5c" },
    jump: { sym: "\\o/", color: "#ffcf5c" },
    dance: { sym: "♪", color: "#6ee7b7" },
    dj_time: { sym: "🎧", color: "#ff72b6" },
    hype: { sym: "🎤", color: "#ff9f1c" },
    headbang: { sym: "⚡", color: "#ff6b3d" },
    sway: { sym: "♪", color: "#56cfe1" },
    pout: { sym: ">_<", color: "#ff8aa1" },
    shake: { sym: "o_O", color: "#ff6b3d" },
    nod: { sym: "👍", color: "#6ee7b7" },
    thumbsup: { sym: "👍", color: "#6ee7b7" },
    agree: { sym: "👍", color: "#6ee7b7" },
    rainbow: { sym: "✦", color: "#ff72b6" },
    atoms: { sym: "★", color: "#ffd24a" },
    spin: { sym: "✧", color: "#3ce7ff" },
    scan: { sym: "?", color: "#3ce7ff" },
    sleep: { sym: "zZz", color: "#8fb3d9" },
  };

  let rxText = "";
  let rxColor = "#ffae34";
  let rxTimer = 0;
  let rxDuration = 2.6;
  let rxElapsed = 0;
  const rxScaleSpr = { v: 0, vel: 0 };

  function drawReactionBadge(sym, color) {
    const w = rxCanvas.width;
    const h = rxCanvas.height;
    rxCtx.clearRect(0, 0, w, h);
    if (!sym) {
      rxTexture.needsUpdate = true;
      return;
    }

    // Translucent Stark HUD pill with glowing rim & subtle pointer tail
    const bx = 24;
    const by = 18;
    const bw = w - 48;
    const bh = h - 48;
    const r = 34;

    rxCtx.save();
    rxCtx.fillStyle = "rgba(8, 14, 24, 0.84)";
    rxCtx.strokeStyle = color;
    rxCtx.lineWidth = 5;
    rxCtx.shadowColor = color;
    rxCtx.shadowBlur = 18;

    rxCtx.beginPath();
    rxCtx.moveTo(bx + r, by);
    rxCtx.lineTo(bx + bw - r, by);
    rxCtx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
    rxCtx.lineTo(bx + bw, by + bh - r);
    rxCtx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
    rxCtx.lineTo(bx + 54, by + bh);
    rxCtx.lineTo(bx + 26, by + bh + 22);
    rxCtx.lineTo(bx + 32, by + bh);
    rxCtx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
    rxCtx.lineTo(bx, by + r);
    rxCtx.quadraticCurveTo(bx, by, bx + r, by);
    rxCtx.closePath();
    rxCtx.fill();
    rxCtx.stroke();

    // Crisp glowing reaction glyph / text emoji
    const fontSize = sym.length <= 2 ? 78 : sym.length === 3 ? 62 : 50;
    rxCtx.font = `700 ${fontSize}px "Segoe UI Symbol", "Segoe UI Emoji", "Segoe UI", system-ui, sans-serif`;
    rxCtx.textAlign = "center";
    rxCtx.textBaseline = "middle";
    rxCtx.fillStyle = color;
    rxCtx.shadowBlur = 14;
    rxCtx.fillText(sym, w / 2, by + bh / 2 + 2);
    rxCtx.restore();
    rxTexture.needsUpdate = true;
  }

  function showReaction(symbol, duration = 2.6, colorHex = null) {
    const sym = String(symbol || "").trim().slice(0, 8);
    if (!sym) return;
    const col = colorHex || `#${currentColor.getHexString()}`;
    if (sym !== rxText || col !== rxColor) {
      rxText = sym;
      rxColor = col;
      drawReactionBadge(sym, col);
    }
    rxDuration = Math.max(0.5, duration);
    rxTimer = rxDuration;
    rxElapsed = 0;
    // Kick spring upward for a snappy pop-in bounce
    if (rxScaleSpr.v < 0.2) rxScaleSpr.v = 0.01;
    rxScaleSpr.vel = 6.5;
  }

  let mood = "neutral";
  let action = "idle";
  let actionTimer = 0;
  let actionDuration = 2.0;
  let energyBoost = 0;

  // Damped spring physics state so J.A.R.V.I.S. moves with tactile weightless inertia
  const spr = {
    rotX: { v: 0, vel: 0 },
    rotY: { v: 0, vel: 0 },
    rotZ: { v: 0, vel: 0 },
    posX: { v: 0, vel: 0 },
    posY: { v: 1.0, vel: 0 },
  };
  function springTo(key, target, dt, stiffness = 75, damping = 12) {
    const s = spr[key];
    const h = Math.min(dt, 0.035);
    const acc = (target - s.v) * stiffness - s.vel * damping;
    s.vel += acc * h;
    s.v += s.vel * h;
    return s.v;
  }
  function smoothstep01(t) {
    const x = THREE.MathUtils.clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function setSleepMode(on) {
    sleepMode = Boolean(on);
    if (sleepMode) {
      mood = "sleepy";
      showReaction("zZz", 999, "#8fb3d9");
    } else {
      mood = "neutral";
      rxTimer = 0;
    }
  }

  function setMood(nextMood) {
    const prev = mood;
    mood = nextMood || "neutral";
    if (mood === "excited") {
      energyBoost = Math.max(energyBoost, 1.0);
    }
    const rx = MOOD_REACTIONS[mood];
    if (rx && mood !== prev) {
      showReaction(rx.sym, mood === "sleepy" || mood === "standby" ? 4.2 : 2.8, rx.color);
    }
  }

  function triggerAction(nextAction, duration = 2.4) {
    action = nextAction || "idle";
    actionTimer = duration;
    actionDuration = Math.max(0.1, duration);
    energyBoost = Math.max(energyBoost, action === "rainbow" || action === "atoms" || action === "spin" ? 1.0 : 0.5);
    const rx = ACTION_REACTIONS[action];
    if (rx) {
      showReaction(rx.sym, Math.max(1.8, duration), rx.color);
    }
  }

  function update(dt, elapsed, lookTarget, audioLevel = 0, freqBins = null) {
    const isRainbow =
      mood === "excited" ||
      action === "rainbow" ||
      (actionTimer > 0 && (action === "atoms" || action === "dance" || action === "jump" || action === "dj_time"));

    if (isRainbow) {
      // Vibrant prismatic rainbow cycling across the entire holographic core!
      const hue = (elapsed * 0.55) % 1;
      tmpColor.setHSL(hue, 0.95, 0.6);
      currentColor.lerp(tmpColor, Math.min(1, dt * 10));
    } else {
      const targetColor = MOOD_COLORS[mood] || MOOD_COLORS.neutral;
      currentColor.lerp(targetColor, Math.min(1, dt * 4.5));
    }

    ringBrightMat.color.copy(currentColor);
    ringSoftMat.color.copy(currentColor);
    latticeMat.color.copy(currentColor);
    innerHaloMat.color.copy(currentColor);
    outerHaloMat.color.copy(currentColor);
    tickMat.color.copy(currentColor);
    particleMat.color.copy(currentColor);
    coreMat.color.copy(currentColor).lerp(accentColor, 0.5 + audioLevel * 0.35);

    energyBoost = Math.max(0, energyBoost - dt * 0.35);
    // Layered organic harmonic hover & breathing (never a single rigid sine wave!)
    const driftY =
      Math.sin(elapsed * 1.15) * 0.024 +
      Math.sin(elapsed * 0.47 + 1.2) * 0.015;
    const driftX = Math.sin(elapsed * 0.38 + 0.6) * 0.014;
    const breathRing =
      Math.sin(elapsed * 1.7) * 0.018 + Math.sin(elapsed * 0.62 + 0.9) * 0.012;

    let speedMul = 1.0 + audioLevel * 1.8 + energyBoost * 1.35;
    let expand = 1.0 + audioLevel * 0.22 + breathRing;
    let atomScale = 1.0;
    let atomSpeed = 1.0 + audioLevel * 1.45;
    let atomOpacity = isRainbow ? 0.85 : 0.26;
    let posY = 1.0 + driftY;
    let posX = driftX;
    let extraRotX = Math.sin(elapsed * 0.55) * 0.035 + (audioLevel > 0.04 ? 0.06 : 0);
    let extraRotY = Math.sin(elapsed * 0.31 + 0.4) * 0.04;
    let extraRotZ = Math.sin(elapsed * 0.43 + 1.6) * 0.03;

    if (mood === "excited") {
      speedMul += 2.2;
      atomSpeed += 3.2;
      expand += 0.08 + Math.sin(elapsed * 9.5) * 0.038;
      atomScale = 1.12;
    } else if (mood === "thinking" || mood === "analyzing") {
      speedMul += 1.25;
      atomSpeed += 1.2;
      atomOpacity = 0.45;
      extraRotX += 0.09; // attentive forward lean
    } else if (mood === "love") {
      // Soft double-beat heartbeat pulse
      const beat = Math.pow(Math.max(0, Math.sin(elapsed * 5.2)), 6) * 0.14;
      expand += beat;
      atomOpacity = 0.5;
    } else if (mood === "pout" || mood === "shy") {
      expand *= 0.88;
      speedMul *= 0.6;
      extraRotY -= 0.32;
      extraRotZ -= 0.13;
    } else if (mood === "sleepy" || mood === "standby") {
      speedMul *= 0.38;
      atomSpeed *= 0.35;
      atomOpacity = 0.14;
    }

    if (actionTimer > 0) {
      actionTimer = Math.max(0, actionTimer - dt);
      const prog = THREE.MathUtils.clamp(1 - actionTimer / actionDuration, 0, 1);
      const env = smoothstep01(prog / 0.18) * smoothstep01((1 - prog) / 0.24);
      if (action === "spin") {
        speedMul += 2.4 * env;
        atomSpeed += 3.2 * env;
        extraRotY += smoothstep01(prog) * Math.PI * 2;
      } else if (action === "rainbow" || action === "atoms") {
        speedMul += 2.6 * env;
        atomSpeed += 4.0 * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.92, env);
        atomScale = 1.0 + (0.18 + Math.sin(elapsed * 8.5) * 0.055) * env;
      } else if (action === "jump") {
        // Anticipation dip -> buoyant double hop -> smooth settle
        let hop = 0;
        if (prog < 0.14) {
          hop = -Math.sin((prog / 0.14) * Math.PI) * 0.065;
        } else {
          const hp = (prog - 0.14) / 0.86;
          hop = Math.abs(Math.sin(hp * Math.PI * 2)) * Math.sin(hp * Math.PI) * 0.26;
        }
        posY += hop;
        expand += Math.max(0, hop) * 0.32;
        atomSpeed += 2.5 * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.8, env);
      } else if (action === "dance") {
        const beat = Math.sin(elapsed * 6.8);
        posX += beat * 0.11 * env;
        posY += Math.abs(beat) * 0.08 * env;
        extraRotZ += beat * 0.16 * env;
        atomSpeed += 2.2 * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.72, env);
      } else if (action === "dj_time") {
        const beat = Math.sin(elapsed * 8.4);
        const scratch = Math.sin(elapsed * 16.0) * 0.04;
        posX += beat * 0.08 * env + scratch * env;
        posY += Math.abs(beat) * 0.075 * env;
        extraRotZ += beat * 0.18 * env;
        speedMul += 3.0 * env;
        atomSpeed += 4.2 * env;
        atomScale = 1.0 + (0.14 + Math.abs(beat) * 0.09) * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.94, env);
      } else if (action === "hype") {
        const beat = Math.sin(elapsed * 6.0);
        posY += Math.pow(Math.max(0, beat), 1.4) * 0.09 * env;
        extraRotX += beat * 0.18 * env;
        extraRotZ += Math.sin(elapsed * 3.0) * 0.12 * env;
        expand += Math.max(0, beat) * 0.12 * env;
        atomSpeed += 2.6 * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.85, env);
      } else if (action === "headbang") {
        const beat = Math.sin(elapsed * 11.2);
        extraRotX += beat * 0.34 * env;
        posY += Math.abs(beat) * 0.06 * env;
        speedMul += 2.4 * env;
        expand += Math.abs(beat) * 0.1 * env;
      } else if (action === "sway") {
        const wave = Math.sin(elapsed * 2.2);
        posX += wave * 0.075 * env;
        extraRotZ += wave * 0.11 * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.52, env);
      } else if (action === "pout") {
        extraRotY -= 0.42 * env;
        extraRotZ -= 0.16 * env;
        expand *= THREE.MathUtils.lerp(1, 0.86, env);
        posY -= 0.06 * env;
      } else if (action === "shake") {
        extraRotY += Math.sin(prog * Math.PI * 5) * 0.28 * env;
      } else if (action === "nod" || action === "thumbsup" || action === "agree") {
        extraRotX += Math.sin(prog * Math.PI * 3.2) * 0.14 * env;
        expand += 0.08 * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.78, env);
      } else if (action === "scan" || action === "cast") {
        speedMul += 1.8 * env;
        atomSpeed += 2.0 * env;
        atomOpacity = THREE.MathUtils.lerp(atomOpacity, 0.6, env);
      } else if (action === "pulse" || action === "bounce" || action === "focus") {
        expand += Math.abs(Math.sin(prog * Math.PI * 3)) * 0.11 * env;
      }
      if (actionTimer <= 0) action = "idle";
    }

    // Core & halo pulse
    const coreScale = 0.94 + Math.sin(elapsed * 3.1) * 0.06 + audioLevel * 0.42 + (mood === "excited" ? 0.12 : 0);
    core.scale.setScalar(coreScale);
    innerHalo.scale.setScalar(coreScale * 1.16);
    outerHalo.scale.setScalar(0.96 + audioLevel * 0.4 + Math.sin(elapsed * 1.7) * 0.04 + (isRainbow ? 0.18 : 0));
    innerHaloMat.opacity = (isRainbow ? 0.34 : 0.2) + audioLevel * 0.38;
    outerHaloMat.opacity = (isRainbow ? 0.18 : 0.08) + audioLevel * 0.16;

    // Lattice & gimbal counter-rotations
    latticeOuter.rotation.y += dt * 0.4 * speedMul;
    latticeOuter.rotation.x += dt * 0.24 * speedMul;
    latticeInner.rotation.y -= dt * 0.58 * speedMul;
    latticeInner.rotation.z += dt * 0.34 * speedMul;

    gimbal1.rotation.z += dt * 0.5 * speedMul;
    gimbal1.rotation.x = Math.sin(elapsed * 0.7) * 0.35;
    gimbal1.scale.setScalar(1.0 + audioLevel * 0.09 + (isRainbow ? 0.08 : 0));

    gimbal2.rotation.y += dt * 0.44 * speedMul;
    gimbal2.rotation.z -= dt * 0.3 * speedMul;
    gimbal2.scale.setScalar(expand * 0.98);

    gimbal3.rotation.x -= dt * 0.32 * speedMul;
    gimbal3.rotation.y -= dt * 0.24 * speedMul;

    outerHud.rotation.z -= dt * 0.12 * speedMul;
    outerHud.scale.setScalar(1.0 + audioLevel * 0.06);

    // Update 48-bar radial FFT waveform ring
    barMat.color.copy(currentColor).lerp(accentColor, 0.3);
    barMat.opacity = 0.35 + audioLevel * 0.65;
    waveGroup.rotation.z += dt * (isRainbow ? 0.45 : 0.14);
    for (let i = 0; i < barCount; i++) {
      let targetH = 0.018 + Math.sin(elapsed * 2.4 + i * 0.35) * 0.008;
      if (freqBins && freqBins.length) {
        const binIdx = Math.floor((i / barCount) * Math.min(48, freqBins.length));
        const val = freqBins[binIdx] / 255;
        targetH = 0.018 + val * 0.28 + audioLevel * 0.05;
      } else if (audioLevel > 0.01) {
        targetH = 0.02 + audioLevel * (0.14 + Math.abs(Math.sin(elapsed * 14 + i * 0.6)) * 0.12);
      }
      const b = waveBars[i];
      b.scale.y = THREE.MathUtils.lerp(b.scale.y, targetH, Math.min(1, dt * 18));
      b.position.y = 0.87 + b.scale.y * 0.5;
    }

    // Update orbiting atoms (each electron gets its own offset rainbow hue when excited!)
    atomGroup.scale.setScalar(THREE.MathUtils.lerp(atomGroup.scale.x, atomScale, dt * 6));
    atomGroup.rotation.y += dt * 0.45 * atomSpeed;
    atomGroup.rotation.x += dt * 0.18 * (isRainbow ? atomSpeed : 0.3);
    electrons.forEach((e, idx) => {
      e.phase += dt * e.speed * atomSpeed;
      e.mesh.position.set(Math.cos(e.phase) * e.r, Math.sin(e.phase) * e.r, 0);
      e.orbitMat.opacity = THREE.MathUtils.lerp(e.orbitMat.opacity, atomOpacity, dt * 6);
      if (isRainbow) {
        const eh = (elapsed * 0.8 + idx / electrons.length) % 1;
        e.orbitMat.color.setHSL(eh, 0.95, 0.62);
        e.mat.color.setHSL((eh + 0.08) % 1, 1.0, 0.75);
        e.mesh.scale.setScalar(1.35 + Math.sin(elapsed * 12 + idx) * 0.2);
      } else {
        e.orbitMat.color.copy(currentColor);
        e.mat.color.copy(currentColor).lerp(accentColor, 0.6);
        e.mesh.scale.setScalar(1.0);
      }
    });

    const lx = THREE.MathUtils.clamp(lookTarget.x, -1, 1);
    const ly = THREE.MathUtils.clamp(lookTarget.y, -1, 1);
    root.rotation.y = springTo("rotY", lx * 0.3 + extraRotY, dt, 62, 11);
    root.rotation.x = springTo("rotX", -ly * 0.2 + extraRotX, dt, 62, 11);
    root.rotation.z = springTo("rotZ", extraRotZ, dt, 58, 11);
    root.position.x = springTo("posX", posX, dt, 70, 12);
    root.position.y = springTo("posY", posY, dt, 110, 14);

    // Update Interstellar Deep-Space Sleep crossfade & cosmic orbit!
    interstellarMix = THREE.MathUtils.lerp(interstellarMix, sleepMode ? 1 : 0, Math.min(1, dt * 2.4));
    interstellarGroup.visible = interstellarMix > 0.01;
    if (interstellarGroup.visible) {
      const m = interstellarMix;
      eventHorizonMat.opacity = m * 0.96;
      photonRingMat.opacity = m * (0.72 + Math.sin(elapsed * 1.4) * 0.14);
      diskInnerMat.opacity = m * (0.62 + Math.sin(elapsed * 2.1) * 0.1);
      diskMidMat.opacity = m * (0.45 + Math.sin(elapsed * 1.3 + 0.8) * 0.08);
      diskOuterMat.opacity = m * 0.34;
      lensMat.opacity = m * 0.42;
      starMat.opacity = m * 0.88;

      diskInner.rotation.z += dt * 0.55;
      diskMid.rotation.z += dt * 0.32;
      diskOuter.rotation.z -= dt * 0.16;
      diskGroup.rotation.z = -0.24 + Math.sin(elapsed * 0.25) * 0.08;
      lensArc.rotation.z += dt * 0.12;
      lensArc.rotation.y = Math.PI * 0.08 + Math.sin(elapsed * 0.22) * 0.14;

      // Gently drift deep-space stars across the frame
      const sp = starGeo.attributes.position.array;
      for (let i = 0; i < starCount; i++) {
        sp[i * 3 + 2] += starSpeed[i] * dt;
        if (sp[i * 3 + 2] > 1.0) {
          sp[i * 3] = (Math.random() - 0.5) * 3.4;
          sp[i * 3 + 1] = (Math.random() - 0.5) * 2.6;
          sp[i * 3 + 2] = -1.6;
        }
      }
      starGeo.attributes.position.needsUpdate = true;

      // Dim inner plasma core & wireframe smoothly into the dark event horizon
      coreMat.opacity = THREE.MathUtils.lerp(0.92, 0.05, m);
      latticeMat.opacity = THREE.MathUtils.lerp(0.55, 0.14, m);
      ringBrightMat.opacity = THREE.MathUtils.lerp(0.85, 0.25, m);
      ringSoftMat.opacity = THREE.MathUtils.lerp(0.42, 0.12, m);
    } else {
      coreMat.opacity = 0.92;
      latticeMat.opacity = 0.55;
      ringBrightMat.opacity = 0.85;
      ringSoftMat.opacity = 0.42;
    }

    // Update orbiting spark particles
    const pos = particleGeo.attributes.position.array;
    const radBoost = 1.0 + audioLevel * 0.18 + (isRainbow ? 0.16 : 0);
    for (let i = 0; i < particleCount; i++) {
      angles[i] += dt * speeds[i] * speedMul;
      const r = baseRadii[i] * radBoost;
      const a = angles[i];
      const t = tilts[i];
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * Math.sin(t) * r;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(t) * r;
    }
    particleGeo.attributes.position.needsUpdate = true;
    particleMat.opacity = (isRainbow ? 0.95 : 0.65) + audioLevel * 0.2;
    particleMat.size = isRainbow ? 0.045 : 0.03;

    // Update floating holographic reaction badge (?, !, ^_^, >_<, ♥, ♪, etc.)
    if (rxTimer > 0) {
      rxTimer = Math.max(0, rxTimer - dt);
      rxElapsed += dt;
      const fadeOut = smoothstep01(rxTimer / 0.45);
      const targetScale = rxTimer > 0.12 ? 1.0 : 0.0;
      const h = Math.min(dt, 0.035);
      rxScaleSpr.vel += ((targetScale - rxScaleSpr.v) * 165 - rxScaleSpr.vel * 14) * h;
      rxScaleSpr.v = Math.max(0, rxScaleSpr.v + rxScaleSpr.vel * h);
      const s = rxScaleSpr.v * (1.0 + audioLevel * 0.06);
      rxSprite.visible = s > 0.02;
      rxSprite.scale.set(0.76 * s, 0.48 * s, 1);
      rxSprite.position.set(
        0.58 + Math.sin(rxElapsed * 2.2) * 0.025,
        0.72 + Math.sin(rxElapsed * 3.1) * 0.035,
        0.38
      );
      rxMat.opacity = Math.min(1, fadeOut * 0.96);
    } else {
      rxSprite.visible = false;
      rxMat.opacity = 0;
      rxScaleSpr.v = 0;
      rxScaleSpr.vel = 0;
    }
  }

  return {
    group: root,
    setMood,
    setSleepMode,
    triggerAction,
    showReaction,
    update,
    isActive: () => sleepMode || actionTimer > 0 || rxTimer > 0 || energyBoost > 0.05 || mood === "excited" || mood === "love",
  };
}
