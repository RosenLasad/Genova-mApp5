/* game.js - logica partita (dado, turni, effetti, quiz) */
(async function(){
  const $ = (sel) => document.querySelector(sel);

  const UI = {
    btnRoll: $("#btnRoll"),
    btnNew: $("#btnNew"),
    turnText: $("#turnText"),
    coinsText: $("#coinsText"),
    diceText: $("#diceText"),
    log: $("#log"),
    squareTitle: $("#squareTitle"),
    squareMeta: $("#squareMeta"),
    squareBody: $("#squareBody"),
    logTitle: $("#logTitle"),

    menu: $("#rdMenu"),
    resume: $("#rdResume"),
    btnStart: $("#btnStart"),
    mode: $("#rdMode"),
    playerCount: $("#playerCount"),
    pawnChoice: $("#pawnChoice"),
    totalSquares: $("#totalSquares"),
    startCoins: $("#startCoins"),

    btnTileContinue: $("#btnTileContinue"),
    btnTileAlt: $("#btnTileAlt"),

    quizModal: $("#quizModal"),
    quizTitle: $("#quizTitle"),
    quizQuestion: $("#quizQuestion"),
    quizOptions: $("#quizOptions"),
    quizFeedback: $("#quizFeedback"),
    btnQuizClose: $("#btnQuizClose"),

btnHelp: $("#btnHelp"),
helpModal: $("#helpModal"),
helpFrame: $("#helpFrame"),
helpBody: $("#helpBody"),
btnHelpClose: $("#btnHelpClose"),


btnZoomIn: $("#btnZoomIn"),
btnZoomOut: $("#btnZoomOut"),
btnFit: $("#btnFit"),

    tileModal: $("#tileModal"),
    tileModalImg: $("#tileModalImg"),
    tileModalCaption: $("#tileModalCaption"),

    tileFlip: $("#tileFlip"),
    tileFlipInner: $("#tileFlipInner"),
    tileBackTitle: $("#tileBackTitle"),
    tileBackText: $("#tileBackText"),
    tileModalHint: $("#tileModalHint"),

    // Dropdown "Turno" (trova pedine)
    btnTurn: $("#btnTurn"),
    turnMenu: $("#turnMenu"),
    turnMenuList: $("#turnMenuList"),
    turnDropdown: $("#turnDropdown"),

  };

  const COLORS = ["#2dd4bf", "#60a5fa", "#f472b6", "#fbbf24"];

  const state = {
  squares: [],
  layout: null,
  total: 80,      // casella ARRIVO (fissa)
  pathLen: 80,    // lunghezza percorso scelta (80/70/63)
  startSquare: 0, // casella di partenza in base al percorso
  players: [],
  current: 0,
  rolling: false,
  logLines: [],
  quizUsed: {},
};

function openHelp(section){
  if(!UI.helpModal) return;

  // Prefer iframe loading: works even when index.html is opened via file://
  // If the iframe isn't present but there's a helpBody div, we inject it.
  const coinsHelp = section === "monete";
  const url = "istruzioni/istruzioni.html?v=2" + (coinsHelp ? "#monete" : "");

  if(UI.helpFrame){
    // ensure correct src (and allow updates if you change the file)
    if(UI.helpFrame.getAttribute("src") !== url){
      UI.helpFrame.setAttribute("src", url);
    }
  }else if(UI.helpBody){
    // fallback: create an iframe inside helpBody
    UI.helpBody.innerHTML = "";
    const fr = document.createElement("iframe");
    fr.className = "help-frame";
    fr.id = "helpFrame";
    fr.src = url;
    fr.title = "Istruzioni Rotta di Genova";
    fr.setAttribute("loading", "lazy");
    UI.helpBody.appendChild(fr);
    UI.helpFrame = fr;
  }

  openModal(UI.helpModal);
  // Riposiziona anche se la guida era già aperta sullo stesso indirizzo.
  try {
    const doc = UI.helpFrame.contentDocument;
    if (coinsHelp) doc?.getElementById("monete")?.scrollIntoView();
    else UI.helpFrame.contentWindow?.scrollTo(0,0);
  } catch (_) { /* In file:// resta disponibile il collegamento all’ancora. */ }
}

if(UI.btnHelp){

  UI.btnHelp.addEventListener("click", openHelp);
}

if(UI.btnHelpClose){
  UI.btnHelpClose.addEventListener("click", () => closeModal(UI.helpModal));
}

// Chiudi "Istruzioni" se clicchi/tocchi fuori dalla card (sul backdrop)
if(UI.helpModal){
  UI.helpModal.addEventListener("pointerdown", (ev) => {
    // agisci solo se il modal è aperto
    if(!UI.helpModal.classList.contains("modal-open")) return;

    const card = UI.helpModal.querySelector(".modal-card");
    // Se il tap è dentro la card, non chiudere
    if(card && card.contains(ev.target)) return;

    // Tap sul backdrop: chiudi
    closeModal(UI.helpModal);
  });
}

// ===== Salvataggio/Caricamento (localStorage) =====
let finished = false, autoTimer, memorySave = null;
const SAVE_KEY = "rotta-di-genova.save.v1";
let _saveTimer = null;

function scheduleSave(){
  clearTimeout(_saveTimer);
  if (!finished && !inMenu()) _saveTimer = setTimeout(saveGame, 150);
}

function exportSave(){
  if(!Array.isArray(state.players) || state.players.length === 0) return null;

  return {
    v: 1,
    t: Date.now(),
    data: {
      pathLen: state.pathLen,
      startSquare: state.startSquare,
      current: state.current,
      players: state.players.map(p => ({
        id: p.id,
        name: p.name,
        isAI: !!p.isAI,
        pos: Number(p.pos) || 0,
        coins: Number(p.coins) || 0,
        skip: Number(p.skip) || 0,
        color: p.color,
        icon: p.icon
      })),
      logLines: Array.isArray(state.logLines) ? state.logLines : [],
      quizUsed: state.quizUsed || {}
    }
  };
}

function saveGame(){
  if (finished || inMenu()) return;
  try{
    const payload = exportSave();
    if(!payload) return;
    memorySave = JSON.parse(JSON.stringify(payload.data));
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  }catch(err){
    // Se localStorage non è disponibile (rare), pazienza: il gioco continua.
  }
}

function clearSavedGame(){
  finished = true;
  clearTimeout(_saveTimer);
  memorySave = null;
  try{ localStorage.removeItem(SAVE_KEY); }catch(e){}
}

function getSavedGame(){
  if (finished) return null;
  if (memorySave) return memorySave;
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw) return null;
    const obj = JSON.parse(raw);
    if(!obj || obj.v !== 1 || !obj.data) return null;
    if(!obj.data.players || !Array.isArray(obj.data.players) || obj.data.players.length === 0) return null;
    if (obj.data.players.length > 4 || obj.data.players.some(p => !p || !Number.isFinite(+p.pos) || +p.pos >= END_SQUARE)) return null;
    return obj.data;
  }catch(err){
    return null;
  }
}

