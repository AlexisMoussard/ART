/* =========================================================
   CONCOURS — dialogue avec Supabase + bannière de la page d'accueil
   Les réglages (textes, date, clés) sont dans concours-config.js
   ========================================================= */
(() => {
  const C = window.CONCOURS;
  if (!C || !C.supabase) return;
  const T = C.text || {};
  const SB = C.supabase;
  const ready = !!(SB.url && SB.key);

  async function rpc(fn, args) {
    const res = await fetch(SB.url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: SB.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {})
    });
    if (!res.ok) throw new Error(fn + ' → HTTP ' + res.status);
    return res.json();
  }
  // un appel qui échoue renvoie `fallback` (null) au lieu de faire planter le jeu
  const safe = async (fn, args, fallback) => {
    if (!ready) return fallback;
    try { return await rpc(fn, args); }
    catch (e) { console.warn('[concours]', e.message); return fallback; }
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // (le code de test « GOD » a été retiré : chaque code passe par le serveur)
  const isGod = () => false;

  const api = {
    cfg: C,
    isGod,
    rules: () => String(C.rules || '').replace('{date}', C.tirageDate || '').replace('{instagram}', C.instagram || ''),

    // début de partie : renvoie une promesse de l'identifiant de partie (null si le serveur ne répond pas)
    startRun: async () => {
      for (let i = 0; i < 3; i++) {
        const id = await safe('start_run', {}, null);
        if (id) return id;
        await wait(2000);
      }
      return null;
    },
    // fin de partie : renvoie { ok, score, code } ou null
    finishRun: async (runPromise, score, pseudo) => {
      const id = await runPromise;
      if (!id) return null;
      return safe('finish_run', { p_run: id, p_score: score, p_pseudo: pseudo || null }, null);
    },
    topScores: () => safe('top_scores', { p_limit: 10 }, null),
    checkCode: (code) => isGod(code) ? Promise.resolve(true) : safe('check_code', { p_code: code }, null),          // true / false / null (réseau)
    redeem: (code, insta, mail) => isGod(code) ? Promise.resolve({ ok: true }) : safe('redeem_code', { p_code: code, p_instagram: insta || null, p_email: mail || null }, null)
  };
  window.Concours = api;

  /* ---------- bannière de la page d'accueil ---------- */
  function initBanner() {
    const band = document.getElementById('promoBand');
    if (!band) return;
    const $ = (id) => document.getElementById(id);

    if (C.lead) $('promoLead').textContent = C.lead;
    if (C.question) $('promoQuestion').textContent = C.question;
    if ($('promoHow')) { $('promoHow').textContent = C.how || ''; $('promoHow').hidden = !C.how; }
    // fenêtre « Infos pratiques » : un paragraphe par entrée de C.practical (texte seul, pas de HTML)
    const pBody = $('practicalBody');
    if (pBody) {
      pBody.textContent = '';
      const lines = (C.practical && C.practical.length) ? C.practical : ['Informations à venir.'];
      lines.forEach((line) => {
        const p = document.createElement('p');
        p.className = 'practical-line';
        p.textContent = line;
        pBody.appendChild(p);
      });
    }
    // ligne du tirage : date + compte Instagram (lien vers le profil)
    if ($('promoDrawText')) $('promoDrawText').textContent = String(C.drawText || '').replace('{date}', C.tirageDate || '');
    if ($('promoInsta2') && C.instagram) {
      const handle = String(C.instagram).replace(/^@+/, '');
      $('promoInsta2').textContent = '@' + handle;
      $('promoInsta2').href = 'https://www.instagram.com/' + encodeURIComponent(handle) + '/';
    }

    const codeForm = $('promoCodeForm'), codeInput = $('promoCode'), codeMsg = $('promoCodeMsg');
    const entryForm = $('promoEntryForm'), instaInput = $('promoInsta'), mailInput = $('promoMail'), entryMsg = $('promoEntryMsg');
    const done = $('promoDone');

    codeInput.placeholder = T.codePlaceholder || 'CODE';
    codeForm.querySelector('button').textContent = T.codeButton || 'Valider';
    instaInput.placeholder = T.instaPlaceholder || 'Pseudo Instagram';
    mailInput.placeholder = T.mailPlaceholder || 'ou e-mail';
    entryForm.querySelector('button').textContent = T.entryButton || 'Participer';
    $('promoHint').textContent = T.entryHint || '';
    $('promoPrivacy').textContent = C.privacy || '';

    let validCode = '';

    codeForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = codeInput.value.trim();
      if (!code) return;
      const btn = codeForm.querySelector('button');
      btn.disabled = true;
      codeMsg.textContent = T.codeChecking || '…';
      const ok = await api.checkCode(code);
      btn.disabled = false;
      if (ok === null) { codeMsg.textContent = T.network || ''; return; }
      if (!ok) { codeMsg.textContent = T.badCode || ''; return; }
      validCode = code;
      codeMsg.textContent = '';
      codeForm.hidden = true;
      entryForm.hidden = false;
      instaInput.focus();
    });

    entryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const insta = instaInput.value.trim().replace(/^@+/, '');
      const mail = mailInput.value.trim();
      if (!insta && !mail) { entryMsg.textContent = T.missing || ''; return; }
      const btn = entryForm.querySelector('button');
      btn.disabled = true;
      entryMsg.textContent = T.sending || '…';
      const res = await api.redeem(validCode, insta, mail);
      btn.disabled = false;
      if (!res) { entryMsg.textContent = T.network || ''; return; }
      if (!res.ok) {
        if (res.error === 'code') {   // le code a été utilisé entre-temps
          entryForm.hidden = true; codeForm.hidden = false; codeMsg.textContent = T.badCode || '';
        } else {
          entryMsg.textContent = T[res.error] || T.format || '';
        }
        return;
      }
      entryForm.hidden = true;
      done.hidden = false;
      done.textContent = (T.done || '') + ' ' + api.rules();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBanner);
  else initBanner();
})();
