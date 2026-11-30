// game.js — Puzzle a scorrimento
// + Ripristino partita via LocalStorage (resume dopo refresh/chiusura)

(() => {
  // ---------- helpers ----------
  const $ = (sel) => document.querySelector(sel);

  function showToast(msg, ms=1400){
    const t = $("#toast");
    t.textContent = msg;
    t.classList.remove("toast--hidden");
    window.clearTimeout(showToast._id);
    showToast._id = window.setTimeout(() => t.classList.add("toast--hidden"), ms);
  }

  function showScreen(id){
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("screen--active"));
    $(id).classList.add("screen--active");
  }

  function openModal(el){ el.classList.remove("modal--hidden"); }
  function closeModal(el){ el.classList.add("modal--hidden"); }

  function formatTime(totalSeconds){
    const s = Math.max(0, Math.floor(totalSeconds));
    const mm = String(Math.floor(s/60)).padStart(2,"0");
    const ss = String(s%60).padStart(2,"0");
    return `${mm}:${ss}`;
  }

  // Throttle semplice (per non scrivere su localStorage ad ogni frame)
  function throttle(fn, waitMs){
    let last = 0;
    let timer = null;
    let latestArgs = null;

    return (...args) => {
      latestArgs = args;
      const now = Date.now();
      const remaining = waitMs - (now - last);

      if (remaining <= 0){
        if (timer){ clearTimeout(timer); timer = null; }
        last = now;
        fn(...latestArgs);
      } else if (!timer){
        timer = setTimeout(() => {
          timer = null;
          last = Date.now();
          fn(...latestArgs);
        }, remaining);
      }
    };
  }

  // ---------- storage keys ----------
  const STORAGE_KEY_SETTINGS = "gdg_puzzle_settings_v1";
  const STORAGE_KEY_RUN      = "gdg_puzzle_run_v1";

  // ---------- state ----------
  const state = {
    inGame: false,
    categoryId: "mix",
    difficultyId: "easy",
    timerEnabled: true,

    // run
    screen: "menu",           // "menu" | "game" | "final"
    rounds: [],
    roundIndex: 0,
    gridSize: 3,
    imageUrl: "",

    // tiles
    tiles: [],        // array of tile ids; empty represented by -1
    emptyIndex: 0,
    solved: [],

    // timing (timer totale partita)
    t0: 0,
    elapsed: 0,
    timerInterval: null,

    // drag
    drag: { active:false, tileId:null, startX:0, startY:0, lastX:0, lastY:0 }
  };

  // ---------- UI refs ----------
  const elCategory = $("#categoryGroup");
  const elDifficulty = $("#difficultyGroup");
  const elTimerToggle = $("#timerToggle");
  const elBtnStart = $("#btnStart");

  const elTopRightBtn = $("#btnTopRight");
  const elTopRightImg = $("#imgTopRight");

  const elScreenMenu = $("#screenMenu");
  const elScreenGame = $("#screenGame");
  const elScreenFinal = $("#screenFinal");

  const elTimerBox = $("#timerBox");
  const elTimerText = $("#timerText");
  const elRoundText = $("#roundText");

  const elBoard = $("#puzzleBoard");
  const elBtnShuffle = $("#btnShuffle");

  const elOverlayWin = $("#overlayWin");
  const elWinTitle = $("#winTitle");
  const elWinBody = $("#winBody");
  const elBtnNextRound = $("#btnNextRound");
  const elBtnToMenuFromWin = $("#btnToMenuFromWin");

  const elFinalText = $("#finalText");
  const elBtnRestart = $("#btnRestart");
  const elBtnBackMenu = $("#btnBackMenu");

  const modalSettings = $("#modalSettings");
  const modalExit = $("#modalExit");
  const btnCloseSettings = $("#btnCloseSettings");
  const btnCloseExit = $("#btnCloseExit");
  const btnExitCancel = $("#btnExitCancel");
  const btnExitConfirm = $("#btnExitConfirm");

  // ---------- build menu pills ----------
  function buildPills(){
    elCategory.innerHTML = "";
    for (const c of PUZZLE_CATEGORIES){
      const b = document.createElement("button");
      b.className = "pill";
      b.type = "button";
      b.textContent = c.label;
      b.setAttribute("role","radio");
      b.dataset.value = c.id;
      elCategory.appendChild(b);
    }

    elDifficulty.innerHTML = "";
    for (const d of PUZZLE_DIFFICULTIES){
      const b = document.createElement("button");
      b.className = "pill";
      b.type = "button";
      b.textContent = d.label;
      b.setAttribute("role","radio");
      b.dataset.value = d.id;
      elDifficulty.appendChild(b);
    }

    elCategory.addEventListener("click", (e) => {
      const pill = e.target.closest(".pill");
      if (!pill) return;
      state.categoryId = pill.dataset.value;
      updatePills();
      persistSettings();
      // cambiata impostazione: invalida la run salvata (evita mismatch)
      clearRun();
    });

    elDifficulty.addEventListener("click", (e) => {
      const pill = e.target.closest(".pill");
      if (!pill) return;
      state.difficultyId = pill.dataset.value;
      updateDifficulty();
      updatePills();
      persistSettings();
      clearRun();
    });
  }

  function updatePills(){
    elCategory.querySelectorAll(".pill").forEach(p => {
      const on = (p.dataset.value === state.categoryId);
      p.setAttribute("aria-checked", on ? "true" : "false");
    });
    elDifficulty.querySelectorAll(".pill").forEach(p => {
      const on = (p.dataset.value === state.difficultyId);
      p.setAttribute("aria-checked", on ? "true" : "false");
    });
    elTimerToggle.checked = !!state.timerEnabled;
  }

  function updateDifficulty(){
    const d = PUZZLE_DIFFICULTIES.find(x => x.id === state.difficultyId) || PUZZLE_DIFFICULTIES[0];
    state.gridSize = d.size;
  }

  // ---------- persistence: settings ----------
  function persistSettings(){
    const payload = {
      categoryId: state.categoryId,
      difficultyId: state.difficultyId,
      timerEnabled: state.timerEnabled,
    };
    try{ localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(payload)); } catch {}
  }

  function loadSettings(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (obj.categoryId) state.categoryId = obj.categoryId;
      if (obj.difficultyId) state.difficultyId = obj.difficultyId;
      if (typeof obj.timerEnabled === "boolean") state.timerEnabled = obj.timerEnabled;
    } catch {}
  }

  // ---------- persistence: run (resume) ----------
  function persistRunNow(){
    const payload = {
      v: 1,
      screen: state.screen,
      inGame: state.inGame,
      categoryId: state.categoryId,
      difficultyId: state.difficultyId,
      timerEnabled: state.timerEnabled,

      rounds: state.rounds,
      roundIndex: state.roundIndex,
      gridSize: state.gridSize,
      imageUrl: state.imageUrl,

      tiles: state.tiles,
      emptyIndex: state.emptyIndex,

      elapsed: state.elapsed,
      savedAt: Date.now()
    };
    try{ localStorage.setItem(STORAGE_KEY_RUN, JSON.stringify(payload)); } catch {}
  }

  const persistRun = throttle(persistRunNow, 500);

  function clearRun(){
    try{ localStorage.removeItem(STORAGE_KEY_RUN); } catch {}
  }

  function loadRun(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY_RUN);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || obj.v !== 1) return null;
      return obj;
    } catch {
      return null;
    }
  }

  // ---------- top-right button mode ----------
  function setTopRightMode(mode){
    // mode: "settings" | "menu"
    if (mode === "settings"){
      elTopRightBtn.title = "Impostazioni";
      elTopRightBtn.setAttribute("aria-label","Impostazioni");
      elTopRightImg.src = "./assets/ui/icon_settings.png";
    } else {
      elTopRightBtn.title = "Menu";
      elTopRightBtn.setAttribute("aria-label","Menu");
      // Icona del menu disponibile anche nell'integrazione Genova mApp.
      elTopRightImg.src = "../images/menu-giochi.svg";
    }
  }

  // ---------- game flow ----------
  function startGame(){
    updateDifficulty();

    const list = buildCategoryImageList(state.categoryId);
    if (!list.length){
      showToast("Nessuna immagine trovata.");
      return;
    }

    // 5 round, senza ripetizioni
    state.rounds = sampleUnique(list, PUZZLE_ROUNDS_PER_GAME);
    state.roundIndex = 0;

    // timing
    state.elapsed = 0;
    stopTimer();
    if (state.timerEnabled){
      startTimer();
    } else {
      elTimerBox.style.display = "none";
      elTimerText.textContent = formatTime(0);
    }

    state.inGame = true;
    state.screen = "game";
    setTopRightMode("menu");
    showScreen("#screenGame");
    hideWinOverlay();

    loadRound(0, { fromResume: false });
    persistRunNow();
  }

  function finishGame(){
    state.inGame = false;
    stopTimer();
    state.screen = "final";
    setTopRightMode("settings");
    showScreen("#screenFinal");

    if (state.timerEnabled){
      elFinalText.textContent = `Hai completato tutti i puzzle in ${formatTime(state.elapsed)}.`;
    } else {
      elFinalText.textContent = "Hai completato tutti i puzzle.";
    }
    persistRunNow();
  }

  function goMenu({ clearSavedRun = false } = {}){
    state.inGame = false;
    stopTimer();
    state.screen = "menu";
    setTopRightMode("settings");
    hideWinOverlay();
    closeModal(modalExit);
    showScreen("#screenMenu");
    if (clearSavedRun) clearRun();
    else persistRunNow();
  }

  // ---------- timer ----------
  function startTimer(){
    elTimerBox.style.display = "";
    state.t0 = performance.now() - state.elapsed*1000;
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = window.setInterval(() => {
      state.elapsed = (performance.now() - state.t0)/1000;
      elTimerText.textContent = formatTime(state.elapsed);
      persistRun();
    }, 250);
  }

  function stopTimer(){
    if (state.timerInterval){
      window.clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    elTimerText.textContent = formatTime(state.elapsed);
    if (!state.timerEnabled){
      elTimerBox.style.display = "none";
    }
  }

  // ---------- puzzle core ----------
  function idxToRC(idx, N){
    return { r: Math.floor(idx / N), c: idx % N };
  }

  function rcToIdx(r,c,N){ return r*N + c; }

  function isAdjacent(idx1, idx2, N){
    const a = idxToRC(idx1,N);
    const b = idxToRC(idx2,N);
    const dr = Math.abs(a.r - b.r);
    const dc = Math.abs(a.c - b.c);
    return (dr + dc) === 1;
  }

  function buildSolvedTiles(N){
    const total = N*N;
    const arr = [];
    for (let i=0; i<total-1; i++) arr.push(i);
    arr.push(-1);
    return arr;
  }

  function buildTileElements(N, imageUrl){
    elBoard.innerHTML = "";
    const boardSize = elBoard.getBoundingClientRect().width;
    const tileSize = boardSize / N;

    for (let tileId=0; tileId < N*N-1; tileId++){
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.dataset.tileId = String(tileId);

      tile.style.width = `${tileSize}px`;
      tile.style.height = `${tileSize}px`;

      tile.style.backgroundImage = `url("${imageUrl}")`;
      tile.style.backgroundSize = `${boardSize}px ${boardSize}px`;

      const correctR = Math.floor(tileId / N);
      const correctC = tileId % N;
      tile.style.backgroundPosition = `${-correctC*tileSize}px ${-correctR*tileSize}px`;

      tile.addEventListener("click", () => {
        if (!state.inGame) return;
        tryMoveTile(tileId);
      });

      tile.addEventListener("pointerdown", (ev) => {
        if (!state.inGame) return;
        state.drag.active = true;
        state.drag.tileId = tileId;
        state.drag.startX = ev.clientX;
        state.drag.startY = ev.clientY;
        state.drag.lastX = ev.clientX;
        state.drag.lastY = ev.clientY;
        tile.setPointerCapture(ev.pointerId);
      });

      tile.addEventListener("pointermove", (ev) => {
        if (!state.drag.active || state.drag.tileId !== tileId) return;
        state.drag.lastX = ev.clientX;
        state.drag.lastY = ev.clientY;
      });

      tile.addEventListener("pointerup", () => {
        if (!state.drag.active || state.drag.tileId !== tileId) return;
        state.drag.active = false;

        const dx = state.drag.lastX - state.drag.startX;
        const dy = state.drag.lastY - state.drag.startY;

        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;

        const dir = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? "right" : "left")
          : (dy > 0 ? "down" : "up");

        tryMoveTileBySwipe(tileId, dir);
      });

      elBoard.appendChild(tile);
    }
  }

  function layoutTiles(){
    const N = state.gridSize;
    const boardSize = elBoard.getBoundingClientRect().width;
    const tileSize = boardSize / N;

    const posByTile = new Map();
    for (let i=0; i<state.tiles.length; i++){
      const id = state.tiles[i];
      if (id === -1) continue;
      posByTile.set(id, i);
    }

    elBoard.querySelectorAll(".tile").forEach(el => {
      const tileId = Number(el.dataset.tileId);
      const idx = posByTile.get(tileId);
      const {r,c} = idxToRC(idx, N);
      const x = c * tileSize;
      const y = r * tileSize;
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
  }

  function shuffleByRandomMoves(moves=200){
    const N = state.gridSize;

    for (let k=0; k<moves; k++){
      const empty = state.emptyIndex;
      const {r,c} = idxToRC(empty,N);
      const candidates = [];
      if (r>0) candidates.push(rcToIdx(r-1,c,N));
      if (r<N-1) candidates.push(rcToIdx(r+1,c,N));
      if (c>0) candidates.push(rcToIdx(r,c-1,N));
      if (c<N-1) candidates.push(rcToIdx(r,c+1,N));

      const pickIdx = candidates[Math.floor(Math.random()*candidates.length)];
      state.tiles[empty] = state.tiles[pickIdx];
      state.tiles[pickIdx] = -1;
      state.emptyIndex = pickIdx;
    }

    if (isSolved()){
      shuffleByRandomMoves(Math.floor(moves/2));
    }
  }

  function isSolved(){
    if (state.tiles.length !== state.solved.length) return false;
    for (let i=0; i<state.tiles.length; i++){
      if (state.tiles[i] !== state.solved[i]) return false;
    }
    return true;
  }

  function tryMoveTile(tileId){
    const N = state.gridSize;
    const tileIndex = state.tiles.indexOf(tileId);
    if (tileIndex < 0) return;

    if (!isAdjacent(tileIndex, state.emptyIndex, N)) return;

    state.tiles[state.emptyIndex] = tileId;
    state.tiles[tileIndex] = -1;
    state.emptyIndex = tileIndex;

    layoutTiles();
    persistRun();
    checkSolvedAfterMove();
  }

  function tryMoveTileBySwipe(tileId, dir){
    const N = state.gridSize;
    const tileIndex = state.tiles.indexOf(tileId);
    if (tileIndex < 0) return;
    const empty = state.emptyIndex;

    const a = idxToRC(tileIndex,N);
    const b = idxToRC(empty,N);

    const ok =
      (dir === "left" && b.r === a.r && b.c === a.c-1) ||
      (dir === "right" && b.r === a.r && b.c === a.c+1) ||
      (dir === "up" && b.c === a.c && b.r === a.r-1) ||
      (dir === "down" && b.c === a.c && b.r === a.r+1);

    if (!ok) return;

    tryMoveTile(tileId);
  }

  function checkSolvedAfterMove(){
    if (!isSolved()) return;

    state.inGame = false;

    window.setTimeout(() => {
      const last = (state.roundIndex === PUZZLE_ROUNDS_PER_GAME-1);
      elWinTitle.textContent = last ? "Complimenti!" : "Bravo!";
      elWinBody.textContent = last
        ? (state.timerEnabled ? `Hai completato l'ultima immagine! Tempo totale: ${formatTime(state.elapsed)}.` : "Hai completato l'ultima immagine!")
        : "Puzzle completato. Pronto per il prossimo?";
      elBtnNextRound.textContent = last ? "Vai ai risultati" : "Prosegui";
      elOverlayWin.classList.remove("overlay--hidden");
      persistRunNow();
    }, 180);
  }

  function hideWinOverlay(){
    elOverlayWin.classList.add("overlay--hidden");
  }

  function loadRound(i, { fromResume } = { fromResume:false }){
    state.roundIndex = i;
    state.imageUrl = state.rounds[i];
    state.gridSize = (PUZZLE_DIFFICULTIES.find(d=>d.id===state.difficultyId)?.size) || 3;

    elRoundText.textContent = `${i+1}/${PUZZLE_ROUNDS_PER_GAME}`;

    const N = state.gridSize;
    state.solved = buildSolvedTiles(N);

    if (!fromResume){
      state.tiles = state.solved.slice();
      state.emptyIndex = state.tiles.length - 1;
    }

    buildTileElements(N, state.imageUrl);

    if (!fromResume){
      shuffleByRandomMoves(N*N*25);
    }

    requestAnimationFrame(() => layoutTiles());

    state.inGame = true;
    persistRunNow();
  }

  // ---------- resume logic ----------
  function isValidRunPayload(p){
    if (!p) return false;
    if (!Array.isArray(p.rounds) || p.rounds.length !== PUZZLE_ROUNDS_PER_GAME) return false;
    if (typeof p.roundIndex !== "number" || p.roundIndex < 0 || p.roundIndex >= PUZZLE_ROUNDS_PER_GAME) return false;
    if (!Array.isArray(p.tiles) || typeof p.emptyIndex !== "number") return false;
    if (!p.imageUrl || typeof p.imageUrl !== "string") return false;
    if (!["menu","game","final"].includes(p.screen)) return false;
    return true;
  }

  function applyRunPayload(p){
    state.screen = p.screen;
    state.categoryId = p.categoryId || state.categoryId;
    state.difficultyId = p.difficultyId || state.difficultyId;
    state.timerEnabled = typeof p.timerEnabled === "boolean" ? p.timerEnabled : state.timerEnabled;

    updateDifficulty();

    state.rounds = p.rounds;
    state.roundIndex = p.roundIndex;
    state.gridSize = p.gridSize || state.gridSize;
    state.imageUrl = p.imageUrl;

    state.elapsed = typeof p.elapsed === "number" ? p.elapsed : 0;

    const N = state.gridSize;
    if (p.tiles.length !== N*N) return false;
    state.tiles = p.tiles.slice();
    state.emptyIndex = p.emptyIndex;

    state.solved = buildSolvedTiles(N);
    return true;
  }

  function resumeIfPossible(){
    const run = loadRun();
    if (!isValidRunPayload(run)) return false;

    const ok = applyRunPayload(run);
    if (!ok) return false;

    updatePills();
    hideWinOverlay();
    closeModal(modalExit);
    closeModal(modalSettings);

    if (state.screen === "menu"){
      setTopRightMode("settings");
      showScreen("#screenMenu");
      stopTimer();
      return true;
    }

    if (state.screen === "final"){
      setTopRightMode("settings");
      showScreen("#screenFinal");
      stopTimer();
      if (state.timerEnabled){
        elFinalText.textContent = `Hai completato tutti i puzzle in ${formatTime(state.elapsed)}.`;
      } else {
        elFinalText.textContent = "Hai completato tutti i puzzle.";
      }
      return true;
    }

    setTopRightMode("menu");
    showScreen("#screenGame");

    stopTimer();
    if (state.timerEnabled) startTimer();
    else { elTimerBox.style.display = "none"; elTimerText.textContent = formatTime(state.elapsed); }

    elRoundText.textContent = `${state.roundIndex+1}/${PUZZLE_ROUNDS_PER_GAME}`;

    requestAnimationFrame(() => {
      loadRound(state.roundIndex, { fromResume: true });
      state.inGame = true;
      persistRunNow();
      showToast("Partita ripristinata");
    });

    return true;
  }

  // ---------- events ----------
  elTimerToggle.addEventListener("change", () => {
    state.timerEnabled = elTimerToggle.checked;
    persistSettings();
    updatePills();
    clearRun();
  });

  elBtnStart.addEventListener("click", startGame);

  elBtnShuffle.addEventListener("click", () => {
    if (!state.inGame) return;
    shuffleByRandomMoves(state.gridSize*state.gridSize*25);
    layoutTiles();
    showToast("Rimescolato!");
    persistRunNow();
  });

  elBtnNextRound.addEventListener("click", () => {
    hideWinOverlay();
    const last = (state.roundIndex === PUZZLE_ROUNDS_PER_GAME-1);
    if (last){
      finishGame();
      return;
    }
    state.inGame = true;
    loadRound(state.roundIndex + 1, { fromResume: false });
  });

  elBtnToMenuFromWin.addEventListener("click", () => {
    hideWinOverlay();
    goMenu({ clearSavedRun: false });
  });

  elBtnRestart.addEventListener("click", () => {
    showScreen("#screenMenu");
    startGame();
  });

  elBtnBackMenu.addEventListener("click", () => goMenu({ clearSavedRun: false }));

  elTopRightBtn.addEventListener("click", () => {
    const menuActive = elScreenMenu.classList.contains("screen--active");
    const gameActive = elScreenGame.classList.contains("screen--active");

    if (menuActive){
      openModal(modalSettings);
      return;
    }
    if (gameActive){
      openModal(modalExit);
      return;
    }
  });

  btnCloseSettings.addEventListener("click", () => closeModal(modalSettings));
  modalSettings.querySelector(".modal-backdrop").addEventListener("click", () => closeModal(modalSettings));

  btnCloseExit.addEventListener("click", () => closeModal(modalExit));
  modalExit.querySelector(".modal-backdrop").addEventListener("click", () => closeModal(modalExit));
  btnExitCancel.addEventListener("click", () => closeModal(modalExit));
  btnExitConfirm.addEventListener("click", () => goMenu({ clearSavedRun: true }));

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (!elScreenGame.classList.contains("screen--active")) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const N = state.gridSize;
      const img = state.imageUrl;
      buildTileElements(N, img);
      layoutTiles();
      persistRun();
    }, 120);
  });

  window.addEventListener("beforeunload", () => {
    if (state.timerEnabled && state.timerInterval){
      state.elapsed = (performance.now() - state.t0)/1000;
    }
    persistRunNow();
  });

  // ---------- init ----------
  loadSettings();
  updateDifficulty();
  buildPills();
  updatePills();
  setTopRightMode("settings");

  const resumed = resumeIfPossible();
  if (!resumed){
    state.screen = "menu";
    stopTimer();
    persistRunNow();
  }
})();
