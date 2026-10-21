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
    gravity: 3100,       // px/s² — plus petit = saut plus flottant
    jumpPower: 960,      // px/s — force du saut (hauteur max ≈ jumpPower² / (2 × gravity) ≈ 150 px)
    jumpCut: 600,        // relâcher tôt = saut plus court (petit hop)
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

    // Les bonhommes pixel art de la course, tirés au hasard.
    // h = hauteur dessinée de l'image entière (s = 1), foot = où sont les pieds dans l'image (0 = haut, 1 = bas),
    // mood = 'happy' (plutôt au début) ou 'sad' (de plus en plus fréquents au fil de la partie).
    // Images fixes : file. Animations : folder + prefix + numéro (start, count) à fps images/seconde.
    figureFolder: 'images/',
    figureH: 105,
    figureDepth: 28,     // profondeur max dans la bande du sol (jamais plus haut que le sol)
    figures: [
      { id: 'YAY',       file: 'YAY.png',       foot: 0.91, mood: 'happy' },
      { id: 'GOOO',      file: 'GOOO.png',      foot: 0.93, mood: 'happy' },
      { id: 'DEPRESSED', file: 'DEPRESSED.png', foot: 0.95, mood: 'sad' },
      { id: 'SLEEP',     file: 'SLEEP.png',     foot: 0.96, mood: 'sad' },
      { id: 'JOY',  folder: 'JOY_SEQU/',     prefix: 'SPIN.png', start: 160, count: 37, fps: 24, foot: 0.93, mood: 'happy' },
      { id: 'SPIN', folder: 'SPIN_SEQU/',    prefix: 'SPIN.png', start: 159, count: 20, fps: 24, foot: 0.93, mood: 'happy' },
      { id: 'REST', folder: 'Restful_sequ/', prefix: 'rest',     start: 120, count: 39, fps: 24, foot: 0.74, mood: 'sad' }
    ],
    crowdStart: 6,       // bonhommes déjà là au départ, répartis régulièrement sur l'écran
    crowdGap: [120, 480],// distance de sol (px) entre deux apparitions : plus petit = plus de monde
    runnerChance: 0.3,   // part des apparitions qui sont des coureurs (même anim de marche que nous)
    moodTime: 120,       // en secondes : passage progressif de la foule joyeuse à la foule triste

    // Intro : le perso sort du mur. Les images ESC0050 → ESC0240 de images/EXCAPE/ (avant 50 c'est vide,
    // après 240 il ne bouge plus) sont regroupées dans une seule planche intro_sheet.png, réduites à 200 px :
    // 2 Mo au lieu de 17 Mo. h / cx / foot calent la dernière image exactement sur la 1re image de la marche :
    // même taille, même centre, mêmes pieds.
    intro: {
      sheet: 'images/game/intro_sheet.png', cols: 16, size: 200,
      from: 50, to: 240, fps: 30,
      h: 132, cx: 0.518, foot: 0.94,
      wallW: 76,         // largeur du mur à gauche : le perso sort de sa face droite
      transMs: 450       // durée de la transition intro → marche
    },

    // Triangle glitch : 0,1 % de chance par partie d'apparaître, à un score (years) tiré au hasard.
    // Pour le tester : ouvre game.html?glitch
    glitch: { file: 'GLITCH_TRIANGLE_0.0001prct.png', chance: 0.001, years: [10, 300], h: 150, foot: 0.99 },

    logicalW: { desktop: 1000, phone: 720 }, // largeur "monde" : plus petit = tout paraît plus gros
    font: '"CutePixel", sans-serif',

    // Animation : 1 cycle complet par seconde au départ, de plus en plus vite avec la vitesse
    cycleHzStart: 1,
    cycleExp: 0.8,       // 1 = proportionnel à la vitesse, < 1 = plus doux

    // Score "years" : monte de plus en plus vite avec la vitesse (quasi exponentiel)
    yearsPerSec: 1,
    yearsExp: 2,

    // Mort : au choc le monde ralentit jusqu'à l'arrêt, le perso termine sur la pose droite (image `straightFrame` de la marche)
    die: { ms: 1600, straightFrame: 6 },

    // Code de l'« Expérience acquise » : révélé à l'écran de fin à partir de `years`
    unlock: { years: 100, code: 'INFINI' },
    historyLen: 5,       // nombre de derniers résultats gardés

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
  const L = { page: [184, 111, 90], bg: [255, 255, 255], fg: [255, 255, 255], mute: [119, 119, 119] };
  const D = { page: [30, 16, 13], bg: [24, 24, 30], fg: [255, 255, 255], mute: [150, 146, 152] };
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
    hud = w >= 700 ? 1 : 0.7;            // textes un peu plus petits sur téléphone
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
  let state = 'title'; // 'title' | 'intro' | 'running' | 'dying' (ralenti) | 'over'
  // le mur finit là où commence l'image d'intro, pour que la fin de l'intro tombe pile sur la marche
  const WALL_X = CFG.playerX + 54 - CFG.intro.h * CFG.intro.cx;
  let introT = 0, transT = -1, wallX = WALL_X;
  let elapsed = 0, years = 0, speed = CFG.startSpeed;
  let lift = 0, vy = 0, onGround = true;   // lift = hauteur au-dessus du sol
  let obstacles = [], nextGap = 0;
  let phase = 0, groundScroll = 0, dark = 0, overAt = 0, best = 0, dieT = 0, dieSpeed = 0, finalScore = 0, history = [];
  try { best = parseInt(localStorage.getItem('dinoBestYears'), 10) || 0; } catch (e) {}
  try { history = JSON.parse(localStorage.getItem('dinoHistory')) || []; } catch (e) {}
  if (!Array.isArray(history)) history = [];

  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const hint = coarse ? 'TAP THE SCREEN' : 'PRESS SPACE OR CLICK';
  const yrs = (n) => `${n} ${n === 1 ? 'YEAR' : 'YEARS'}`;

  // fromIntro : on garde la foule de l'intro (pas de saut d'image au moment de la transition)
  function start(fromIntro) {
    state = 'running';
    elapsed = 0; years = 0; phase = 0;
    speed = CFG.startSpeed;
    lift = 0; vy = 0; onGround = true;
    obstacles = [];
    nextGap = 400;
    if (fromIntro) rollGlitch();
    else { resetFigures(); wallX = -9999; }
  }

  function startIntro() {
    state = 'intro';
    introT = 0;
    wallX = WALL_X;
  }

  // fin de l'intro : la course démarre et la transition se joue par-dessus
  function endIntro() {
    transT = 0;
    start(true);
  }

  // le choc : la partie ne s'arrête pas net, update() ralentit tout jusqu'à l'arrêt puis appelle finishDeath()
  function gameOver() {
    state = 'dying';
    dieT = 0;
    dieSpeed = speed;
    finalScore = Math.floor(years);
  }

  function finishDeath() {
    state = 'over';
    overAt = performance.now();
    if (finalScore > best) {
      best = finalScore;
      try { localStorage.setItem('dinoBestYears', String(best)); } catch (e) {}
    }
    history = [finalScore].concat(history).slice(0, CFG.historyLen);
    try { localStorage.setItem('dinoHistory', JSON.stringify(history)); } catch (e) {}
    renderAges();
  }

  /* =========================================================
     PANNEAU SOUS LE JEU : périodes de plénitude + code
     ========================================================= */
  const ans = (n) => `${n} ${n <= 1 ? 'an' : 'ans'}`;
  const bestEl = document.getElementById('age-best');
  const listEl = document.getElementById('age-list');
  function renderAges() {
    if (bestEl) bestEl.textContent = best > 0 ? ans(best) : '—';
    if (listEl) {
      listEl.textContent = '';
      history.forEach((n) => {
        const li = document.createElement('li');
        li.textContent = ans(n);
        listEl.appendChild(li);
      });
      if (!history.length) {
        const li = document.createElement('li');
        li.textContent = '—';
        listEl.appendChild(li);
      }
    }
  }
  renderAges();

  const codeForm = document.getElementById('code-form');
  if (codeForm) {
    const input = document.getElementById('code-input');
    const msg = document.getElementById('code-msg');
    const unlocked = () => { try { return localStorage.getItem('dinoCodeOk') === '1'; } catch (e) { return false; } };
    const show = () => {
      if (unlocked()) { msg.textContent = 'Expérience acquise ✓'; input.value = CFG.unlock.code; input.disabled = true; }
    };
    show();
    codeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.trim().toUpperCase() === CFG.unlock.code) {
        try { localStorage.setItem('dinoCodeOk', '1'); } catch (err) {}
        show();
      } else {
        msg.textContent = 'Code inconnu';
      }
    });
  }

  /* =========================================================
     CONTRÔLES (espace, flèche haut, clic, tactile n'importe où)
     ========================================================= */
  function press() {
    if (state === 'title') return startIntro();
    if (state === 'intro') return endIntro(); // appuyer pendant l'intro la passe
    if (state === 'dying') return;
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
    if (e.target.closest && e.target.closest('input, button')) return; // on tape le code, pas de saut
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) press();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') release();
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, .ages')) return; // le lien retour et le panneau restent cliquables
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

  /* ---------- la foule : chargement des images ---------- */
  const loadImg = (path) => {
    const img = new Image();
    img.onerror = () => console.warn(`Bonhomme introuvable : ${img.src}`);
    img.src = path;
    return img;
  };
  const figs = CFG.figures.map((f) => ({
    ...f,
    imgs: f.file
      ? [loadImg(CFG.figureFolder + f.file)]
      : Array.from({ length: f.count }, (_, i) =>
          loadImg(CFG.figureFolder + f.folder + f.prefix + String(f.start + i).padStart(4, '0') + '.png'))
  }));
  const glitchImg = loadImg(CFG.figureFolder + CFG.glitch.file);
  const forceGlitch = /[?&]glitch\b/.test(location.search);

  const rand = (a, b) => a + Math.random() * (b - a);
  let crowd = [], nextFig = 0, clock = 0, glitchAt = null, recent = [];

  // tirage d'un bonhomme : joyeux au début, de plus en plus de tristes au fil de la partie.
  // Les 3 derniers tirés sont exclus : jamais deux mêmes côte à côte.
  function pickFig() {
    const t = clamp(elapsed / CFG.moodTime, 0, 1);
    const weights = figs.map((f) => (recent.includes(f.id) ? 0 : f.mood === 'sad' ? 0.3 + t : 1 - 0.7 * t));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < figs.length; i++) if ((r -= weights[i]) <= 0) return figs[i];
    return figs[0];
  }

  // x = position à l'écran ; vx = vitesse propre par rapport au sol (0 = immobile, coureur ≈ notre vitesse)
  function addFig(x, fromLeft) {
    const o = { x, s: rand(0.7, 1.25), d: Math.random(), t0: Math.random() * 10, vx: 0 };
    const lastRunner = recent[recent.length - 1] === 'runner';
    if (fromLeft || (!lastRunner && Math.random() < CFG.runnerChance)) {
      // coureur : il court presque aussi vite que nous, donc il recule (ou nous double) lentement
      o.runner = true;
      o.vx = fromLeft ? rand(1.08, 1.2) : rand(0.6, 0.85);
      o.s = rand(0.75, 1);
      o.ph = Math.random();
    } else {
      o.f = pickFig();
    }
    recent = recent.concat(o.runner ? 'runner' : o.f.id).slice(-3);
    crowd.push(o);
  }

  function resetFigures() {
    crowd = []; recent = [];
    // une place par bonhomme, régulièrement de 30 % à 98 % de l'écran, avec un léger décalage au hasard
    const n = CFG.crowdStart, a = 0.3, b = 0.98, slot = (b - a) / n;
    for (let i = 0; i < n; i++) addFig(LW * (a + slot * (i + rand(0.25, 0.75))));
    nextFig = rand(...CFG.crowdGap);
    rollGlitch();
  }

  function rollGlitch() {
    glitchAt = forceGlitch || Math.random() < CFG.glitch.chance ? rand(...CFG.glitch.years) : null;
    if (forceGlitch) glitchAt = 3;
  }

  function updateFigures(dt) {
    const ratio = speed / CFG.startSpeed;
    crowd.forEach((o) => {
      o.x -= speed * (1 - o.vx) * dt;
      if (o.runner) o.ph = (o.ph + CFG.cycleHzStart * Math.pow(ratio, CFG.cycleExp) * dt) % 1;
    });
    crowd = crowd.filter((o) => o.x > -200 && o.x < LW + 300);

    nextFig -= speed * dt;
    if (nextFig <= 0) {
      const fromLeft = Math.random() < 0.15; // de temps en temps, un coureur arrive de derrière
      addFig(fromLeft ? -60 : LW + 80, fromLeft);
      nextFig = rand(...CFG.crowdGap);
    }

    if (glitchAt != null && years >= glitchAt) {
      glitchAt = null;
      crowd.push({ glitch: true, x: LW + 80, s: 1, d: rand(0.2, 0.8), vx: 0 });
    }
  }

  function drawGlitch(img, x, y, w, h) {
    if (Math.random() < 0.08) return; // clignote
    if (Math.random() < 0.35) {
      // découpé en bandes décalées au hasard
      const n = 6, sh = img.naturalHeight / n;
      for (let i = 0; i < n; i++) {
        const dx = (Math.random() - 0.5) * 16;
        ctx.drawImage(img, 0, i * sh, img.naturalWidth, sh, x + dx, y + i * h / n, w, h / n);
      }
    } else {
      ctx.drawImage(img, x, y, w, h);
    }
  }

  function drawFigures() {
    const range = Math.max(0, Math.min(CFG.figureDepth, LH - groundY - 4));
    const walk = sets[0];
    const list = crowd.slice().sort((a, b) => a.d - b.d); // les plus proches devant
    for (const o of list) {
      const feet = groundY + o.d * range; // jamais au-dessus de la ligne du sol
      let img, h, foot;
      if (o.glitch) {
        img = glitchImg; h = CFG.glitch.h; foot = CFG.glitch.foot;
      } else if (o.runner) {
        img = walk.imgs[state === 'title' || state === 'intro' ? 0 : Math.floor(o.ph * walk.count) % walk.count];
        h = CFG.playerH * o.s;
        foot = 1 - CFG.footOffset / CFG.playerH;
      } else {
        const f = o.f;
        const k = f.imgs.length > 1 ? Math.floor((clock + o.t0) * f.fps) % f.imgs.length : 0;
        img = f.imgs[k]; h = CFG.figureH * o.s; foot = f.foot;
      }
      if (!ok(img)) continue;
      const w = h * img.naturalWidth / img.naturalHeight;
      const x = Math.round(o.x - w / 2), y = Math.round(feet - h * foot);
      if (o.glitch) drawGlitch(img, x, y, w, h);
      else ctx.drawImage(img, x, y, Math.round(w), Math.round(h));
    }
  }
  resetFigures();

  /* =========================================================
     INTRO : le perso sort du mur, puis transition vers la marche
     ========================================================= */
  const IN = CFG.intro;
  const introSheet = loadImg(IN.sheet);
  const introCount = IN.to - IN.from + 1;
  const introFrame = () => Math.min(introCount - 1, Math.floor(introT * IN.fps));
  // dessine la n-ième image de la planche
  function drawIntroFrame(n, x, y, w, h) {
    const S = IN.size;
    ctx.drawImage(introSheet, (n % IN.cols) * S, Math.floor(n / IN.cols) * S, S, S, x, y, w, h);
  }
  const introBox = () => ({ x: wallX, y: groundY + CFG.footOffset - IN.h * IN.foot, w: IN.h, h: IN.h });

  // mur de pierre lisse, mêmes tons que le sol, assez haut pour remplir toute la fenêtre.
  // Le motif fait WALL_TILE pixels de haut et se répète vers le haut ; la base (le sol) reste en bas.
  const WALL_TILE = 24;
  const wallSprite = (() => {
    const cols = Math.ceil(IN.wallW / CFG.obstaclePx) + 1, rows = WALL_TILE;
    const c = document.createElement('canvas');
    c.width = cols; c.height = rows;
    const g = c.getContext('2d');
    const tones = ['#6a2a1b', '#6a2a1b', '#6a2a1b', '#74301f', '#5f2517'];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        // quasi uni, avec un grain très discret pour éviter l'aplat
        const n = ((x * 73 + y * 151 + x * y * 31) % 17);
        g.fillStyle = tones[n < 11 ? 0 : n < 13 ? 3 : n < 15 ? 4 : 1];
        g.fillRect(x, y, 1, 1);
      }
    }
    g.fillStyle = '#7f3a26'; g.fillRect(cols - 3, 0, 1, rows);   // arête éclairée
    g.fillStyle = '#8a4430'; g.fillRect(cols - 2, 0, 1, rows);
    g.fillStyle = '#2a0e08'; g.fillRect(cols - 1, 0, 1, rows);   // contour sombre
    g.fillStyle = '#4e1d12'; g.fillRect(0, 0, 2, rows);          // ombre côté bord de l'écran
    return c;
  })();

  function drawWall() {
    if (wallX < -20) return;
    const P = CFG.obstaclePx, w = wallSprite.width * P, th = wallSprite.height * P;
    const x = Math.round(wallX - w), bottom = LH;
    for (let y = bottom - th; y > -th; y -= th) ctx.drawImage(wallSprite, x, y, w, th);
  }

  // petites particules : gravats qui tombent du mur, poussière à l'atterrissage
  let parts = [], landed = false;
  function emit(n, x, y, vx, vy, spread, color) {
    for (let i = 0; i < n; i++) {
      parts.push({ x, y, vx: vx + rand(-spread, spread), vy: vy + rand(-spread, spread),
        life: rand(0.4, 0.9), size: CFG.obstaclePx * (Math.random() < 0.5 ? 1 : 0.6), color });
    }
  }
  function updateParts(dt) {
    parts.forEach((q) => { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; });
    parts = parts.filter((q) => q.life > 0);
  }
  function drawParts() {
    for (const q of parts) {
      ctx.globalAlpha = clamp(q.life * 2, 0, 1);
      ctx.fillStyle = q.color;
      ctx.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size);
    }
    ctx.globalAlpha = 1;
  }

  function updateIntro(dt) {
    if (!ok(introSheet)) return; // on attend que la planche soit chargée
    introT += dt;
    const f = IN.from + introFrame(), b = introBox();
    // il traverse le mur : des gravats se détachent de sa face
    if (f >= 52 && f <= 150 && Math.random() < dt * 25) {
      const cols = [PAL.b, PAL.c, PAL.d, PAL.e];
      emit(1, wallX + 2, b.y + b.h * rand(0.35, 0.7), rand(40, 160), rand(-120, 0), 30, cols[Math.floor(Math.random() * 4)]);
    }
    // il retombe sur le sol : petit nuage de poussière
    if (!landed && f >= 156) {
      landed = true;
      emit(14, b.x + b.w * 0.5, groundY, 0, -160, 140, ACCENT);
    }
    if (introT * IN.fps >= introCount) endIntro();
  }

  function drawIntro() {
    if (!ok(introSheet)) return;
    const b = introBox();
    drawIntroFrame(introFrame(), Math.round(b.x), Math.round(b.y), b.w, b.h);
  }

  // transition façon motion design : flash, onde de choc, traînée, traits de vitesse
  let speedLines = [];
  function drawTransition() {
    if (transT < 0) return;
    const p = clamp(transT / IN.transMs, 0, 1), e = 1 - p;
    const b = introBox(), cx = CFG.playerX + 54, cy = groundY - CFG.playerH * 0.45;
    if (!speedLines.length) {
      speedLines = Array.from({ length: 9 }, () => ({ y: cy + rand(-70, 60), len: rand(60, 200), x: rand(0, LW) }));
    }
    // flash blanc très bref
    ctx.fillStyle = `rgba(255,255,255,${0.45 * e * e * e})`;
    ctx.fillRect(0, 0, LW, LH);
    // la dernière image de l'intro s'efface en laissant une traînée vers l'arrière
    if (ok(introSheet) && p < 0.5) {
      for (let k = 3; k >= 0; k--) {
        ctx.globalAlpha = (1 - p * 2) * (k ? 0.25 : 1);
        drawIntroFrame(introCount - 1, Math.round(b.x - k * 56 * p), Math.round(b.y), b.w, b.h);
      }
      ctx.globalAlpha = 1;
    }
    // onde de choc
    ctx.strokeStyle = `rgba(255,255,255,${e})`;
    ctx.lineWidth = Math.max(1, 10 * e);
    ctx.beginPath();
    ctx.arc(cx, cy, 14 + 170 * (1 - e * e), 0, Math.PI * 2);
    ctx.stroke();
    // traits de vitesse qui filent vers la gauche
    ctx.fillStyle = `rgba(255,255,255,${0.8 * e})`;
    for (const l of speedLines) {
      const x = ((l.x - p * LW * 1.5) % LW + LW) % LW;
      ctx.fillRect(x, l.y, l.len * e, 3);
    }
  }

  /* =========================================================
     ÉCRAN TITRE (rétro arcade)
     ========================================================= */
  function drawTitle() {
    ctx.fillStyle = 'rgba(34, 12, 14, 0.55)';
    ctx.fillRect(0, 0, LW, LH);
    // lignes de balayage façon écran cathodique
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < LH; y += 4) ctx.fillRect(0, y, LW, 2);
    // double cadre d'arcade
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, LW - 28, LH - 28);
    ctx.strokeStyle = PINK;
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, LW - 48, LH - 48);

    const hy = (n) => n * u * hud;
    ctx.textAlign = 'center';
    ctx.fillStyle = ACCENT;
    ctx.font = font(22);
    ctx.fillText(`HI-SCORE  ${yrs(best)}`, LW / 2, hy(64));

    // titre : lettres qui ondulent, avec deux ombres décalées (rose puis brun)
    const text = 'WHERE AM I ?';
    ctx.font = font(92);
    let x = LW / 2 - ctx.measureText(text).width / 2;
    const ty = LH * 0.42, o = hy(4);
    ctx.textAlign = 'left';
    [...text].forEach((ch, i) => {
      const y = ty + Math.sin(clock * 3 + i * 0.55) * hy(6);
      ctx.fillStyle = '#2e110b'; ctx.fillText(ch, x + o * 2, y + o * 2);
      ctx.fillStyle = PINK;      ctx.fillText(ch, x + o, y + o);
      ctx.fillStyle = '#ffffff'; ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width;
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = ACCENT;
    ctx.font = font(26);
    ctx.fillText('- ARCADE -', LW / 2, ty + hy(52));

    if (!ok(introSheet)) {
      ctx.fillStyle = '#ffffff';
      ctx.font = font(26);
      ctx.fillText('LOADING' + '.'.repeat(1 + Math.floor(clock * 3) % 3), LW / 2, LH * 0.7);
    } else if (Math.floor(clock * 2) % 2 === 0) { // clignote
      ctx.fillStyle = '#ffffff';
      ctx.font = font(32);
      ctx.fillText(coarse ? 'TAP TO START' : 'PRESS SPACE TO START', LW / 2, LH * 0.7);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = font(16);
    ctx.fillText('(C) 2026 ALEXIS MOUSSARD   -   1 PLAYER', LW / 2, LH - hy(44));
    ctx.textAlign = 'left';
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
    const dying = state === 'dying';
    if (!dying && state !== 'running') return;

    let dieP = 0, k = 1; // k = facteur de ralenti de la gravité
    if (dying) {
      // tout ralentit (ease-out) jusqu'à l'arrêt ; en l'air, il finit quand même de retomber
      dieT += dt;
      const p = dieP = clamp(dieT * 1000 / CFG.die.ms, 0, 1);
      if (p >= 1 && onGround) return finishDeath();
      k = onGround ? (1 - p) * (1 - p) : Math.max((1 - p) * (1 - p), 0.3);
      speed = dieSpeed * k;
    } else {
      elapsed += dt;
      speed = Math.min(CFG.maxSpeed, CFG.startSpeed + elapsed * CFG.accel);
    }
    const ratio = speed / CFG.startSpeed;

    if (!dying) years += CFG.yearsPerSec * Math.pow(ratio, CFG.yearsExp) * dt;
    groundScroll += speed * dt;

    updateFigures(dt);
    wallX -= speed * dt;
    phase = (phase + CFG.cycleHzStart * Math.pow(ratio, CFG.cycleExp) * dt) % 1;
    if (dying && onGround) { // la foulée se pose doucement sur la pose droite
      const target = (CFG.die.straightFrame + 0.5) / curSet().count;
      let d = target - phase;
      d -= Math.round(d);
      phase = ((phase + d * (1 - Math.exp(-dt * 8 * dieP))) % 1 + 1) % 1;
    }

    vy += CFG.gravity * dt * k;
    lift -= vy * dt * k;
    if (lift <= 0) {
      lift = 0;
      vy = 0;
      onGround = true;
    }

    const last = obstacles[obstacles.length - 1];
    if (!dying && (!last || LW - (last.x + last.w) >= nextGap)) spawn();

    const pw = spriteW();
    const hbW = pw * CFG.hitbox.w;
    const px = CFG.playerX + (pw - hbW) / 2;

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      const m = o.m != null ? o.m : 5; // tolérance : la collision est un peu plus petite que le dessin
      if (px < o.x + o.w - m && px + hbW > o.x + m && lift < o.h - m && !dying) gameOver();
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
    if (state === 'title' || state === 'intro') idx = 0;
    else if (state === 'over') idx = Math.min(s.count - 1, CFG.die.straightFrame);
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
    drawWall();
    if (dark > 0.01) { // nuit : le décor s'assombrit à partir de x2
      ctx.fillStyle = rgb(D.bg, dark * 0.7);
      ctx.fillRect(0, 0, LW, LH);
    }

    obstacles.forEach(drawObstacle);
    if (state === 'intro') drawIntro();
    else if (state !== 'title') {
      // pendant la transition, la marche apparaît avec un petit squash & stretch
      const p = transT >= 0 ? clamp(transT / IN.transMs, 0, 1) : 1;
      if (p < 1) {
        const sy = 1 + 0.18 * Math.sin(p * Math.PI) * (1 - p), feet = groundY + CFG.footOffset;
        ctx.save();
        ctx.globalAlpha = clamp(p * 2.5, 0, 1);
        ctx.translate(CFG.playerX + 54, feet);
        ctx.scale(1 / sy, sy);
        ctx.translate(-(CFG.playerX + 54), -feet);
        drawPlayer();
        ctx.restore();
      } else drawPlayer();
    }
    drawParts();
    drawTransition();

    if (state === 'title') return drawTitle();
    if (state === 'intro') {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = font(18);
      ctx.fillText(coarse ? 'TAP TO SKIP' : 'SPACE TO SKIP', LW - 24 * u, LH - 24 * u);
      ctx.textAlign = 'left';
      return;
    }

    // HUD (gros, lisible sur le décor)
    const pad = 24 * u;
    const hy = (n) => n * u * hud;
    // textes en blanc, avec une ombre légère pour rester lisibles sur le ciel
    ctx.shadowColor = 'rgba(40, 14, 8, 0.35)';
    ctx.shadowBlur = 8 * u;
    ctx.textAlign = 'right';
    ctx.fillStyle = rgb(col.fg);
    ctx.font = font(50);
    ctx.fillText(yrs(Math.floor(years)), LW - pad, hy(60));
    ctx.fillStyle = rgb(col.fg, 0.85);
    ctx.font = font(24);
    ctx.fillText(`BEST ${yrs(best)}`, LW - pad, hy(98));
    ctx.textAlign = 'left';
    ctx.fillStyle = rgb(col.fg);
    ctx.font = font(34);
    ctx.fillText(`SPEED x${(speed / CFG.startSpeed).toFixed(1)}`, pad, hy(60));

    if (state === 'over') {
      const a = clamp((performance.now() - overAt) / 700, 0, 1); // apparition en douceur
      ctx.textAlign = 'center';
      ctx.shadowBlur = 0;
      ctx.fillStyle = rgb(D.bg, 0.3 * a);
      ctx.fillRect(0, 0, LW, LH);
      ctx.shadowBlur = 8 * u;
      ctx.globalAlpha = a;
      ctx.fillStyle = rgb(col.fg, 0.85);
      let ty = LH * 0.3;
      ctx.font = font(30);
      ctx.fillText('PÉRIODE DE PLÉNITUDE', LW / 2, ty);
      ty += hy(62);
      ctx.fillStyle = rgb(col.fg);
      ctx.font = font(64);
      ctx.fillText(ans(finalScore).toUpperCase(), LW / 2, ty);
      if (finalScore >= CFG.unlock.years) {
        ty += hy(46);
        ctx.fillStyle = ACCENT;
        ctx.font = font(24);
        ctx.fillText(`EXPÉRIENCE ACQUISE — CODE : ${CFG.unlock.code}`, LW / 2, ty);
      }
      ctx.fillStyle = rgb(col.fg, 0.9);
      ctx.font = font(24);
      ctx.fillText(coarse ? "TOUCHE L'ÉCRAN POUR REJOUER" : 'ESPACE OU CLIC POUR REJOUER', LW / 2, LH - hy(36));
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
  }

  /* =========================================================
     BOUCLE (temps réel : même vitesse à 60 ou 144 Hz)
     ========================================================= */
  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    clock += dt;
    if (state === 'intro') updateIntro(dt);
    if (transT >= 0 && (transT += dt * 1000) > IN.transMs) transT = -1;
    updateParts(dt);
    update(dt);
    updateTheme(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});  