// ===== Quiz: pesca da un "mazzo" per casella (senza ripetizioni finché non finisce) =====
function getQuizBankForSquare(squareId){
  const bank = window.GOG_QUIZ_BANK;
  const list = bank && bank[squareId];
  return Array.isArray(list) ? list : null;
}

function pickQuizForSquare(squareId){
  const list = getQuizBankForSquare(squareId);
  if(!list || list.length === 0) return null;

  if(!state.quizUsed) state.quizUsed = {};
  let used = state.quizUsed[squareId];
  if(!Array.isArray(used)) used = [];

  // se esaurito, ricomincia
  if(used.length >= list.length){
    used = [];
  }

  // pesca tra le non usate
  const avail = [];
  for(let i=0;i<list.length;i++){
    if(!used.includes(i)) avail.push(i);
  }

  const idx = avail[Math.floor(Math.random() * avail.length)];
  used.push(idx);
  state.quizUsed[squareId] = used;

  // autosave (se c'è)
  if(typeof scheduleSave === "function") scheduleSave();

  return list[idx];
}



const ICONS = [
  "assetes/pedine/doria.svg",
  "assetes/pedine/fieschi.svg",
  "assetes/pedine/spinola.svg",
  "assetes/pedine/grimaldi.svg",
];

const HUMAN_NAMES = ["Doria", "Fieschi", "Spinola", "Grimaldi"];

  // ARRIVO sempre fisso alla 80: i percorsi più brevi partono più avanti.
  const END_SQUARE = 80;
  function computeStartSquare(pathLen){
    const len = Number(pathLen) || 80;

    // Percorso 80: vogliamo partire da 0 (0…80)
    if(len === 80) return 0;

    // Percorsi più brevi: start = END - (len - 1)
    return Math.max(0, END_SQUARE - len + 1);
  }


  let board;
  function ensureBoard(){
    if (!board) board = new window.GOG_Board({
    viewportEl: $("#viewport"),
    boardEl: $("#board"),
    onNodeClick: previewCard,
    onLandmarkClick: (lm) => showLandmark(lm),
  });

  }

  const LOG_MAX = 200; // cambia numero se vuoi (150, 300, ecc.)
let _logOpen = false;

function log(line){
  const t = new Date();
  const ts =
    String(t.getHours()).padStart(2,"0")+":"+
    String(t.getMinutes()).padStart(2,"0")+":"+
    String(t.getSeconds()).padStart(2,"0");

  if(!state.logLines) state.logLines = [];
  state.logLines.unshift(`[${ts}] ${line}`);

  if(state.logLines.length > LOG_MAX){
    state.logLines.length = LOG_MAX;
  }

  // aggiorna il DOM solo se il log è aperto
  if(_logOpen){
    UI.log.textContent = state.logLines.join("\n") + "\n";
  }
scheduleSave();
}


  function getSquare(id){
    return state.squares.find(s => s.id === id);
  }

  
function showLandmark(lm){
  if(!lm) return;
  UI.squareTitle.textContent = lm.title || "—";
  UI.squareMeta.textContent = "Luogo speciale";
  UI.squareBody.textContent = "Casella grande di servizio (decorativa per ora). Qui ci metteremo un'immagine e, se vuoi, anche regole collegate.";
  // Focus sul landmark (usa coordinate percentuali, riferite al tabellone)
try{
  const xPct = ((lm.x ?? 50) / 100);
  const yPct = ((lm.y ?? 50) / 100);
  board.focusOnPercent(xPct, yPct, {scale: 1.55, duration: 520});
}catch(_e){}
  log(`Selezionato: ${lm.title || lm.key}.`);
}

function showSquare(id, opts = {}){
    const sq = getSquare(id);
    if(!sq) return;
    UI.squareTitle.textContent = `${sq.id}. ${sq.title || "—"}`;
    UI.squareMeta.textContent = `${sq.eraName || "—"}${sq.effect?.type ? " • " + effectLabel(sq.effect) : ""}`;
    UI.squareBody.textContent = sq.text || "—";
    if(opts.focus) board.focusOnSquare(id, {scale: 1.85, duration: 520});
  }

  function effectLabel(effect){
    switch(effect.type){
      case "skipTurn": return "Salta un turno";
      case "rollAgain": return "Ritira il dado";
      case "coins": return (effect.amount >= 0 ? `+${effect.amount}` : `${effect.amount}`) + " monete";
      case "moveTo": return `Vai a ${effect.to}`;
      case "prison": return "Prigione";
      case "hospital": return "Ospedale";
      case "quiz": return "Quiz";
      default: return "Effetto";
    }
  }

  function playerName(p){
    const idx = (p && typeof p.id === "number") ? p.id : state.players.indexOf(p);
    return p ? (p.isAI ? (p.name || "Computer") : (p.name || `Giocatore ${idx + 1}`)) : "—";
  }

  function updateTopBar(){
    const p = state.players[state.current];
    UI.turnText.textContent = p ? (p.isAI ? `${playerName(p)} (PC)` : playerName(p)) : "—";
    UI.coinsText.textContent = p ? String(p.coins) : "—";

updateTurnButtonIcon();

    // Se è il turno del PC, non ha senso lasciare il bottone attivo.
    if(p && p.isAI) setRollEnabled(false);
scheduleSave();

  }

  function setRollEnabled(enabled){
    UI.btnRoll.disabled = !enabled;
  }

