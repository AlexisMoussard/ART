document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('mainGameCanvas');
  if (!canvas) {
    console.error("Canvas introuvable ! Vérifie l'ID dans game.html");
    return;
  }
  const container = canvas.parentElement;
  const ctx = canvas.getContext('2d');

  /* =========================================================
     RÉGLAGES — tout ce qui se règle est ici
     ========================================================= */
  const CFG = {
    gravity: 1800,       // px/s² — plus petit = saut plus flottant
    jumpPower: 620,      // px/s — force du saut
    jumpCut: 400,        // relâcher tôt = saut plus court (petit hop)
    startSpeed: 300,     // px/s au départ
    maxSpeed: 1500,      // vitesse max
    accel: 8,            // px/s gagnés chaque seconde de jeu
    playerX: 90,
    playerH: 110,        // hauteur dessinée du perso
    footOffset: 6,       // marge transparente sous les pieds dans le sprite
    hitbox: { w: 0.3, h: 0.8 },
    pixelArt: true,      // true = rendu net sans lissage
    jumpFrame: 13,       // image figée pendant le saut (par rapport au 1er set)
    groundRatio: 0.74,   // sol de secours si l'image du sol ne charge pas
    groundSink: 10,      // le perso est légèrement enfoncé dans le sol (px)
    groundTopFallback: 0.88, // si le bord du sol n'est pas détecté : part de la hauteur de 12_Sol où il commence
    obstaclePx: 6,       // taille d'un "pixel" des pierres-obstacles (plus grand = plus gros)

    // Décor en parallaxe, du plus loin au plus proche (le 1er sert de référence de taille).
    // speed : 0 = immobile, 1 = même vitesse que le sol. dy : monter le calque (px).
    // mirror : true = une tuile sur deux retournée (cache la jointure si l'image ne boucle pas).
    layerFolder: 'images/game/',
    layers: [
      { file: 'bg1.png',    speed: 0.02 },
      { file: '5.png',      speed: 0.1 },
      { file: '8.png',      speed: 0.22 },
      { file: '11.png',     speed: 0.4 },
      { file: '12_Sol.png', speed: 1, ground: true }
    ],

    // Les bonhommes de la course : at = seconde de jeu où ils arrivent (0 = déjà là au départ,
    // x0 = leur place à l'écran en fraction de la largeur). Ordre : du plus dynamique au plus calme.
    figureFolder: 'images/',
    figureExt: '.png',
    figureH: 95,         // hauteur de référence d'un bonhomme (s = 1)
    figureDepth: 28,     // profondeur max dans la bande du sol (jamais plus haut que le sol)
    figures: [
      // départ : une petite foule de poses dynamiques. s = taille, d = proximité (0 = loin, 1 = près)
      { id: 'HIM_A',   at: 0, x0: 0.24, s: 0.85, d: 0.1 },
      { id: 'CHEER_A', at: 2, x0: 0.33, s: 1.15, d: 0.9 },
      { id: 'HIM_A',   at: 10, x0: 0.43, s: 0.70, d: 0.0 },
      { id: 'CHEER_A', at: 11, x0: 0.52, s: 1.00, d: 0.5 },
      { id: 'HIM_A',   at: 5, x0: 0.63, s: 1.25, d: 1.0 },
      { id: 'CHEER_A', at: 8, x0: 0.72, s: 0.80, d: 0.2 },
      { id: 'HIM_A',   at: 0, x0: 0.82, s: 1.05, d: 0.7 },
      { id: 'CHEER_A', at: 2, x0: 0.92, s: 0.75, d: 0.05 },
      // ensuite : de plus en plus calme et tristes
      { id: 'TIRED_A',     at: 25 },
      { id: 'DERPESSED_A', at: 50 },
      { id: 'RESTFUL_A',   at: 80 },
      { id: 'CHILL_A',     at: 115 }
    ],

    logicalW: { desktop: 1000, phone: 720 }, // largeur "monde" : plus petit = tout paraît plus gros
    font: '"Game-Font", sans-serif',

    // Animation : 1 cycle complet par seconde au départ, de plus en plus vite avec la vitesse
    cycleHzStart: 1,
    cycleExp: 0.8,       // 1 = proportionnel à la vitesse, < 1 = plus doux

    // Score "years" : monte de plus en plus vite avec la vitesse (quasi exponentiel)
    yearsPerSec: 1,
    yearsExp: 2,

    // Fond qui s'assombrit : début à x2, totalement sombre à x4
    darkFrom: 2,
    darkFull: 4,

    // Sets d'images. Pour ajouter un autre rendu (autre nombre de frames),
    // ajoute un objet : il prend le relais quand la vitesse dépasse minSpeed (en x).
    sets: [
      { minSpeed: 1, folder: 'images/walk/', prefix: 'RENDU_PIXEL_Walk', ext: '.png', count: 24 }
      // { minSpeed: 3, folder: 'images/run/', prefix: 'RENDU_PIXEL_Run', ext: '.png', count: 24 }
    ],
    obstacleImg: null    // ex: 'images/nez2.jpg'
  };

  const PINK = '#e65c7b';
  const ACCENT = '#fcd5b0'; // détails des obstacles, lisibles sur le décor
  const L = { page: [251, 244, 246], bg: [255, 255, 255], fg: [17, 17, 19], mute: [119, 119, 119] };
  const D = { page: [10, 10, 13], bg: [24, 24, 30], fg: [244, 238, 240], mute: [150, 146, 152] };
  const mixC = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const col = { page: rgb(L.page), bg: L.bg, fg: L.fg, mute: L.mute };

  if (document.fonts && document.fonts.load) document.fonts.load(`16px ${CFG.font}`).catch(() => {});

  /* =========================================================
     IMAGES
     ========================================================= */
  const sets = CFG.sets.slice().sort((a, b) => a.minSpeed - b.minSpeed).map((s) => ({
    ...s,
    imgs: Array.from({ length: s.count }, (_, i) => {
      const img = new Image();
      img.src = s.folder + s.prefix + String(i).padStart(2, '0') + s.ext;
      if (i === 0) img.onerror = () => console.warn(`Sprite introuvable : ${img.src} — vérifie CFG.sets`);
      return img;
    })
  }));

  let obstacleImg = null;
  if (CFG.obstacleImg) {
    obstacleImg = new Image();
    obstacleImg.src = CFG.obstacleImg;
  }

  const ok = (img) => img && img.complete && img.naturalWidth > 0;
  const curSet = () => {
    let s = sets[0];
    for (const t of sets) if (speed / CFG.startSpeed >= t.minSpeed) s = t;
    return s;
  };
  const spriteW = () => {
    const img = curSet().imgs[0];
    return ok(img) ? CFG.playerH * img.naturalWidth / img.naturalHeight : 70;
  };

  const layers = CFG.layers.map((l) => {
    const img = new Image();
    img.onload = () => { if (l.ground) measureGround(); resize(); };
    img.onerror = () => console.warn(`Décor introuvable : ${img.src}`);
    img.src = CFG.layerFolder + l.file;
    return { ...l, img };
  });
  const groundLayer = layers.find((l) => l.ground);
  // tous les calques partagent la même échelle : la hauteur du 1er = la hauteur du jeu
  const layerScale = () => (ok(layers[0].img) ? LH / layers[0].img.naturalHeight : 1);

  // Cherche dans l'image du sol la ligne où le sol commence vraiment (1er pixel non transparent)
  let groundTopFrac = null;
  function measureGround() {
    const img = groundLayer && groundLayer.img;
    if (!ok(img)) return;
    try {
      const cw = 64, ch = img.naturalHeight;
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, cw, ch);
      const data = g.getImageData(0, 0, cw, ch).data;
      const tops = [];
      for (let x = 0; x < cw; x++) {
        for (let y = 0; y < ch; y++) {
          if (data[(y * cw + x) * 4 + 3] > 40) { tops.push(y); break; }
        }
      }
      if (tops.length) {
        tops.sort((a, b) => a - b);
        groundTopFrac = tops[tops.length >> 1] / ch;
      }
    } catch (e) { /* page ouverte sans serveur : on garde la valeur de secours */ }
  }

  /* =========================================================
     TAILLE RESPONSIVE : le monde s'adapte à la taille du conteneur
     ========================================================= */
  let LW = 1000, LH = 450, scale = 1, u = 1, hud = 1, groundY = 335;

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    LW = w >= 700 ? CFG.logicalW.desktop : CFG.logicalW.phone;
    scale = w / LW;
    hud = w >= 700 ? 1 : 0.6;            // textes un peu plus petits sur téléphone
    u = 1 / scale;                       // 1 px écran en unités du monde (pour textes/traits)
    LH = Math.round(h / scale);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.imageSmoothingEnabled = !CFG.pixelArt;
    groundY = Math.round(LH * CFG.groundRatio);
    if (groundLayer && ok(groundLayer.img)) {   // le perso marche sur le sol, un peu enfoncé
      const frac = groundTopFrac != null ? groundTopFrac : CFG.groundTopFallback;
      const solH = groundLayer.img.naturalHeight * layerScale();
      groundY = Math.round(LH - (1 - frac) * solH - (groundLayer.dy || 0) + CFG.groundSink);
    }
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(container);

  /* =========================================================
     ÉTAT
     ========================================================= */
  let state = 'ready'; // 'ready' | 'running' | 'over'
  let elapsed = 0, years = 0, speed = CFG.startSpeed;
  let lift = 0, vy = 0, onGround = true;   // lift = hauteur au-dessus du sol
  let obstacles = [], nextGap = 0;
  let phase = 0, groundScroll = 0, dark = 0, overAt = 0, best = 0;
  try { best = parseInt(localStorage.getItem('dinoBestYears'), 10) || 0; } catch (e) {}

  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const hint = coarse ? "TOUCHE L'ÉCRAN" : 'ESPACE ou CLIC';
  const yrs = (n) => `${n} ${n === 1 ? 'YEAR' : 'YEARS'}`;

  function start() {
    state = 'running';
    elapsed = 0; years = 0; phase = 0;
    speed = CFG.startSpeed;
    lift = 0; vy = 0; onGround = true;
    obstacles = [];
    nextGap = 400;
    resetFigures();
  }

  function gameOver() {
    state = 'over';
    overAt = performance.now();
    const score = Math.floor(years);
    if (score > best) {
      best = score;
      try { localStorage.setItem('dinoBestYears', String(best)); } catch (e) {}
    }
  }

  /* =========================================================
     CONTRÔLES (espace, flèche haut, clic, tactile n'importe où)
     ========================================================= */
  function press() {
    if (state === 'ready') return start();
    if (state === 'over') {
      if (performance.now() - overAt > 400) start();
      return;
    }
    if (onGround) {
      vy = -CFG.jumpPower;
      onGround = false;
    }
  }

  function release() {
    if (state === 'running' && vy < -CFG.jumpCut) vy = -CFG.jumpCut;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) press();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') release();
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a')) return; // le lien retour reste cliquable
    e.preventDefault();
    press();
  });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  /* =========================================================
     DÉCOR : pierres en pixel art + bonhommes de la course
     ========================================================= */
  const PAL = { a: '#2e110b', b: '#5a2417', c: '#8a3b25', d: '#b5583a', e: '#e0905f' };
  const STONES = [
    ['..ded..', '.dccccb', 'cccccbb', '.aaaaa.'],
    ['...deed....', '..dccccb...', '.dccccccbb.', 'dcccccccccb', 'bccccccccbb', '.aaaaaaaaa.'],
    ['.....deeed.....', '...deeccccdb...', '..deccccccccb..', '.decccccccccccb', '.dcccccccccccbb',
     'dccccccccccccbb', 'bccccccccccccbb', 'bbcccccccccccbb', '.aaaaaaaaaaaaa.'],
    ['.c...c...', '.c.b.cb.c', '..cbbcb.c', '.bcbcbcb.', '..bbcbb..', '...bbb...']
  ];
  const stoneSprites = STONES.map((rows) => {
    const c = document.createElement('canvas');
    c.width = Math.max(...rows.map((r) => r.length));
    c.height = rows.length;
    const g = c.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (PAL[ch]) { g.fillStyle = PAL[ch]; g.fillRect(x, y, 1, 1); }
    }));
    return c;
  });

  // contours des pierres : noir le jour, clair + halo quand tout s'assombrit (plus marquant)
  const makeOutline = (rows, color) => {
    const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
    const solid = (x, y) => x >= 0 && y >= 0 && y < h && x < w && PAL[rows[y][x]] !== undefined;
    const c = document.createElement('canvas');
    c.width = w + 2; c.height = h + 2;
    const g = c.getContext('2d');
    g.fillStyle = color;
    for (let y = -1; y <= h; y++) {
      for (let x = -1; x <= w; x++) {
        if (solid(x, y)) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) {
          for (let dx = -1; dx <= 1; dx++) if (solid(x + dx, y + dy)) { near = true; break; }
        }
        if (near) g.fillRect(x + 1, y + 1, 1, 1);
      }
    }
    return c;
  };
  const outlines = {
    dark: STONES.map((r) => makeOutline(r, '#1a0b08')),
    light: STONES.map((r) => makeOutline(r, '#fcd5b0'))
  };

  const figs = CFG.figures.map((f) => {
    const img = new Image();
    img.src = CFG.figureFolder + f.id + CFG.figureExt;
    return { ...f, img };
  });
  let figLive = [], figDone = [];
  function resetFigures() {
    figDone = figs.map((f) => f.at <= 0);
    figLive = figs.filter((f) => f.at <= 0).map((f) => ({ f, frac: f.x0, x: LW * f.x0 }));
  }
  resetFigures();

  function drawFigures() {
    const maxH = Math.max(1, ...figs.map((f) => (ok(f.img) ? f.img.naturalHeight : 0)));
    const base = CFG.figureH / maxH;
    const range = Math.max(0, Math.min(CFG.figureDepth, LH - groundY - 4));
    ctx.imageSmoothingEnabled = true; // ce sont des rendus 3D lisses, pas du pixel art
    const list = figLive.slice().sort((a, b) => (a.f.d || 0) - (b.f.d || 0)); // les plus proches devant
    for (const o of list) {
      const img = o.f.img;
      if (!ok(img)) continue;
      const sc = base * (o.f.s || 1);
      const w = Math.round(img.naturalWidth * sc), h = Math.round(img.naturalHeight * sc);
      const x = o.frac != null && state === 'ready' ? LW * o.frac : o.x;
      const feet = groundY + (o.f.d || 0) * range; // jamais au-dessus de la ligne du sol
      ctx.drawImage(img, Math.round(x - w / 2), Math.round(feet - h), w, h);
    }
    ctx.imageSmoothingEnabled = !CFG.pixelArt;
  }

  /* =========================================================
     OBSTACLES
     ========================================================= */
  const STONE_M = [4, 6, 9, 14];   // marge de collision par motif (la touffe, fine, est plus indulgente)
  const COMBOS = [[0], [1], [2], [3], [0, 0], [0, 1]];
  const COMBOS_FAST = [[1, 1], [2, 0], [3, 1], [2, 1]]; // plus larges : seulement quand ça va vite

  function spawn() {
    let o;
    if (obstacleImg && ok(obstacleImg) && Math.random() < 0.35) {
      o = { kind: 'img', w: 45, h: 55, m: 5 };
    } else {
      const P = CFG.obstaclePx;
      const list = speed / CFG.startSpeed >= 2 ? COMBOS.concat(COMBOS_FAST) : COMBOS;
      const parts = list[Math.floor(Math.random() * list.length)];
      let x = 0, h = 0, m = 0;
      const items = parts.map((k) => {
        const sp = stoneSprites[k];
        const it = { k, dx: x, w: sp.width * P, h: sp.height * P };
        x += it.w + P;
        h = Math.max(h, it.h);
        m = Math.max(m, STONE_M[k]);
        return it;
      });
      o = { kind: 'stones', items, w: x - P, h, m };
    }
    o.x = LW + 10;
    obstacles.push(o);
    // l'écart dépend de la vitesse : toujours assez de place pour atterrir
    const jumpDist = speed * (2 * CFG.jumpPower / CFG.gravity);
    nextGap = jumpDist * (1.15 + Math.random() * 1.1) + o.w;
  }

  function drawObstacle(o) {
    if (o.kind === 'img') {
      ctx.drawImage(obstacleImg, o.x, groundY - o.h, o.w, o.h);
      return;
    }
    const P = CFG.obstaclePx;
    for (const it of o.items) {
      const sp = stoneSprites[it.k];
      const x = Math.round(o.x + it.dx), y = Math.round(groundY - it.h);
      const ow = (sp.width + 2) * P, oh = (sp.height + 2) * P;
      if (dark < 0.99) {                      // jour : contour sombre
        ctx.globalAlpha = 0.9 * (1 - dark);
        ctx.drawImage(outlines.dark[it.k], x - P, y - P, ow, oh);
      }
      if (dark > 0.01) {                      // nuit : contour clair + halo
        ctx.globalAlpha = 0.95 * dark;
        ctx.shadowColor = 'rgba(252, 213, 176, 0.75)';
        ctx.shadowBlur = 14 * dark;
        ctx.drawImage(outlines.light[it.k], x - P, y - P, ow, oh);
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(sp, x, y, it.w, it.h);
    }
  }

  /* =========================================================
     MISE À JOUR
     ========================================================= */
  function update(dt) {
    if (state !== 'running') return;

    elapsed += dt;
    speed = Math.min(CFG.maxSpeed, CFG.startSpeed + elapsed * CFG.accel);
    const ratio = speed / CFG.startSpeed;

    years += CFG.yearsPerSec * Math.pow(ratio, CFG.yearsExp) * dt;
    groundScroll += speed * dt;

    // bonhommes de la course : ils défilent avec le sol et arrivent au fil du temps
    figLive.forEach((o) => { o.x -= speed * dt; });
    figLive = figLive.filter((o) => o.x > -300);
    figs.forEach((f, i) => {
      if (!figDone[i] && elapsed >= f.at) {
        figDone[i] = true;
        figLive.push({ f, x: LW + 80 });
      }
    });
    phase = (phase + CFG.cycleHzStart * Math.pow(ratio, CFG.cycleExp) * dt) % 1;

    vy += CFG.gravity * dt;
    lift -= vy * dt;
    if (lift <= 0) {
      lift = 0;
      vy = 0;
      onGround = true;
    }

    const last = obstacles[obstacles.length - 1];
    if (!last || LW - (last.x + last.w) >= nextGap) spawn();

    const pw = spriteW();
    const hbW = pw * CFG.hitbox.w;
    const px = CFG.playerX + (pw - hbW) / 2;

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      const m = o.m != null ? o.m : 5; // tolérance : la collision est un peu plus petite que le dessin
      if (px < o.x + o.w - m && px + hbW > o.x + m && lift < o.h - m) gameOver();
      if (o.x + o.w < 0) obstacles.splice(i, 1);
    }
  }

  /* Fond + couleurs : plus on va vite (à partir de x2), plus ça s'assombrit */
  let lastTheme = '';
  function updateTheme(dt) {
    const target = clamp((speed / CFG.startSpeed - CFG.darkFrom) / (CFG.darkFull - CFG.darkFrom), 0, 1);
    dark += (target - dark) * (1 - Math.exp(-dt * 3));
    col.bg = mixC(L.bg, D.bg, dark);
    col.fg = mixC(L.fg, D.fg, dark);
    col.mute = mixC(L.mute, D.mute, dark);
    col.page = rgb(mixC(L.page, D.page, dark));
    const key = col.page + rgb(col.fg);
    if (key !== lastTheme) {
      lastTheme = key;
      document.documentElement.style.backgroundColor = col.page;
      document.body.style.backgroundColor = col.page;
      document.documentElement.style.setProperty('--fg', rgb(col.fg));
    }
  }

  /* =========================================================
     DESSIN
     ========================================================= */
  const font = (px) => `${Math.round(px * u * hud)}px ${CFG.font}`;

  function drawPlayer() {
    const s = curSet();
    let idx = Math.floor(phase * s.count) % s.count;
    if (state === 'ready') idx = 0;
    else if (!onGround) idx = Math.min(s.count - 1, Math.floor(CFG.jumpFrame / sets[0].count * s.count));

    const img = s.imgs[idx];
    const feetY = groundY - lift;
    if (ok(img)) {
      ctx.drawImage(img, CFG.playerX, feetY - CFG.playerH + CFG.footOffset, spriteW(), CFG.playerH);
    } else {
      ctx.fillStyle = PINK; // secours si les images ne chargent pas
      ctx.fillRect(CFG.playerX + 20, feetY - CFG.playerH * 0.8, 30, CFG.playerH * 0.8);
    }
  }

  // dessine les calques en boucle ; renvoie true si le sol a pu être dessiné
  function drawLayers() {
    const k = layerScale();
    let groundOk = false;
    for (const l of layers) {
      if (!ok(l.img)) continue;
      const tw = Math.round(l.img.naturalWidth * k);
      const th = Math.round(l.img.naturalHeight * k);
      if (tw < 1) continue;
      const y = LH - th - (l.dy || 0);
      const period = l.mirror ? tw * 2 : tw;
      const off = (groundScroll * l.speed) % period;
      let idx = Math.floor(off / tw);
      let x = Math.round(-(off - idx * tw));
      for (; x < LW; x += tw, idx++) {
        if (l.mirror && idx % 2) {
          ctx.save();
          ctx.translate(x + tw, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(l.img, 0, y, tw + 1, th);
          ctx.restore();
        } else {
          ctx.drawImage(l.img, x, y, tw + 1, th); // +1 : évite les fines lignes entre tuiles
        }
      }
      if (l.ground) groundOk = true;
    }
    return groundOk;
  }

  function draw() {
    ctx.fillStyle = rgb(col.bg);
    ctx.fillRect(0, 0, LW, LH);

    const groundDrawn = drawLayers();
    if (!groundDrawn) { // secours : simple ligne de sol
      ctx.strokeStyle = rgb(col.fg);
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(LW, groundY);
      ctx.stroke();
    }
    drawFigures();
    if (dark > 0.01) { // nuit : le décor s'assombrit à partir de x2
      ctx.fillStyle = rgb(D.bg, dark * 0.7);
      ctx.fillRect(0, 0, LW, LH);
    }

    obstacles.forEach(drawObstacle);
    drawPlayer();

    // HUD (gros, lisible sur le décor)
    const pad = 24 * u;
    const hy = (n) => n * u * hud;
    ctx.textAlign = 'right';
    ctx.fillStyle = rgb(col.fg);
    ctx.font = font(38);
    ctx.fillText(yrs(Math.floor(years)), LW - pad, hy(50));
    ctx.fillStyle = rgb(col.fg, 0.75);
    ctx.font = font(18);
    ctx.fillText(`RECORD ${yrs(best)}`, LW - pad, hy(82));
    ctx.textAlign = 'left';
    ctx.fillStyle = rgb(col.fg);
    ctx.font = font(26);
    ctx.fillText(`VITESSE x${(speed / CFG.startSpeed).toFixed(1)}`, pad, hy(50));

    if (state !== 'running') {
      ctx.textAlign = 'center';
      if (state === 'over') {
        ctx.fillStyle = rgb(col.bg, 0.6);
        ctx.fillRect(0, 0, LW, LH);
      }
      ctx.fillStyle = rgb(col.fg);
      let ty = LH * 0.4;
      ctx.font = font(52);
      ctx.fillText(state === 'over' ? 'PARTIE TERMINÉE' : 'PRÊT ?', LW / 2, ty);
      ty += hy(46);
      if (state === 'over') {
        ctx.font = font(28);
        ctx.fillText(`Tu as tenu ${yrs(Math.floor(years))}`, LW / 2, ty);
        ty += hy(40);
      }
      ctx.font = font(22);
      ctx.fillText(`${hint} pour ${state === 'over' ? 'rejouer' : 'commencer'}`, LW / 2, ty);
      ctx.textAlign = 'left';
    }
  }

  /* =========================================================
     BOUCLE (temps réel : même vitesse à 60 ou 144 Hz)
     ========================================================= */
  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    update(dt);
    updateTheme(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});  