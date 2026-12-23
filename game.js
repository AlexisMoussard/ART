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
    maxSpeed: 3000,      // vitesse max
    accel: 8,            // px/s gagnés chaque seconde de jeu
    earlyBoost: { secs: 8, accel: 15 },   // au début, ça accélère plus vite pendant `secs` secondes
    noRock: { start: 5, afterQuestion: 1.5 }, // secondes sans nouvelle pierre : au départ, et après chaque réponse
    playerX: 90,
    playerH: 110,        // hauteur dessinée du perso
    footOffset: 6,       // marge transparente sous les pieds dans le sprite
    hitbox: { w: 0.3, h: 0.8 },
    pixelArt: true,      // true = rendu net sans lissage
    jumpFrame: 13,       // image figée pendant le saut (par rapport au 1er set)
    groundRatio: 0.74,   // sol de secours si l'image du sol ne charge pas
    groundSink: 10,      // le perso est légèrement enfoncé dans le sol (px)
    groundTopFallback: 0.88, // si le bord du sol n'est pas détecté : part de la hauteur de 12_Sol où il commence
    // Rochers flottants : apparaissent après `from` secondes de jeu, `chance` = part des obstacles.
    // height = hauteur du dessous du rocher au-dessus du sol (le perso fait ~88 px : on passe dessous en courant)
    air: { from: 12, chance: 0.28, height: 108 },
    obstaclePx: 6,      // taille d'un "pixel" des pierres-obstacles (plus grand = plus gros)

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

    // ===== THÈMES (décors du PSD SPRITES_JEU_PLENITUDE) =====
    // at = seconde de jeu où le thème arrive (la partie dure ~175 s jusqu'à 2500 ans), fondu de themeFade secondes.
    // layers absent = les calques ci-dessus (BASE). rocks = nombre de rock_N.png dans le dossier, air.png = pic en l'air.
    // rockSize : taille des rochers (1 = échelle du décor). Pour tester un thème : game.html?theme=sun
    themeFade: 2.5,
    rockSize: 0.8,
    rockSink: 6,         // les rochers s'enfoncent un peu dans le sol, comme le perso
    rockMargin: 6,       // tolérance de collision des rochers
    darkVeil: false,     // true = remet le voile sombre à partir de x2 (désactivé : les thèmes font l'ambiance)
    themes: [
      { id: 'base',    at: 0,   rockFolder: 'images/game/base/', rocks: 7 },
      { id: 'clair',   at: 25, hud: 'dark',  folder: 'images/game/clair/',   rocks: 7, layers: 'std' },
      { id: 'sun',     at: 50,  folder: 'images/game/sun/',     rocks: 7, layers: 'std' },
      { id: 'lost',    at: 75, hud: 'dark',  folder: 'images/game/lost/',    rocks: 7, layers: 'std' },
      { id: 'the_end', at: 100, hud: 'dark', folder: 'images/game/the_end/', rocks: 7, layers: [
        { file: 'bg.png', speed: 0.02 }, { file: 'sol.png', speed: 1 }
      ] },
      { id: 'inverse', at: 125, folder: 'images/game/inverse/', rocks: 7, layers: 'std' },
      // l'espace : les étoiles en parallaxe, de la plus lointaine (lente) à la plus proche
      { id: 'espace',  at: 150, folder: 'images/game/espace/',  rocks: 4, rockSize: 0.5, layers: [
        { file: 'fond.png', speed: 0 },
        { file: 'etoiles_1.png', speed: 0.01 },
        { file: 'etoiles_2.png', speed: 0.025 },
        { file: 'etoiles_3.png', speed: 0.05 },
        { file: 'etoiles_4.png', speed: 0.08 },
        { file: 'etoiles_5.png', speed: 0.12 },
        { file: 'cochon.png', speed: 0.04, egg: true },   // easter egg : n'est dessiné que si le tirage « pork » est gagné
        { file: 'sol.png', speed: 1 }
      ] },
      // dernier thème : tout noir (environ les 300 derniers ans, de ~2200 à 2500). at = secondes de jeu (≈ 166 s pour 2200 ans)
      { id: 'noir',    at: 166, folder: 'images/game/espace/', rockFolder: 'images/game/espace/', rocks: 4, rockSize: 0.5, layers: [
        { solid: '#000' }
      ] }
    ],
    themeStd: [
      { file: 'bg.png', speed: 0.02 }, { file: '5.png', speed: 0.1 }, { file: '8.png', speed: 0.22 },
      { file: '11.png', speed: 0.4 }, { file: '12_sol.png', speed: 1 }
    ],

    // Les bonhommes pixel art de la course, tirés au hasard selon crowdPlan (plus bas).
    // h = hauteur dessinée de l'image entière (s = 1), foot = où sont les pieds dans l'image (0 = haut, 1 = bas),
    // Images fixes : file. Animations : folder + prefix + numéro (start, count) à fps images/seconde.
    figureFolder: 'images/',
    figureDepth: 40,     // profondeur max dans la bande du sol (jamais plus haut que le sol)
    // Look de la foule : même taille que nous, teintée orange/brun pour se fondre au décor (shade = force de la teinte, tint = couleur RGB).
    // playerFade : les bonhommes qui passent derrière notre perso s'effacent pour ne pas le masquer.
    crowdLook: { shade: 0.4, tint: '190,105,70', alpha: 0.9, playerFade: 0.6 },
    // Les bonhommes sont immobiles au sol (ils défilent avec le décor), sauf les coureurs.
    // h = hauteur dessinée (sinon figureH).
    figures: [
      { id: 'YAY',       file: 'YAY.png',       foot: 0.91 },
      { id: 'GOOO',      file: 'GOOO.png',      foot: 0.93 },
      { id: 'DEPRESSED', file: 'DEPRESSED.png', foot: 0.95 },
      { id: 'SLEEP',     file: 'SLEEP.png',     foot: 0.96 },
      { id: 'JOY',  folder: 'JOY_SEQU/',     prefix: 'SPIN.png', start: 160, count: 37, fps: 24, foot: 0.93 },
      { id: 'SPIN', folder: 'SPIN_SEQU/',    prefix: 'SPIN.png', start: 159, count: 20, fps: 24, foot: 0.93 },
      { id: 'REST', folder: 'Restful_sequ/', prefix: 'rest',     start: 120, count: 39, fps: 24, foot: 0.74 },
      // le perso allongé au sol : image fixe tirée de l'animation d'évasion
      { id: 'ESC',  folder: 'EXCAPE/',       prefix: 'ESC',      start: 140, count: 1,  fps: 1,  foot: 0.53 }
    ],

    // ===== MANETTE DE LA FOULE : densité et types de bonhommes selon l'avancement (secondes de jeu) =====
    // gap     : distance de sol (px) entre deux apparitions [min, max] → PLUS GRAND = MOINS DE MONDE
    // runners : part de coureurs (0 = personne ne court)
    // w       : poids de tirage de chaque type (0 ou absent = n'apparaît pas à ce moment)
    // Entre deux étapes tout est interpolé en douceur ; après la dernière étape, on garde ses valeurs.
    // (le jeu accélère jusqu'à x5 en ~150 s, donc à la fin l'écran est presque vide)
    // Pour tester vite : game.html?density=2 (2× plus de monde) ou ?density=0.5 (2× moins)
    crowdDensity: 1 / 3,   // 3× moins de monde (multiplie les écarts de crowdPlan)
    crowdPlan: [
      // début : très peu de monde, que des joyeux (ceux qui sautent)
      { t: 0,   gap: [700, 1100],  runners: 0.5, w: { YAY: 1, GOOO: 1, JOY: 2, SPIN: 0.1 } },
      { t: 15,  gap: [380, 700],   runners: 1, w: { YAY: 1, GOOO: 1, JOY: 1, SPIN: 1, DEPRESSED: 0.2, ESC: 0.15 } },
      // les premiers tristes arrivent : déprimés, évadés couchés au sol
      { t: 35,  gap: [300, 560],   runners: 0., w: { YAY: 0.73, GOOO: 0.8, JOY: 0.6, SPIN: 0.9, REST: 0.4, DEPRESSED: 0.6, SLEEP: 0.2, ESC: 0.6 } },
      // milieu : un peu de tout, avec les SPIN et les REST
      { t: 60,  gap: [300, 600],   runners: 0.1, w: { YAY: 0.4, GOOO: 0.5, JOY: 0.4, SPIN: 1.2, REST: 1.2, DEPRESSED: 0.8, SLEEP: 0.5, ESC: 0.8 } },
      // fin : de plus en plus rare, que des tristes et des couchés
      { t: 90,  gap: [700, 1300],  runners: 0.05, w: { YAY: 0.01, GOOO: 0.2, SPIN: 0.1, REST: 0.6, DEPRESSED: 1, SLEEP: 0.8, ESC: 1.2 } },
      { t: 130, gap: [2500, 4000], runners: 0.001, w: { REST: 0.3, DEPRESSED: 1, SLEEP: 1, ESC: 1.5 } }
    ],
    // Tous les bonhommes (500 px de canvas) ont la même échelle : un perso debout mesure ~96 px, comme le nôtre (playerH 110 sur 200 px de canvas).
    figureH: 105,

    // Intro : le perso sort du mur. Les images ESC0050 → ESC0240 de images/EXCAPE/ (avant 50 c'est vide,
    // après 240 il ne bouge plus) sont regroupées dans une seule planche intro_sheet.png, réduites à 200 px :
    // 2 Mo au lieu de 17 Mo. h / cx / foot calent la dernière image exactement sur la 1re image de la marche :
    // même taille, même centre, mêmes pieds.
    intro: {
      sheet: 'images/game/intro_sheet.png', cols: 16, size: 200,
      from: 50, to: 240, fps: 30,
      h: 132, cx: 0.518, foot: 0.94,
      wallW: 76,         // largeur de la face du mur dessinée en détail : le perso sort de sa face droite
      wallRight: 0.47,   // la face du mur est à cette fraction de la largeur de l'écran (le mur occupe tout ce qui est à gauche)
      panMs: 2500,       // travelling d'ouverture : on ne voit que le mur, la caméra glisse vers la droite jusqu'au début de la route
      holdMs: 750,      // pause une fois la route en vue, avant que le perso commence à sortir
      camMs: 1500,       // durée du recentrage de la caméra après l'intro
      transMs: 450       // durée de la transition intro → marche
    },

    // Triangle glitch : 0,1 % de chance par partie d'apparaître, à un score (years) tiré au hasard.
    // Pour le tester : ouvre game.html?glitch
    glitch: { file: 'GLITCH_TRIANGLE_0.0001prct.png', chance: 0.001, years: [10, 300], h: 101, foot: 0.99 },

    // Écran titre : le tableau (Plénitude) pixelisé. crop = zone du tableau dans la photo, pixels = largeur de la grille de pixels.
    // Au départ : le titre s'efface (fade out) en zoomant légèrement sur le jeu qui apparaît dessous.
    titleImg: { file: 'images/tiles/deter2.jpg', crop: { x: 205, y: 338, w: 990, h: 724 }, pixels: 110, fadeMs: 750, zoom: 0.16 },

    logicalW: { desktop: 1000, phone: 720 }, // largeur "monde" : plus petit = tout paraît plus gros
    font: '"CutePixel", sans-serif',

    // Animation : 1 cycle complet par seconde au départ, de plus en plus vite avec la vitesse
    cycleHzStart: 1,
    cycleExp: 0.8,       // 1 = proportionnel à la vitesse, < 1 = plus doux

    // Score "years" : monte de plus en plus vite avec la vitesse (quasi exponentiel)
    yearsPerSec: 1,
    yearsExp: 2,

    // Fin du jeu : à ce score le voyage s'arrête
    endYears: 2500,

    // MISE EN SOMMEIL des questions (et de l'easter egg John Pork, qui en est une) : true = elles reviennent, tout le code est conservé.
    questionsEnabled: false,

    // Les questions intérieures. delay = secondes de jeu écoulées depuis la réponse précédente (la 1re : depuis le départ),
    // time = secondes pour répondre. Pendant la question le perso court et saute tout seul, l'écran se pixelise et s'assombrit.
    // Ne pas répondre à temps = abandon (sauf à la question « pause » : pas de pause).
    questions: [
      { kind: 'continue', delay: 25, time: 6, text: 'EST-CE QUE JE CONTINUE ?' },
      { kind: 'pause',    delay: 15, time: 4, text: 'EST-CE QUE JE PRENDS UNE PAUSE ?' },
      { kind: 'maybe',    delay: 30, time: 2, text: 'EST-CE QUE JE CONTINUE ?' }
    ],
    // Effet de la pause : slow = vitesse du monde (0.7 = 70 %), le compteur d'années, lui, ne ralentit pas.
    // failChance : chance que la pause rate (il repart, court failRunMs puis s'arrête pour de bon)
    pause: { slow: 0.7, inMs: 500, holdMs: 6000, failHoldMs: 1500, outMs: 800, failRunMs: 1200, failChance: 1 / 3 },
    // Écran « questionnement » : taille du pixel (max), flou (px), assombrissement (0-1)
    questionFx: { pixel: 10, blur: 3, dim: 0.55 },
    firstFigDist: 500,   // distance de course avant l'apparition du 1er bonhomme

    // Foule après le 1er décor : plus de tirage au hasard par distance, on tire à l'avance combien de bonhommes
    // (entre min et max) on croisera dans chaque tranche [from, to[ (secondes de jeu), à des moments au hasard.
    // 25 = 2e décor (clair), 50 = 3e décor (sun : 5 max), 75 et après = 1 à 3 pour tout le reste de la partie.
    crowdSchedule: [
      { from: 25, to: 50,  min: 2, max: 3 },
      { from: 50, to: 75,  min: 1, max: 2 },
      { from: 75, to: 400, min: 0, max: 1 }
    ],

    // EASTER EGG John Pork : le cochon du dernier décor (espace). chance = probabilité par partie (1/100).
    // Il glisse lentement (speed = vitesse de parallaxe) ; quand sa tête passe à askAt (part de la largeur), la question tombe.
    // Répondre NON : toutes les textures deviennent John Pork + message rouge. Pour y aller direct : mode dev (F2) puis touche J.
    pork: {
      chance: 0.01, speed: 0.04, askAt: 0.75, headFrac: 0.13,
      question: { kind: 'pork', time: 8, text: 'JOHN PORK EST MORT ?' },
      message: "JOHN PORK ME REND HEUREUX, C'EST LA RÉPONSE",
      tile: 24                          // taille (px de l'image 398×100) des têtes qui remplacent les décors
    },

    // Mort : au choc le monde ralentit jusqu'à l'arrêt, le perso termine sur la pose droite (image `straightFrame` de la marche)
    die: { ms: 1600, straightFrame: 6 },

    // Code de l'« Expérience acquise » : révélé à l'écran de fin à partir de `years`
    unlock: { years: 1000, code: 'INFINI' },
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

  /* ---------- thèmes : décors + rochers de chaque ambiance ---------- */
  const imgAt = (path) => {
    const img = new Image();
    img.onerror = () => console.warn(`Thème : image introuvable ${img.src}`);
    img.src = path;
    return img;
  };
  const themes = CFG.themes.map((t, i) => {
    const rf = t.rockFolder || t.folder;
    return {
      ...t,
      layers: i === 0 && !t.layers ? layers
        : (t.layers === 'std' ? CFG.themeStd : t.layers).map((l) => (l.solid ? { ...l } : { ...l, img: imgAt(t.folder + l.file) })),
      rockImgs: Array.from({ length: t.rocks }, (_, k) => imgAt(rf + 'rock_' + (k + 1) + '.png')),
      airImg: imgAt(rf + 'air.png')
    };
  });
  const forcedTheme = Math.max(0, themes.findIndex((t) => t.id === (/[?&]theme=([\w]+)/.exec(location.search) || [])[1]));
  let themeIdx = forcedTheme, prevTheme = -1, themeFadeT = 1;
  const themeFor = (t) => {
    let i = 0;
    themes.forEach((th, k) => { if (t >= th.at) i = k; });
    return Math.max(i, forcedTheme);
  };
  function setTheme(i, instant) {
    if (i === themeIdx) return;
    prevTheme = instant ? -1 : themeIdx;
    themeIdx = i;
    themeFadeT = instant ? 1 : 0;
  }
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
  let titleOutT = -1;   // transition titre → jeu (ms), -1 = pas en cours
  let preT = 0, introT = 0, transT = -1, wallX = -9999; // pas de mur sur l'écran titre
  // caméra : pendant l'intro le perso est décalé vers la droite de camX, puis la caméra le ramène à sa place
  let camX = 0, camS = 0, camT = -1;
  const introFar = () => LW + 60 - WALL_X;   // caméra de départ : la face du mur est juste hors écran
  const introShift = () => Math.max(0, LW * CFG.intro.wallRight - WALL_X);
  let elapsed = 0, years = 0, speed = CFG.startSpeed;
  let lift = 0, vy = 0, onGround = true;   // lift = hauteur au-dessus du sol
  let obstacles = [], nextGap = 0;
  let baseSpeed = CFG.startSpeed;                  // vitesse « normale » (sans ralenti)
  let won = false, winSent = false;                // victoire (2500 ans) déjà annoncée / score déjà envoyé
  let rockFrom = 0;                                // pas de nouvelle pierre avant ce moment (secondes de jeu)
  let q = null, qIdx = 0, qAt = 0, qFx = 0;        // question en cours, index, moment de la prochaine, intensité de l'effet
  let pz = null, ts = 1;                           // pause en cours, facteur de temps du monde (1 = normal)
  let phase = 0, groundScroll = 0, dark = 0, overAt = 0, best = 0, dieT = 0, dieSpeed = 0, finalScore = 0, history = [];
  try { best = parseInt(localStorage.getItem('dinoBestYears'), 10) || 0; } catch (e) {}
  try { history = JSON.parse(localStorage.getItem('dinoHistory')) || []; } catch (e) {}
  if (!Array.isArray(history)) history = [];

  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const hint = coarse ? 'TAP THE SCREEN' : 'PRESS SPACE OR CLICK';
  const yrs = (n) => `${n} ${n === 1 ? 'YEAR' : 'YEARS'}`;

  // fromIntro : on garde la foule de l'intro (pas de saut d'image au moment de la transition)
  function start(fromIntro) {
    beginRun();
    state = 'running';
    elapsed = 0; years = 0; phase = 0;
    speed = CFG.startSpeed;
    lift = 0; vy = 0; onGround = true;
    obstacles = [];
    nextGap = 400;
    rockFrom = CFG.noRock.start;
    baseSpeed = CFG.startSpeed; q = null; pz = null; ts = 1; qFx = 0; won = false; winSent = false;
    qIdx = 0; qAt = CFG.questionsEnabled ? CFG.questions[0].delay : Infinity;
    setTheme(themeFor(0), true);
    nextFig = CFG.firstFigDist;
    rollFigTimes(); rollPork();
    if (fromIntro) { rollGlitch(); camS = camX; camT = 0; }
    else { resetFigures(); wallX = -9999; camX = 0; camT = -1; }
  }

  function startIntro() {
    state = 'intro';
    introT = 0; preT = 0; landed = false;
    camS = introShift(); camT = -1;
    const far = introFar();
    crowd.forEach((o) => { o.x += far - camS; });  // la foule arrive dans le champ avec le travelling
    camX = far;
    wallX = WALL_X + camX;
  }

  // fin de l'intro : la course démarre et la transition se joue par-dessus
  function endIntro() {
    transT = 0;
    start(true);
  }

  // le choc : la partie ne s'arrête pas net, update() ralentit tout jusqu'à l'arrêt puis appelle finishDeath()
  function gameOver() {
    state = 'dying';
    q = null; pz = null; ts = 1;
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
    submitRun();
  }

  /* =========================================================
     QUESTIONS INTÉRIEURES + PAUSE
     ========================================================= */
  const autopilot = () => !!q || !!(pz && pz.fail);

  function openQuestion() {
    const def = CFG.questions[qIdx];
    let buttons;
    if (def.kind === 'maybe') {
      // 1 OUI noyé parmi 5 JE SAIS PAS, positions tirées au hasard à chaque question
      const narrow = hud < 1;
      const cols = narrow ? [0.27, 0.73] : [0.2, 0.5, 0.8], rows = narrow ? [0.46, 0.62, 0.78] : [0.54, 0.78];
      const slots = [];
      rows.forEach((fy) => cols.forEach((fx) => slots.push({ fx, fy })));
      for (let i = slots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [slots[i], slots[j]] = [slots[j], slots[i]];
      }
      buttons = slots.map((s, i) => ({
        fx: s.fx + rand(-0.025, 0.025), fy: s.fy + rand(-0.02, 0.02), w: 170, h: 48,
        label: i === 0 ? 'OUI' : 'JE SAIS PAS', yes: i === 0
      }));
    } else {
      buttons = [
        { fx: 0.3, fy: 0.62, w: 230, h: 70, label: 'OUI', yes: true,
          sub: def.kind === 'pause' ? `RALENTI ${Math.round(CFG.pause.slow * 100)} %` : null },
        { fx: 0.7, fy: 0.62, w: 230, h: 70, label: 'NON', yes: false }
      ];
    }
    q = { def, left: def.time, buttons };
  }

  function btnRect(b) {
    const w = b.w * u * hud, h = b.h * u * hud;
    return { x: b.fx * LW - w / 2, y: b.fy * LH - h / 2, w, h };
  }

  // easter egg : la question de John Pork (ne touche pas à la suite des questions normales)
  function openPork() {
    porkPending = false;
    const def = CFG.pork.question;
    q = { def, left: def.time, buttons: [
      { fx: 0.3, fy: 0.62, w: 230, h: 70, label: 'OUI', yes: true },
      { fx: 0.7, fy: 0.62, w: 230, h: 70, label: 'NON', yes: false }
    ] };
  }

  // 2500 ans : le jeu s'arrête, le score part au serveur (code du tirage), puis « Continuer ? »
  function openWin() {
    won = true;
    pz = null;
    rockFrom = Infinity;
    q = { def: { kind: 'win', time: Infinity, text: 'VOUS AVEZ GAGNÉ' }, left: Infinity, buttons: [
      { fx: 0.3, fy: 0.72, w: 230, h: 70, label: 'CONTINUER', yes: true },
      { fx: 0.7, fy: 0.72, w: 230, h: 70, label: 'TERMINER', yes: false }
    ] };
    finalScore = CFG.endYears;
    submitRun(CFG.endYears);
    winSent = true;
  }

  function closeQuestion() {
    const def = q.def;
    q = null;
    rockFrom = elapsed + CFG.noRock.afterQuestion;
    if (def.kind === 'pork' || def.kind === 'win') return def;
    qIdx++;
    qAt = CFG.questions[qIdx] ? elapsed + CFG.questions[qIdx].delay : Infinity;
    return def;
  }

  function answerQuestion(yes) {
    const kind = closeQuestion().kind;
    if (kind === 'win') { if (!yes) gameOver(); }   // CONTINUER : la partie reprend, les années repartent
    else if (kind === 'pork') { if (!yes) porkMode = true; }   // OUI : la partie continue ; NON : tout devient John Pork
    else if (kind === 'pause') { if (yes) pz = { t: 0, fail: Math.random() < CFG.pause.failChance }; }
    else if (!yes) gameOver();
  }

  function timeoutQuestion() {
    const kind = closeQuestion().kind;
    if (kind !== 'pause' && kind !== 'pork' && !dev.god) gameOver();   // pas de réponse = il abandonne ; à la question « pause » : pas de pause
  }

  // ralenti du monde : entrée, maintien, retour à la normale (puis, si la pause rate, il court encore un peu et s'arrête)
  function updatePause(dt) {
    if (!pz) { ts = 1; return; }
    const P = CFG.pause, hold = pz.fail ? P.failHoldMs : P.holdMs;
    const ease = (p) => p * p * (3 - 2 * p);
    const t = (pz.t += dt * 1000);
    if (t < P.inMs) ts = 1 + (P.slow - 1) * ease(t / P.inMs);
    else if (t < P.inMs + hold) ts = P.slow;
    else if (t < P.inMs + hold + P.outMs) ts = P.slow + (1 - P.slow) * ease((t - P.inMs - hold) / P.outMs);
    else {
      ts = 1;
      if (!pz.fail) pz = null;
      else if (t > P.inMs + hold + P.outMs + P.failRunMs) gameOver();
    }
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
      if (input.value.trim().toUpperCase() === CFG.unlock.code || input.value.trim().toUpperCase() === 'GOD') {
        try { localStorage.setItem('dinoCodeOk', '1'); } catch (err) {}
        show();
      } else {
        msg.textContent = 'Code inconnu';
      }
    });
  }

  /* =========================================================
     CONCOURS : partie enregistrée par le serveur, classement, code du tirage
     (concours.js + concours-config.js ; sans connexion le jeu fonctionne comme avant)
     ========================================================= */
  const CC = window.Concours || null;
  const winPhrase = () => (CC && CC.cfg.endPhrase) || "La plénitude s'efface, la réflexion reste";
  let runP = null, runSeq = 0;
  let winCode = null;   // null = pas de code · '…' = en attente du serveur · '!' = échec · sinon : le code à afficher
  const winRowEl = document.getElementById('win-row'), winCodeEl = document.getElementById('win-code');
  const pseudoEl = document.getElementById('pseudo-input'), pseudoForm = document.getElementById('pseudo-form');
  const boardEl = document.getElementById('lb-list');

  // le dernier code gagné reste affiché sous le jeu, même si le joueur relance une partie
  function showSavedCode() {
    let c = null;
    try { c = localStorage.getItem('plenitudeCode'); } catch (e) {}
    if (winRowEl && winCodeEl && c) { winCodeEl.textContent = c; winRowEl.hidden = false; }
  }
  showSavedCode();

  if (pseudoEl) {
    try { pseudoEl.value = localStorage.getItem('dinoPseudo') || ''; } catch (e) {}
    pseudoEl.addEventListener('input', () => { try { localStorage.setItem('dinoPseudo', pseudoEl.value.trim()); } catch (e) {} });
  }
  if (pseudoForm) pseudoForm.addEventListener('submit', (e) => { e.preventDefault(); pseudoEl.blur(); });

  function renderBoard() {
    if (!CC || !boardEl) return;
    CC.topScores().then((rows) => {
      if (!Array.isArray(rows)) return;
      boardEl.textContent = '';
      rows.forEach((r, i) => {
        const li = document.createElement('li');
        li.textContent = `${i + 1}. ${r.pseudo} — ${r.score}`;   // textContent : un pseudo ne peut pas injecter de HTML
        boardEl.appendChild(li);
      });
      if (!rows.length) { const li = document.createElement('li'); li.textContent = '—'; boardEl.appendChild(li); }
    });
  }
  renderBoard();

  // début de partie : le serveur note l'heure (pas de partie enregistrée en mode développeur)
  function beginRun() {
    runSeq++;
    runP = null;
    winCode = null;
    if (CC && !dev.on) runP = CC.startRun();
  }

  // fin de partie : score envoyé ; à 2500 ans le serveur renvoie le code
  function submitRun(score) {
    if (winSent && score === undefined) { renderBoard(); return; }   // le score gagnant est déjà parti à la victoire
    score = score === undefined ? finalScore : score;
    if (!CC || !runP || dev.on) return;
    const win = score >= CFG.endYears;
    const seq = runSeq;
    if (win) winCode = '…';
    CC.finishRun(runP, score, pseudoEl ? pseudoEl.value.trim() : '').then((res) => {
      if (res && res.code) {
        try { localStorage.setItem('plenitudeCode', res.code); } catch (e) {}
        showSavedCode();
        if (seq === runSeq) winCode = res.code;
      } else if (win && seq === runSeq) {
        winCode = '!';
      }
      renderBoard();
    });
  }

  /* =========================================================
     CONTRÔLES (espace, flèche haut, clic, tactile n'importe où)
     ========================================================= */
  function press() {
    if (state === 'title') { titleOutT = 0; return startIntro(); }
    if (state === 'intro') return endIntro(); // appuyer pendant l'intro la passe
    if (state === 'dying') return;
    if (state === 'over') {
      // après une victoire on laisse 2,5 s pour lire le code avant de pouvoir rejouer
      if (performance.now() - overAt > (finalScore >= CFG.endYears ? 2500 : 400)) start();
      return;
    }
    if (autopilot()) return;
    if (onGround) {
      vy = -CFG.jumpPower;
      onGround = false;
    }
  }

  function release() {
    if (state === 'running' && !autopilot() && vy < -CFG.jumpCut) vy = -CFG.jumpCut;
  }

  window.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, button')) return; // on tape le code, pas de saut
    if (q && q.buttons.length === 2 && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
      e.preventDefault();
      return answerQuestion(e.code === 'ArrowLeft');
    }
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (!e.repeat) press();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') release();
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, .ages, input, button, label')) return; // lien retour, panneau, formulaires restent cliquables
    if (document.activeElement && document.activeElement.blur && document.activeElement.matches('input, textarea')) document.activeElement.blur();   // le champ pseudo ne garde plus le focus (sinon les touches du jeu / dev sont ignorées)
    e.preventDefault();
    if (q) {   // une question est posée : le clic ne sert qu'à répondre
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * LW, y = (e.clientY - r.top) / r.height * LH;
      const hit = q.buttons.find((b) => {
        const R = btnRect(b), m = 8 * u;
        return x >= R.x - m && x <= R.x + R.w + m && y >= R.y - m && y <= R.y + R.h + m;
      });
      if (hit) answerQuestion(hit.yes);
      return;
    }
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
    ['.c...c...', '.c.b.cb.c', '..cbbcb.c', '.bcbcbcb.', '..bbcbb..', '...bbb...'],
    // 4 : rocher flottant (obstacle aérien, jamais dans les COMBOS)
    ['....deed.....', '..deccccdb...', '.dcccccccccb.', 'dccccccccccbb', '.bcbbcccbbcb.', '..b.bcbcb.b..', '.....b.b.....']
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
  let crowd = [], nextFig = 0, clock = 0, glitchAt = null, recent = [], figTimes = [];

  // moments (secondes de jeu) où un bonhomme apparaît après le 1er décor, tirés au début de chaque partie
  function rollFigTimes() {
    figTimes = [];
    for (const s of CFG.crowdSchedule) {
      const n = s.min + Math.floor(Math.random() * (s.max - s.min + 1));
      for (let i = 0; i < n; i++) figTimes.push(rand(s.from, s.to));
    }
    figTimes.sort((a, b) => a - b);
  }

  /* ---------- EASTER EGG John Pork ---------- */
  const espaceTheme = themes.find((t) => t.id === 'espace');
  const porkImg = espaceTheme && (espaceTheme.layers.find((l) => l.egg) || {}).img;
  let porkRoll = false, porkActive = false, porkDone = false, porkAsked = false, porkPending = false, porkMode = false, porkX = 0;
  function rollPork() {
    porkRoll = CFG.questionsEnabled && Math.random() < CFG.pork.chance;
    porkActive = porkDone = porkAsked = porkPending = porkMode = false;
  }
  // la tête de John Pork, découpée dans cochon.png (sert à remplacer toutes les textures)
  let headCan = null;
  function porkHead() {
    if (headCan) return headCan;
    if (!ok(porkImg)) return null;
    const W = porkImg.naturalWidth, H = porkImg.naturalHeight;
    let r = { x: Math.round(W * 0.055), y: Math.round(H * 0.26), w: Math.round(W * 0.15), h: Math.round(H * 0.5) };   // secours
    try {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.drawImage(porkImg, 0, 0);
      const d = g.getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 >= x0 && (x1 - x0 + 1) * (y1 - y0 + 1) < W * H * 0.5) r = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    } catch (e) { /* ouvert sans serveur : on garde le découpage de secours */ }
    headCan = document.createElement('canvas');
    headCan.width = r.w; headCan.height = r.h;
    headCan.getContext('2d').drawImage(porkImg, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return headCan;
  }
  // une tête dans la boîte (x, y, w, h), sans la déformer, posée en bas de la boîte
  function drawHead(x, y, w, h) {
    const hd = porkHead();
    if (!hd) return false;
    const a = hd.width / hd.height;
    let dw = w, dh = w / a;
    if (dh > h) { dh = h; dw = h * a; }
    ctx.drawImage(hd, Math.round(x + (w - dw) / 2), Math.round(y + h - dh), Math.round(dw), Math.round(dh));
    return true;
  }
  // un décor entier : mêmes contours que l'original, rempli de têtes de John Pork
  const porkTiles = new Map();
  function porkLayer(img) {
    let c = porkTiles.get(img);
    if (c) return c;
    const hd = porkHead();
    if (!hd) return img;
    c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const tw = CFG.pork.tile, th = Math.max(1, Math.round(tw * hd.height / hd.width));
    for (let row = 0, y = 0; y < c.height; y += th, row++) {
      for (let x = row % 2 ? -tw / 2 : 0; x < c.width; x += tw) g.drawImage(hd, Math.round(x), y, tw, th);
    }
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(img, 0, 0);
    porkTiles.set(img, c);
    return c;
  }
  // le cochon glisse dans le décor ; sa tête arrivée à askAt, la question tombe
  function updatePork(dt) {
    if (!porkRoll || porkMode) return;
    if (!porkActive && !porkDone && themes[themeIdx].id === 'espace') { porkActive = true; porkX = LW - 40; }
    if (!porkActive || !ok(porkImg)) return;
    porkX -= speed * CFG.pork.speed * dt;
    const tw = Math.round(porkImg.naturalWidth * layerScale());
    if (!porkAsked && porkX + tw * CFG.pork.headFrac < LW * CFG.pork.askAt) { porkAsked = true; porkPending = true; }
    if (porkX < -tw) { porkActive = false; porkDone = true; }
  }
  // dev : force l'easter egg tout de suite (saute au décor de l'espace, le cochon arrive)
  function forcePork() {
    const i = themes.findIndex((t) => t.id === 'espace');
    if (i < 0 || !CFG.questionsEnabled) return;
    rollPork();
    porkRoll = true;
    elapsed = themes[i].at;
    q = null; pz = null; ts = 1;
    qIdx = CFG.questions.length; qAt = Infinity;
    obstacles = [];
    setTheme(i, true);
  }

  // état de la manette à l'instant t (secondes de jeu) : interpolation entre deux étapes de crowdPlan
  const densityParam = parseFloat((/[?&]density=([\d.]+)/.exec(location.search) || [])[1]);
  const densityMul = () => (densityParam > 0 ? densityParam : CFG.crowdDensity) || 1;
  function planAt(t) {
    const P = CFG.crowdPlan;
    let i = 0;
    while (i < P.length - 1 && P[i + 1].t <= t) i++;
    const A = P[i], B = P[Math.min(i + 1, P.length - 1)];
    const k = B.t > A.t ? clamp((t - A.t) / (B.t - A.t), 0, 1) : 0;
    const lerp = (x, y) => x + (y - x) * k;
    const w = {};
    for (const id of new Set([...Object.keys(A.w), ...Object.keys(B.w)])) w[id] = lerp(A.w[id] || 0, B.w[id] || 0);
    const m = densityMul();
    return {
      gap: [lerp(A.gap[0], B.gap[0]) / m, lerp(A.gap[1], B.gap[1]) / m],
      runners: lerp(A.runners || 0, B.runners || 0),
      w
    };
  }
  const figGap = () => rand(...planAt(elapsed).gap);

  // tirage d'un bonhomme selon les poids du moment. Le dernier tiré est exclu (jamais deux mêmes côte à côte)
  // tant qu'il reste un autre choix possible.
  function pickFig() {
    const plan = planAt(elapsed);
    const weights = figs.map((f) => plan.w[f.id] || 0);
    const w2 = weights.map((v, i) => (recent[recent.length - 1] === figs[i].id ? 0 : v));
    const use = w2.some((v) => v > 0) ? w2 : weights;
    const total = use.reduce((a, b) => a + b, 0);
    if (total <= 0) return null;
    let r = Math.random() * total;
    for (let i = 0; i < figs.length; i++) if ((r -= use[i]) <= 0) return figs[i];
    return figs[0];
  }

  // x = position à l'écran ; vx = vitesse propre par rapport au sol (0 = immobile, coureur ≈ notre vitesse)
  function addFig(x, fromLeft) {
    const o = { x, s: 1, d: Math.random(), t0: Math.random() * 10, vx: 0 };
    const runners = planAt(elapsed).runners;
    const lastRunner = recent[recent.length - 1] === 'runner';
    if (runners > 0 && (fromLeft || (!lastRunner && Math.random() < runners))) {
      // coureur : il court presque aussi vite que nous, donc il recule (ou nous double) lentement
      o.runner = true;
      o.vx = fromLeft ? rand(1.08, 1.2) : rand(0.6, 0.85);
      o.ph = Math.random();
    } else {
      o.f = pickFig();
      if (!o.f) return;
    }
    recent = recent.concat(o.runner ? 'runner' : o.f.id).slice(-3);
    crowd.push(o);
  }

  function resetFigures() {
    crowd = []; recent = []; rollFigTimes();
    nextFig = CFG.firstFigDist;   // personne au tout début : le 1er bonhomme arrive un peu après le mur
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

    if (state === 'title' || state === 'intro') return;   // pas de nouveaux bonhommes avant la course
    if (elapsed < CFG.crowdSchedule[0].from) {   // 1er décor : tirage normal par distance
      nextFig -= speed * dt;
      if (nextFig <= 0) {
        const fromLeft = planAt(elapsed).runners > 0 && Math.random() < 0.15; // de temps en temps, un coureur arrive de derrière
        addFig(fromLeft ? -60 : LW + 80, fromLeft);
        nextFig = figGap();
      }
    } else {                                     // ensuite : très peu de monde, aux moments tirés à l'avance
      while (figTimes.length && figTimes[0] <= elapsed) {
        const t = figTimes.shift();
        if (elapsed - t < 2) addFig(LW + 80, false);   // un saut dans le temps (mode dev) n'en fait pas apparaître 10 d'un coup
      }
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

  // sprite assombri (voile sombre posé uniquement sur les pixels du dessin, canvas temporaire réutilisé)
  const tint = document.createElement('canvas'), tctx = tint.getContext('2d');
  function drawShaded(img, x, y, w, h, alpha) {
    const L_ = CFG.crowdLook;
    ctx.globalAlpha = alpha;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (tint.width !== iw || tint.height !== ih) { tint.width = iw; tint.height = ih; } else tctx.clearRect(0, 0, iw, ih);
    tctx.globalCompositeOperation = 'source-over';
    tctx.drawImage(img, 0, 0);
    tctx.globalCompositeOperation = 'source-atop';
    tctx.fillStyle = `rgba(${L_.tint},${L_.shade})`;
    tctx.fillRect(0, 0, iw, ih);
    ctx.drawImage(tint, x, y, w, h);
    ctx.globalAlpha = 1;
  }

  function drawFigures() {
    const range = Math.max(0, Math.min(CFG.figureDepth, LH - groundY - 4));
    const walk = sets[0], LK = CFG.crowdLook;
    const list = crowd.slice().sort((a, b) => a.d - b.d);
    const px = CFG.playerX + camX + 54;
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
        const fr = f.imgs.length > 1 ? Math.floor((clock + o.t0) * f.fps) % f.imgs.length : 0;
        img = f.imgs[fr]; h = (f.h || CFG.figureH) * o.s; foot = f.foot;
      }
      if (!ok(img)) continue;
      const w = h * img.naturalWidth / img.naturalHeight;
      const x = Math.round(o.x - w / 2), y = Math.round(feet - h * foot);
      if (o.glitch) drawGlitch(img, x, y, w, h);
      else if (porkMode && drawHead(x, y, w, h)) { /* tout est John Pork */ }
      else {
        const zone = clamp(1 - Math.abs(o.x - px) / 120, 0, 1); // s'efface derrière notre perso
        drawShaded(img, x, y, Math.round(w), Math.round(h), LK.alpha * (1 - LK.playerFade * zone));
      }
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
  const introBox = () => ({ x: WALL_X + camX, y: groundY + CFG.footOffset - IN.h * IN.foot, w: IN.h, h: IN.h });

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
    const x = Math.round(wallX - w), bw = (wallSprite.width - 5) * P;
    for (let y = LH - th; y > -th; y -= th) {
      ctx.drawImage(wallSprite, x, y, w, th);
      // le mur s'étend jusqu'au bord gauche de l'écran : on répète le corps de la pierre (sans arêtes)
      for (let bx = x + 2 * P - bw; bx > -bw; bx -= bw) {
        ctx.drawImage(wallSprite, 2, 0, wallSprite.width - 5, wallSprite.height, bx, y, bw + 1, th);
      }
    }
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
    // travelling d'ouverture : la caméra glisse vers la droite, le décor défile d'autant vers la gauche
    camS = introShift();
    preT += dt * 1000;
    const p = clamp(preT / IN.panMs, 0, 1), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const nx = introFar() + (camS - introFar()) * e, dCam = camX - nx;
    camX = nx; wallX = WALL_X + camX;
    groundScroll += dCam;
    crowd.forEach((o) => { o.x -= dCam; });
    if (preT < IN.panMs + IN.holdMs) return;     // on attend 3 s avant que le perso sorte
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
    const b = introBox(), cx = CFG.playerX + camX + 54, cy = groundY - CFG.playerH * 0.45;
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
  // le tableau pixelisé : réduit à `pixels` de large puis agrandi sans lissage, il remplit tout l'écran
  const titleImg = loadImg(CFG.titleImg.file);
  let titlePix = null;
  function drawTitlePainting() {
    if (!ok(titleImg)) return false;
    if (!titlePix) {
      const T = CFG.titleImg, c = T.crop;
      titlePix = document.createElement('canvas');
      titlePix.width = T.pixels;
      titlePix.height = Math.max(1, Math.round(T.pixels * c.h / c.w));
      const g = titlePix.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(titleImg, c.x, c.y, c.w, c.h, 0, 0, titlePix.width, titlePix.height);
    }
    const k = Math.max(LW / titlePix.width, LH / titlePix.height), w = titlePix.width * k, h = titlePix.height * k;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(titlePix, Math.round((LW - w) / 2), Math.round((LH - h) / 2), Math.ceil(w), Math.ceil(h));
    ctx.restore();
    return true;
  }

  // transition : le titre s'efface en zoomant légèrement, le jeu apparaît dessous
  function drawTitleOut() {
    const T = CFG.titleImg, p = clamp(titleOutT / T.fadeMs, 0, 1), e = 1 - (1 - p) * (1 - p);
    ctx.save();
    ctx.globalAlpha = 1 - e;
    const z = 1 + T.zoom * e;
    ctx.translate(LW / 2, LH / 2); ctx.scale(z, z); ctx.translate(-LW / 2, -LH / 2);
    drawTitle();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawTitle() {
    if (!drawTitlePainting()) {
      ctx.fillStyle = 'rgba(34, 12, 14, 0.55)';
      ctx.fillRect(0, 0, LW, LH);
    } else {
      ctx.fillStyle = 'rgba(34, 12, 14, 0.28)';   // léger voile pour garder le texte lisible
      ctx.fillRect(0, 0, LW, LH);
    }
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
    const text = 'PLENITUDE ?';
    let tsz = 92;
    ctx.font = font(tsz);
    while (tsz > 30 && ctx.measureText(text).width > LW - 90) { tsz -= 4; ctx.font = font(tsz); } // tient dans l'écran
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
  const STONE_M = [4, 6, 9, 14, 6];   // marge de collision par motif (la touffe, fine, est plus indulgente)
  const COMBOS = [[0], [1], [2], [3], [0, 0], [0, 1]];
  const COMBOS_FAST = [[1, 1], [2, 0], [3, 1], [2, 1]]; // plus larges : seulement quand ça va vite

  // rochers du PSD : taille calée sur le décor (plafonnée pour garder le saut jouable sur téléphone)
  function rockScale(th) {
    return Math.min(layerScale(), 4.5) * (th.rockSize || CFG.rockSize);
  }
  function spawnRock() {
    const th = themes[themeIdx], k = rockScale(th), sink = CFG.rockSink;
    const part = (img, dx) => ({ img, dx, w: Math.round(img.naturalWidth * k), h: Math.round(img.naturalHeight * k) });
    if (elapsed >= CFG.air.from && Math.random() < CFG.air.chance) {
      if (!ok(th.airImg)) return null;
      // le pic en l'air : on passe dessous en restant au sol, sauter = se le prendre
      const pt = part(th.airImg, 0);
      return { kind: 'rock', parts: [pt], w: pt.w, h: pt.h, m: CFG.rockMargin, air: CFG.air.height, sink: 0 };
    }
    const pool = th.rockImgs.filter(ok);
    if (!pool.length) return null;
    const pick = () => pool[Math.floor(Math.random() * pool.length)];
    const parts = [part(pick(), 0)];
    // quand ça va vite : parfois deux petits rochers collés
    if (speed / CFG.startSpeed >= 2 && Math.random() < 0.3) {
      const small = pool.filter((im) => im.naturalWidth * k < 60 && im !== parts[0].img);
      if (parts[0].w < 60 && small.length) {
        parts.push(part(small[Math.floor(Math.random() * small.length)], parts[0].w + 4));
      }
    }
    const w = parts[parts.length - 1].dx + parts[parts.length - 1].w;
    const h = Math.max(...parts.map((pt) => pt.h)) - sink;
    return { kind: 'rock', parts, w, h, m: CFG.rockMargin, sink };
  }

  function spawn() {
    let o = spawnRock();
    if (o) {
      // rochers du thème
    } else if (elapsed >= CFG.air.from && Math.random() < CFG.air.chance) {
      // rocher flottant : on passe dessous en restant au sol, sauter = se le prendre en pleine tête
      const P = CFG.obstaclePx, sp = stoneSprites[4];
      o = { kind: 'stones', items: [{ k: 4, dx: 0, w: sp.width * P, h: sp.height * P }],
        w: sp.width * P, h: sp.height * P, m: STONE_M[4], air: CFG.air.height };
    } else if (obstacleImg && ok(obstacleImg) && Math.random() < 0.35) {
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
    const jumpDist = baseSpeed * (2 * CFG.jumpPower / CFG.gravity);
    nextGap = jumpDist * (1.15 + Math.random() * 1.1) + o.w;
  }

  function drawObstacle(o) {
    if (o.kind === 'rock') {
      for (const pt of o.parts) {
        const y = Math.round(groundY - (o.air || 0) - pt.h + o.sink);
        if (porkMode && drawHead(Math.round(o.x + pt.dx), y, pt.w, pt.h)) continue;
        ctx.drawImage(pt.img, Math.round(o.x + pt.dx), y, pt.w, pt.h);
      }
      return;
    }
    if (porkMode && o.items && o.items.every((it) => drawHead(Math.round(o.x + it.dx), Math.round(groundY - (o.air || 0) - it.h), it.w, it.h))) return;
    if (o.kind === 'img') {
      ctx.drawImage(obstacleImg, o.x, groundY - o.h, o.w, o.h);
      return;
    }
    const P = CFG.obstaclePx;
    for (const it of o.items) {
      const sp = stoneSprites[it.k];
      const x = Math.round(o.x + it.dx), y = Math.round(groundY - (o.air || 0) - it.h);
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

    let adv = 0;
    let dieP = 0, k = 1; // k = facteur de ralenti de la gravité
    if (dying) {
      // tout ralentit (ease-out) jusqu'à l'arrêt ; en l'air, il finit quand même de retomber
      dieT += dt;
      const p = dieP = clamp(dieT * 1000 / CFG.die.ms, 0, 1);
      if (p >= 1 && onGround) return finishDeath();
      k = onGround ? (1 - p) * (1 - p) : Math.max((1 - p) * (1 - p), 0.3);
      speed = dieSpeed * k;
    } else {
      adv = dev.advance(dt);
      elapsed += dt + adv;
      updatePause(dt);
      baseSpeed = Math.min(CFG.maxSpeed, CFG.startSpeed + Math.min(elapsed, CFG.earlyBoost.secs) * CFG.earlyBoost.accel
        + Math.max(0, elapsed - CFG.earlyBoost.secs) * CFG.accel);
      speed = baseSpeed * ts;   // ralenti : le monde et la physique suivent ts, les années non
      k = ts;
      if (q) { q.left -= dt; if (q.left <= 0) timeoutQuestion(); }
      else if (!pz && porkPending) openPork();
      else if (!pz && elapsed >= qAt) openQuestion();
      if (state !== 'running') return;
    }
    const ratio = speed / CFG.startSpeed;

    if (!dying && !(q && q.def.kind === 'win')) {
      years += CFG.yearsPerSec * Math.pow(baseSpeed / CFG.startSpeed, CFG.yearsExp) * (dt + adv);
      if (years >= CFG.endYears && !won) { years = CFG.endYears; openWin(); }
    }
    groundScroll += speed * dt;
    if (!dying) { setTheme(themeFor(elapsed)); updatePork(dt); }

    // caméra : elle ramène le perso à sa place ; tout le décor glisse d'autant vers la gauche
    let dCam = 0;
    if (camT >= 0) {
      camT += dt * 1000;
      const p = clamp(camT / CFG.intro.camMs, 0, 1), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const nx = camS * (1 - e);
      dCam = camX - nx; camX = nx;
      if (p >= 1) camT = -1;
    }
    groundScroll += dCam;
    crowd.forEach((o) => { o.x -= dCam; });
    obstacles.forEach((o) => { o.x -= dCam; });

    updateFigures(dt);
    wallX -= speed * dt + dCam;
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
    if (!dying && elapsed >= rockFrom && (!last || LW - (last.x + last.w) >= nextGap)) spawn();

    const pw = spriteW();
    const hbW = pw * CFG.hitbox.w, hbH = CFG.playerH * CFG.hitbox.h;
    const px = CFG.playerX + camX + (pw - hbW) / 2;

    // pilote automatique pendant les questions : saute au centre de chaque obstacle
    if (!dying && onGround && autopilot()) {
      const nxt = obstacles.find((o) => o.x + o.w > px && o.air == null);   // les rochers flottants, on passe dessous
      if (nxt && (nxt.x + nxt.w / 2) - (px + hbW / 2) <= baseSpeed * (CFG.jumpPower / CFG.gravity)) {
        vy = -CFG.jumpPower;
        onGround = false;
      }
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      const m = o.m != null ? o.m : 5; // tolérance : la collision est un peu plus petite que le dessin
      // sol : touché si on ne saute pas assez haut ; air : touché si la tête de l'hitbox monte dans le rocher
      const hit = o.air != null
        ? lift + hbH > o.air + m && lift < o.air + o.h - m
        : lift < o.h - m;
      if (px < o.x + o.w - m && px + hbW > o.x + m && hit && !dying && !dev.god) gameOver();
      if (o.x + o.w < 0) obstacles.splice(i, 1);
    }
  }

  /* Fond + couleurs : plus on va vite (à partir de x2), plus ça s'assombrit */
  let lastTheme = '';
  function updateTheme(dt) {
    const target = clamp(((state === 'running' ? baseSpeed : speed) / CFG.startSpeed - CFG.darkFrom) / (CFG.darkFull - CFG.darkFrom), 0, 1);
    dark += (target - dark) * (1 - Math.exp(-dt * 3));
    col.bg = mixC(L.bg, D.bg, dark);
    col.fg = mixC(L.fg, D.fg, dark);
    // thèmes clairs : textes foncés pour rester lisibles
    if (themes[themeIdx].hud === 'dark' && state !== 'title') col.fg = [52, 28, 22];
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
    if (state === 'intro') idx = 0;
    else if (state === 'over') idx = Math.min(s.count - 1, CFG.die.straightFrame);
    else if (!onGround) idx = Math.min(s.count - 1, Math.floor(CFG.jumpFrame / sets[0].count * s.count));

    const img = s.imgs[idx];
    const feetY = groundY - lift;
    if (ok(img)) {
      if (!porkMode || !drawHead(CFG.playerX + camX, feetY - CFG.playerH + CFG.footOffset, spriteW(), CFG.playerH)) {
        ctx.drawImage(img, CFG.playerX + camX, feetY - CFG.playerH + CFG.footOffset, spriteW(), CFG.playerH);
      }
    } else {
      ctx.fillStyle = PINK; // secours si les images ne chargent pas
      ctx.fillRect(CFG.playerX + camX + 20, feetY - CFG.playerH * 0.8, 30, CFG.playerH * 0.8);
    }
  }

  // dessine le thème courant (et l'ancien pendant le fondu) ; renvoie true si un sol a pu être dessiné
  function drawLayers() {
    const cur = themes[themeIdx];
    if (prevTheme >= 0 && themeFadeT < 1) {
      const a = drawLayerSet(themes[prevTheme].layers);
      ctx.globalAlpha = themeFadeT;
      const b = drawLayerSet(cur.layers);
      ctx.globalAlpha = 1;
      return a || b;
    }
    return drawLayerSet(cur.layers);
  }

  function drawLayerSet(list) {
    const k = layerScale();
    let groundOk = false;
    for (const l of list) {
      if (l.solid) { ctx.fillStyle = l.solid; ctx.fillRect(0, 0, LW, LH); continue; }   // thème tout noir
      if (!ok(l.img)) continue;
      const tw = Math.round(l.img.naturalWidth * k);
      const th = Math.round(l.img.naturalHeight * k);
      if (tw < 1) continue;
      const y = LH - th - (l.dy || 0);
      if (l.egg) {   // le cochon : une seule fois, quand le tirage est gagné (et plus rien une fois qu'il a tout remplacé)
        if (porkActive && !porkMode) ctx.drawImage(l.img, Math.round(porkX), y, tw + 1, th);
        continue;
      }
      const src = porkMode ? porkLayer(l.img) : l.img;
      const period = l.mirror ? tw * 2 : tw;
      const off = (groundScroll * l.speed) % period;
      let idx = Math.floor(off / tw);
      let x = Math.round(-(off - idx * tw));
      for (; x < LW; x += tw, idx++) {
        if (l.mirror && idx % 2) {
          ctx.save();
          ctx.translate(x + tw, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(src, 0, y, tw + 1, th);
          ctx.restore();
        } else {
          ctx.drawImage(src, x, y, tw + 1, th); // +1 : évite les fines lignes entre tuiles
        }
      }
      if (l.ground || l === list[list.length - 1]) groundOk = true;
    }
    return groundOk;
  }

  // pixelise, floute et assombrit tout ce qui est déjà dessiné (intensité qFx)
  const fxCan = document.createElement('canvas'), fxCtx = fxCan.getContext('2d');
  function drawQuestionFx() {
    const F = CFG.questionFx;
    const pxSize = 1 + (F.pixel - 1) * qFx;
    const w = Math.max(1, Math.round(canvas.width / pxSize)), h = Math.max(1, Math.round(canvas.height / pxSize));
    if (fxCan.width !== w || fxCan.height !== h) { fxCan.width = w; fxCan.height = h; }
    fxCtx.drawImage(canvas, 0, 0, w, h);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (F.blur) ctx.filter = `blur(${F.blur * qFx}px)`;
    ctx.drawImage(fxCan, 0, 0, canvas.width, canvas.height);
    ctx.filter = 'none';
    ctx.fillStyle = `rgba(8,4,10,${F.dim * qFx})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  function drawQuestion() {
    const hy = (n) => n * u * hud;
    ctx.save();
    ctx.globalAlpha = qFx;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = font(q.def.text.length > 26 ? 30 : 40);
    ctx.fillText(q.def.text, LW / 2, LH * 0.2);
    if (q.def.kind === 'win') {
      ctx.font = font(24);
      ctx.fillText(winPhrase().toUpperCase(), LW / 2, LH * 0.2 + hy(50));
      if (winCode) {
        ctx.fillStyle = ACCENT;
        ctx.font = font(winCode === '!' ? 20 : 38);
        ctx.fillText(winCode === '!' ? 'CONNEXION IMPOSSIBLE — CODE NON GÉNÉRÉ' : winCode === '…' ? 'CODE : …' : `CODE : ${winCode}`, LW / 2, LH * 0.2 + hy(104));
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = font(26);
      ctx.fillText('CONTINUER ?', LW / 2, LH * 0.2 + hy(158));
    }
    if (q.def.kind !== 'win') {
    // jauge du temps restant
    const gw = Math.min(LW * 0.6, hy(460)), gh = hy(14), gx = LW / 2 - gw / 2, gy = LH * 0.2 + hy(36);
    const frac = clamp(q.left / q.def.time, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.fillStyle = frac > 0.33 ? ACCENT : '#ff5a5a';
    ctx.fillRect(gx, gy, gw * frac, gh);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2 * u;
    ctx.strokeRect(gx, gy, gw, gh);
    }
    // réponses
    for (const b of q.buttons) {
      const R = btnRect(b);
      ctx.fillStyle = 'rgba(30,12,10,0.88)';
      ctx.fillRect(R.x, R.y, R.w, R.h);
      ctx.strokeStyle = b.yes ? PINK : ACCENT;
      ctx.lineWidth = 3 * u;
      ctx.strokeRect(R.x, R.y, R.w, R.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = font(b.sub ? 30 : b.w > 200 ? 34 : 24);
      ctx.fillText(b.label, R.x + R.w / 2, R.y + R.h / (b.sub ? 2.6 : 2));
      if (b.sub) {
        ctx.fillStyle = ACCENT;
        ctx.font = font(16);
        ctx.fillText(b.sub, R.x + R.w / 2, R.y + R.h * 0.76);
      }
    }
    ctx.restore();
  }

  function draw() {
    drawScene();
    if (titleOutT >= 0 && state !== 'title') drawTitleOut();
  }

  function drawScene() {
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
    if (CFG.darkVeil && dark > 0.01) { // nuit : le décor s'assombrit à partir de x2
      ctx.fillStyle = rgb(D.bg, dark * 0.7);
      ctx.fillRect(0, 0, LW, LH);
    }

    obstacles.forEach(drawObstacle);
    if (state === 'intro') drawIntro();
    else {
      // pendant la transition, la marche apparaît avec un petit squash & stretch
      const p = transT >= 0 ? clamp(transT / IN.transMs, 0, 1) : 1;
      if (p < 1) {
        const sy = 1 + 0.18 * Math.sin(p * Math.PI) * (1 - p), feet = groundY + CFG.footOffset;
        ctx.save();
        ctx.globalAlpha = clamp(p * 2.5, 0, 1);
        ctx.translate(CFG.playerX + camX + 54, feet);
        ctx.scale(1 / sy, sy);
        ctx.translate(-(CFG.playerX + camX + 54), -feet);
        drawPlayer();
        ctx.restore();
      } else drawPlayer();
    }
    drawParts();
    drawTransition();
    if (qFx > 0.01) drawQuestionFx();
    if (ts < 1) { // ralenti : léger voile bleuté
      ctx.fillStyle = `rgba(110,150,255,${0.2 * (1 - ts) / (1 - CFG.pause.slow)})`;
      ctx.fillRect(0, 0, LW, LH);
    }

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
    if (dev.on) { // badge développeur
      ctx.font = font(18); ctx.fillStyle = rgb(col.fg, 0.8);
      ctx.fillText(`DEV${dev.god ? ' · GOD' : ''}${dev.rate > 0.5 ? ' · >> x' + (1 + dev.rate).toFixed(0) : ''}${dev.pad ? ' · PAD' : ''}`, pad, hy(86));
    }

    if (porkMode && !q) {   // easter egg : le message en rouge
      ctx.shadowBlur = 0;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      let sz = 34;
      ctx.font = font(sz);
      while (sz > 12 && ctx.measureText(CFG.pork.message).width > LW - 40) { sz -= 2; ctx.font = font(sz); }
      ctx.lineWidth = 6 * u;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(CFG.pork.message, LW / 2, LH * 0.22);
      ctx.fillStyle = '#ff1a1a';
      ctx.fillText(CFG.pork.message, LW / 2, LH * 0.22);
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }

    if (q) {
      ctx.shadowBlur = 0;
      drawQuestion();
    }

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
      if (finalScore >= CFG.endYears && winCode) {
        // victoire : la phrase de fin, puis le code du tirage donné par le serveur
        ty += hy(46);
        ctx.fillStyle = rgb(col.fg, 0.9);
        ctx.font = font(24);
        ctx.fillText(winPhrase().toUpperCase(), LW / 2, ty);
        ty += hy(54);
        ctx.fillStyle = ACCENT;
        if (winCode === '!') {
          ctx.font = font(20);
          ctx.fillText('CONNEXION IMPOSSIBLE — CODE NON GÉNÉRÉ', LW / 2, ty);
        } else {
          ctx.font = font(38);
          ctx.fillText(winCode === '…' ? 'CODE : …' : `CODE : ${winCode}`, LW / 2, ty);
        }
      } else if (finalScore >= CFG.unlock.years) {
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
  /* =========================================================
     MODE DÉVELOPPEUR (caché) : active avec ?dev=1 ou la touche F2
       manette : RT = avance rapide (analogique) · RB / LB = thème suivant / précédent
                 Y = god mode · A = saut · START = quitter le mode dev
       clavier : ] = avance rapide · N / P = thème suivant / précédent · G = god mode · F2 = on/off
                 J = EASTER EGG John Pork (saute à l'espace, le cochon arrive, la question tombe) · manette : X
     ========================================================= */
  const dev = (() => {
    const KEY = 'devMode';
    const rd = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
    const wr = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {} };
    const d = { on: /[?&]dev=1/.test(location.search) || rd(), god: false, rate: 0, pad: false };
    if (d.on) wr(true);
    const prev = {}, keys = {};
    const toggle = () => { d.on = !d.on; wr(d.on); if (!d.on) { d.god = false; d.rate = 0; } };
    const jumpTheme = (dir) => {
      if (!d.on || state !== 'running') return;
      const i = Math.max(0, Math.min(themes.length - 1, themeIdx + dir));
      if (themes[i] && i !== themeIdx) elapsed = themes[i].at;   // saute au début du thème visé
    };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F2') { e.preventDefault(); toggle(); return; }   // F2 marche même si un champ a le focus
      if (e.target.closest && e.target.closest('input, textarea')) return;
      if (!d.on) return;
      keys[e.code] = true;
      if (e.code === 'KeyG' && !e.repeat) d.god = !d.god;
      if (e.code === 'KeyN' && !e.repeat) jumpTheme(1);
      if (e.code === 'KeyP' && !e.repeat) jumpTheme(-1);
      if (e.code === 'KeyJ' && !e.repeat && state === 'running') forcePork();   // easter egg John Pork, tout de suite
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    const edge = (gp, i) => { const on = !!(gp.buttons[i] && gp.buttons[i].pressed); const r = on && !prev[i]; prev[i] = on; return r; };
    d.poll = () => {
      d.rate = keys.BracketRight ? 10 : 0;
      d.pad = false;
      const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(Boolean);
      if (!gp || !d.on) { if (!d.on) for (const k in prev) prev[k] = false; return; }
      d.pad = true;
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
      d.rate = Math.max(d.rate, rt * 20);                   // RT : de x1 à x21
      if (edge(gp, 3)) d.god = !d.god;                      // Y
      if (edge(gp, 5)) jumpTheme(1);                        // RB
      if (edge(gp, 4)) jumpTheme(-1);                       // LB
      if (edge(gp, 2) && state === 'running') forcePork();  // X : easter egg John Pork
      if (edge(gp, 9)) toggle();                            // START
      const a = edge(gp, 0);                                // A = saut
      if (a) press();
      if (!(gp.buttons[0] && gp.buttons[0].pressed) && prev.aHeld) release();
      prev.aHeld = !!(gp.buttons[0] && gp.buttons[0].pressed);
    };
    // secondes de jeu supplémentaires à ajouter pendant cette image
    d.advance = (dt) => (d.on && state === 'running' && !q && !pz ? d.rate * dt : 0);
    return d;
  })();

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    clock += dt;
    dev.poll();
    if (state === 'title') { // écran titre : le perso court déjà, le décor défile
      speed = CFG.startSpeed;
      phase = (phase + CFG.cycleHzStart * dt) % 1;
      groundScroll += speed * dt;
      updateFigures(dt);
    }
    if (state === 'intro') updateIntro(dt);
    if (transT >= 0 && (transT += dt * 1000) > IN.transMs) transT = -1;
    if (titleOutT >= 0 && (titleOutT += dt * 1000) > CFG.titleImg.fadeMs) titleOutT = -1;
    updateParts(dt);
    if (themeFadeT < 1) themeFadeT = Math.min(1, themeFadeT + dt / CFG.themeFade);
    update(dt);
    qFx += ((q ? 1 : 0) - qFx) * (1 - Math.exp(-dt * (q ? 5 : 4)));
    updateTheme(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});  