function updateTurnButtonIcon(){
  const p = state.players[state.current];
  const img = UI.btnTurn?.querySelector("img.toolbar-ico");
  if(!img) return;

  if(!p){
    img.src = "assetes/ui/flag.svg";
    img.alt = "";
    return;
  }

  img.src = p.icon || "assetes/ui/flag.svg";
  img.alt = `Pedina ${playerName(p)}`;
}

function inMenu(){ return document.body.classList.contains("in-menu"); }

function selectOption(group, value){
  group.value = String(value);
  for (const btn of group.querySelectorAll("button")){
    btn.setAttribute("aria-pressed", String(btn.value === group.value));
  }
}

function bindOptions(group, initial, changed){
  selectOption(group, initial);
  for (const btn of group.querySelectorAll("button")){
    btn.addEventListener("click", () => {
      if (group.value === btn.value) return;
      selectOption(group, btn.value);
      changed?.(btn.value);
    });
  }
}
let humanCount = "2";
bindOptions(UI.pawnChoice, 0);
bindOptions(UI.totalSquares, 80);
bindOptions(UI.playerCount, humanCount, value => { humanCount = value; });
function applyMode(value){
  const pc = value === "pc";
  selectOption(UI.playerCount, pc ? 2 : humanCount);
  UI.playerCount.disabled = pc;
  UI.playerCount.querySelector("legend").textContent = pc ? "Giocatori (tu e il PC)" : "Giocatori";
}
bindOptions(UI.mode, "pc", applyMode);
applyMode(UI.mode.value);
$("#coinGuide").addEventListener("click", () => openHelp("monete"));
function coins(delta = 0){
  const n = Math.trunc(Number(UI.startCoins.value) || 0);
  UI.startCoins.value = String(Math.max(0, Math.min(999, n + delta)));
}
$("#rdLess").addEventListener("click", () => coins(-1));
$("#rdMore").addEventListener("click", () => coins(1));
UI.startCoins.addEventListener("change", () => coins());
$("#rdGuide").addEventListener("click", openHelp);

function refreshMenu(){
  const saved = getSavedGame();
  UI.resume.hidden = !saved;
  UI.menu.classList.toggle("has-save", !!saved);
}
function showMenu(){
  clearTimeout(autoTimer);
  clearTimeout(_saveTimer);
  closeTurnMenu();
  document.body.classList.add("in-menu");
  refreshMenu();
  setRollEnabled(false);
  window.scrollTo(0,0);
}
async function launch(resume){
  if (!inMenu()) return;
  const saved = getSavedGame();
  if (resume && !saved) return refreshMenu();
  if (!resume && saved && !confirm("Vuoi iniziare una nuova partita? La partita salvata verrà sostituita.")) return;
  coins();
  finished = false;
  document.body.classList.remove("in-menu");
  window.scrollTo(0,0);
  try {
    setLogOpen(false);
    ensureBoard();
    setDetailsOpen(!board.compact);
    if (resume) await resumeGameFromSave(saved);
    else await startGame({vsAI:UI.mode.value === "pc"});
    saveGame();
    UI.btnRoll.focus({preventScroll:true});
  } catch (error) {
    console.error(error);
    showMenu();
    alert("Impossibile aprire il tabellone. Riprova.");
  }
}

  function maybeAutoPlay(){
    const p = state.players[state.current];
    if(!p || !p.isAI) return;
    // Se un modal è aperto, non forziamo il turno (evita collisioni).
    if(inMenu() || finished) return;
    if(UI.quizModal?.classList.contains("modal-open")) return;
    if(UI.tileModal?.classList.contains("modal-open")) return;

    if(state.rolling) return;
    setRollEnabled(false);
    // un filo di delay per sembrare "umano" (ridicolo ma utile)
    autoTimer = setTimeout(() => {
      if (inMenu() || finished) return;
      // ricontrollo rapido
      if(state.players[state.current]?.isAI && !state.rolling){
        takeTurn();
      }
    }, 750);
  }
function rollDie(){
    return 1 + Math.floor(Math.random() * 6);
  }

  function wait(ms){ return new Promise(res => setTimeout(res, ms)); }

  async function moveSteps(player, steps){
    const start = player.pos;
    const end = Math.min(player.pos + steps, state.total);
    for(let s = start + 1; s <= end; s++){
      player.pos = s;
      board.positionTokens(state.players);
      showSquare(player.pos);
      board.focusOnSquare(player.pos, {scale: 1.95, duration: 280});
      await wait(450);
    }
  }

