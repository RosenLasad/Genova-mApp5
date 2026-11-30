/* Memoia - JS base (placeholder automatici)
   - 3 livelli per difficoltà
   - timer sempre presente (generoso)
   - mismatch richiude dopo 1000ms
   - coppie trovate restano visibili ma disattive
*/
(() => {
  'use strict';

  const PHASE = {
    MENU: 'MENU',
    READY: 'READY',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    RUN_COMPLETE: 'RUN_COMPLETE',
  };

  const CFG = {
    mismatchCloseMs: 1000,
    timerByDifficulty: {
      // Tempo iniziale del livello (secondi) + bonus (secondi) aggiunto ad ogni coppia trovata
      easy:   { baseSec: 120, bonusPerMatchSec: 20 },
      medium: { baseSec: 100, bonusPerMatchSec: 15 },
      hard:   { baseSec: 80, bonusPerMatchSec: 10 },
    },
    usePlaceholders: false,
    defaultCardFolder: 'cards_classico',
    ASSET_POOL: [
      '01.webp','02.webp','03.webp','04.webp','05.webp','06.webp',
      '07.webp','08.webp','09.webp','10.webp','11.webp','12.webp',
      '13.webp','14.webp','15.webp','16.webp','17.webp','18.webp',
      '19.webp','20.webp','21.webp','22.webp','23.webp','24.webp'
    ],
    fallbackCardStyles: [
      {
        id: 'classico',
        label: 'Classico',
        folder: 'cards_classico',
        count: 24,
        isDefault: true,
      }
    ],
    toastMs: 1400,
  };

  const UI = {
    screenMenu: document.getElementById('screenMenu'),
    screenGame: document.getElementById('screenGame'),
    segBtns: [...document.querySelectorAll('.seg-btn')],
    btnStartRun: document.getElementById('btnStartRun'),
    chkTimerEnabled: document.getElementById('chkTimerEnabled'),
    selCardStyle: document.getElementById('selCardStyle'),
    btnMenuHelp: document.getElementById('btnMenuHelp'),
    btnNewRun: document.getElementById('btnNewRun'),
    btnHelp: document.getElementById('btnHelp'),
    btnPause: document.getElementById('btnPause'),
    hudDiff: document.getElementById('hudDiff'),
    hudLevel: document.getElementById('hudLevel'),
    hudTime: document.getElementById('hudTime'),
    board: document.getElementById('board'),
    toast: document.getElementById('toast'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlayTitle'),
    overlayBody: document.getElementById('overlayBody'),
    overlayPrimary: document.getElementById('overlayPrimary'),
    overlaySecondary: document.getElementById('overlaySecondary'),
  };

  let state = null;

  function makeInitialState(){
    return {
      phase: PHASE.MENU,
      difficulty: 'easy',
      timerEnabled: true,
      cardStyleId: 'classico',
      cardStyleFolder: CFG.defaultCardFolder,
      levelIndex: 0,
      rows: 0,
      cols: 0,
      totalPairs: 0,
      matchedPairs: 0,
      cards: [],
      firstPick: null,
      secondPick: null,
      lock: false,
      levelTimeSec: 0,
      remainingMs: 0,
      timerHandle: null,
      levelTimesMs: [],
      levelStartedAt: 0,
    };
  }

  function showScreen(which){
    const isMenu = which === 'menu';
    UI.screenMenu.classList.toggle('is-hidden', !isMenu);
    UI.screenGame.classList.toggle('is-hidden', isMenu);
  }

  function getCardStyles(){
    const styles = Array.isArray(window.CARD_STYLES) && window.CARD_STYLES.length
      ? window.CARD_STYLES
      : CFG.fallbackCardStyles;

    return styles
      .filter(style => style && style.id && style.label && style.folder)
      .map(style => ({
        id: String(style.id),
        label: String(style.label),
        folder: String(style.folder),
        count: Math.max(1, Math.min(Number(style.count) || CFG.ASSET_POOL.length, CFG.ASSET_POOL.length)),
        isDefault: Boolean(style.isDefault),
      }));
  }

  function getDefaultCardStyle(){
    const styles = getCardStyles();
    return styles.find(style => style.isDefault) || styles[0];
  }

  function getCardStyleById(styleId){
    const styles = getCardStyles();
    return styles.find(style => style.id === styleId) || getDefaultCardStyle();
  }

  function populateCardStyleSelect(){
    if(!UI.selCardStyle) return;

    const styles = getCardStyles();
    UI.selCardStyle.innerHTML = '';

    styles.forEach(style => {
      const opt = document.createElement('option');
      opt.value = style.id;
      opt.textContent = style.label;
      UI.selCardStyle.appendChild(opt);
    });

    const defaultStyle = getDefaultCardStyle();
    UI.selCardStyle.value = defaultStyle.id;
  }

  function applySelectedCardStyle(){
    const defaultStyle = getDefaultCardStyle();
    const selectedId = UI.selCardStyle?.value || defaultStyle.id;
    const selectedStyle = getCardStyleById(selectedId);

    state.cardStyleId = selectedStyle.id;
    state.cardStyleFolder = selectedStyle.folder;

    if(UI.selCardStyle && UI.selCardStyle.value !== selectedStyle.id){
      UI.selCardStyle.value = selectedStyle.id;
    }
  }

  function setDifficulty(diff){
    state.difficulty = diff;
    UI.segBtns.forEach(btn => {
      const active = btn.dataset.diff === diff;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function formatTime(ms){
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
  }

  function toast(msg){
    UI.toast.textContent = msg;
    UI.toast.classList.remove('is-hidden');
    window.clearTimeout(UI.toast._t);
    UI.toast._t = window.setTimeout(() => UI.toast.classList.add('is-hidden'), CFG.toastMs);
  }

  function openOverlay({title, body, primaryText='OK', secondaryText=null, onPrimary=null, onSecondary=null}){
    UI.overlayTitle.textContent = title;
    UI.overlayBody.innerHTML = body;
    UI.overlayPrimary.textContent = primaryText;

    UI.overlaySecondary.classList.toggle('is-hidden', !secondaryText);
    if(secondaryText) UI.overlaySecondary.textContent = secondaryText;

    UI.overlay.classList.remove('is-hidden');
    UI.overlay.setAttribute('aria-hidden','false');

    UI.overlayPrimary.onclick = () => {
      closeOverlay();
      if(onPrimary) onPrimary();
    };
    UI.overlaySecondary.onclick = () => {
      closeOverlay();
      if(onSecondary) onSecondary();
    };
  }

  function showInstructions(){
    openOverlay({
      title: 'Istruzioni',
      body: `Tocca due carte per trovare una coppia.<br>
             Se sono diverse si richiudono dopo 1 secondo.<br><br>
             <b>Obiettivo:</b> completa il livello prima che scada il tempo.`,
      primaryText: 'OK'
    });
  }

  function closeOverlay(){
    UI.overlay.classList.add('is-hidden');
    UI.overlay.setAttribute('aria-hidden','true');
    UI.overlayPrimary.onclick = null;
    UI.overlaySecondary.onclick = null;
  }

  function computeBaseTimeSec(difficulty){
    const cfg = CFG.timerByDifficulty[difficulty] ?? CFG.timerByDifficulty.easy;
    return cfg.baseSec;
  }

  function getBonusPerMatchSec(difficulty){
    const cfg = CFG.timerByDifficulty[difficulty] ?? CFG.timerByDifficulty.easy;
    return cfg.bonusPerMatchSec;
  }

  function shuffle(arr){
    for(let i = arr.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function makePlaceholderDataUri(label){
    const bg1 = 'rgba(255,255,255,0.18)';
    const bg2 = 'rgba(0,0,0,0.12)';
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="${bg1}"/>
            <stop offset="1" stop-color="${bg2}"/>
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="512" height="512" rx="38" fill="url(#g)"/>
        <text x="50%" y="52%" text-anchor="middle" dominant-baseline="middle"
              font-family="system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial"
              font-size="120" font-weight="900" fill="rgba(255,255,255,0.92)">
          ${label}
        </text>
      </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function getActiveAssetPool(){
    const selectedStyle = getCardStyleById(state?.cardStyleId);
    const count = selectedStyle?.count || CFG.ASSET_POOL.length;
    return CFG.ASSET_POOL.slice(0, count);
  }

  function getCardImageSrc(cardKey){
    if(CFG.usePlaceholders || !CFG.ASSET_POOL.length){
      return makePlaceholderDataUri(String(cardKey));
    }

    const pool = getActiveAssetPool();
    if(!pool.length){
      return makePlaceholderDataUri(String(cardKey));
    }

    const idx = cardKey - 1;
    const fileName = pool[idx] || pool[idx % pool.length];
    return `./assets/${state.cardStyleFolder}/${fileName}`;
  }

  function buildDeck(rows, cols){
    const total = rows * cols;
    if(total % 2 !== 0) throw new Error('Griglia con numero dispari: ' + total);

    const pairs = total / 2;
    const pool = getActiveAssetPool();

    if(pool.length < pairs){
      throw new Error('La categoria selezionata non ha abbastanza immagini per questo livello.');
    }

    const keys = [];
    for(let k = 1; k <= pairs; k++) keys.push(k);

    const deckKeys = shuffle([...keys, ...keys]);

    return {
      pairs,
      cards: deckKeys.map((key, idx) => ({ id: idx, key, flipped: false, matched: false }))
    };
  }

  function renderHUD(){
    const meta = window.LEVELS[state.difficulty];
    UI.hudDiff.textContent = meta?.label ?? state.difficulty;
    UI.hudLevel.textContent = String(state.levelIndex + 1) + ' / ' + String(meta.levels.length);
    UI.hudTime.textContent = state.timerEnabled ? formatTime(state.remainingMs) : '∞';
    UI.btnPause.disabled = !state.timerEnabled;
    UI.btnPause.textContent = (state.phase === PHASE.PAUSED) ? 'Riprendi' : 'Pausa';
  }

  function renderBoard(){
    UI.board.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;
    UI.board.innerHTML = '';

    const frag = document.createDocumentFragment();

    for(const c of state.cards){
      const card = document.createElement('div');
      card.className = 'card' + (c.flipped ? ' is-flipped' : '') + (c.matched ? ' is-matched' : '');
      card.dataset.id = String(c.id);

      const btn = document.createElement('button');
      btn.className = 'card-btn';
      btn.type = 'button';
      btn.setAttribute('aria-label', 'Carta');
      btn.disabled = c.matched;
      btn.addEventListener('click', () => onCardClick(c.id));

      const inner = document.createElement('div');
      inner.className = 'card-inner';

      const back = document.createElement('div');
      back.className = 'face back';
      back.textContent = 'G';

      const front = document.createElement('div');
      front.className = 'face front';
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = getCardImageSrc(c.key);
      front.appendChild(img);

      inner.appendChild(back);
      inner.appendChild(front);
      btn.appendChild(inner);
      card.appendChild(btn);
      frag.appendChild(card);
    }

    UI.board.appendChild(frag);
  }

  function setCardVisual(id, {flipped=null, matched=null}){
    const el = UI.board.querySelector(`.card[data-id="${id}"]`);
    if(!el) return;
    if(flipped !== null) el.classList.toggle('is-flipped', flipped);
    if(matched !== null){
      el.classList.toggle('is-matched', matched);
      const btn = el.querySelector('.card-btn');
      if(btn) btn.disabled = matched;
    }
  }

  function stopTimer(){
    if(state.timerHandle){
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function beginTimer(){
    stopTimer();

    if(!state.timerEnabled){
      renderHUD();
      return;
    }

    let last = performance.now();

    state.timerHandle = setInterval(() => {
      const now = performance.now();

      if(state.phase !== PHASE.PLAYING){
        last = now;
        return;
      }

      const dt = now - last;
      last = now;

      state.remainingMs -= dt;
      if(state.remainingMs <= 0){
        state.remainingMs = 0;
        renderHUD();
        onTimeOut();
        return;
      }
      renderHUD();
    }, 120);
  }

  function startLevel(){
    const meta = window.LEVELS[state.difficulty];
    const lvl = meta.levels[state.levelIndex];

    state.rows = lvl.rows;
    state.cols = lvl.cols;

    let deck;
    try {
      deck = buildDeck(state.rows, state.cols);
    } catch (err) {
      openOverlay({
        title: 'Categoria non disponibile',
        body: String(err.message || err),
        primaryText: 'OK',
        onPrimary: () => showScreen('menu')
      });
      state.phase = PHASE.MENU;
      return;
    }

    state.totalPairs = deck.pairs;
    state.cards = deck.cards;

    state.matchedPairs = 0;
    state.firstPick = null;
    state.secondPick = null;
    state.lock = false;

    state.levelTimeSec = computeBaseTimeSec(state.difficulty);
    state.remainingMs = state.levelTimeSec * 1000;

    renderBoard();
    renderHUD();

    state.phase = PHASE.READY;
    openOverlay({
      title: `Livello ${state.levelIndex + 1}`,
      body: state.timerEnabled
        ? `Trova <b>${state.totalPairs}</b> coppie prima che scada il tempo.`
        : `Trova <b>${state.totalPairs}</b> coppie con calma, senza limite di tempo.`,
      primaryText: 'Inizia',
      onPrimary: () => {
        state.levelStartedAt = performance.now();
        state.phase = PHASE.PLAYING;
        beginTimer();
        renderHUD();
      }
    });
  }

  function pauseGame(){
    if(!state.timerEnabled) return;
    if(state.phase !== PHASE.PLAYING) return;
    state.phase = PHASE.PAUSED;
    renderHUD();
    openOverlay({
      title: 'Pausa',
      body: 'Timer fermo. Quando riprendi, si continua da qui.',
      primaryText: 'Riprendi',
      secondaryText: 'Nuova partita',
      onPrimary: () => { state.phase = PHASE.PLAYING; renderHUD(); },
      onSecondary: () => newRun()
    });
  }

  function onTimeOut(){
    stopTimer();
    state.phase = PHASE.GAME_OVER;
    openOverlay({
      title: 'Tempo scaduto',
      body: `Hai trovato <b>${state.matchedPairs}</b> su <b>${state.totalPairs}</b> coppie.`,
      primaryText: 'Riprova livello',
      secondaryText: 'Nuova partita',
      onPrimary: () => startLevel(),
      onSecondary: () => newRun()
    });
  }

  function onCardClick(cardId){
    if(state.phase !== PHASE.PLAYING) return;
    if(state.lock) return;

    const c = state.cards[cardId];
    if(!c || c.matched || c.flipped) return;

    c.flipped = true;
    setCardVisual(cardId, {flipped: true});

    if(state.firstPick === null){
      state.firstPick = cardId;
      return;
    }

    if(state.secondPick === null){
      state.secondPick = cardId;
      checkMatch();
    }
  }

  function checkMatch(){
    if(state.firstPick === null || state.secondPick === null) return;

    const a = state.cards[state.firstPick];
    const b = state.cards[state.secondPick];
    if(!a || !b) return;

    state.lock = true;
    const isMatch = a.key === b.key;

    if(isMatch){
      a.matched = true;
      b.matched = true;
      state.matchedPairs += 1;

      if(state.timerEnabled){
        state.remainingMs += getBonusPerMatchSec(state.difficulty) * 1000;
      }
      renderHUD();
      setCardVisual(a.id, {matched: true});
      setCardVisual(b.id, {matched: true});

      state.firstPick = null;
      state.secondPick = null;
      state.lock = false;

      if(state.matchedPairs >= state.totalPairs){
        onLevelComplete();
      }
    }else{
      setTimeout(() => {
        a.flipped = false;
        b.flipped = false;
        setCardVisual(a.id, {flipped: false});
        setCardVisual(b.id, {flipped: false});

        state.firstPick = null;
        state.secondPick = null;
        state.lock = false;
      }, CFG.mismatchCloseMs);
    }
  }

  function onLevelComplete(){
    stopTimer();
    state.phase = PHASE.LEVEL_COMPLETE;

    const elapsed = performance.now() - state.levelStartedAt;
    state.levelTimesMs[state.levelIndex] = elapsed;

    openOverlay({
      title: 'Livello completato',
      body: `Tempo: <b>${formatTime(elapsed)}</b><br/>Vai al livello successivo.`,
      primaryText: 'Avanti',
      onPrimary: () => {
        const meta = window.LEVELS[state.difficulty];
        if(state.levelIndex + 1 >= meta.levels.length){
          onRunComplete();
        }else{
          state.levelIndex += 1;
          startLevel();
        }
      }
    });
  }

  function onRunComplete(){
    state.phase = PHASE.RUN_COMPLETE;

    const total = state.levelTimesMs.reduce((acc, v) => acc + (v || 0), 0);
    const meta = window.LEVELS[state.difficulty];

    const rows = state.levelTimesMs.map((t, i) => {
      const lvl = meta.levels[i];
      return `<div style="display:flex;justify-content:space-between;gap:10px;">
        <span>Livello ${i+1} (${lvl.rows}×${lvl.cols})</span><b>${formatTime(t)}</b>
      </div>`;
    }).join('');

    openOverlay({
      title: 'Congratulazioni! Hai vinto!',
      body: `${rows}<hr style="border:0;border-top:1px solid rgba(255,255,255,.12);margin:10px 0;">
             <div style="display:flex;justify-content:space-between;gap:10px;">
               <span>Tempo totale</span><b>${formatTime(total)}</b>
             </div>`,
      primaryText: 'Nuova partita',
      secondaryText: 'Chiudi',
      onPrimary: () => newRun(),
      onSecondary: () => {
        toast('Partita conclusa. Puoi avviarne un\'altra.');
        state.phase = PHASE.READY;
        renderHUD();
      }
    });
  }

  function newRun(){
    stopTimer();
    state.levelIndex = 0;
    state.levelTimesMs = [];
    showScreen('menu');
    state.phase = PHASE.MENU;
  }

  function startRun(){
    state.timerEnabled = UI.chkTimerEnabled ? UI.chkTimerEnabled.checked : true;
    applySelectedCardStyle();
    showScreen('game');
    const meta = window.LEVELS[state.difficulty];
    if(!meta) throw new Error('Difficoltà non valida: ' + state.difficulty);
    state.levelIndex = 0;
    state.levelTimesMs = [];
    startLevel();
  }

  function bindUI(){
    UI.segBtns.forEach(btn => btn.addEventListener('click', () => setDifficulty(btn.dataset.diff)));
    UI.btnStartRun.addEventListener('click', startRun);

    UI.btnNewRun.addEventListener('click', () => {
      openOverlay({
        title: 'Nuova partita',
        body: 'Vuoi tornare al menu e ricominciare?',
        primaryText: 'Sì',
        secondaryText: 'No',
        onPrimary: () => newRun()
      });
    });

    UI.btnHelp.addEventListener('click', showInstructions);

    if(UI.btnMenuHelp){
      UI.btnMenuHelp.addEventListener('click', showInstructions);
    }

    UI.btnPause.addEventListener('click', () => {
      if(state.phase === PHASE.PAUSED){
        toast('Sei già in pausa.');
        return;
      }
      pauseGame();
    });

    document.addEventListener('visibilitychange', () => {
      if(document.hidden && state && state.phase === PHASE.PLAYING){
        pauseGame();
      }
    });
  }

  function boot(){
    if(!window.LEVELS){
      console.error('levels.js non caricato');
      return;
    }

    state = makeInitialState();
    populateCardStyleSelect();
    applySelectedCardStyle();
    setDifficulty(state.difficulty);
    showScreen('menu');
    bindUI();
  }

  boot();
})();
