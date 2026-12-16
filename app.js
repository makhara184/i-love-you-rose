(() => {
  "use strict";

  const oldCanvas = document.getElementById("rose");
  const intro = document.getElementById("intro");
  const finale = document.getElementById("finale");
  const toast = document.getElementById("toast");
  const regrowBtn = document.getElementById("regrow");
  const soundBtn = document.getElementById("sound");
  const reduce =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    /[?&]static=1/.test(location.search);
  const THREE = window.THREE;

  /* ================================================================== */
  /*  Palette (deep wine -> soft pink)                                   */
  /* ================================================================== */
  const ROSE_STOPS = [
    [46, 5, 15], [74, 9, 24], [102, 14, 34], [130, 20, 46],
    [156, 30, 60], [180, 46, 78], [202, 68, 98], [220, 94, 122],
    [236, 126, 152],
  ];
  const LEAF_STOPS = [
    [28, 46, 24], [44, 70, 36], [64, 98, 52], [92, 128, 74], [130, 164, 106],
  ];

  function sampleStops(stops, t) {
    t = Math.max(0, Math.min(1, t));
    const seg = t * (stops.length - 1);
    const s = Math.min(stops.length - 2, Math.floor(seg));
    const f = seg - s;
    return [
      stops[s][0] + (stops[s + 1][0] - stops[s][0]) * f,
      stops[s][1] + (stops[s + 1][1] - stops[s][1]) * f,
      stops[s][2] + (stops[s + 1][2] - stops[s][2]) * f,
    ];
  }
  function stopsToLinear(stops, t) {
    const c = sampleStops(stops, t);
    return new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255).convertSRGBToLinear();
  }

  // One unique line for every petal (33 petals): personal notes, shayari,
  // tiny poems and quotes. No line repeats.
  const PETAL_MESSAGES = [
    ["since 28 Nov 2026", "Since 28 November 2026, every day has been brighter."],
    ["maroon", "Your favourite colour is maroon. Mine is you."],
    ["chocolate · mint", "Chocolate, sometimes mint. I remember the little things."],
    ["mom said yes", "You talked to your mom. She said yes, and she liked me."],
    ["10 · 16 January", "The 10th is mine. The 16th is yours."],
    ["one sky", "Six days apart, under one quiet sky."],
    ["first light", "First light — the song I made for you."],
    ["every 16th", "Every year, the 16th is yours, and I will be there."],
    ["home", "Home is wherever you are."],
    ["tum ho", "Tum ho, to sab kuch hai. Tum na ho, to kuch bhi nahi."],
    ["teri aankhein", "Teri aankhon mein doob kar, har din ek naya savera hai."],
    ["chaand", "Chaand ko dekhna chhod diya, jab se tumhein dekha hai."],
    ["ek tum", "Hazaaron mein ek tum. Aur mere liye, bas tum."],
    ["dhadkan", "Tum meri dhadkan ka woh hissa ho, jo har pal tumhara naam leta hai."],
    ["mohabbat", "Mohabbat sirf lafz nahi, tum ho — meri har subah, meri har raat."],
    ["tera naam", "Tera naam likha, tera naam likha, phir dil ne kaha — yehi meri dua hai."],
    ["noor", "Tum meri zindagi ka noor ho, meri sabse pyaari aadat."],
    ["qissa", "Hum dono ki kahani, do dilon ka sabse khoobsurat qissa hai."],
    ["saath", "Har haal mein saath, har mod par tum — yehi meri chahat hai."],
    ["muskurahat", "Tumhari muskurahat meri sabse pasandida aadat ban gayi hai."],
    ["har subah", "Har subah tumhara khayal, har raat tumhari yaad. Isi mein guzar jaati hai meri saari zindagi aabaad."],
    ["rumi", "\"Lovers don't finally meet somewhere. They're in each other all along.\" — Rumi"],
    ["for what I am", "I love you not only for what you are, but for what I am when I am with you."],
    ["saath chalein", "Saath chalein hum, subah se shaam, tum ho to poora har ek kaam."],
    ["tumhari hansi", "Tumhari hansi meri sabse pasandida aawaaz hai."],
    ["mera dil", "Mera dil tumhare paas hai. Sambhal ke rakhna, yeh sirf tumhara hai."],
    ["hamesha", "Hamesha ke liye, aur uske baad bhi — sirf tum."],
    ["baarish", "Baarish ki boondein aur tumhari yaad — dono ek jaisi pyaari."],
    ["nazar", "Tumpe nazar na lage, meri jaan — isliye har dua mein tum hote ho."],
    ["meri dua", "Meri har dua mein ek hi naam: tum salamat raho, har subah, har shaam."],
    ["I LOVE YOU", "I LOVE YOU. I will keep saying it."],
    ["tera haath", "Tera haath thaam kar chala karoon, to har raah manzil lagti hai."],
    ["sabse pyaari", "Tum duniya ki sabse pyaari ladki ho. Aur main sabse lucky."],
  ];

  if (!THREE) {
    showToast("This rose needs WebGL.");
    return;
  }

  /* ================================================================== */
  /*  Renderer, scene, camera                                            */
  /* ================================================================== */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (err) {
    showToast("This rose needs WebGL.");
    return;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.domElement.id = "rose";
  renderer.domElement.setAttribute(
    "aria-label",
    "A rose made of I LOVE YOU words. Drag to turn it. Tap a petal to let it go."
  );
  oldCanvas.parentNode.replaceChild(renderer.domElement, oldCanvas);
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

  const hemi = new THREE.HemisphereLight(0xffdfe8, 0x1c040e, 0.5);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff2f5, 1.95);
  key.position.set(3.2, 4.6, 4.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff5c88, 0.7);
  rim.position.set(-4.2, 1.4, -2.6);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffc9d6, 0.26);
  fill.position.set(-1.8, 2.4, 5.2);
  scene.add(fill);

  /* ================================================================== */
  /*  The word texture: dense rows of I LOVE YOU                         */
  /* ================================================================== */
  function makeWordTile(colorCss) {
    // 3 words across the petal width, 6 rows per tile: dense, wall-to-wall words
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 384;
    const g = c.getContext("2d");
    const cols = 3, rows = 6;
    const colW = c.width / cols, rowH = c.height / rows;
    let fs = Math.floor(rowH * 0.95);
    g.font = `800 ${fs}px "Segoe UI", system-ui, sans-serif`;
    const wid = g.measureText("I LOVE YOU").width;
    if (wid > colW * 0.98) fs = Math.floor((fs * colW * 0.98) / wid);
    g.font = `800 ${fs}px "Segoe UI", system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = colorCss || "#ffffff";
    for (let r = 0; r < rows; r++) {
      for (let q = 0; q < cols; q++) {
        g.fillText("I LOVE YOU", (q + 0.5) * colW, (r + 0.5) * rowH + 2);
      }
    }
    return c;
  }

  function canvasTexture(c) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.needsUpdate = true;
    return t;
  }

  const wordTex = canvasTexture(makeWordTile("#ffffff"));

  /* ================================================================== */
  /*  Rose head: Nylander rose surface, shown only as I LOVE YOU words   */
  /* ================================================================== */
  const TH_LO = -2 * Math.PI;
  const TH_HI = 15 * Math.PI;
  const NX = 28;
  const NT = 720;
  const SCALE = 1.08;
  const HEAD_Y = 0.42;
  const PETAL_ARC = (2 * Math.PI) / 3.6; // one petal width in theta

  function rosePoint(x, th) {
    const phi = (Math.PI / 2) * Math.exp(-th / (8 * Math.PI));
    let m = (3.6 * th) % (2 * Math.PI);
    if (m < 0) m += 2 * Math.PI;
    const X = 1 - 0.5 * Math.pow(1.25 * Math.pow(1 - m / Math.PI, 2) - 0.25, 2);
    const y = 1.95653 * x * x * Math.pow(1.27689 * x - 1, 2) * Math.sin(phi);
    const r = X * (x * Math.sin(phi) + y * Math.cos(phi));
    return {
      x: r * Math.sin(th) * SCALE,
      y: (X * (x * Math.cos(phi) - y * Math.sin(phi))) * SCALE + HEAD_Y,
      z: r * Math.cos(th) * SCALE,
      r: r,
    };
  }

  const growUniform = { value: 99 };

  function buildHeadGeometry() {
    const pos = [], uv = [], col = [], idx = [];
    const map = new Int32Array((NX + 1) * (NT + 1)).fill(-1);
    for (let i = 0; i <= NX; i++) {
      const x = i / NX;
      for (let j = 0; j <= NT; j++) {
        const th = TH_LO + (TH_HI - TH_LO) * (j / NT);
        const p = rosePoint(x, th);
        if (p.r <= 0.0004) continue;
        map[i * (NT + 1) + j] = pos.length / 3;
        pos.push(p.x, p.y, p.z);
        uv.push(-th / PETAL_ARC, x * 1.577);
        // deep wine at the heart, soft pink on the outer rims
        const rr = Math.min(1, p.r / 1.02);
        let t = 0.03 + 0.66 * Math.pow(x, 1.2) + 0.2 * rr;
        const c = stopsToLinear(ROSE_STOPS, Math.max(0, Math.min(0.86, t)));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < NX; i++) {
      for (let j = 0; j < NT; j++) {
        const a = map[i * (NT + 1) + j];
        const b = map[(i + 1) * (NT + 1) + j];
        const c = map[i * (NT + 1) + j + 1];
        const d = map[(i + 1) * (NT + 1) + j + 1];
        if (a < 0 || b < 0 || c < 0 || d < 0) continue;
        idx.push(a, b, c, c, b, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  const headMat = new THREE.MeshStandardMaterial({
    map: wordTex,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.04,
  });
  headMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrow = growUniform;
    shader.fragmentShader =
      "uniform float uGrow;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\n  if (vUv.x < uGrow) discard;"
      );
  };

  const flower = new THREE.Group(); // rose + stem + leaves, tilted and turned
  const pivot = new THREE.Group();
  pivot.add(flower);
  scene.add(pivot);

  const head = new THREE.Mesh(buildHeadGeometry(), headMat);
  flower.add(head);

  /* ---- stem -------------------------------------------------------- */
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.2, -0.05),
    new THREE.Vector3(0.03, -0.3, -0.02),
    new THREE.Vector3(-0.05, -0.95, 0.0),
    new THREE.Vector3(0.05, -1.7, 0.0),
    new THREE.Vector3(0.0, -2.5, 0),
  ]);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x12200f, roughness: 0.9, metalness: 0.02 });
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 48, 0.042, 10, false), stemMat);
  flower.add(stem);

  /* ================================================================== */
  /*  Petal message anchors (33) + unpeeled word petals                  */
  /* ================================================================== */
  const ANCHORS = [];
  for (let k = 0; k < PETAL_MESSAGES.length; k++) {
    const th = TH_LO + 1.2 + (k + 0.5) * ((TH_HI - TH_LO - 1.6) / PETAL_MESSAGES.length);
    const p = rosePoint(0.74, th);
    ANCHORS.push({ pos: new THREE.Vector3(p.x, p.y, p.z), used: false });
  }

  const fx = [];
  const petalTiles = new Map();
  function petalTile(css) {
    let t = petalTiles.get(css);
    if (!t) {
      t = canvasTexture(makeWordTile(css));
      t.repeat.set(1, 1.5);
      petalTiles.set(css, t);
    }
    return t;
  }
  const petalGeo = new THREE.PlaneGeometry(0.62, 0.5, 6, 4);
  (() => {
    const p = petalGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, -0.5 * x * x - 0.35 * y * y);
    }
    petalGeo.computeVertexNormals();
  })();

  function spawnPetalFx(anchor, colorT) {
    const c = sampleStops(ROSE_STOPS, colorT);
    const css = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    const mat = new THREE.MeshStandardMaterial({
      map: petalTile(css),
      alphaTest: 0.42,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      color: 0xffffff,
      roughness: 0.6,
      emissive: stopsToLinear(ROSE_STOPS, colorT * 0.6),
      emissiveIntensity: 0.35,
    });
    const m = new THREE.Mesh(petalGeo, mat);
    m.position.copy(anchor.pos);
    const dir = new THREE.Vector3(anchor.pos.x, 0, anchor.pos.z);
    if (dir.length() < 0.05) dir.set(1, 0, 0);
    dir.normalize();
    flower.add(m);
    fx.push({
      mesh: m,
      vel: new THREE.Vector3(
        dir.x * (0.55 + Math.random() * 0.3) + (Math.random() - 0.5) * 0.25,
        0.62 + Math.random() * 0.3,
        dir.z * (0.55 + Math.random() * 0.3) + (Math.random() - 0.5) * 0.25
      ),
      spin: new THREE.Vector3((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.8, (Math.random() - 0.5) * 2.4),
      age: 0,
      life: 2.1,
    });
  }

  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.age += dt;
      if (f.age >= f.life) {
        flower.remove(f.mesh);
        f.mesh.material.dispose();
        fx.splice(i, 1);
        continue;
      }
      f.vel.y -= 0.3 * dt;
      f.vel.multiplyScalar(Math.pow(0.985, dt * 60));
      f.mesh.position.addScaledVector(f.vel, dt);
      f.mesh.rotation.x += f.spin.x * dt;
      f.mesh.rotation.y += f.spin.y * dt;
      f.mesh.rotation.z += f.spin.z * dt;
      const k = Math.max(0, Math.min(1, (f.life - f.age) / 0.9));
      f.mesh.material.opacity = k;
      f.mesh.material.emissiveIntensity = 0.35 * k;
    }
  }

  /* ================================================================== */
  /*  Layout / camera                                                    */
  /* ================================================================== */
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const narrow = camera.aspect < 0.78;
    const dist = narrow ? 7.2 : 5.7;
    camera.position.set(0, 0.86, dist);
    camera.lookAt(0, 0.2, 0);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", layout);
  layout();

  /* ================================================================== */
  /*  State                                                              */
  /* ================================================================== */
  let yaw = 0.6;
  let pitch = 0.58;
  let yawVel = 0;
  let t0 = performance.now() / 1000;
  let growStart = t0 + (reduce ? 0 : 0.75);
  const GROW_TIME = 2.1;
  let detached = 0;
  let finaleShown = false;
  let dragging = false;
  let downX = 0, downY = 0, lastX = 0, lastY = 0, downAt = 0, moved = 0;

  /* ================================================================== */
  /*  Toast + sound (same as before)                                     */
  /* ================================================================== */
  let toastTimer = 0;
  function showToast(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }
  function clearToast() {
    toast.classList.remove("show");
    toast.textContent = "";
  }

  let audio = null, master = null, soundOn = false;
  function ensureAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (!audio) {
      audio = new AC();
      master = audio.createGain();
      master.gain.value = 0;
      master.connect(audio.destination);
      const lp = audio.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 540;
      lp.Q.value = 0.5;
      lp.connect(master);
      [110, 164.81, 220, 329.63].forEach((fq, i) => {
        const o = audio.createOscillator();
        o.type = "sine";
        o.frequency.value = fq;
        const g = audio.createGain();
        g.gain.value = [0.5, 0.34, 0.26, 0.14][i];
        o.connect(g);
        g.connect(lp);
        o.start();
      });
    }
    audio.resume();
    return true;
  }
  function chime(mult) {
    if (!soundOn || !audio) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const fq = notes[(Math.random() * notes.length) | 0] * (mult || 1);
    const t = audio.currentTime;
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    g.connect(audio.destination);
    [fq, fq * 2].forEach((fr, i) => {
      const o = audio.createOscillator();
      o.type = "sine";
      o.frequency.value = fr;
      const og = audio.createGain();
      og.gain.value = i ? 0.22 : 1;
      o.connect(og);
      og.connect(g);
      o.start(t);
      o.stop(t + 1.9);
    });
  }
  soundBtn.addEventListener("click", () => {
    if (!ensureAudio()) return;
    soundOn = !soundOn;
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.textContent = soundOn ? "Sound on" : "Sound off";
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(soundOn ? 0.13 : 0, audio.currentTime, 0.5);
    if (soundOn) chime(1);
  });

  /* ================================================================== */
  /*  Tap a petal: show its line, unpeel a word petal                    */
  /* ================================================================== */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function unpeelAtPoint(hitPoint) {
    if (growT < 0.999) return;
    // nearest anchor not used yet
    let best = -1;
    let bestK = -1;
    let bestD = 1e9;
    for (let k = 0; k < ANCHORS.length; k++) {
      if (ANCHORS[k].used) continue;
      const d = ANCHORS[k].pos.distanceToSquared(hitPoint);
      // prefer close anchors, with a small step so taps move through the list
      const score = d + (k === nextAnchor ? -0.12 : 0);
      if (score < bestD) { bestD = score; best = k; }
    }
    if (best < 0) return;
    const a = ANCHORS[best];
    a.used = true;
    nextAnchor = (best + 1) % ANCHORS.length;
    detached++;
    const msg = PETAL_MESSAGES[best % PETAL_MESSAGES.length];
    showToast(msg[1]);
    chime(1);
    spawnPetalFx(a, 0.55 + (best % 5) * 0.07);
    if (detached >= PETAL_MESSAGES.length && !finaleShown) {
      finaleShown = true;
      finale.classList.remove("gone");
      finale.setAttribute("aria-hidden", "false");
    }
  }
  let nextAnchor = 0;

  function pick(px, py) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((px - r.left) / r.width) * 2 - 1;
    ndc.y = -((py - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(head, false);
    if (!hits.length) return;
    const local = flower.worldToLocal(hits[0].point.clone());
    unpeelAtPoint(local);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    downAt = performance.now();
    moved = 0;
    canvas.classList.add("dragging");
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    yaw += dx * 0.0085;
    pitch = Math.max(-0.25, Math.min(1.45, pitch + dy * 0.0045));
    yawVel = dx * 0.0085 * 42;
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove("dragging");
    const dt = performance.now() - downAt;
    if (moved < 9 && dt < 520) {
      pick(e.clientX, e.clientY);
      yawVel = 0;
    }
  }
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  window.addEventListener("keydown", (e) => {
    if (e.target && e.target.closest && e.target.closest("button")) return;
    if (e.key === "ArrowLeft") { yaw -= 0.18; yawVel = 0; }
    if (e.key === "ArrowRight") { yaw += 0.18; yawVel = 0; }
    if (e.key === "ArrowUp") pitch = Math.max(-0.25, pitch - 0.08);
    if (e.key === "ArrowDown") pitch = Math.min(1.45, pitch + 0.08);
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      const k = nextAnchor;
      const a = ANCHORS[k];
      if (a && !a.used) unpeelAtPoint(a.pos.clone());
    }
  });

  function replant() {
    for (const f of fx) {
      flower.remove(f.mesh);
      f.mesh.material.dispose();
    }
    fx.length = 0;
    for (const a of ANCHORS) a.used = false;
    detached = 0;
    nextAnchor = 0;
    finaleShown = false;
    finale.classList.add("gone");
    finale.setAttribute("aria-hidden", "true");
    clearToast();
    growStart = performance.now() / 1000 + (reduce ? 0 : 0.2);
    chime(1);
  }
  regrowBtn.addEventListener("click", replant);

  /* ================================================================== */
  /*  Main loop                                                          */
  /* ================================================================== */
  let growT = 0;
  let lastT = 0;

  function frame(nowMs) {
    const now = nowMs / 1000;
    const dt = Math.min(0.05, lastT ? now - lastT : 0.016);
    lastT = now;

    // growth: the words fill in along the spiral, petal by petal
    if (reduce) {
      growT = 1;
    } else {
      const k = Math.max(0, Math.min(1, (now - growStart) / GROW_TIME));
      growT = k <= 0 ? 0 : Math.pow(k, 0.8);
    }
    // uv.x = -theta / arc: reveal from theta = TH_LO (outer petals) to TH_HI (heart)
    const uMin = -TH_HI / PETAL_ARC - 0.05;
    const uMax = -TH_LO / PETAL_ARC + 0.05;
    growUniform.value = uMin + (uMax - uMin) * (1 - growT);

    if (!dragging) {
      if (!reduce) yaw += dt * 0.11;
      yaw += yawVel * dt;
      yawVel *= Math.pow(0.94, dt * 60);
      if (Math.abs(yawVel) < 0.002) yawVel = 0;
    }
    pivot.rotation.y = yaw;
    pivot.rotation.x = pitch;

    updateFx(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  /* ================================================================== */
  /*  Boot                                                               */
  /* ================================================================== */
  setTimeout(() => {
    intro.classList.add("gone");
    intro.setAttribute("aria-hidden", "true");
  }, reduce ? 0 : 2400);
  requestAnimationFrame(frame);
})();