async function applySquareEffect(player, decision){

    const sq = getSquare(player.pos);
    if(!sq || !sq.effect) return {extraRoll:false};

    const e = sq.effect;

    // Scelta alternativa (es. paga per evitare effetto)
    if(decision?.picked === "alt" && e.choice){
      const ch = e.choice;
      const cost = ch.cost ?? 0;

      if(player.coins >= cost){
        player.coins -= cost;
        log(`Casella ${sq.id}: ${ch.label}. (Monete: ${player.coins})`);

        if(ch.kind === "avoid"){
          // “avoid” = paghi e non subisci l’effetto della casella
          return {extraRoll:false};
        }
      }else{
        log(`Casella ${sq.id}: opzione non disponibile (monete insufficienti).`);
      }
    }


    if(e.type === "coins"){
      player.coins = Math.max(0, player.coins + (e.amount || 0));
      log(`Casella ${sq.id}: ${effectLabel(e)}. Monete ora: ${player.coins}.`);
      return {extraRoll:false};
    }

    if(e.type === "rollAgain"){
      log(`Casella ${sq.id}: ritiri il dado.`);
      return {extraRoll:true};
    }

    if(e.type === "skipTurn"){
      player.skip = (player.skip || 0) + (e.turns || 1);
      log(`Casella ${sq.id}: salti ${e.turns || 1} turno(i).`);
      return {extraRoll:false};
    }

    if(e.type === "hospital"){
      player.skip = (player.skip || 0) + 1;
      if(typeof e.to === "number"){
        player.pos = e.to;
        board.positionTokens(state.players);
        showSquare(player.pos, {focus:true});
      }
      log(`Ospedale: salti 1 turno.`);
      return {extraRoll:false};
    }

    if(e.type === "prison"){
      const cost = e.cost ?? 5;
      const canPay = player.coins >= cost;
      let paid = false;

      if(canPay){
        if(player.isAI){
          paid = true; // IA base: se può, paga
          log(`Prigione (PC): paga ${cost} monete per non saltare il turno.`);
        }else{
          paid = confirm(`Prigione! Vuoi pagare ${cost} monete per non saltare il turno?`);
        }
      }
      if(paid){
        player.coins -= cost;
        log(`Prigione: hai pagato ${cost} monete. (Monete: ${player.coins})`);
      }else{
        player.skip = (player.skip || 0) + 1;
        log(`Prigione: salti 1 turno.`);
      }
      return {extraRoll:false};
    }

    if(e.type === "moveTo"){
      if(typeof e.to === "number"){
        const prev = player.pos;
        player.pos = clamp(e.to, 0, state.total);
        board.positionTokens(state.players);
        showSquare(player.pos, {focus:true});
        log(`Teletrasporto: da ${prev} a ${player.pos}.`);
      }
      return {extraRoll:false};
    }

    if(e.type === "quiz"){
      const ok = await runQuiz(sq, player);
      if(ok){
        log(`Quiz: risposta corretta. Ritiri il dado.`);
        return {extraRoll:true};
      }else{
        player.skip = (player.skip || 0) + 1;
        log(`Quiz: risposta sbagliata. Salti 1 turno.`);
        return {extraRoll:false};
      }
    }

    return {extraRoll:false};
  }

  function clamp(v, a, b){ return Math.max(a, Math.min(b, v)); }

  function openModal(el){
    el.classList.add("modal-open");
    el.setAttribute("aria-hidden", "false");
  }
  function closeModal(el){
    el.classList.remove("modal-open");
    el.setAttribute("aria-hidden", "true");
  }

  // Precarica un'immagine e dice se esiste davvero (evita popup con immagine rotta).
  const _imgOkCache = new Map(); // url -> boolean
  function imageExists(url){
    if(!url) return Promise.resolve(false);
    if(_imgOkCache.has(url)) return Promise.resolve(_imgOkCache.get(url));
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { _imgOkCache.set(url, true); resolve(true); };
      img.onerror = () => { _imgOkCache.set(url, false); resolve(false); };
      img.src = url;
    });
  }

// Lettura indipendente dagli effetti e dalle decisioni del turno.
const reader = $("#cardReader");
const flip = $("#readerFlip");
let reading = 0;

function turnPage(back){
  flip.classList.toggle("is-flipped", back);
  flip.setAttribute("aria-pressed", String(back));
  flip.querySelector(".tile-front").setAttribute("aria-hidden", String(back));
  flip.querySelector(".tile-back").setAttribute("aria-hidden", String(!back));
}
function readCard(id){
  const card = getSquare(id);
  if (!card) return;
  reading = id;
  const title = id + ". " + card.title;
  flip.classList.add("changing-card");
  turnPage(false);
  $("#readerImage").src = card.tile;
  $("#readerImage").alt = title;
  $("#readerCaption").textContent = title;
  flip.querySelector(".tile-back-title").textContent = title;
  flip.querySelector(".tile-back-text").textContent = card.story || card.text || "Descrizione in arrivo.";
  flip.querySelector(".tile-back-scroll").scrollTop = 0;
  $("#readerPrev").disabled = id <= 0;
  $("#readerNext").disabled = id >= state.total;
  void flip.offsetWidth;
  flip.classList.remove("changing-card");
}
function previewCard(id){
  if (inMenu() || finished || state.rolling || UI.btnRoll.disabled ||
      state.players[state.current]?.isAI || reader.open || document.querySelector(".modal-open")) return;
  readCard(id);
  reader.showModal();
}
$("#readerPrev").addEventListener("click", () => readCard(reading - 1));
$("#readerNext").addEventListener("click", () => readCard(reading + 1));
$("#readerClose").addEventListener("click", () => reader.close());
reader.addEventListener("click", event => {
  if (event.target === reader) reader.close();
});
flip.addEventListener("click", () => turnPage(!flip.classList.contains("is-flipped")));
reader.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") readCard(reading - 1);
  else if (event.key === "ArrowRight") readCard(reading + 1);
  else if (event.target === flip && (event.key === "Enter" || event.key === " ")) flip.click();
  else return;
  event.preventDefault();
});

