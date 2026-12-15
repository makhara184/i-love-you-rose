(() => {
  "use strict";

  /* ================================================================== */
  /*  Elements                                                           */
  /* ================================================================== */
  const canvas = document.getElementById("rose");
  const ctx = canvas.getContext("2d");
  const intro = document.getElementById("intro");
  const finale = document.getElementById("finale");
  const toast = document.getElementById("toast");
  const regrowBtn = document.getElementById("regrow");
  const soundBtn = document.getElementById("sound");
  const reduce =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    /[?&]static=1/.test(location.search);

  /* ================================================================== */
  /*  Palettes + word sprites                                            */
  /* ================================================================== */
  const ROSE_STOPS = [
    [34, 4, 10], [66, 9, 21], [98, 15, 33], [126, 21, 46], [150, 29, 58],
    [174, 42, 74], [196, 62, 94], [214, 88, 118], [228, 116, 143],
    [238, 146, 169], [245, 176, 195], [250, 206, 219],
  ];
  const LEAF_STOPS = [
    [20, 32, 18], [34, 54, 30], [52, 80, 44], [76, 108, 60],
    [104, 136, 82], [136, 164, 110], [170, 194, 140],
  ];

  function makePalette(stops, n) {
    const css = [];
    const rgb = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const seg = t * (stops.length - 1);
      const s = Math.min(stops.length - 2, Math.floor(seg));
      const f = seg - s;
      const r = Math.round(stops[s][0] + (stops[s + 1][0] - stops[s][0]) * f);
      const g = Math.round(stops[s][1] + (stops[s + 1][1] - stops[s][1]) * f);
      const b = Math.round(stops[s][2] + (stops[s + 1][2] - stops[s][2]) * f);
      rgb.push([r, g, b]);
      css.push(`rgb(${r},${g},${b})`);
    }
    return { css, rgb, n };
  }

  const ROSE_PAL = makePalette(ROSE_STOPS, 30);
  const LEAF_PAL = makePalette(LEAF_STOPS, 14);

  const SPRITE_FONT = 16;
  const spriteCache = new Map();

  function getSprite(pal, idx) {
    const key = pal.n + ":" + idx;
    let s = spriteCache.get(key);
    if (s) return s;
    const probe = document.createElement("canvas").getContext("2d");
    probe.font = `700 ${SPRITE_FONT}px "Segoe UI", system-ui, sans-serif`;
    const tw = Math.ceil(probe.measureText("I LOVE YOU").width) + 4;
    const th = Math.ceil(SPRITE_FONT * 1.5);
    const dpr = 2;
    const sc = document.createElement("canvas");
    sc.width = tw * dpr;
    sc.height = th * dpr;
    const g = sc.getContext("2d");
    g.scale(dpr, dpr);
    g.font = `700 ${SPRITE_FONT}px "Segoe UI", system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = pal.css[idx];
    g.fillText("I LOVE YOU", tw / 2, th / 2 + 0.5);
    s = { canvas: sc, w: tw, h: th };
    spriteCache.set(key, s);
    return s;
  }

  /* ================================================================== */
  /*  View / camera                                                      */
  /* ================================================================== */
  let W = 0, H = 0, DPR = 1;
  let cx = 0, cy = 0, f = 1000;
  const camY = 0.5;
  const camZ = 6.6;
  let yaw = 0.55;
  let pitch = 0.42;
  let yawVel = 0;
  let cosY = 1, sinY = 0, cosP = 1, sinP = 0;

  function updateTrig() {
    cosY = Math.cos(yaw);
    sinY = Math.sin(yaw);
    cosP = Math.cos(pitch);
    sinP = Math.sin(pitch);
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    cx = W / 2;
    cy = H * (W < 700 ? 0.43 : 0.45);
    f = Math.min(H * 1.28, W * 1.95);
  }

  // project world point -> screen; returns [sx, sy, depth]
  function project(x, y, z) {
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP;
    let depth = camZ - z2;
    if (depth < 0.5) depth = 0.5;
    const sc = f / depth;
    return [cx + x1 * sc, cy - (y2 - camY) * sc, depth];
  }

  function rotateVec(x, y, z) {
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP;
    return [x1, y2, z2];
  }

  /* ================================================================== */
  /*  The rose: layers of petals, every petal woven from I LOVE YOU      */
  /* ================================================================== */
  const LAYERS = [
    { n: 3, tilt: 0.08, r0: 0.03, h0: 0.44, L: 0.66, W: 0.36, curl: -0.85, cup: 0.95, tone: 0.32, nu: 7, nv: 5 },
    { n: 4, tilt: 0.24, r0: 0.06, h0: 0.40, L: 0.84, W: 0.48, curl: -0.55, cup: 0.85, tone: 0.40, nu: 7, nv: 5 },
    { n: 5, tilt: 0.44, r0: 0.10, h0: 0.34, L: 1.00, W: 0.58, curl: -0.25, cup: 0.80, tone: 0.48, nu: 8, nv: 6 },
    { n: 6, tilt: 0.66, r0: 0.14, h0: 0.26, L: 1.12, W: 0.68, curl: 0.02, cup: 0.74, tone: 0.56, nu: 8, nv: 6 },
    { n: 7, tilt: 0.90, r0: 0.17, h0: 0.17, L: 1.24, W: 0.78, curl: 0.28, cup: 0.66, tone: 0.64, nu: 9, nv: 6 },
    { n: 8, tilt: 1.16, r0: 0.20, h0: 0.08, L: 1.34, W: 0.86, curl: 0.48, cup: 0.58, tone: 0.72, nu: 9, nv: 6 },
  ];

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

  const GROW_START = 0.35;
  const GROW_STEP = 0.088;
  const REVEAL_TIME = 0.42;
  const OPEN_TIME = 0.78;

  let petals = [];
  let leaves = [];
  let streams = [];
  let bursts = [];
  let embers = [];
  let t0 = 0;
  let finaleShown = false;
  let swapTimer = 0;

  function baseOf(p) {
    const c = Math.cos(p.theta), s = Math.sin(p.theta);
    return [p.bx + p.r0 * c, p.by + p.h0, p.bz + p.r0 * s];
  }

  function createPetal(spec, order) {
    const count = (spec.nu + 1) * (spec.nv + 1);
    return {
      theta: spec.theta,
      tilt: spec.tilt,
      r0: spec.r0,
      h0: spec.h0,
      L: spec.L,
      W: spec.W,
      curl: spec.curl,
      cup: spec.cup,
      tone: spec.tone,
      nu: spec.nu,
      nv: spec.nv,
      bx: spec.bx || 0,
      by: spec.by || 0,
      bz: spec.bz || 0,
      pal: spec.pal,
      detachable: !!spec.detachable,
      message: spec.message || null,
      messageLong: spec.messageLong || null,
      growAt: spec.growAt,
      order: order,
      streamed: false,
      _g: new Float64Array(count * 3),
      _sx: new Float64Array(count),
      _sy: new Float64Array(count),
      _depth: 0,
      _screen: { x: 0, y: 0 },
      _hit: null,
      detach: null,
      dead: false,
    };
  }

  function createRose() {
    petals = [];
    leaves = [];
    let order = 0;
    for (let li = 0; li < LAYERS.length; li++) {
      const layer = LAYERS[li];
      const offset = li * 1.13 + 0.3;
      for (let k = 0; k < layer.n; k++) {
        const theta = offset + (k / layer.n) * Math.PI * 2 + (Math.random() - 0.5) * 0.09;
        petals.push(
          createPetal(
            {
              theta: theta,
              tilt: layer.tilt,
              r0: layer.r0,
              h0: layer.h0,
              L: layer.L * (0.95 + Math.random() * 0.1),
              W: layer.W,
              curl: layer.curl,
              cup: layer.cup,
              tone: layer.tone,
              nu: layer.nu,
              nv: layer.nv,
              pal: ROSE_PAL,
              detachable: true,
              message: PETAL_MESSAGES[order % PETAL_MESSAGES.length][0],
              messageLong: PETAL_MESSAGES[order % PETAL_MESSAGES.length][1],
              growAt: GROW_START + order * GROW_STEP,
            },
            order
          )
        );
        order++;
      }
    }

    // two leaves on the stem
    const leafSpecs = [
      { theta: -0.5, by: -0.9, tilt: 1.02, L: 1.0, W: 0.32, curl: 0.22, cup: 0.5, tone: 0.55, growAt: 0.08 },
      { theta: 2.35, by: -1.5, tilt: 1.12, L: 0.9, W: 0.29, curl: 0.22, cup: 0.5, tone: 0.48, growAt: 0.16 },
    ];
    for (const ls of leafSpecs) {
      leaves.push(
        createPetal(
          {
            theta: ls.theta,
            tilt: ls.tilt,
            r0: 0.03,
            h0: 0,
            L: ls.L,
            W: ls.W,
            curl: ls.curl,
            cup: ls.cup,
            tone: ls.tone,
            nu: 4,
            nv: 4,
            bx: 0,
            by: ls.by,
            bz: 0,
            pal: LEAF_PAL,
            detachable: false,
            message: null,
            growAt: ls.growAt,
          },
          -1
        )
      );
    }

    streams = [];
    bursts = [];
    finaleShown = false;
    finale.classList.add("gone");
    finale.setAttribute("aria-hidden", "true");
    clearToast();
    t0 = performance.now() / 1000;
    buildEmbers();
  }

  /* ---- petal mesh in world space ---------------------------------- */
  function buildGrid(p, tilt) {
    const nu = p.nu, nv = p.nv, g = p._g;
    const cθ = Math.cos(p.theta), sθ = Math.sin(p.theta);
    const ct = Math.cos(tilt), st = Math.sin(tilt);

    // local frame: eu along the petal length, ev across it, en its normal
    let eux = st * cθ, euy = ct, euz = st * sθ;
    let evx = -sθ, evy = 0, evz = cθ;
    let enx = euy * evz - euz * evy;
    let eny = euz * evx - eux * evz;
    let enz = eux * evy - euy * evx;

    const b = baseOf(p);
    const bx = b[0], by = b[1], bz = b[2];

    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const shape = 0.16 * Math.max(0, 1 - u) + 0.9 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.62);
      const hw = p.W * shape;
      for (let iv = 0; iv <= nv; iv++) {
        const v = -1 + (2 * iv) / nv;
        const lx = v * hw;
        const ly = u * p.L;
        const lz = p.curl * u * u * p.L + p.cup * v * v * hw * 0.8;
        const k = (iv * (nu + 1) + iu) * 3;
        g[k] = bx + evx * lx + eux * ly + enx * lz;
        g[k + 1] = by + evy * lx + euy * ly + eny * lz;
        g[k + 2] = bz + evz * lx + euz * ly + enz * lz;
      }
    }

    // a detached petal drifts, spins and fades
    if (p.detach) {
      const d = p.detach;
      const a = d.ang;
      const ca = Math.cos(a), sa = Math.sin(a);
      const kx = evx, ky = evy, kz = evz;
      for (let i = 0; i < g.length; i += 3) {
        const rx = g[i] - bx, ry = g[i + 1] - by, rz = g[i + 2] - bz;
        const kdr = kx * rx + ky * ry + kz * rz;
        const crx = ky * rz - kz * ry;
        const cry = kz * rx - kx * rz;
        const crz = kx * ry - ky * rx;
        g[i] = bx + rx * ca + crx * sa + kx * kdr * (1 - ca) + d.ox;
        g[i + 1] = by + ry * ca + cry * sa + ky * kdr * (1 - ca) + d.oy;
        g[i + 2] = bz + rz * ca + crz * sa + kz * kdr * (1 - ca) + d.oz;
      }
    }
  }

  const LX = -0.34, LY = 0.72, LZ = 0.6; // fixed light, in view space

  /* ---- draw one petal (or leaf) as a mesh of I LOVE YOU cells ------- */
  function drawPetal(p, now) {
    const elapsed = reduce ? 99 : now - t0 - p.growAt;
    let alpha = 1;
    let openEase = 1;
    let reveal = 1;

    if (p.detach) {
      const d = p.detach;
      alpha = Math.max(0, Math.min(1, 1 - Math.max(0, d.age - 1.05) / 1.05));
      if (alpha <= 0.01) return;
    } else {
      if (elapsed <= 0) return;
      const ge = Math.min(1, elapsed / OPEN_TIME);
      openEase = 1 - Math.pow(1 - ge, 3);
      reveal = Math.min(1, elapsed / REVEAL_TIME);
    }

    const tilt = p.tilt * (0.25 + 0.75 * openEase);
    buildGrid(p, tilt);
    const g = p._g;
    const nu = p.nu, nv = p.nv;
    const sx = p._sx, sy = p._sy;

    for (let i = 0, n = sx.length; i < n; i++) {
      const pr = project(g[i * 3], g[i * 3 + 1], g[i * 3 + 2]);
      sx[i] = pr[0];
      sy[i] = pr[1];
      if (i === ((nv >> 1) * (nu + 1) + (nu >> 1))) {
        p._depth = pr[2];
        p._screen.x = pr[0];
        p._screen.y = pr[1];
      }
    }

    const pal = p.pal;
    const lastIdx = pal.n - 1;
    const hit = p.detachable ? [] : null;
    const row = nu + 1;

    // soft silk petal: one smooth screen-space gradient from the dark base to
    // the bright rounded edge, so the petal is full with no gaps and no facets
    const iuEnd = Math.min(nu, Math.ceil(reveal * nu));
    if (iuEnd >= 1) {
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      const cth = Math.cos(p.theta), sth = Math.sin(p.theta);
      // light on the petal's outward face
      let n0 = rotateVec(ct * cth, -st, ct * sth);
      const facingN = n0[1] * (camY - 0) + n0[2] * camZ;
      if (facingN < 0) { n0 = [-n0[0], -n0[1], -n0[2]]; }
      const lightP = Math.max(0, n0[0] * LX + n0[1] * LY + n0[2] * LZ);
      const shadeP = 0.5 + 0.5 * lightP;
      const toneShift = (p.tone - 0.45) * 0.5;
      const stopCss = (u) => {
        const t = Math.max(0.02, Math.min(1, 0.14 + 0.6 * u + toneShift)) * (0.55 + 0.56 * shadeP);
        const tinted = Math.max(0.08, Math.min(1, t * 1.0 + 0.04));
        let i = Math.round(tinted * lastIdx);
        if (i < 0) i = 0;
        if (i > lastIdx) i = lastIdx;
        return pal.css[i];
      };
      const ic = nv >> 1;
      const bxp = (sx[ic * row] + sx[(ic + (nv % 2)) * row]) * 0.5;
      const byp = (sy[ic * row] + sy[(ic + (nv % 2)) * row]) * 0.5;
      const txp = (sx[ic * row + nu] + sx[(ic + (nv % 2)) * row + nu]) * 0.5;
      const typ = (sy[ic * row + nu] + sy[(ic + (nv % 2)) * row + nu]) * 0.5;
      const grad = ctx.createLinearGradient(bxp, byp, txp, typ);
      grad.addColorStop(0, stopCss(0));
      grad.addColorStop(0.45, stopCss(0.5));
      grad.addColorStop(1, stopCss(1));
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx[0], sy[0]);
      for (let iu = 1; iu <= iuEnd; iu++) ctx.lineTo(sx[iu], sy[iu]);
      for (let iv = 1; iv <= nv; iv++) ctx.lineTo(sx[iv * row + iuEnd], sy[iv * row + iuEnd]);
      for (let iu = iuEnd - 1; iu >= 0; iu--) ctx.lineTo(sx[nv * row + iu], sy[nv * row + iu]);
      ctx.closePath();
      ctx.fill();
    }

    // gentle per-petal flutter once the petal is open
    const flutter = p.detach || reduce ? 0 : Math.sin(now * 1.1 + p.order * 1.7) * 0.006;

    for (let iu = 0; iu < nu; iu++) {
      const uC = (iu + 0.5) / nu;
      if (uC > reveal + 0.08) continue;
      for (let iv = 0; iv < nv; iv++) {
        const a = iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;

        // shading from the cell's surface normal and the fixed light
        const dux = g[b * 3] - g[a * 3], duy = g[b * 3 + 1] - g[a * 3 + 1], duz = g[b * 3 + 2] - g[a * 3 + 2];
        const dvx = g[c * 3] - g[a * 3], dvy = g[c * 3 + 1] - g[a * 3 + 1], dvz = g[c * 3 + 2] - g[a * 3 + 2];
        let nx = duy * dvz - duz * dvy;
        let ny = duz * dvx - dux * dvz;
        let nz = dux * dvy - duy * dvx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        const nr = rotateVec(nx, ny, nz);
        const mwx = (g[a * 3] + g[b * 3]) * 0.5;
        const mwy = (g[a * 3 + 1] + g[b * 3 + 1]) * 0.5;
        const mwz = (g[a * 3 + 2] + g[b * 3 + 2]) * 0.5;
        const mrx = mwx * cosY + mwz * sinY;
        const mrz = -mwx * sinY + mwz * cosY;
        const mry = mwy * cosP - mrz * sinP;
        const mz2 = mwy * sinP + mrz * cosP;
        // view vector: from cell to camera
        const vx = -mrx, vy = camY - mry, vz = camZ - mz2;
        let facing = nr[0] * vx + nr[1] * vy + nr[2] * vz;
        if (facing < 0) { facing = -facing; nx = -nr[0]; ny = -nr[1]; nz = -nr[2]; }
        else { nx = nr[0]; ny = nr[1]; nz = nr[2]; }
        let light = nx * LX + ny * LY + nz * LZ;
        light = light < 0 ? 0 : light;
        const shade = 0.42 + 0.58 * light + flutter;

        const colorT = Math.max(0.02, Math.min(1, 0.14 + 0.6 * uC + (p.tone - 0.45) * 0.5));
        const t = colorT * (0.55 + 0.56 * shade);
        const tinted = Math.max(0.08, Math.min(1, t * 1.05 + 0.08));
        let idx = Math.round(tinted * lastIdx);
        if (idx < 0) idx = 0;
        if (idx > lastIdx) idx = lastIdx;
        const spr = getSprite(pal, idx);

        const ax = sx[a], ay = sy[a];
        const bx2 = sx[b], by2 = sy[b];
        const dx2 = sx[d], dy2 = sy[d];
        const cx2 = sx[c], cy2 = sy[c];

        let ux = bx2 - ax, uy = by2 - ay;
        const lenU = Math.hypot(ux, uy);
        if (lenU < 0.6) continue;
        ux /= lenU; uy /= lenU;
        let vx2 = cx2 - ax, vy2 = cy2 - ay;
        const lenV = Math.hypot(vx2, vy2);
        if (lenV < 0.4) continue;
        vx2 /= lenV; vy2 /= lenV;
        // keep the word upright-ish
        if (vy2 < 0) { vx2 = -vx2; vy2 = -vy2; }

        let h = Math.min(lenV * 0.86, (lenU * 0.92) / 5.4);
        let w = h * (spr.w / spr.h);
        if (w > lenU * 1.08) { w = lenU * 1.08; h = w * (spr.h / spr.w); }
        if (h < 2.2) continue;

        const cxs = (ax + bx2 + cx2 + dx2) * 0.25;
        const cys = (ay + by2 + cy2 + dy2) * 0.25;

        const a11 = (ux * w) / spr.w;
        const a21 = (uy * w) / spr.w;
        const a12 = (vx2 * h) / spr.h;
        const a22 = (vy2 * h) / spr.h;
        const ex = cxs - (ux * w * 0.5 + vx2 * h * 0.5);
        const ey = cys - (uy * w * 0.5 + vy2 * h * 0.5);

        // the words as a soft satin sheen on the petal: lighter on dark areas,
        // darker on the light edges, so I LOVE YOU always shows
        let widx = idx < lastIdx - 5 ? idx + 5 : idx - 6;
        if (widx < 0) widx = 0;
        if (widx > lastIdx) widx = lastIdx;
        const wspr = getSprite(pal, widx);
        ctx.setTransform(DPR * a11, DPR * a21, DPR * a12, DPR * a22, DPR * ex, DPR * ey);
        ctx.globalAlpha = alpha * (0.42 + 0.3 * shade);
        ctx.drawImage(wspr.canvas, 0, 0);

        if (hit) hit.push(ax, ay, bx2, by2, dx2, dy2, cx2, cy2);
      }
    }

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (hit) p._hit = hit;

    // the lovely message on the petal
    if (p.message && reveal > 0.8) {
      const iuM = Math.max(1, Math.min(nu - 1, Math.round(nu * 0.68)));
      const ivM = nv >> 1;
      const k = ivM * row + iuM;
      const mx = sx[k], my = sy[k];
      const kL = ivM * row + Math.max(0, iuM - 1);
      const kR = ivM * row + Math.min(nu, iuM + 1);
      const kA = Math.max(0, ivM - 1) * row + iuM;
      const kB = Math.min(nv, ivM + 1) * row + iuM;
      const wpx = Math.hypot(sx[kB] - sx[kA], sy[kB] - sy[kA]);
      if (wpx > 12) {
        let ang = Math.atan2(sy[kR] - sy[kL], sx[kR] - sx[kL]);
        if (ang > Math.PI / 2) ang -= Math.PI;
        if (ang < -Math.PI / 2) ang += Math.PI;
        let fontPx = Math.max(11, Math.min(26, wpx * 0.22));
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.font = `italic 600 ${fontPx}px Georgia, "Times New Roman", serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const tw = ctx.measureText(p.message).width;
        const maxW = wpx * 1.25;
        if (tw > maxW) {
          fontPx *= maxW / tw;
          ctx.font = `italic 600 ${fontPx}px Georgia, "Times New Roman", serif`;
        }
        ctx.lineWidth = Math.max(2.5, fontPx * 0.3);
        ctx.lineJoin = "round";
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = "rgba(28, 2, 9, 0.92)";
        ctx.strokeText(p.message, 0, 0.5);
        ctx.globalAlpha = alpha * 0.98;
        ctx.fillStyle = "#fff4f7";
        ctx.fillText(p.message, 0, 0.5);
        ctx.restore();
      }
    }

    if (p.detachable && p._hit && p._hit.length === 0 && hit === null) p._hit = null;
    ctx.globalAlpha = 1;
  }

  /* ================================================================== */
  /*  Stem, core light, heart                                            */
  /* ================================================================== */
  function drawStem() {
    const N = 18;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const y = -2.5 + t * 2.44;
      const x = 0.17 * Math.sin(t * 2.6 + 0.4) * (1 - 0.25 * t);
      const z = 0.08 * Math.cos(t * 2.0);
      pts.push(project(x, y, z));
    }
    const baseScale = f / camZ;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = "#27351f";
    ctx.lineWidth = 0.085 * baseScale;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pts[0][0] - 2, pts[0][1]);
    for (let i = 1; i <= N; i++) ctx.lineTo(pts[i][0] - 2, pts[i][1]);
    ctx.strokeStyle = "rgba(120, 150, 92, 0.5)";
    ctx.lineWidth = 0.028 * baseScale;
    ctx.stroke();
  }

  function drawCore(now) {
    const pr = project(0, 0.32, 0);
    const sc = f / pr[2];
    const r = sc * (0.42 + Math.sin(now * 1.4) * 0.03);
    const gr = ctx.createRadialGradient(pr[0], pr[1], 0, pr[0], pr[1], r);
    gr.addColorStop(0, "rgba(255, 214, 226, 0.6)");
    gr.addColorStop(0.45, "rgba(232, 120, 152, 0.28)");
    gr.addColorStop(1, "rgba(232, 120, 152, 0)");
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(pr[0], pr[1], r, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHeart(now) {
    if (!finaleShown) return;
    const pr = project(0, 0.25, 0);
    const sc = f / pr[2];
    const s = sc * 0.36 * (1 + Math.sin(now * 2.2) * 0.06);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const gr = ctx.createRadialGradient(pr[0], pr[1] - s * 0.2, s * 0.1, pr[0], pr[1], s * 1.5);
    gr.addColorStop(0, "#ffe6ee");
    gr.addColorStop(0.4, "#f29ab1");
    gr.addColorStop(1, "#a12748");
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = gr;
    ctx.beginPath();
    const x = pr[0], y = pr[1];
    ctx.moveTo(x, y + s * 0.62);
    ctx.bezierCurveTo(x - s * 1.25, y - s * 0.1, x - s * 0.75, y - s * 0.95, x, y - s * 0.36);
    ctx.bezierCurveTo(x + s * 0.75, y - s * 0.95, x + s * 1.25, y - s * 0.1, x, y + s * 0.62);
    ctx.fill();
  }

  /* ================================================================== */
  /*  Streams of I LOVE YOU that connect each petal                      */
  /* ================================================================== */
  function spawnStream(p) {
    const c = Math.cos(p.theta), s = Math.sin(p.theta);
    const ct = Math.cos(p.tilt), st = Math.sin(p.tilt);
    const b = baseOf(p);
    const n = p.detachable ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const u = 0.22 + (i / (n - 1)) * 0.74;
      const side = (Math.random() - 0.5) * p.W * 0.7;
      const tx = b[0] + st * c * u * p.L - s * side;
      const ty = b[1] + ct * u * p.L;
      const tz = b[2] + st * s * u * p.L + c * side;
      streams.push({
        x0: 0.05 + (Math.random() - 0.5) * 0.2,
        y0: -0.6 + Math.random() * 0.2,
        z0: 0.05,
        x1: tx, y1: ty, z1: tz,
        t: -i * 0.018 - Math.random() * 0.06,
        dur: 0.34 + Math.random() * 0.1,
        size: 9 + Math.random() * 5,
        bend: (Math.random() - 0.5) * 0.5,
        ci: 20 + ((Math.random() * 9) | 0),
      });
    }
  }

  function drawStreams(dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (let i = streams.length - 1; i >= 0; i--) {
      const st = streams[i];
      st.t += dt;
      if (st.t < 0) continue;
      const k = st.t / st.dur;
      if (k >= 1) { streams.splice(i, 1); continue; }
      const e = 1 - Math.pow(1 - k, 2);
      const x = st.x0 + (st.x1 - st.x0) * e + Math.sin(Math.PI * k) * st.bend;
      const y = st.y0 + (st.y1 - st.y0) * e + Math.sin(Math.PI * k) * 0.22;
      const z = st.z0 + (st.z1 - st.z0) * e;
      const pr = project(x, y, z);
      const sc = f / pr[2];
      const spr = getSprite(ROSE_PAL, st.ci);
      const h = (st.size / 16) * (sc / (f / camZ)) * 16 * 0.8;
      const w = h * (spr.w / spr.h);
      ctx.globalAlpha = Math.sin(Math.PI * k) * 0.95;
      ctx.drawImage(spr.canvas, pr[0] - w / 2, pr[1] - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }

  /* ================================================================== */
  /*  Floating words + detach sparkles (screen space)                    */
  /* ================================================================== */
  function newEmber(anywhere) {
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 20 + Math.random() * 40,
      vy: 14 + Math.random() * 26,
      sway: 8 + Math.random() * 20,
      ph: Math.random() * Math.PI * 2,
      size: 5 + Math.random() * 6,
      alpha: 0.1 + Math.random() * 0.25,
      ci: 20 + ((Math.random() * 9) | 0),
      life: anywhere ? 5 + Math.random() * 5 : 0,
    };
  }

  function buildEmbers() {
    embers = [];
    if (reduce) return;
    const n = W < 700 ? 10 : 18;
    for (let i = 0; i < n; i++) embers.push(newEmber(true));
  }

  function drawEmbers(dt, now) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (let i = 0; i < embers.length; i++) {
      const em = embers[i];
      em.life += dt;
      em.y -= em.vy * dt;
      const x = em.x + Math.sin(em.life * 0.8 + em.ph) * em.sway;
      let a = em.alpha;
      if (em.life < 1.2) a *= em.life / 1.2;
      if (em.y < 10) { embers[i] = newEmber(false); continue; }
      const spr = getSprite(ROSE_PAL, em.ci);
      const h = em.size * 1.5;
      const w = h * (spr.w / spr.h);
      ctx.globalAlpha = a * (0.7 + 0.3 * Math.sin(now * 1.3 + em.ph));
      ctx.drawImage(spr.canvas, x - w / 2, em.y - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }

  function spawnBurst(x, y) {
    if (reduce) return;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 150;
      bursts.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 40,
        age: 0,
        life: 1.3 + Math.random() * 0.9,
        size: 9 + Math.random() * 8,
        ci: 20 + ((Math.random() * 9) | 0),
      });
    }
  }

  function drawBursts(dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      if (b.age >= b.life) { bursts.splice(i, 1); continue; }
      b.vy -= 34 * dt;
      b.vx *= Math.pow(0.96, dt * 60);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const k = 1 - b.age / b.life;
      const spr = getSprite(ROSE_PAL, b.ci);
      const h = b.size * 1.5;
      const w = h * (spr.w / spr.h);
      ctx.globalAlpha = k * 0.95;
      ctx.drawImage(spr.canvas, b.x - w / 2, b.y - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
  }

  /* ================================================================== */
  /*  Toast                                                              */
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

  /* ================================================================== */
  /*  Sound: soft pad + chimes, off by default (no autoplay)             */
  /* ================================================================== */
  let audio = null;
  let master = null;
  let soundOn = false;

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
  /*  Interaction: drag to turn, tap to unpeel a petal                   */
  /* ================================================================== */
  let dragging = false;
  let downX = 0, downY = 0, lastX = 0, lastY = 0, downAt = 0, moved = 0;

  function pointInQuad(px, py, q, i) {
    // q holds 4 points (x0,y0,...x3,y3); convex quad test
    let sign = 0;
    for (let k = 0; k < 4; k++) {
      const ax = q[i + k * 2], ay = q[i + k * 2 + 1];
      const bx = q[i + ((k + 1) % 4) * 2], by = q[i + ((k + 1) % 4) * 2 + 1];
      const cross = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
      if (Math.abs(cross) < 1e-6) continue;
      const s = cross > 0 ? 1 : -1;
      if (sign === 0) sign = s;
      else if (s !== sign) return false;
    }
    return true;
  }

  function hitPetal(px, py) {
    const order = petals.filter((p) => p.detachable && !p.detach && !p.dead && p._hit);
    order.sort((a, b) => a._depth - b._depth); // nearest first
    for (const p of order) {
      const q = p._hit;
      for (let i = 0; i < q.length; i += 8) {
        if (pointInQuad(px, py, q, i)) return p;
      }
    }
    return null;
  }

  function detachPetal(p, now) {
    const c = Math.cos(p.theta), s = Math.sin(p.theta);
    p.detach = {
      age: 0,
      ox: 0, oy: 0, oz: 0,
      vx: c * 0.72 + (Math.random() - 0.5) * 0.2,
      vy: 0.86 + Math.random() * 0.25,
      vz: s * 0.72 + (Math.random() - 0.5) * 0.2,
      ang: 0,
      spin: (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 1.4),
    };
    spawnBurst(p._screen.x, p._screen.y);
    showToast(p.messageLong || p.message || "I LOVE YOU");
    chime(1);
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
    pitch = Math.max(-0.12, Math.min(0.85, pitch + dy * 0.005));
    yawVel = dx * 0.0085 * 42;
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove("dragging");
    const dt = performance.now() - downAt;
    if (moved < 9 && dt < 520) {
      const now = performance.now() / 1000;
      const p = hitPetal(e.clientX, e.clientY);
      if (p) {
        detachPetal(p, now);
        yawVel = 0;
      }
    }
  }
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  window.addEventListener("keydown", (e) => {
    if (e.target && e.target.closest && e.target.closest("button")) return;
    if (e.key === "ArrowLeft") { yaw -= 0.18; yawVel = 0; }
    if (e.key === "ArrowRight") { yaw += 0.18; yawVel = 0; }
    if (e.key === "ArrowUp") pitch = Math.max(-0.12, pitch - 0.08);
    if (e.key === "ArrowDown") pitch = Math.min(0.85, pitch + 0.08);
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      const open = petals
        .filter((p) => p.detachable && !p.detach && !p.dead && p._hit)
        .sort((a, b) => a._depth - b._depth);
      if (open[0]) detachPetal(open[0], performance.now() / 1000);
    }
  });

  regrowBtn.addEventListener("click", () => {
    createRose();
    chime(1);
  });

  /* ================================================================== */
  /*  Main loop                                                          */
  /* ================================================================== */
  let lastT = 0;
  let finaleAt = 0;

  function frame(nowMs) {
    const now = nowMs / 1000;
    const dt = Math.min(0.05, lastT ? now - lastT : 0.016);
    lastT = now;
    const t = now - t0;

    // turn the rose slowly when nobody touches it
    if (!dragging && !reduce) yaw += dt * 0.11;
    if (!dragging) {
      yaw += yawVel * dt;
      yawVel *= Math.pow(0.94, dt * 60);
      if (Math.abs(yawVel) < 0.002) yawVel = 0;
    }
    updateTrig();

    // update detached petals
    let alive = 0;
    for (const p of petals) {
      if (p.dead) continue;
      if (p.detach) {
        const d = p.detach;
        d.age += dt;
        d.ox += d.vx * dt;
        d.oy += d.vy * dt;
        d.oz += d.vz * dt;
        d.vy -= 0.12 * dt;
        d.vx *= Math.pow(0.985, dt * 60);
        d.vz *= Math.pow(0.985, dt * 60);
        d.ang += d.spin * dt;
        if (d.age > 2.15) { p.dead = true; continue; }
      } else {
        alive++;
      }
      // spawn the stream that connects this petal exactly when it starts
      if (!p.streamed && t >= p.growAt) {
        p.streamed = true;
        if (!reduce) spawnStream(p);
      }
    }

    // all petals gone -> finale
    if (alive === 0 && !finaleShown && !reduce) {
      if (!finaleAt) finaleAt = now;
      if (now - finaleAt > 0.45) {
        finaleShown = true;
        finale.classList.remove("gone");
        finale.setAttribute("aria-hidden", "false");
      }
    } else if (alive > 0) {
      finaleAt = 0;
    }

    // ---- paint ----
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    drawStem();
    drawCore(now);

    // leaves: draw before the petals (they sit on the stem below the bloom)
    for (const lf of leaves) drawPetal(lf, now);

    // petals sorted far -> near, by the depth of each petal's middle
    const sorted = petals.filter((p) => !p.dead);
    for (const p of sorted) {
      const c = Math.cos(p.theta), s = Math.sin(p.theta);
      const ct = Math.cos(p.tilt), st = Math.sin(p.tilt);
      const b = baseOf(p);
      const mid = 0.55 * p.L;
      p._depth = project(b[0] + st * c * mid, b[1] + ct * mid, b[2] + st * s * mid)[2];
      if (p.detach) p._depth -= 0.6; // let unpeeled petals float in front
    }
    sorted.sort((a, b) => b._depth - a._depth);
    for (const p of sorted) drawPetal(p, now);

    drawHeart(now);
    drawStreams(dt);
    drawEmbers(dt, now);
    drawBursts(dt);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  /* ================================================================== */
  /*  Boot                                                               */
  /* ================================================================== */
  resize();
  updateTrig();
  createRose();
  swapTimer = setTimeout(() => {
    intro.classList.add("gone");
    intro.setAttribute("aria-hidden", "true");
  }, reduce ? 0 : 2200);

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      buildEmbers();
    }, 200);
  });

  requestAnimationFrame(frame);
})();
