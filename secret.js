(() => {
  const CFG = {
    folder: 'images/',
    ext: '.png',
    counterImg: 'HIM_A',          // image du compteur 0/6
    pink: '#f7b7c6',              // couleur du pulse
    pulseMs: 1800,

    // target = où il est caché (sélecteur CSS), index = n-ième élément de ce sélecteur,
    // x / y = position en % à l'intérieur de cet élément, size = taille en px
    items: [
      { id: 'DERPESSED_A', target: '.artwork-card', index: 6, x: 90, y: 10, size: 46 },
      { id: 'TIRED_A',     target: '.hero-logo-zone', x: 6,  y: 78, size: 72 },
      { id: 'CHILL_A',     target: '.artwork-card', index: 1, x: 88, y: 92, size: 56 },
      { id: 'CHEER_A',     target: '.artwork-card', index: 4, x: 9,  y: 92, size: 64 },
      { id: 'RESTFUL_A',   target: '.eyes-section-title', x: 96, y: 50, size: 40 }
    ],

    // le GIF principal compte aussi : il suffit de cliquer dessus
    gif: { id: 'WALK_GIF', target: '.hero-3d-gif' }
  };

  const TOTAL = CFG.items.length + (CFG.gif ? 1 : 0);
  const src = (id) => CFG.folder + id + CFG.ext;

  // rien n'est mémorisé : à chaque visite il faut retrouver les personnages
  try { localStorage.removeItem('secretFound'); localStorage.removeItem('gameUnlocked'); } catch (e) {}
  let found = [];
  let counter = null;
  let label = null;
  let gameBtn = null;

  /* ---------- styles ---------- */
  const style = document.createElement('style');
  style.textContent = `
    .secret-counter { display:flex; align-items:center; gap:8px; font-family:'Mont-Bold',sans-serif;
      font-size:1.1rem; letter-spacing:0.05em; color:var(--text-main,#111113); user-select:none; }
    .secret-counter img { height:30px; width:auto; display:block; }
    .secret-counter.bump { animation:secretBump .35s ease; }
    @keyframes secretBump { 50% { transform:scale(1.18); } }
    .secret-item { position:absolute; transform:translate(-50%,-50%); padding:0; border:0; background:none;
      cursor:pointer; z-index:5; transition:opacity .2s ease, transform .3s ease; -webkit-tap-highlight-color:transparent; }
    .secret-item img { width:100%; height:100%; object-fit:contain; display:block; pointer-events:none; }
    .secret-item:hover { transform:translate(-50%,-50%) scale(1.15); }
    .secret-item.taken { opacity:0; transform:translate(-50%,-50%) scale(1.8); pointer-events:none; }
    .secret-gif-found { animation:secretBump .4s ease; }
    .secret-pulse { position:fixed; inset:0; z-index:-1; pointer-events:none; opacity:0; background:${CFG.pink}; }

    .secret-popup { position:fixed; inset:0; z-index:500; display:flex; align-items:center; justify-content:center;
      padding:24px; background:rgba(255,255,255,0.55); backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px);
      opacity:0; transition:opacity .4s ease; }
    .secret-popup.active { opacity:1; }
    .secret-popup-box { position:relative; background:#ffffff; border-radius:16px; padding:48px 40px 40px;
      max-width:440px; width:100%; text-align:center; box-shadow:0 20px 50px rgba(0,0,0,0.12);
      display:flex; flex-direction:column; align-items:center; gap:24px; }
    .secret-popup-box img { height:80px; width:auto; animation:secretPopupPulse 1.4s ease-in-out infinite; }
    @keyframes secretPopupPulse { 0%, 100% { transform:scale(1); } 50% { transform:scale(1.25); } }
    .secret-popup-box p { font-family:'Mont-Bold',sans-serif; font-size:1.4rem; line-height:1.3;
      text-transform:uppercase; letter-spacing:0.02em; color:var(--text-main,#111113); }
    .secret-popup-play { padding:14px 32px; background:var(--text-main,#111113); color:#ffffff; text-decoration:none;
      font-family:'Mont-Bold',sans-serif; font-size:0.85rem; text-transform:uppercase; letter-spacing:0.05em;
      border-radius:30px; transition:transform .2s ease; }
    .secret-popup-play:hover { transform:translateY(-2px); }
    .secret-popup-close { position:absolute; top:12px; right:16px; background:none; border:none; cursor:pointer;
      font-family:'Mont-Bold',sans-serif; font-size:1.8rem; color:var(--text-main,#111113); }
  `;
  document.head.appendChild(style);

  /* ---------- pulse rose du fond : blanc → rose → blanc ---------- */
  function pulse() {
    const layer = document.createElement('div');
    layer.className = 'secret-pulse';
    document.body.appendChild(layer);
    const anim = layer.animate(
      [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }],
      { duration: CFG.pulseMs, easing: 'ease-in-out' }
    );
    anim.onfinish = () => layer.remove();
  }

  /* ---------- pop-up de déblocage ---------- */
  function showPopup() {
    const popup = document.createElement('div');
    popup.className = 'secret-popup';
    popup.innerHTML = `
      <div class="secret-popup-box" role="dialog" aria-modal="true">
        <button class="secret-popup-close" type="button" aria-label="Fermer">&times;</button>
        <img src="${src(CFG.counterImg)}" alt="">
        <p>Vous avez désormais accès au jeu</p>
        <a href="game.html" class="secret-popup-play">Jouer</a>
      </div>`;
    const close = () => {
      popup.classList.remove('active');
      setTimeout(() => popup.remove(), 400);
    };
    popup.querySelector('.secret-popup-close').addEventListener('click', close);
    popup.addEventListener('click', (e) => { if (e.target === popup) close(); });
    document.body.appendChild(popup);
    requestAnimationFrame(() => popup.classList.add('active'));
  }

  /* ---------- déblocage ---------- */
  function unlock() {
    pulse();
    setTimeout(() => {
      if (counter) counter.remove();
      gameBtn.style.display = '';
      gameBtn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' });
      showPopup();
    }, CFG.pulseMs * 0.3);
  }

  function collect(id) {
    if (found.includes(id)) return false;
    found.push(id);
    if (found.length >= TOTAL) { unlock(); return true; }
    label.textContent = `${found.length}/${TOTAL}`;
    counter.classList.remove('bump');
    void counter.offsetWidth;
    counter.classList.add('bump');
    return true;
  }

  /* ---------- en-tête : bouton jeu caché, remplacé par le compteur ---------- */
  function setupHeader() {
    gameBtn = document.querySelector('.btn-game');
    if (!gameBtn) return console.warn('[secret] .btn-game introuvable dans la page');
    gameBtn.style.display = 'none';
    counter = document.createElement('div');
    counter.className = 'secret-counter';
    counter.innerHTML = `<img src="${src(CFG.counterImg)}" alt=""><span>0/${TOTAL}</span>`;
    label = counter.querySelector('span');
    gameBtn.parentNode.insertBefore(counter, gameBtn);
  }

  /* ---------- éléments cachés ---------- */
  function placeItems() {
    if (!counter) return;
    CFG.items.forEach((item, n) => {
      const list = document.querySelectorAll(item.target);
      const host = list[Math.min(item.index || 0, list.length - 1)] || document.body;
      const onBody = host === document.body; // secours si la cible n'existe pas
      if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'secret-item';
      btn.setAttribute('aria-label', 'Élément caché');
      btn.style.width = btn.style.height = (item.size || 48) + 'px';
      btn.style.left = (onBody ? 8 + n * 20 : item.x) + '%';
      btn.style.top = (onBody ? 15 + n * 16 : item.y) + '%';
      btn.innerHTML = `<img src="${src(item.id)}" alt="" draggable="false">`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation(); // ne pas ouvrir la modale d'une peinture
        e.preventDefault();
        if (!collect(item.id)) return;
        btn.classList.add('taken');
        setTimeout(() => btn.remove(), 350);
      });
      host.appendChild(btn);
    });

    // le GIF reste en place : il fait juste un petit rebond quand on le trouve
    const gif = CFG.gif && document.querySelector(CFG.gif.target);
    if (gif) {
      gif.addEventListener('click', () => {
        if (collect(CFG.gif.id)) gif.classList.add('secret-gif-found');
      });
    }
  }

  function init() {
    setupHeader();
    // la galerie est parfois générée après le chargement : on attend qu'elle existe
    let tries = 0;
    const timer = setInterval(() => {
      if (document.querySelector('.artwork-card') || ++tries > 40) {
        clearInterval(timer);
        placeItems();
      }
    }, 250);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