async function showTileModal(square, player){
  if(!square || !square.tile) return {picked:"continue"};
  if(square.id === 0) return {picked:"continue"};
  if(state.players[state.current]?.isAI) return {picked:"continue"};

  const ok = await imageExists(square.tile);
  if(!ok) return {picked:"continue"};

  return new Promise((resolve) => {
    UI.tileModalImg.src = square.tile;
    UI.tileModalCaption.textContent = `${square.id}. ${square.title || ""}`.trim();

    // flip: reset su fronte e prepara retro con testo
    if(UI.tileFlip) UI.tileFlip.classList.remove("is-flipped");
    if(UI.tileBackTitle) UI.tileBackTitle.textContent = UI.tileModalCaption.textContent;
    if(UI.tileBackText){
      UI.tileBackText.textContent = (square.story || square.text || "Descrizione in arrivo.");
    }


    // default bottoni
    UI.btnTileContinue.textContent = "Continua";
    UI.btnTileAlt.style.display = "none";
    UI.btnTileAlt.disabled = false;
    UI.btnTileAlt.title = "";

    const choice = square.effect?.choice;
    if(choice){
      UI.btnTileAlt.textContent = choice.label || "Opzione";
      UI.btnTileAlt.style.display = "inline-flex";

      const cost = choice.cost ?? 0;
      const coins = player?.coins ?? 0;
      if(cost > 0 && coins < cost){
        UI.btnTileAlt.disabled = true;
        UI.btnTileAlt.title = "Monete insufficienti";
      }
    }

    let onBackdropPointerDown = null;

    const doClose = (picked="continue") => {
      closeModal(UI.tileModal);

      if(onBackdropPointerDown){
        UI.tileModal.removeEventListener("pointerdown", onBackdropPointerDown);
        onBackdropPointerDown = null;
      }
      UI.tileModalCaption.onclick = null;
      UI.btnTileContinue.onclick = null;
      UI.btnTileAlt.onclick = null;
      window.removeEventListener("keydown", onEsc);
      if(UI.tileFlip){
        UI.tileFlip.onclick = null;
        UI.tileFlip.removeEventListener("keydown", onFlipKey);
        UI.tileFlip.classList.remove("is-flipped");
      }

      resolve({picked});
    };

    const toggleFlip = () => {
      if(!UI.tileFlip) return;
      UI.tileFlip.classList.toggle("is-flipped");
    };

    const onFlipKey = (ev) => {
      if(ev.key === "Enter" || ev.key === " "){
        ev.preventDefault();
        toggleFlip();
      }
    };

    const onEsc = (ev) => { if(ev.key === "Escape") doClose("continue"); };

    UI.btnTileContinue.onclick = () => doClose("continue");
    UI.tileModalCaption.onclick = () => doClose("continue");

    // click sulla carta: gira fronte/retro (non chiude il modal)
    if(UI.tileFlip){
      UI.tileFlip.onclick = (ev) => {
        // evita che i click sui bottoni girino la carta
        if(ev.target && (ev.target.closest(".tile-modal-actions"))) return;
        toggleFlip();
      };
      UI.tileFlip.addEventListener("keydown", onFlipKey);
    }

    UI.btnTileAlt.onclick = () => {
      if(UI.btnTileAlt.disabled) return;
      doClose("alt");
    };

    // Chiudi cliccando sullo sfondo (fuori dalla card). Su mobile e' piu' affidabile usare pointerdown.
    onBackdropPointerDown = (ev) => {
      // Se il tap/click non e' dentro la card, chiudi.
      if(!ev.target || !ev.target.closest || !ev.target.closest(".tile-modal-card")){
        doClose("continue");
      }
    };
    UI.tileModal.addEventListener("pointerdown", onBackdropPointerDown);
    window.addEventListener("keydown", onEsc);

    openModal(UI.tileModal);
  });
}


  function runQuiz(square, player){
    const q = pickQuizForSquare(square.id) || square.effect;

    // Se è il PC, risponde automaticamente (IA base: scelta casuale).
    if(player?.isAI){
      const opts = q.options || [];
      const correct = q.correctIndex ?? 0;
      const pick = Math.max(0, Math.min(opts.length - 1, Math.floor(Math.random() * (opts.length || 1))));
      // Non sveliamo l'indice corretto: logghiamo solo la scelta.
      log(`Quiz (PC): sceglie l'opzione ${pick+1}.`);
      return new Promise((resolve) => setTimeout(() => resolve(pick === correct), 650));
    }

    return new Promise((resolve) => {
      UI.quizTitle.textContent = `Quiz • Casella ${square.id}`;
      UI.quizQuestion.textContent = q.question || "Domanda";
      UI.quizFeedback.textContent = "";
      UI.quizOptions.innerHTML = "";

      const opts = q.options || [];
      const correct = q.correctIndex ?? 0;

      let _quizDone = false;
      let _quizOk = false;

      const setQuizCloseMode = (mode) => {
        if(!UI.btnQuizClose) return;
        if(mode === "continue"){
          UI.btnQuizClose.textContent = "Continua";
          UI.btnQuizClose.classList.remove("btn-secondary");
          UI.btnQuizClose.classList.add("btn-primary");
          UI.btnQuizClose.onclick = () => {
            if(_quizDone) return;
            _quizDone = true;
            closeModal(UI.quizModal);
            resolve(_quizOk);
          };
          // porta il focus sul bottone, utile soprattutto su desktop
          try{ UI.btnQuizClose.focus(); }catch(_e){}
        }else{
          UI.btnQuizClose.textContent = "Chiudi";
          UI.btnQuizClose.classList.remove("btn-primary");
          UI.btnQuizClose.classList.add("btn-secondary");
          UI.btnQuizClose.onclick = () => {
            if(_quizDone) return;
            _quizDone = true;
            closeModal(UI.quizModal);
            resolve(false);
          };
        }
      };

      setQuizCloseMode("cancel");

      opts.forEach((txt, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = txt;
        b.addEventListener("click", () => {
          if(_quizDone) return;

          _quizOk = idx === correct;
          UI.quizFeedback.textContent = _quizOk ? "Corretto. Gli umani ogni tanto ce la fanno." : "Sbagliato. Classico.";
          if(q && q.explain){ UI.quizFeedback.textContent += " " + q.explain; }

          // blocca le opzioni dopo la scelta
          UI.quizOptions.querySelectorAll("button").forEach(btn => btn.disabled = true);

          // ora si chiude solo con tap su "Continua"
          setQuizCloseMode("continue");
        });
        UI.quizOptions.appendChild(b);
      });

      openModal(UI.quizModal);
    });
  }

  function nextPlayer(){
    state.current = (state.current + 1) % state.players.length;
    if (board.compact){
      const pos = state.players[state.current].pos;
      showSquare(pos);
      board.focusOnSquare(pos, {scale:board.scale, duration:360});
    }
    updateTopBar();
  }

  async function takeTurn(){
    if(inMenu() || finished || state.rolling) return;
    state.rolling = true;
    setRollEnabled(false);

    let p = state.players[state.current];

    if((p.skip || 0) > 0){
      p.skip -= 1;
      log(`${playerName(p)} salta il turno. Turni da saltare rimasti: ${p.skip}.`);
      nextPlayer();
      setRollEnabled(true);
      state.rolling = false;
      maybeAutoPlay();
      return;
    }

    const n = rollDie();
    UI.diceText.textContent = String(n);
    log(`${playerName(p)} tira: ${n}.`);

    await moveSteps(p, n);

    showSquare(p.pos, {focus:true});
    const sqNow = getSquare(p.pos);
const decision = await showTileModal(sqNow, p);
const {extraRoll} = await applySquareEffect(p, decision);


    board.positionTokens(state.players);
    updateTopBar();

    if(p.pos >= state.total){
      log(`${playerName(p)} ha vinto. Incredibile, una cosa finita.`);
      clearSavedGame();
      alert(`${playerName(p)} vince!`);
      setRollEnabled(false);
      state.rolling = false;
      return;
    }

    if(extraRoll){
      log(`${playerName(p)}: extra tiro.`);
      setRollEnabled(true);
      state.rolling = false;
      maybeAutoPlay();
      return;
    }

    nextPlayer();
    setRollEnabled(true);
    state.rolling = false;
    maybeAutoPlay();
  }

  async function loadSquares(){
    // Funziona anche in file:// grazie a data/squares.js
    if(Array.isArray(window.GOG_SQUARES)) return window.GOG_SQUARES;

    const res = await fetch("data/squares.json", {cache:"no-store"});
    if(!res.ok) throw new Error("Impossibile caricare squares.json");
    const data = await res.json();
    return Array.isArray(data) ? data : (data.squares || []);
  }

  async function loadLayout(){
    // Funziona anche in file:// grazie a data/layout.js
    if(window.GOG_LAYOUT && typeof window.GOG_LAYOUT === "object") return window.GOG_LAYOUT;

    try{
      const res = await fetch("data/layout.json", {cache:"no-store"});
      if(!res.ok) return null;
      return await res.json();
    }catch(_e){
      return null;
    }
  }


  function buildPlayers(count, startCoins, opts = {}){
    const players = [];
    const vsAI = !!opts.vsAI;

    for(let i=0;i<count;i++){
      const isAI = vsAI && i === 1; // modalità 1 vs PC: il giocatore 2 è il computer
      const startIdx = Number.isFinite(opts.pawnIndex) ? opts.pawnIndex : 0;
      const iconIndex = (startIdx + i) % ICONS.length;
      players.push({
        id: i,
        name: isAI ? "Computer" : (HUMAN_NAMES[iconIndex] || `Giocatore ${i+1}`),
        isAI,
        pos: 0,
        coins: startCoins,
        skip: 0,
        color: COLORS[i % COLORS.length],
icon: ICONS[iconIndex],
      });
    }
    return players;
  }

  function pad3(n){
    return String(n).padStart(3, "0");
  }

  function mergeLayoutIntoSquares(squares, layout, total){
    const byId = new Map();
    if(layout?.nodes){
      for(const n of layout.nodes){
        byId.set(n.id, n);
      }
    }

    // Filtra e completa 0..total
    const out = [];
    const existing = new Map();
    for(const s of squares){
      existing.set(s.id, {...s});
    }

    for(let i=0;i<=total;i++){
      const s = existing.get(i) || {
        id: i,
        title: "Da definire",
        eraKey: "TBD",
        eraName: "Da definire",
        color: "rgba(255,255,255,0.10)",
        text: "Contenuto da inserire.",
      };

      const n = byId.get(i);
      if(n){
        s.pos = {x: n.x, y: n.y};
        s.rot = (typeof n.rot === "number") ? n.rot : 0;
        s.w = n.w || (layout?.tileSize?.w || 54);
        s.h = n.h || (layout?.tileSize?.h || 96);
      }else{
        s.pos = genPosOval(i, total);
        s.rot = genRotOval(i, total);
        s.w = (layout?.tileSize?.w || 54); s.h = (layout?.tileSize?.h || 96);
      }

      // immagini: se non specificata, prova caselle/XYZ.jpg
      if(!s.tile){
        s.tile = `caselle/${pad3(i)}.jpg`;
      }

      out.push(s);
    }
    return out;
  }

  function genPosOval(i, total){
    const t = (i / (total+1)) * Math.PI * 2;
    const x = 50 + 41 * Math.cos(t);
    const y = 52 + 30 * Math.sin(t);
    return {x: round1(x), y: round1(y)};
  }
  function genRotOval(i, total){
    // rotazione lungo la tangente dell'ovale
    const t = (i / (total+1)) * Math.PI * 2;
    const dx = -41 * Math.sin(t);
    const dy =  30 * Math.cos(t);
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    return round1(ang);
  }
  function round1(n){ return Math.round(n*10)/10; }

  function resetUI(){
    UI.diceText.textContent = "—";
    UI.squareTitle.textContent = "Seleziona una casella";
    UI.squareMeta.textContent = "—";
    UI.squareBody.textContent = "—";
    UI.log.textContent = "";
  }

  async function startGame(opts = {}){
    const vsAI = !!opts.vsAI;
    const count = vsAI ? 2 : parseInt(UI.playerCount.value, 10);
    state.logLines = [];
    state.quizUsed = {};
    const pathLen = parseInt(UI.totalSquares.value, 10); // 63 / 70 / 80
    const pawnIndexRaw = UI.pawnChoice?.value ?? "0";
    let pawnIndex = parseInt(pawnIndexRaw, 10);
    if(!Number.isFinite(pawnIndex) || pawnIndex < 0) pawnIndex = 0;
    pawnIndex = pawnIndex % ICONS.length;
    const startCoins = parseInt(UI.startCoins.value, 10);
    const startSquare = computeStartSquare(pathLen);

    resetUI();

    state.players = buildPlayers(count, startCoins, {vsAI, pawnIndex});
    state.current = 0;
    state.total = END_SQUARE;
    state.pathLen = pathLen;
    state.startSquare = startSquare;
    for(const p of state.players){ p.pos = startSquare; }

    const squares = await loadSquares();
    const layout = await loadLayout();
    state.layout = layout;

    state.squares = mergeLayoutIntoSquares(squares, layout, END_SQUARE);

    applyChoiceOverrides(state.squares);

    board.clear();
    board.buildNodes(state.squares);
    board.ensureTokens(state.players);
    board.positionTokens(state.players);

    board.setTransform({tx: 0, ty: 0, scale: 1});
    showSquare(startSquare);
    board.focusOnSquare(startSquare, {scale: 1.6, duration: 480});

    updateTopBar();
    log(vsAI ? `Partita avviata: 1 vs PC • percorso ${pathLen} (partenza ${startSquare}) • ARRIVO ${END_SQUARE} • ${startCoins} monete iniziali.` : `Partita avviata: ${count} giocatori • percorso ${pathLen} (partenza ${startSquare}) • ARRIVO ${END_SQUARE} • ${startCoins} monete iniziali.`);
    setRollEnabled(true);
    
    maybeAutoPlay();
  }

