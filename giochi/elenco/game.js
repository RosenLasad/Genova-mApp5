(function () {
  'use strict';

  const { CATEGORIES, CARDS, DEFAULTS } = window.GG_ABBINA;

  const $ = (sel) => document.querySelector(sel);
  const screenMenu = $('#screenMenu');
  const screenGame = $('#screenGame');
  const screenResult = $('#screenResult');

  const btnStart = $('#btnStart');
  const btnHome = $('#btnHome');
  const btnBackToMenu = $('#btnBackToMenu');

  const categoryGrid = $('#categoryGrid');
  const difficultySelect = $('#difficultySelect');
  const timerToggle = $('#timerToggle');

  const namesList = $('#namesList');
  const cardImage = $('#cardImage');
  const btnSkip = $('#btnSkip');

  // Confirm exit modal
  const confirmModal = $('#confirmModal');
  const btnConfirmCancel = $('#btnConfirmCancel');
  const btnConfirmExit = $('#btnConfirmExit');

  const toast = $('#toast');

  const hudRound = $('#hudRound');
  const hudScore = $('#hudScore');
  const hudStreak = $('#hudStreak');
  const hudWrong = $('#hudWrong');
  const hudSkips = $('#hudSkips');
  const timerChip = $('#timerChip');
  const hudTime = $('#hudTime');

  const resScore = $('#resScore');
  const resCorrect = $('#resCorrect');
  const resWrong = $('#resWrong');
  const resSkips = $('#resSkips');

  const STORAGE_SETTINGS_KEY = 'gg_abbinamenti_settings_v1';
  const STORAGE_STATE_KEY = 'gg_abbinamenti_state_v1';

  // ---------- helpers ----------
  function showScreen(which) {
    for (const el of [screenMenu, screenGame, screenResult]) el.classList.remove('screen--active');
    which.classList.add('screen--active');
  }

  function currentScreenKey() {
    if (screenGame.classList.contains('screen--active')) return 'game';
    if (screenResult.classList.contains('screen--active')) return 'result';
    return 'menu';
  }

  function showToast(msg, ms = 900) {
    toast.textContent = msg;
    toast.hidden = false;
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => (toast.hidden = true), ms);
  }

  // ---------- modal (exit confirmation) ----------
  let _pausedForModal = false;

  function openConfirmExit() {
    if (!confirmModal) return;
    // pause timer if running
    if (timer.enabled && timer.handle) {
      stopTimer();
      _pausedForModal = true;
    } else {
      _pausedForModal = false;
    }
    confirmModal.hidden = false;
    confirmModal.setAttribute('aria-hidden', 'false');
  }

  function closeConfirmExit({ resume = true } = {}) {
    if (!confirmModal) return;
    confirmModal.hidden = true;
    confirmModal.setAttribute('aria-hidden', 'true');
    if (resume && _pausedForModal) {
      // resume timer with remaining time
      startRoundTimer(() => {
        showToast('Tempo scaduto!');
        endRound(false);
      });
    }
    _pausedForModal = false;
  }

  function exitToMenuAndCloseMatch() {
    // Close match: clear state and stop timer, then go menu
    stopTimer();
    state = null;
    timer.enabled = !!timerToggle.checked;
    timer.remaining = DEFAULTS.timerSeconds;
    showScreen(screenMenu);
    clearState();     // remove saved match
    persist();        // persist menu settings only
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function safeJsonParse(s) {
    try { return JSON.parse(s); } catch { return null; }
  }

  // Build a fast lookup for cards by id
  const CARD_BY_ID = (() => {
    const map = new Map();
    for (const list of Object.values(CARDS)) {
      for (const card of list) map.set(card.id, card);
    }
    return map;
  })();

  function getAllCardsForCategory(categoryKey) {
    if (categoryKey === 'misto') {
      return Object.values(CARDS).flat();
    }
    return CARDS[categoryKey] ?? [];
  }

  function getCardSrc(categoryKey, card) {
    // ids are like "cibo_xxx" so we can infer the folder reliably in misto
    const prefix = String(card.id).split('_')[0];
    const catKey = (prefix && CATEGORIES[prefix]) ? prefix : categoryKey;
    const dir = CATEGORIES[catKey]?.dir;
    return dir ? `${dir}/${card.file}` : card.file;
  }

  function saveSettings(settings) {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  }
  function loadSettings() {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    return raw ? safeJsonParse(raw) : null;
  }

  function saveState(payload) {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(payload));
  }
  function loadState() {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    return raw ? safeJsonParse(raw) : null;
  }
  function clearState() {
    localStorage.removeItem(STORAGE_STATE_KEY);
  }

  function buildCategoryUI(selectedKey) {
    categoryGrid.innerHTML = '';
    for (const [key, meta] of Object.entries(CATEGORIES)) {
      const btn = document.createElement('button');
      btn.className = 'pill';
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(key === selectedKey));
      btn.textContent = meta.label;

      btn.addEventListener('click', () => {
        for (const el of categoryGrid.querySelectorAll('.pill')) el.setAttribute('aria-checked', 'false');
        btn.setAttribute('aria-checked', 'true');
        persist(); // persist menu selection
      });

      btn.dataset.key = key;
      categoryGrid.appendChild(btn);
    }
  }

  function getSelectedCategoryKey() {
    const selected = categoryGrid.querySelector('.pill[aria-checked="true"]');
    return selected?.dataset?.key ?? 'cibo';
  }

  // ---------- timer ----------
  let timer = {
    enabled: false,
    remaining: DEFAULTS.timerSeconds,
    handle: null,
  };

  function stopTimer() {
    if (timer.handle) window.clearInterval(timer.handle);
    timer.handle = null;
  }

  function startRoundTimer(onTimeout) {
    stopTimer();
    hudTime.textContent = formatTime(timer.remaining);
    timerChip.hidden = !timer.enabled;

    if (!timer.enabled) return;

    timer.handle = window.setInterval(() => {
      timer.remaining -= 1;
      hudTime.textContent = formatTime(Math.max(0, timer.remaining));
      persist(); // keep remaining time updated
      if (timer.remaining <= 0) {
        stopTimer();
        onTimeout?.();
      }
    }, 1000);
  }

  // ---------- game state ----------
  let state = null;

  function initMatch(settings) {
    state = {
      settings,
      roundIndex: 1,
      score: 0,
      streak: 0,
      correct: 0,
      wrong: 0,
      skips: 0,
      usedIds: new Set(),
      round: null,
    };
  }

  function pickRoundCards(pool, count, usedIds) {
    const available = pool.filter(c => !usedIds.has(c.id));
    const source = available.length >= count ? available : pool;
    const chosen = shuffle(source).slice(0, count);
    for (const c of chosen) usedIds.add(c.id);
    return chosen;
  }

  function startRound() {
    const { categoryKey, difficultyKey } = state.settings;
    const pool = getAllCardsForCategory(categoryKey);
    const choiceCount = DEFAULTS.difficulties[difficultyKey].choices;

    const cards = pickRoundCards(pool, choiceCount, state.usedIds);
    const queue = shuffle(cards.map(c => c.id));

    state.round = {
      cards,
      remaining: new Set(queue),
      queue,
      currentId: queue[0],
    };

    // reset timer for a new round
    timer.remaining = DEFAULTS.timerSeconds;

    renderRoundUI();
    startRoundTimer(() => {
      showToast('Tempo scaduto!');
      endRound(false);
    });

    persist();
  }

  function renderRoundUI() {
    hudRound.textContent = String(state.roundIndex);
    hudScore.textContent = String(state.score);
    hudStreak.textContent = String(state.streak);
    hudWrong.textContent = String(state.wrong);
    hudSkips.textContent = String(state.skips);

    timerChip.hidden = !timer.enabled;
    if (timer.enabled) hudTime.textContent = formatTime(timer.remaining);

    namesList.innerHTML = '';
    for (const card of state.round.cards) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nameBtn';
      btn.textContent = card.name;
      btn.dataset.id = card.id;
      btn.addEventListener('click', () => onNameClick(btn.dataset.id));
      li.appendChild(btn);
      namesList.appendChild(li);
    }

    // mark solved if resuming
    for (const card of state.round.cards) {
      if (!state.round.remaining.has(card.id)) markDone(card.id);
    }

    setCurrentCard(state.round.currentId, true);
    updateSkipButton();
  }

  function updateSkipButton() {
    btnSkip.disabled = (state.score < Math.abs(DEFAULTS.scoring.skip));
  }

  function setCurrentCard(cardId, immediate = false) {
    const card = state.round.cards.find(c => c.id === cardId);
    if (!card) return;

    const src = getCardSrc(state.settings.categoryKey, card);

    if (immediate) {
      cardImage.src = src;
      cardImage.classList.remove('is-fading');
      return;
    }

    cardImage.classList.add('is-fading');
    window.setTimeout(() => {
      cardImage.src = src;
      cardImage.classList.remove('is-fading');
    }, 140);
  }

  function cssEscape(s) {
    // minimal escape for attribute selectors
    return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function markDone(cardId) {
    const btn = namesList.querySelector(`.nameBtn[data-id="${cssEscape(cardId)}"]`);
    if (!btn) return;
    btn.classList.add('is-done');
    btn.disabled = true;
  }

  function flashWrong(cardId) {
    const btn = namesList.querySelector(`.nameBtn[data-id="${cssEscape(cardId)}"]`);
    if (!btn) return;
    btn.classList.add('is-wrong');
    window.setTimeout(() => btn.classList.remove('is-wrong'), 900);
  }

  function applyCorrectScoring() {
    state.score += DEFAULTS.scoring.correct;
    state.streak += 1;

    if (state.streak % 5 === 0) state.score += DEFAULTS.scoring.streak5;
    else if (state.streak % 3 === 0) state.score += DEFAULTS.scoring.streak3;

    state.correct += 1;
  }

  function applyWrongScoring() {
    state.score += DEFAULTS.scoring.wrong;
    state.streak = 0;
    state.wrong += 1;
  }

  function applySkipScoring() {
    state.score += DEFAULTS.scoring.skip;
    state.streak = 0;
    state.skips += 1;
  }

  function removeSolvedFromFront() {
    while (state.round.queue.length && !state.round.remaining.has(state.round.queue[0])) {
      state.round.queue.shift();
    }
    state.round.currentId = state.round.queue[0];
  }

  function rescoreHUD() {
    hudScore.textContent = String(state.score);
    hudStreak.textContent = String(state.streak);
    hudWrong.textContent = String(state.wrong);
    hudSkips.textContent = String(state.skips);
    updateSkipButton();
  }

  function onNameClick(clickedId) {
    const currentId = state.round.currentId;
    if (!currentId) return;

    if (clickedId === currentId) {
      applyCorrectScoring();
      markDone(currentId);
      state.round.remaining.delete(currentId);

      state.round.queue.shift();
      removeSolvedFromFront();

      rescoreHUD();
      persist();

      if (!state.round.currentId) {
        endRound(true);
        return;
      }
      setCurrentCard(state.round.currentId, false);
    } else {
      applyWrongScoring();
      flashWrong(clickedId);
      rescoreHUD();
      persist();
    }
  }

  function onSkip() {
    const currentId = state.round.currentId;
    if (!currentId) return;
    if (state.score < Math.abs(DEFAULTS.scoring.skip)) {
      showToast('Punti insufficienti per lo skip');
      return;
    }
    applySkipScoring();

    const cur = state.round.queue.shift();
    state.round.queue.push(cur);
    removeSolvedFromFront();

    rescoreHUD();
    persist();

    if (state.round.currentId) setCurrentCard(state.round.currentId, false);
  }

  function endRound(completedAll) {
    stopTimer();
    if (completedAll) showToast('Round completato!', 850);

    if (state.roundIndex >= DEFAULTS.roundsPerMatch) {
      endMatch();
      return;
    }

    state.roundIndex += 1;
    state.streak = 0;
    startRound();
  }

  function endMatch() {
    stopTimer();
    resScore.textContent = String(state.score);
    resCorrect.textContent = String(state.correct);
    resWrong.textContent = String(state.wrong);
    resSkips.textContent = String(state.skips);
    showScreen(screenResult);
    persist();
  }

  function startGameFromMenu() {
    const categoryKey = getSelectedCategoryKey();
    const difficultyKey = difficultySelect.value;
    timer.enabled = !!timerToggle.checked;

    const settings = { categoryKey, difficultyKey, timerEnabled: timer.enabled };
    saveSettings(settings);

    initMatch(settings);
    showScreen(screenGame);
    startRound();
  }

  function backToMenu() {
    stopTimer();
    showScreen(screenMenu);
    // Keep state so user can resume; if you want "exit match" clearState() here.
    persist();
  }

  // ---------- persistence ----------
  function persist() {
    // Always persist menu selections too
    const menuSettings = {
      categoryKey: getSelectedCategoryKey(),
      difficultyKey: difficultySelect.value,
      timerEnabled: !!timerToggle.checked,
    };
    saveSettings(menuSettings);

    const payload = {
      v: 1,
      savedAt: Date.now(),
      screen: currentScreenKey(),
      menu: menuSettings,
      timer: { enabled: timer.enabled, remaining: timer.remaining },
      state: state ? {
        settings: state.settings,
        roundIndex: state.roundIndex,
        score: state.score,
        streak: state.streak,
        correct: state.correct,
        wrong: state.wrong,
        skips: state.skips,
        usedIds: Array.from(state.usedIds),
        round: state.round ? {
          cardIds: state.round.cards.map(c => c.id),
          remainingIds: Array.from(state.round.remaining),
          queue: state.round.queue.slice(),
          currentId: state.round.currentId,
        } : null,
      } : null,
    };
    saveState(payload);
  }

  function restoreFromStorage() {
    const saved = loadState();
    if (!saved || saved.v !== 1) return false;

    // restore menu selections first
    const menu = saved.menu || loadSettings() || null;
    const defaultCategory = menu?.categoryKey ?? 'cibo';
    const defaultDifficulty = menu?.difficultyKey ?? 'easy';
    const defaultTimer = menu?.timerEnabled ?? false;

    buildCategoryUI(defaultCategory);
    // set selection
    for (const el of categoryGrid.querySelectorAll('.pill')) el.setAttribute('aria-checked', 'false');
    const pill = categoryGrid.querySelector(`.pill[data-key="${cssEscape(defaultCategory)}"]`);
    if (pill) pill.setAttribute('aria-checked', 'true');

    difficultySelect.value = defaultDifficulty;
    timerToggle.checked = defaultTimer;

    // if no game state, just show menu
    if (!saved.state) {
      showScreen(screenMenu);
      return true;
    }

    // restore main state
    const st = saved.state;
    initMatch(st.settings);
    state.roundIndex = st.roundIndex;
    state.score = st.score;
    state.streak = st.streak;
    state.correct = st.correct;
    state.wrong = st.wrong;
    state.skips = st.skips;
    state.usedIds = new Set(st.usedIds || []);

    // restore timer
    timer.enabled = !!saved.timer?.enabled;
    timer.remaining = Number(saved.timer?.remaining ?? DEFAULTS.timerSeconds);

    // if timer enabled, account for elapsed time since save
    if (timer.enabled && typeof saved.savedAt === 'number') {
      const elapsed = Math.floor((Date.now() - saved.savedAt) / 1000);
      timer.remaining = Math.max(0, timer.remaining - elapsed);
    }

    if (st.round) {
      const cardObjs = (st.round.cardIds || []).map(id => CARD_BY_ID.get(id)).filter(Boolean);
      state.round = {
        cards: cardObjs,
        remaining: new Set(st.round.remainingIds || []),
        queue: (st.round.queue || []).slice(),
        currentId: st.round.currentId || (st.round.queue?.[0] ?? null),
      };
      // If current is solved, clean up
      removeSolvedFromFront();
    }

    // route to the right screen
    if (saved.screen === 'result') {
      // re-fill results
      resScore.textContent = String(state.score);
      resCorrect.textContent = String(state.correct);
      resWrong.textContent = String(state.wrong);
      resSkips.textContent = String(state.skips);
      showScreen(screenResult);
      return true;
    }

    if (saved.screen === 'game' && state.round) {
      showScreen(screenGame);
      renderRoundUI();

      // If timer ran out while closed, end round immediately
      if (timer.enabled && timer.remaining <= 0) {
        showToast('Tempo scaduto!');
        endRound(false);
        return true;
      }

      startRoundTimer(() => {
        showToast('Tempo scaduto!');
        endRound(false);
      });

      showToast('Ripreso da dove eri rimasto', 1100);
      return true;
    }

    showScreen(screenMenu);
    return true;
  }

  // ---------- events ----------
  btnStart.addEventListener('click', startGameFromMenu);
  btnHome.addEventListener('click', () => {
    // If a match is in progress, ask confirmation (closing the match)
    if (currentScreenKey() === 'game' && state) {
      openConfirmExit();
      return;
    }
    backToMenu();
  });
  btnBackToMenu.addEventListener('click', () => {
    // End of match; return to menu and clear saved match state
    showScreen(screenMenu);
    stopTimer();
    state = null;
    timer.enabled = !!timerToggle.checked;
    timer.remaining = DEFAULTS.timerSeconds;
    clearState();
    persist(); // persists menu only
  });
  btnSkip.addEventListener('click', onSkip);

  // Modal events
  if (confirmModal) {
    btnConfirmCancel?.addEventListener('click', () => closeConfirmExit({ resume: true }));
    btnConfirmExit?.addEventListener('click', () => { closeConfirmExit({ resume: false }); exitToMenuAndCloseMatch(); });
    // close on backdrop click
    confirmModal.addEventListener('click', (e) => {
      const t = e.target;
      if (t && t.dataset && t.dataset.close === '1') closeConfirmExit({ resume: true });
    });
    // esc to close
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !confirmModal.hidden) closeConfirmExit({ resume: true });
    });
  }


  // persist on tab close/refresh
  window.addEventListener('beforeunload', () => {
    // If timer is running, ensure remaining is up-to-date in payload with savedAt
    persist();
  });

  // persist when changing difficulty/timer
  difficultySelect.addEventListener('change', persist);
  timerToggle.addEventListener('change', persist);

  // ---------- init ----------
  (function init() {
    const restored = restoreFromStorage();
    if (restored) return;

    // default init if nothing saved
    const saved = loadSettings();
    const defaultCategory = saved?.categoryKey ?? 'cibo';
    const defaultDifficulty = saved?.difficultyKey ?? 'easy';
    const defaultTimer = saved?.timerEnabled ?? false;

    buildCategoryUI(defaultCategory);
    for (const el of categoryGrid.querySelectorAll('.pill')) el.setAttribute('aria-checked', 'false');
    const pill = categoryGrid.querySelector(`.pill[data-key="${cssEscape(defaultCategory)}"]`);
    if (pill) pill.setAttribute('aria-checked', 'true');

    difficultySelect.value = defaultDifficulty;
    timerToggle.checked = defaultTimer;

    showScreen(screenMenu);
    persist(); // store initial menu state
  })();

})();