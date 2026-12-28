import * as THREE from "three";

/**
 * Lightweight stylized 3D Frieren-inspired desktop companion.
 * Zero textures or heavy shaders so it runs smoothly on Intel Iris Xe.
 * Automatically replaced when the user drops in a real .vrm / .glb model.
 */
export function createFrierenAvatar() {
  const root = new THREE.Group();

  // Materials (soft anime-inspired matte/satin look)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfbe5d6, roughness: 0.78 });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf4a7a7,
    transparent: true,
    opacity: 0.0,
    roughness: 0.9,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xeeeff4, roughness: 0.55 });
  const hairShadeMat = new THREE.MeshStandardMaterial({ color: 0xdce0ea, roughness: 0.6 });
  const robeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.72 });
  const robeTrimGold = new THREE.MeshStandardMaterial({
    color: 0xd6b057,
    roughness: 0.35,
    metalness: 0.45,
  });
  const ribbonRedMat = new THREE.MeshStandardMaterial({ color: 0xb93c3c, roughness: 0.5 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.7 });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0x389c86 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a3832 });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x3a404d });
  const earringMat = new THREE.MeshStandardMaterial({
    color: 0xd13c3c,
    roughness: 0.25,
    metalness: 0.25,
    emissive: 0x3a0c0c,
  });
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0x72f0d4,
    emissive: 0x35c9aa,
    emissiveIntensity: 0.6,
    roughness: 0.2,
    metalness: 0.1,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xe6c36e,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });

  // --- Body / Mage Capelet ---
  const body = new THREE.Group();
  root.add(body);

  // Inner tunic torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.68, 20), robeWhiteMat);
  torso.position.y = 0.64;
  body.add(torso);

  // Dark belt / waist ribbon
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.315, 0.08, 20), navyMat);
  belt.position.y = 0.44;
  body.add(belt);

  // Gold belt trim
  const beltGold = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.015, 8, 24), robeTrimGold);
  beltGold.rotation.x = Math.PI / 2;
  beltGold.position.y = 0.47;
  body.add(beltGold);

  // Skirt flare
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.48, 0.44, 22), robeWhiteMat);
  skirt.position.y = 0.24;
  body.add(skirt);

  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.018, 8, 26), robeTrimGold);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = 0.03;
  body.add(skirtTrim);

  // Shoulder capelet
  const cape = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 0.42, 24, 1, true),
    robeWhiteMat
  );
  cape.position.y = 0.86;
  body.add(cape);

  // Gold edge on capelet
  const capeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.018, 8, 28), robeTrimGold);
  capeTrim.rotation.x = Math.PI / 2;
  capeTrim.position.y = 0.65;
  body.add(capeTrim);

  // Scarf collar & gold clasp
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 10, 22), robeWhiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.96;
  body.add(collar);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.04), robeWhiteMat);
  scarfTail.position.set(0, 0.83, 0.25);
  scarfTail.rotation.x = -0.18;
  body.add(scarfTail);

  const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), robeTrimGold);
  clasp.position.set(0, 0.93, 0.255);
  body.add(clasp);

  // Arms
  function createArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.29, 0.87, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.34, 14), robeWhiteMat);
    sleeve.position.y = -0.16;
    pivot.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 8, 16), robeTrimGold);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.32;
    pivot.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), skinMat);
    hand.position.y = -0.36;
    pivot.add(hand);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.045, 6, 8), skinMat);
    thumb.position.set(0, -0.315, 0.045);
    thumb.visible = false;
    pivot.add(thumb);
    pivot.userData.thumb = thumb;
    pivot.rotation.z = side * 0.26;
    return pivot;
  }
  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  body.add(leftArm, rightArm);

  // --- Neck & Head ---
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.16, 14), skinMat);
  neck.position.y = 1.02;
  body.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 1.38, 0);
  body.add(head);

  // Head sphere (slightly chibi-rounded)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 26, 24), skinMat);
  skull.scale.set(1.03, 0.98, 0.96);
  head.add(skull);

  // Pointed Elf Ears + Red Drop Earrings
  function createEar(side) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.33, -0.02, -0.02);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.32, 10), skinMat);
    ear.rotation.z = -side * 1.28;
    ear.rotation.y = side * 0.22;
    ear.scale.set(1, 1, 0.48);
    ear.position.set(side * 0.12, 0.04, 0);
    earGroup.add(ear);

    const earringChain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), robeTrimGold);
    earringChain.position.set(side * 0.02, -0.07, 0.02);
    earGroup.add(earringChain);

    const earringGem = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.065, 8), earringMat);
    earringGem.rotation.x = Math.PI;
    earringGem.position.set(side * 0.02, -0.125, 0.02);
    earGroup.add(earringGem);
    return earGroup;
  }
  head.add(createEar(-1), createEar(1));

  // Blush cheeks
  const leftBlush = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), blushMat);
  leftBlush.position.set(-0.185, -0.085, 0.312);
  leftBlush.rotation.y = -0.5;
  const rightBlush = leftBlush.clone();
  rightBlush.position.x = 0.185;
  rightBlush.rotation.y = 0.5;
  head.add(leftBlush, rightBlush);

  // Eyes (with pupils & animated upper eyelids)
  function createEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.135, -0.015, 0.312);
    eyeGroup.rotation.y = side * 0.28;

    const sclera = new THREE.Mesh(new THREE.CircleGeometry(0.072, 18), eyeWhiteMat);
    sclera.scale.set(0.95, 1.05, 1);
    eyeGroup.add(sclera);

    const irisGroup = new THREE.Group();
    irisGroup.position.z = 0.004;
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.052, 18), irisMat);
    iris.scale.set(0.92, 1.08, 1);
    irisGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.026, 14), pupilMat);
    pupil.position.z = 0.003;
    irisGroup.add(pupil);

    const sparkle = new THREE.Mesh(new THREE.CircleGeometry(0.016, 10), eyeWhiteMat);
    sparkle.position.set(0.018, 0.024, 0.006);
    irisGroup.add(sparkle);
    eyeGroup.add(irisGroup);

    // Top lash
    const lash = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.02, 0.01), lashMat);
    lash.position.set(0, 0.068, 0.008);
    lash.rotation.z = side * -0.08;
    eyeGroup.add(lash);

    // Eyelid (slides down to blink / sleepy)
    const eyelid = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.165), skinMat);
    eyelid.position.set(0, 0.095, 0.012);
    eyelid.scale.y = 0.001;
    eyeGroup.add(eyelid);

    // Eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.01), hairShadeMat);
    brow.position.set(0, 0.125, 0.012);
    eyeGroup.add(brow);

    return { group: eyeGroup, irisGroup, eyelid, brow };
  }
  const leftEye = createEye(-1);
  const rightEye = createEye(1);
  head.add(leftEye.group, rightEye.group);

  // Mouth (scales gently when speaking / changing mood)
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.0085, 8, 16, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xb96a6a })
  );
  mouth.position.set(0, -0.145, 0.325);
  mouth.rotation.z = Math.PI;
  mouth.scale.set(0.8, 0.45, 1);
  head.add(mouth);

  // --- Silver-White Hair & Signature Twin-Tails ---
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.382, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.6),
    hairMat
  );
  hairCap.position.y = 0.04;
  head.add(hairCap);

  // Back hair shell
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.365, 20, 16), hairShadeMat);
  hairBack.position.set(0, 0.0, -0.08);
  hairBack.scale.set(1.03, 1.0, 0.85);
  head.add(hairBack);

  // Soft center-parted bangs
  const bangAngles = [-0.42, -0.22, 0.22, 0.42];
  for (const ang of bangAngles) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 10), hairMat);
    bang.rotation.z = Math.PI + ang * 0.45;
    bang.rotation.x = 0.22;
    bang.scale.set(1.05, 1, 0.45);
    bang.position.set(Math.sin(ang) * 0.27, 0.16, Math.cos(ang) * 0.31);
    head.add(bang);
  }

  // Twin-tail pivots (spring-like sway in animate loop)
  function createTwinTail(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 0.13, -0.08);

    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.02, 8, 14), ribbonRedMat);
    ribbon.rotation.y = Math.PI / 2;
    pivot.add(ribbon);

    const tailUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.115, 0.48, 12), hairMat);
    tailUpper.position.set(side * 0.1, -0.24, -0.02);
    tailUpper.rotation.z = side * 0.28;
    pivot.add(tailUpper);

    const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.46, 12), hairShadeMat);
    tailLower.rotation.z = Math.PI + side * 0.15;
    tailLower.position.set(side * 0.19, -0.66, -0.03);
    pivot.add(tailLower);

    return pivot;
  }
  const leftTail = createTwinTail(-1);
  const rightTail = createTwinTail(1);
  head.add(leftTail, rightTail);

  // --- Floating Magical Orb & Rune Ring ---
  const magicGroup = new THREE.Group();
  magicGroup.position.set(0.62, 1.08, 0.18);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), orbMat);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.125, 0.145, 28), ringMat);
  magicGroup.add(orb, ring);
  root.add(magicGroup);

  // Animation state
  let blinkTimer = 2.6;
  let blinkProgress = 0;
  let mood = "neutral";
  let action = "idle";
  let actionTimer = 0;
  let talkTimer = 0;

  function setMood(nextMood) {
    mood = nextMood || "neutral";
  }

  function triggerAction(nextAction, duration = 2.2) {
    action = nextAction || "idle";
    actionTimer = duration;
  }

  function startTalking(duration = 1.6) {
    talkTimer = Math.max(talkTimer, duration);
  }

  function update(dt, elapsed, lookTarget) {
    // Auto-blink every 3–5 seconds
    blinkTimer -= dt;
    if (blinkTimer <= 0 && blinkProgress <= 0) {
      blinkProgress = 1;
      blinkTimer = 3.0 + Math.random() * 2.5;
    }
    let blinkAmt = 0;
    if (blinkProgress > 0) {
      blinkProgress = Math.max(0, blinkProgress - dt * 6.5);
      blinkAmt = Math.sin(blinkProgress * Math.PI);
    }

    // Mood-based eyelids, eyebrows, blush, mouth
    let baseLid = 0.05;
    let blushTarget = 0;
    let browTilt = 0;
    let browY = 0.125;
    let mouthScaleX = 0.85;
    let mouthScaleY = 0.45;
    let mouthRotZ = Math.PI;
    let orbGlow = 0.55;

    switch (mood) {
      case "happy":
      case "proud":
        baseLid = 0.18;
        blushTarget = 0.35;
        mouthScaleX = 1.2;
        mouthScaleY = 0.85;
        browY = 0.135;
        orbGlow = 0.9;
        break;
      case "excited":
        baseLid = 0.0;
        blushTarget = 0.55;
        mouthScaleX = 1.3;
        mouthScaleY = 1.1;
        browY = 0.15;
        orbGlow = 1.5;
        break;
      case "pout":
        baseLid = 0.28;
        blushTarget = 0.5;
        browTilt = -0.22;
        mouthScaleX = 0.55;
        mouthScaleY = 0.55;
        mouthRotZ = 0;
        orbGlow = 0.4;
        break;
      case "love":
      case "shy":
        baseLid = 0.22;
        blushTarget = 0.65;
        browTilt = -0.1;
        orbGlow = 1.05;
        break;
      case "sleepy":
        baseLid = 0.58;
        browY = 0.115;
        mouthScaleX = 0.55;
        mouthScaleY = 0.3;
        orbGlow = 0.25;
        break;
      case "surprised":
        baseLid = 0.0;
        browY = 0.155;
        mouthScaleX = 0.6;
        mouthScaleY = 1.05;
        mouthRotZ = 0;
        orbGlow = 1.1;
        break;
      case "thinking":
        baseLid = 0.2;
        browTilt = 0.12;
        mouthScaleX = 0.6;
        mouthScaleY = 0.25;
        orbGlow = 0.85;
        break;
      case "sad":
        baseLid = 0.32;
        browTilt = -0.18;
        mouthRotZ = 0;
        mouthScaleY = 0.45;
        orbGlow = 0.3;
        break;
      default:
        break;
    }

    const lidAmount = Math.max(baseLid, blinkAmt);
    const lidScale = Math.max(0.001, lidAmount);
    leftEye.eyelid.scale.y = lidScale;
    leftEye.eyelid.position.y = 0.095 - lidAmount * 0.085;
    rightEye.eyelid.scale.y = lidScale;
    rightEye.eyelid.position.y = 0.095 - lidAmount * 0.085;

    leftEye.brow.position.y = THREE.MathUtils.lerp(leftEye.brow.position.y, browY, dt * 6);
    rightEye.brow.position.y = THREE.MathUtils.lerp(rightEye.brow.position.y, browY, dt * 6);
    leftEye.brow.rotation.z = THREE.MathUtils.lerp(leftEye.brow.rotation.z, browTilt, dt * 6);
    rightEye.brow.rotation.z = THREE.MathUtils.lerp(rightEye.brow.rotation.z, -browTilt, dt * 6);

    blushMat.opacity = THREE.MathUtils.lerp(blushMat.opacity, blushTarget, dt * 5);

    // Simple lip bounce while replying
    if (talkTimer > 0) {
      talkTimer = Math.max(0, talkTimer - dt);
      const talkBounce = Math.abs(Math.sin(elapsed * 16));
      mouth.scale.set(0.85 + talkBounce * 0.25, 0.4 + talkBounce * 0.75, 1);
      mouth.rotation.z = Math.PI;
    } else {
      mouth.scale.x = THREE.MathUtils.lerp(mouth.scale.x, mouthScaleX, dt * 6);
      mouth.scale.y = THREE.MathUtils.lerp(mouth.scale.y, mouthScaleY, dt * 6);
      mouth.rotation.z = THREE.MathUtils.lerp(mouth.rotation.z, mouthRotZ, dt * 6);
    }

    // Subtle iris tracking
    const lx = THREE.MathUtils.clamp(lookTarget.x, -1, 1);
    const ly = THREE.MathUtils.clamp(lookTarget.y, -1, 1);
    leftEye.irisGroup.position.x = THREE.MathUtils.lerp(leftEye.irisGroup.position.x, lx * 0.016, dt * 6);
    leftEye.irisGroup.position.y = THREE.MathUtils.lerp(leftEye.irisGroup.position.y, ly * 0.012, dt * 6);
    rightEye.irisGroup.position.x = THREE.MathUtils.lerp(rightEye.irisGroup.position.x, lx * 0.016, dt * 6);
    rightEye.irisGroup.position.y = THREE.MathUtils.lerp(rightEye.irisGroup.position.y, ly * 0.012, dt * 6);

    // Breathing & idle sway
    const breath = Math.sin(elapsed * 1.9);
    body.position.y = breath * 0.022;
    head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, lx * 0.22, dt * 4);
    head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, -ly * 0.14 + Math.sin(elapsed * 1.3) * 0.02, dt * 4);
    let targetHeadZ = Math.sin(elapsed * 1.1) * 0.03;
    let rightArmZ = 0.26 + Math.sin(elapsed * 1.5) * 0.04;
    let rightArmX = 0;
    let leftArmZ = -0.26 - Math.sin(elapsed * 1.5) * 0.04;
    let leftArmX = 0;
    let targetBodyZ = 0;
    let showThumbsUp = false;
    let extraBounce = 0;

    // Gentle conversational gestures while talking (non-exaggerated alternating hands & soft sway)
    if (talkTimer > 0 && actionTimer <= 0) {
      const talkBlend = Math.min(1, talkTimer / 0.35);
      const phrase = Math.sin(elapsed * 1.9);
      const beat = Math.sin(elapsed * 3.8);
      const rLift = Math.max(0, phrase);
      const lLift = Math.max(0, -phrase);
      rightArmZ += (0.14 * rLift + 0.05 * beat * rLift) * talkBlend;
      rightArmX -= (0.22 * rLift + 0.06 * Math.abs(beat)) * talkBlend;
      leftArmZ -= (0.14 * lLift - 0.05 * beat * lLift) * talkBlend;
      leftArmX -= (0.22 * lLift + 0.06 * Math.abs(beat)) * talkBlend;
      targetHeadZ += Math.sin(elapsed * 1.35) * 0.045 * talkBlend;
      head.rotation.x += Math.sin(elapsed * 2.7) * 0.035 * talkBlend;
      targetBodyZ = Math.sin(elapsed * 1.2) * 0.025 * talkBlend;
    }

    // Action animations
    if (actionTimer > 0) {
      actionTimer = Math.max(0, actionTimer - dt);
      if (action === "wave") {
        rightArmZ = 2.35 + Math.sin(elapsed * 10) * 0.35;
      } else if (action === "nod" || action === "thumbsup" || action === "agree") {
        head.rotation.x += Math.sin(elapsed * 8) * 0.14;
        rightArmZ = 0.95;
        rightArmX = -1.15;
        showThumbsUp = true;
      } else if (action === "tilt") {
        targetHeadZ = 0.22;
      } else if (action === "cast") {
        rightArmZ = 1.45;
        orbGlow = 1.8;
        ring.scale.setScalar(1.35 + Math.sin(elapsed * 8) * 0.12);
      } else if (action === "bounce") {
        extraBounce = Math.abs(Math.sin(elapsed * 9)) * 0.1;
      } else if (action === "dj_time") {
        const b = Math.sin(elapsed * 8.2);
        extraBounce = Math.abs(b) * 0.08;
        head.rotation.x += Math.sin(elapsed * 8.2) * 0.14;
        rightArmZ = 1.05 + Math.sin(elapsed * 14) * 0.28;
        leftArmZ = -1.05 + Math.cos(elapsed * 14) * 0.28;
      } else if (action === "hype") {
        const b = Math.sin(elapsed * 5.8);
        extraBounce = Math.max(0, b) * 0.07;
        head.rotation.x += b * 0.16;
        targetHeadZ = Math.sin(elapsed * 2.9) * 0.12;
        rightArmZ = 1.25 + b * 0.35;
      } else if (action === "headbang") {
        head.rotation.x += Math.sin(elapsed * 11) * 0.32;
        extraBounce = Math.abs(Math.sin(elapsed * 11)) * 0.05;
      } else if (action === "sway") {
        const w = Math.sin(elapsed * 2.2);
        targetHeadZ = w * 0.14;
        rightArmZ = 0.38 + w * 0.1;
        leftArmZ = -0.38 + w * 0.1;
      } else if (action === "sleep") {
        targetHeadZ = -0.18;
        head.rotation.x = 0.22;
      }
      if (actionTimer <= 0) action = "idle";
    } else {
      ring.scale.lerp(new THREE.Vector3(1, 1, 1), dt * 4);
    }

    body.position.y += extraBounce;
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, targetBodyZ, dt * 4);
    head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, targetHeadZ, dt * 5);
    rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, rightArmZ, dt * 7);
    rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, rightArmX, dt * 7);
    if (rightArm.userData.thumb) {
      rightArm.userData.thumb.visible = showThumbsUp;
      if (showThumbsUp) {
        rightArm.userData.thumb.rotation.x = -rightArm.rotation.x;
        rightArm.userData.thumb.rotation.z = -rightArm.rotation.z;
      }
    }
    leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, leftArmZ, dt * 7);
    leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, leftArmX, dt * 7);

    // Twin-tail gentle sway
    leftTail.rotation.z = Math.sin(elapsed * 1.6) * 0.04 - head.rotation.z * 0.4;
    rightTail.rotation.z = Math.sin(elapsed * 1.6 + 0.6) * 0.04 - head.rotation.z * 0.4;

    // Floating orb animation
    magicGroup.position.y = 1.08 + Math.sin(elapsed * 2.2) * 0.08;
    magicGroup.position.x = 0.62 + Math.cos(elapsed * 1.4) * 0.04;
    ring.rotation.z = elapsed * 0.9;
    ring.rotation.x = Math.sin(elapsed * 1.2) * 0.35;
    orbMat.emissiveIntensity = THREE.MathUtils.lerp(orbMat.emissiveIntensity, orbGlow, dt * 5);
  }

  return {
    group: root,
    setMood,
    triggerAction,
    startTalking,
    update,
    isActive: () => actionTimer > 0 || talkTimer > 0,
  };
}