async function resumeGameFromSave(saved){
  resetUI();

  // ricostruisci state
  state.total = END_SQUARE;
  state.pathLen = Number(saved.pathLen) || 80;
  state.startSquare = Number(saved.startSquare) || computeStartSquare(state.pathLen);
  state.current = Math.max(0, Math.min((Number(saved.current) || 0), saved.players.length - 1));

  state.players = saved.players.map((p, i) => ({
    id: (typeof p.id === "number" ? p.id : i),
    name: p.name || `Giocatore ${i+1}`,
    isAI: !!p.isAI,
    pos: Number(p.pos) || state.startSquare,
    coins: Number(p.coins) || 0,
    skip: Number(p.skip) || 0,
    color: p.color || COLORS[i % COLORS.length],
    icon: p.icon || ICONS[i % ICONS.length],
  }));

  state.logLines = Array.isArray(saved.logLines) ? saved.logLines : [];

  state.quizUsed = (saved.quizUsed && typeof saved.quizUsed === "object") ? saved.quizUsed : {};

  // carica dati tabellone come in startGame()
  const squares = await loadSquares();
  const layout = await loadLayout();
  state.layout = layout;

  state.squares = mergeLayoutIntoSquares(squares, layout, END_SQUARE);
  applyChoiceOverrides(state.squares);

  // rebuild board
  board.clear();
  board.buildNodes(state.squares);
  board.ensureTokens(state.players);
  board.positionTokens(state.players);

  // UI
  board.setTransform({tx: 0, ty: 0, scale: 1});

  const focusId = state.players[state.current]?.pos ?? state.startSquare;
  showSquare(focusId);
  board.focusOnSquare(focusId, {scale: 1.6, duration: 420});

  updateTopBar();
  setRollEnabled(true);
  

  log("Partita ripresa da salvataggio.");
  maybeAutoPlay();
}


function setLogOpen(open){
  _logOpen = !!open;

  if(UI.logTitle){
    UI.logTitle.setAttribute("aria-expanded", _logOpen ? "true" : "false");
  }
  if(UI.log){
    UI.log.hidden = !_logOpen;
  }



  // quando riapri, renderizza subito tutto
  if(_logOpen && UI.log){
    UI.log.textContent = (state.logLines || []).join("\n") + ((state.logLines || []).length ? "\n" : "");
  }
}

function toggleLogOpen(){
  setLogOpen(!_logOpen);
}


function applyChoiceOverrides(squares){
  const map = window.GOG_CHOICES;
  if(!map) return;
  for(const s of squares){
    const ch = map[s.id];
    if(!ch) continue;
    if(!s.effect) s.effect = {};
    s.effect.choice = ch;
  }
}

// Ricentra dopo resize/orientamento (mobile)
// Nota: su mobile cambiano spesso le dimensioni (barra indirizzi, rotazione, ecc.)
// quindi se non ricentri, il tabellone può finire fuori schermo.
let _resizeTimer = null;
function _recenterBoard(){
  if (inMenu() || !board) return;
  if (board.compact || board.fitted) return board.refreshView();
  try{
    const hasPlayers = Array.isArray(state.players) && state.players.length > 0;
    const pos = hasPlayers ? (state.players[state.current]?.pos ?? 0) : 0;

    // su schermi piccoli un pelo meno zoom aiuta
    const isSmall = window.innerWidth <= 520;
    const scale = isSmall ? 1.35 : 1.55;

    // durata minima (evita edge-case con duration=0)
    board.focusOnSquare(pos, { scale, duration: 1 });
  }catch(_e){}
}

window.addEventListener("resize", () => {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(_recenterBoard, 120);
});

// alcuni browser mobile sparano orientationchange separatamente
window.addEventListener("orientationchange", () => {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(_recenterBoard, 200);
});

  // ===== Dropdown Turno: trova e centra pedine =====
  let _turnMenuOpen = false;

  function escapeHtml(s){
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

function renderTurnMenu(){
  if(!UI.turnMenuList) return;
  UI.turnMenuList.innerHTML = "";
  const cur = state.current || 0;

  if(!Array.isArray(state.players) || state.players.length === 0){
    const empty = document.createElement("div");
    empty.className = "turn-menu-title";
    empty.textContent = "Nessuna partita attiva.";
    UI.turnMenuList.appendChild(empty);
    return;
  }

  state.players.forEach((p, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    // Aggiungo anche classi "turn-item" e "player-name/player-icon" per agganciarsi ai CSS di pulizia.
    b.className = "turn-menu-item turn-item" + (idx === cur ? " is-current" : "");

    const name = playerName(p);
    const pos = (typeof p?.pos === "number") ? p.pos : 0;
    const coins = (typeof p?.coins === "number") ? p.coins : 0;
    const icon = p?.icon || "assetes/ui/flag.svg";

    const left = document.createElement("div");
    left.className = "turn-player-left";

    const img = document.createElement("img");
    img.className = "turn-token player-icon";
    img.src = icon;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    // Blocca dimensioni per evitare "icone che crescono" per colpa di em/line-height.
    img.width = 22;
    img.height = 22;
    img.style.width = "22px";
    img.style.height = "22px";
    img.style.flex = "0 0 22px";
    img.style.display = "block";
    img.style.objectFit = "contain";

    const spanName = document.createElement("span");
    spanName.className = "turn-name player-name";
    spanName.textContent = name;

    left.appendChild(img);
    left.appendChild(spanName);

    const meta = document.createElement("span");
    meta.className = "turn-meta";
    meta.textContent = `#${pos} · ${coins}💰`;

    b.appendChild(left);
    b.appendChild(meta);

    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      closeTurnMenu();
      try{
        showSquare(pos);
        board.focusOnSquare(pos, { scale: 1.65, duration: 420 });
      }catch(_e){}
    });

    UI.turnMenuList.appendChild(b);
  });
}


  function openTurnMenu(){
    if(!UI.turnMenu) return;
    renderTurnMenu();
    UI.turnMenu.hidden = false;
    _turnMenuOpen = true;
    UI.btnTurn?.setAttribute("aria-expanded", "true");
  }

  function closeTurnMenu(){
    if(!UI.turnMenu) return;
    UI.turnMenu.hidden = true;
    _turnMenuOpen = false;
    UI.btnTurn?.setAttribute("aria-expanded", "false");
  }

  function toggleTurnMenu(){
    if(_turnMenuOpen) closeTurnMenu();
    else openTurnMenu();
  }

  function bindTurnDropdown(){
    if(!UI.btnTurn || !UI.turnMenu || !UI.turnDropdown || !UI.turnMenuList) return;

    // Click su "Turno" = apri/chiudi menu
    UI.btnTurn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      toggleTurnMenu();
    });

    // Click fuori chiude
    document.addEventListener("click", (ev) => {
      if(!_turnMenuOpen) return;
      if(!UI.turnDropdown.contains(ev.target)) closeTurnMenu();
    });

    // ESC chiude
    window.addEventListener("keydown", (ev) => {
      if(!_turnMenuOpen) return;
      if(ev.key === "Escape") closeTurnMenu();
    });
  }

// La cache offline è gestita dal service worker principale di Genova mApp.



  UI.btnRoll.addEventListener("click", takeTurn);
  UI.btnNew.addEventListener("click", () => {
    if (state.rolling) return alert("Completa il turno prima di tornare al menu.");
    if (!finished && !confirm("Tornare al menu principale? Potrai continuare la partita più tardi.")) return;
    saveGame();
    showMenu();
  });
  UI.btnStart.addEventListener("click", () => launch(false));
  UI.resume.addEventListener("click", () => launch(true));
  window.addEventListener("pageshow", () => { if (inMenu()) refreshMenu(); });
  window.addEventListener("pagehide", () => { if (!state.rolling) saveGame(); });
  UI.btnZoomIn?.addEventListener("click", () => board.zoomBy(1.12));
UI.btnZoomOut?.addEventListener("click", () => board.zoomBy(0.89));
  UI.btnFit?.addEventListener("click", () => board.fitToView({ duration: 260 }));

  bindTurnDropdown();
const details = $("#squareDetails");
function setDetailsOpen(open){
  details.hidden = !open;
  UI.squareTitle.setAttribute("aria-expanded", String(open));
}
UI.squareTitle.addEventListener("click", () => setDetailsOpen(details.hidden));
if (window.ResizeObserver) {
  const panelObserver = new ResizeObserver(() => {
    if (!inMenu() && board) board.adjustForPanel();
  });
  panelObserver.observe($(".panel"));
  const viewportObserver = new ResizeObserver(() => {
    if (!inMenu() && board && !board.animating) {
      if (board.fitted) board.fitToView({duration:1});
      else board.setTransform({tx:board.tx, ty:board.ty, scale:board.scale});
    }
  });
  viewportObserver.observe($("#viewport"));
}
UI.logTitle?.addEventListener("click", toggleLogOpen);
UI.logTitle?.addEventListener("keydown", (ev) => {
  if(ev.key === "Enter" || ev.key === " "){
    ev.preventDefault();
    toggleLogOpen();
  }
});

showMenu();
})();
