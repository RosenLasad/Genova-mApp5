// Doria VS Fieschi - logica base (senza assets, senza fronzoli inutili)

/* global DVF */
(function(){
  const UI = {
    setup: document.getElementById("setup"),
    game: document.getElementById("game"),

    mode: document.getElementById("mode"),
    factionP0: document.getElementById("factionP0"),
    factionP1: document.getElementById("factionP1"),
    btnStart: document.getElementById("btnStart"),

tableTurnLabel: document.getElementById("tableTurnLabel"),
tableAttackerLabel: document.getElementById("tableAttackerLabel"),


    btnOnline: document.getElementById("btnOnline"),
    onlineBox: document.getElementById("onlineBox"),

    btnNew: document.getElementById("btnNew"),
    btnRules: document.getElementById("btnRules"),
    btnCloseRules: document.getElementById("btnCloseRules"),
    rulesModal: document.getElementById("rulesModal"),
    modalBackdrop: document.getElementById("modalBackdrop"),

    turnLabel: document.getElementById("turnLabel"),
    attackerLabel: document.getElementById("attackerLabel"),
    phaseLabel: document.getElementById("phaseLabel"),
    scoreLabel: document.getElementById("scoreLabel"),

    playP0: document.getElementById("playP0"),
    playP1: document.getElementById("playP1"),

    btnAction: document.getElementById("btnAction"),
    controlsHint: document.getElementById("controlsHint"),

    p0Title: document.getElementById("p0Title"),
    p1Title: document.getElementById("p1Title"),
    p0Deck: document.getElementById("p0Deck"),
    p1Deck: document.getElementById("p1Deck"),
    p0Won: document.getElementById("p0Won"),
    p1Won: document.getElementById("p1Won"),

    p0Combo: document.getElementById("p0Combo"),
    p1Combo: document.getElementById("p1Combo"),
    p0UseSoldier: document.getElementById("p0UseSoldier"),
    p1UseSoldier: document.getElementById("p1UseSoldier"),

    handP0: document.getElementById("handP0"),
    handP1: document.getElementById("handP1"),

    handP1Cover: document.getElementById("handP1Cover"),
    log: document.getElementById("log"),
  };

  const PHASE = {
    ATTACK: "attacco",
    DEFENSE: "difesa",
    RESOLVE: "risoluzione",
    END: "fine",
  };

  let state = null;


// ---------- Predisposizione "ONLINE" (senza cambiare il gameplay oggi) ----------
const GAME_MODE = {
  LOCAL: "LOCAL",
  ONLINE: "ONLINE",
};

// ONLINE disattivato: lo riprenderemo con deploy stabile (Git + sito fisso)
const ONLINE_ENABLED = false;

// Se un domani userai link invito tipo ?match=ABC123, qui lo intercettiamo già.
const BOOT = {
  matchId: (function(){
    try{
      const p = new URLSearchParams(window.location.search);
      return p.get("match");
    }catch(e){
      return null;
    }
  })()
};

// Identità client (utile per online in futuro). Non entra nello state condiviso.
function getOrCreateClientId(){
  const k = "spodesta_client_id_v1";
  try{
    let v = localStorage.getItem(k);
    if(v) return v;
    v = "c_" + Math.random().toString(36).slice(2,10) + Date.now().toString(36);
    localStorage.setItem(k, v);
    return v;
  }catch(e){
    return "c_" + Math.random().toString(36).slice(2,10);
  }
}
const client = { clientId: getOrCreateClientId(), playerToken: null, seat: 0 };
// --- Online (solo create/join per ora) ---
const ONLINE = {
  createUrl: "/.netlify/functions/createMatch",
  joinUrl: "/.netlify/functions/joinMatch",
  getUrl: "/.netlify/functions/getMatch",
  tokenKey: (matchId) => `spodesta_online_token_${matchId}`,
  roleKey: (matchId) => `spodesta_online_role_${matchId}`, // "host" | "guest"
};

function setOnlineBox(html, show=true){
  if(!UI.onlineBox) return;
  if(!ONLINE_ENABLED){
    UI.onlineBox.hidden = true;
    UI.onlineBox.innerHTML = "";
    return;
  }
  if(show){
    UI.onlineBox.hidden = false;
    UI.onlineBox.innerHTML = html;
  }else{
    UI.onlineBox.hidden = true;
    UI.onlineBox.innerHTML = "";
  }
}

function originFromLocation(){
  // window.location.origin è ok quasi sempre, ma file:// è un caso speciale
  try{
    return window.location.origin || "";
  }catch(e){
    return "";
  }
}

async function apiCreateMatch(initialState){
  const res = await fetch(ONLINE.createUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: client.clientId, state: initialState })
  });
  const data = await res.json().catch(() => ({}));
    if(!res.ok){
    const code = data?.error || `createMatch_failed_${res.status}`;
    const details = data?.details ? `: ${data.details}` : `: HTTP ${res.status} ${res.statusText || ""}`;
    const reqId = data?.reqId ? ` [${data.reqId}]` : "";
    throw new Error(`${code}${details}${reqId}`);
  }

  return data;
}

async function apiJoinMatch(matchId){
  const res = await fetch(`${ONLINE.joinUrl}?matchId=${encodeURIComponent(matchId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: client.clientId })
  });
  const data = await res.json().catch(() => ({}));
  if(!res.ok){
    const code = data?.error || `joinMatch_failed_${res.status}`;
    const details = data?.details ? `: ${data.details}` : "";
    const reqId = data?.reqId ? ` [${data.reqId}]` : "";
    throw new Error(`${code}${details}${reqId}`);
  }
  return data;
}


async function apiGetMatch(matchId){
  const token = client.playerToken || "";
  const url = `${ONLINE.getUrl}?matchId=${encodeURIComponent(matchId)}&playerToken=${encodeURIComponent(token)}`;
  const res = await fetch(url, { method: "GET" });
  const data = await res.json().catch(() => ({}));
  if(!res.ok){
    const code = data?.error || `getMatch_failed_${res.status}`;
    const details = data?.details ? `: ${data.details}` : "";
    const reqId = data?.reqId ? ` [${data.reqId}]` : "";
    throw new Error(`${code}${details}${reqId}`);
  }
  return data;
}


// "Transport" astratto: oggi LocalStorage, domani Netlify/Blobs/Functions senza riscrivere metà file.
class LocalTransport{
  constructor(key){
    this.key = key;
  }
  save(payload){
    try{ localStorage.setItem(this.key, JSON.stringify(payload)); }catch(e){}
  }
  load(){
    try{ return localStorage.getItem(this.key); }catch(e){ return null; }
  }
  clear(){
    try{ localStorage.removeItem(this.key); }catch(e){}
  }
}
  // ---------- Salvataggio / Ripristino (LocalStorage) ----------
  const LOCAL_SAVE_KEY = "spodesta_save_v1";
  const transport = new LocalTransport(LOCAL_SAVE_KEY);

  function saveGame(){
    if(!state) return;
    if(state.gameMode === GAME_MODE.ONLINE) return;
    const payload = {
      v: 1,
      savedAt: Date.now(),
      state,
      logHtml: UI.log ? UI.log.innerHTML : ""
    };
    try{
      transport.save(payload);
    }catch(e){
      // Se lo storage è pieno o bloccato, pazienza: il gioco continua senza salvataggio.
    }
  }

  function clearSave(){
    try{ transport.clear(); }catch(e){}
  }

  function loadGame(){
    if(BOOT.matchId) return false;
    let raw = null;
    try{ raw = transport.load(); }catch(e){ raw = null; }
    if(!raw) return false;

    try{
      const payload = JSON.parse(raw);
      if(!payload || payload.v !== 1 || !payload.state) return false;

      state = payload.state;

      // Backward/forward compat: valori di default per future modalità.
      if(!state.gameMode) state.gameMode = GAME_MODE.LOCAL;
      if(typeof state.matchId === "undefined") state.matchId = null;
      if(typeof state.turnVersion !== "number") state.turnVersion = 0;

      UI.p0Title.textContent = `${state.players[0].name} (${state.players[0].faction})`;
      UI.p1Title.textContent = `${state.players[1].name} (${state.players[1].faction})`;

      UI.p0UseSoldier.checked = false;
      UI.p1UseSoldier.checked = false;

      UI.setup.hidden = true;
      UI.game.hidden = false;

      applyMode();

      UI.log.innerHTML = payload.logHtml || "";
      renderAll();
      syncButtons();
      saveGame();
      maybeCpuAuto();
      return true;
    }catch(e){
      return false;
    }
  }


  function applyMode(){
    document.body.dataset.mode = (state && state.mode) ? state.mode : "";
  }

  // ---------- Utils ----------
  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }

  function shuffle(arr){
    for(let i=arr.length-1; i>0; i--){
      const j = Math.floor(Math.random()*(i+1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }


  function bumpTurnVersion(){
    if(!state) return;
    if(typeof state.turnVersion !== "number") state.turnVersion = 0;
    state.turnVersion += 1;
  }


  function log(msg){
    const p = document.createElement("p");
    p.innerHTML = msg;
    UI.log.prepend(p);
  }

  function kindLabel(card){
    if(card.type === "soldato") return "Soldato";
    if(card.type === "evento") return "Evento";
    return "Nobile";
  }

  
  // --- Assets mapping (fronti e retro) ---
  // Naming immagini frontali:
  // assets/cards/DORIA-S-1.jpg ... DORIA-S-15.jpg
  // assets/cards/DORIA-E-1.jpg ... DORIA-E-10.jpg  (in mazzo gli eventi hanno value 10..19 -> mappati a 1..10)
  // assets/cards/DORIA-N-16.jpg ... DORIA-N-30.jpg
  // assets/cards/FIESCHI-S-1.jpg ... FIESCHI-S-15.jpg
  // assets/cards/FIESCHI-E-1.jpg ... FIESCHI-E-10.jpg  (in mazzo gli eventi hanno value 10..19 -> mappati a 1..10)
  // assets/cards/FIESCHI-N-16.jpg ... FIESCHI-N-30.jpg
  function frontImageForCard(card){
    const id = String(card?.id || "");
    const parts = id.split("-");
    if(parts.length < 3) return "";
    const faction = parts[0];
    const kind = parts[1]; // S/E/N
    const nRaw = parseInt(parts[2], 10);
    let n = nRaw;

    // Eventi: nel deck sono 10..19, ma i file sono 1..10
    if(kind === "E" && Number.isFinite(nRaw) && nRaw >= 10 && nRaw <= 19){
      n = nRaw - 9; // 10->1 ... 19->10
    }
    return `assets/cards/${faction}-${kind}-${n}.jpg`;
  }

  // Retro per casato
  function backImageForFaction(faction){
    const f = String(faction || "").toUpperCase();
    if(f.includes("DORIA")) return "assets/back_doria.jpg";
    if(f.includes("FIESCHI")) return "assets/back_fieschi.jpg";
    return "assets/back_fieschi.jpg";
  }
function playToString(play){
    if(!play) return "—";
    const main = play.main;
    const extra = play.extra;
    const v = play.value;
    if(extra){
      return `${escapeHtml(kindLabel(main))} ${main.value} + ${escapeHtml(kindLabel(extra))} ${extra.value} = <b>${v}</b>`;
    }
    return `${escapeHtml(kindLabel(main))} ${main.value} = <b>${v}</b>`;
  }

  function canAddSoldier(main){
    return main && main.type === "nobile";
  }

  function computeBestSoldier(hand, excludeId){
    const soldiers = hand.filter(c => c.type === "soldato" && c.id !== excludeId);
    soldiers.sort((a,b) => b.value - a.value);
    return soldiers[0] || null;
  }

  // ---------- State init ----------

  function buildInitialState(opts){
    const mode = opts.mode; // pvp | cpu
    const f0 = opts.f0;
    const f1 = opts.f1;
    const name0 = opts.name0 || "Giocatore 1";
    const name1 = opts.name1 || (mode === "cpu" ? "Computer" : "Giocatore 2");
    const gameMode = opts.gameMode || GAME_MODE.LOCAL;
    const matchId = opts.matchId || null;

    const deck0 = shuffle(DVF.CARDS[f0].map(c => ({...c})));
    const deck1 = shuffle(DVF.CARDS[f1].map(c => ({...c})));

    const hand0 = [];
    const hand1 = [];
    for(let i=0; i<3; i++){
      if(deck0.length) hand0.push(deck0.pop());
      if(deck1.length) hand1.push(deck1.pop());
    }

    const firstAttacker = Math.random() < 0.5 ? 0 : 1;

    return {
      gameMode,
      matchId,
      turnVersion: 0,
      mode,
      players: [
        { id:0, name: name0, faction: f0, deck: deck0, hand: hand0, captured: [] },
        { id:1, name: name1, faction: f1, deck: deck1, hand: hand1, captured: [] },
      ],
      turn: 1,
      attacker: firstAttacker,
      phase: PHASE.ATTACK,
      pending: { 0: null, 1: null },
    };
  }

  function newGame(){
    const mode = UI.mode.value; // pvp | cpu
    const f0 = UI.factionP0.value;
    const f1 = UI.factionP1.value;

    state = buildInitialState({
      mode,
      f0,
      f1,
      gameMode: GAME_MODE.LOCAL,
      matchId: null,
      name0: "Giocatore 1",
      name1: mode === "cpu" ? "Computer" : "Giocatore 2",
    });


    UI.p0Title.textContent = `${state.players[0].name} (${state.players[0].faction})`;
    UI.p1Title.textContent = `${state.players[1].name} (${state.players[1].faction})`;

    UI.p0UseSoldier.checked = false;
    UI.p1UseSoldier.checked = false;

    UI.setup.hidden = true;
    UI.game.hidden = false;

    applyMode();
    UI.log.innerHTML = "";
    log(`Partita iniziata. Attacca per primo: <b>${escapeHtml(state.players[state.attacker].name)}</b>.`);

    renderAll();
    syncButtons();
    saveGame();
    maybeCpuAuto();
  }

  function resetToSetup(){
    stopOnlinePolling();
    state = null;
    if(UI.onlineBox){ UI.onlineBox.hidden = true; UI.onlineBox.innerHTML = ""; }
    clearSave();
    document.body.dataset.mode = "";
    UI.setup.hidden = false;
    UI.game.hidden = true;
    UI.log.innerHTML = "";
  }

  // ---------- Rendering ----------
  function renderAll(){
    if(!state) return;

    const A = state.attacker;
    const D = 1 - A;

    UI.turnLabel.textContent = String(state.turn);
    UI.attackerLabel.textContent = state.players[A].name;

if(UI.tableTurnLabel) UI.tableTurnLabel.textContent = String(state.turn);
if(UI.tableAttackerLabel) UI.tableAttackerLabel.textContent = state.players[A].name;

    UI.phaseLabel.textContent = state.phase;
    UI.scoreLabel.textContent = `${state.players[0].captured.length} - ${state.players[1].captured.length}`;

    UI.p0Deck.textContent = `Mazzo: ${state.players[0].deck.length}`;
    UI.p1Deck.textContent = `Mazzo: ${state.players[1].deck.length}`;
    UI.p0Won.textContent = `Prese: ${state.players[0].captured.length}`;
    UI.p1Won.textContent = `Prese: ${state.players[1].captured.length}`;

    // Slots: sul tavolo nuovo vogliamo sempre P0 in basso (Giocatore 1) e P1 in alto (CPU/Player 2)
    // indipendentemente da chi stia attaccando o difendendo in questo turno.
        renderPlaySlot(UI.playP0, state.pending[0] || null);
    renderPlaySlot(UI.playP1, state.pending[1] || null);

    renderHand(0);
    renderHand(1);
    renderCpuCover();

    // Combo toggles visibility
    UI.p0Combo.hidden = !canAddSoldier(selectedMain(0));
    UI.p1Combo.hidden = !canAddSoldier(selectedMain(1));

    // hint
    const phaseMsg = (state.phase === PHASE.ATTACK)
      ? `Scegli la giocata per <b>${escapeHtml(state.players[A].name)}</b> (attacco).`
      : (state.phase === PHASE.DEFENSE)
        ? `Scegli la giocata per <b>${escapeHtml(state.players[D].name)}</b> (difesa).`
        : (state.phase === PHASE.RESOLVE)
          ? `Pronto: risolvi la mano.`
          : `Partita finita.`;
    UI.controlsHint.innerHTML = phaseMsg;
  }

  
  function createCardStatic(c){
    const el = document.createElement("div");
    el.className = "card-btn card-static";
    // Tooltip hover: categoria + valore
    el.dataset.cat = kindLabel(c);
    el.dataset.val = String(c.value);
    // immagine frontale a piena carta (opzione B)
    el.style.backgroundImage = `url("${frontImageForCard(c)}")`;
    el.innerHTML = `
      <div class="card-top">
        <div class="card-kind">${escapeHtml(kindLabel(c))}</div>
        <div class="card-val">${c.value}</div>
      </div>
      <div class="card-art" aria-hidden="true"></div>
      <div class="card-name">${escapeHtml(c.faction)}</div>
    `;
    return el;
  }

  function renderPlaySlot(container, play){
    container.innerHTML = "";
    if(!play){
      container.textContent = "—";
      return;
    }
    const wrap = document.createElement("div");
    wrap.className = "play-cards";
    const cards = [play.main];
    if(play.extra) cards.push(play.extra);
    for(const c of cards){
      wrap.appendChild(createCardStatic(c));
    }
    container.appendChild(wrap);
  }

function selectedMain(playerId){
    const play = state.pending[playerId];
    return play ? play.main : null;
  }

  function currentActor(){
    const A = state.attacker;
    const D = 1 - A;
    if(state.phase === PHASE.ATTACK) return A;
    if(state.phase === PHASE.DEFENSE) return D;
    return null;
  }

  function renderHand(playerId){
    const P = state.players[playerId];
    const container = playerId === 0 ? UI.handP0 : UI.handP1;

    container.innerHTML = "";
    const pending = state.pending[playerId];
    const mainId = pending?.main?.id || null;
    const extraId = pending?.extra?.id || null;

    const actor = currentActor();
    const isLocked = actor === null || actor !== playerId;

    for(const c of P.hand){
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card-btn";
      // Tooltip hover: categoria + valore
      btn.dataset.cat = kindLabel(c);
      btn.dataset.val = String(c.value);
      btn.dataset.id = c.id;
      // immagine frontale a piena carta (opzione B)
      btn.style.backgroundImage = `url("${frontImageForCard(c)}")`;

      const selected = (c.id === mainId) || (c.id === extraId);
      if(selected) btn.classList.add("selected");
      if(isLocked) btn.classList.add("disabled");

      const wantExtra = playerId === 0 ? UI.p0UseSoldier.checked : UI.p1UseSoldier.checked;
      const main = pending?.main || null;

      let disabled = false;
      if(isLocked) disabled = true;
      else if(state.phase === PHASE.ATTACK || state.phase === PHASE.DEFENSE){
        if(wantExtra && canAddSoldier(main)){
          if(c.id === main?.id) disabled = true;
          if(c.type !== "soldato") disabled = true;
        }
      }else disabled = true;

      if(disabled) btn.classList.add("disabled");
      btn.disabled = disabled;

      btn.innerHTML = `
        <div class="card-top">
          <div class="card-kind">${escapeHtml(kindLabel(c))}</div>
          <div class="card-val">${c.value}</div>
        </div>
        <div class="card-art" aria-hidden="true"></div>
        <div class="card-name">${escapeHtml(c.faction)}</div>
      `;

      btn.addEventListener("click", () => onPickCard(playerId, c.id));
      container.appendChild(btn);
    }
  }

  function renderCpuCover(){
    if(!state || !UI.handP1Cover) return;
    UI.handP1Cover.innerHTML = "";
    if(state.mode !== "cpu") return;

    const count = state.players[1].hand.length;
    const backUrl = backImageForFaction(state.players[1].faction);

    for(let i=0;i<count;i++){
      const d = document.createElement("div");
      d.className = "card-back";
      d.style.backgroundImage = `url("${backUrl}")`;
      d.style.backgroundSize = "cover";
      d.style.backgroundPosition = "center";
      d.style.backgroundRepeat = "no-repeat";
      UI.handP1Cover.appendChild(d);
    }
  }
  // ---------- Picking ----------
  function onPickCard(playerId, cardId){
    if(!state) return;
    if(playerId !== currentActor()) return;

    const P = state.players[playerId];
    const card = P.hand.find(c => c.id === cardId);
    if(!card) return;

    const wantExtra = playerId === 0 ? UI.p0UseSoldier.checked : UI.p1UseSoldier.checked;
    const pending = state.pending[playerId];

    if(!pending){
      state.pending[playerId] = makePlay(playerId, card, null);
      bumpTurnVersion();
      if(playerId === 0) UI.p0UseSoldier.checked = false;
      else UI.p1UseSoldier.checked = false;
      saveGame();
      renderAll();
      syncButtons();
      return;
    }

    const main = pending.main;

    if(wantExtra && canAddSoldier(main)){
      if(card.type !== "soldato") return;
      if(card.id === main.id) return;
      state.pending[playerId] = makePlay(playerId, main, card);
      bumpTurnVersion();
      saveGame();
      renderAll();
      syncButtons();
      return;
    }

    state.pending[playerId] = makePlay(playerId, card, null);
    bumpTurnVersion();
    if(playerId === 0) UI.p0UseSoldier.checked = false;
    else UI.p1UseSoldier.checked = false;
    saveGame();
    renderAll();
    syncButtons();
  }

  function makePlay(playerId, mainCard, extraCard){
    const value = mainCard.value + (extraCard ? extraCard.value : 0);
    return { playerId, main: mainCard, extra: extraCard || null, value };
  }

  // ---------- Phase flow ----------
  function confirmCurrent(){
    if(!state) return;
    const actor = currentActor();
    if(actor === null) return;
    if(!state.pending[actor]) return;

    if(state.phase === PHASE.ATTACK){
      state.phase = PHASE.DEFENSE;
      bumpTurnVersion();
      log(`Attacco: ${escapeHtml(state.players[actor].name)} gioca ${playToString(state.pending[actor])}.`);
      renderAll();
      syncButtons();
      saveGame();
      maybeCpuAuto();
      return;
    }

    if(state.phase === PHASE.DEFENSE){
      state.phase = PHASE.RESOLVE;
      bumpTurnVersion();
      log(`Difesa: ${escapeHtml(state.players[actor].name)} gioca ${playToString(state.pending[actor])}.`);
      renderAll();
      syncButtons();
      saveGame();
      // In modalità CPU: se ora siamo in risoluzione, risolviamo automaticamente dopo un attimo.
if(state.mode === "cpu"){
  let delay = 260;

  const A = state.attacker;
  const D = 1 - A; // difensore

  // Se il difensore è il Computer (player 1), prolunghiamo la visibilità della sua carta
  if(D === 1){
    const playA = state.pending[A];
    const playD = state.pending[D];

    // Se il Computer pareggia o vince in difesa, lascia la carta visibile più a lungo
    if(playA && playD && playD.value >= playA.value){
      delay = 2000;   // <-- cambia qui se vuoi più/meno
    } else {
      delay = 2000;   // perde: un po’ più rapido, ma non istantaneo
    }
  }

  setTimeout(() => { try{ resolveHand(); }catch(e){} }, delay);
}

      return;
    }
  }

  function resolveHand(){
    if(!state) return;
    if(state.phase !== PHASE.RESOLVE) return;

    const A = state.attacker;
    const D = 1 - A;

    const playA = state.pending[A];
    const playD = state.pending[D];
    if(!playA || !playD) return;


    bumpTurnVersion();

    let winner = null;
    if(playA.value > playD.value) winner = A;
    else if(playD.value > playA.value) winner = D;
    else winner = D; // pareggio: vince difesa

    const cardsWon = [playA.main, playD.main];
    if(playA.extra) cardsWon.push(playA.extra);
    if(playD.extra) cardsWon.push(playD.extra);

    state.players[winner].captured.push(...cardsWon);

    removeFromHand(A, playA.main.id);
    if(playA.extra) removeFromHand(A, playA.extra.id);
    removeFromHand(D, playD.main.id);
    if(playD.extra) removeFromHand(D, playD.extra.id);

    log(`<b>${escapeHtml(state.players[winner].name)}</b> vince la mano e prende ${cardsWon.length} carte.`);

    refillToThree(0);
    refillToThree(1);

    const end0 = (state.players[0].deck.length === 0 && state.players[0].hand.length === 0);
    const end1 = (state.players[1].deck.length === 0 && state.players[1].hand.length === 0);
    if(end0 || end1){
      state.phase = PHASE.END;
      const c0 = state.players[0].captured.length;
      const c1 = state.players[1].captured.length;
      let res = "Pareggio.";
      if(c0 > c1) res = `Vince <b>${escapeHtml(state.players[0].name)}</b>.`;
      else if(c1 > c0) res = `Vince <b>${escapeHtml(state.players[1].name)}</b>.`;
      log(`Partita finita. Prese: <b>${c0}</b> - <b>${c1}</b>. ${res}`);
      renderAll();
      syncButtons();
      clearSave();
      return;
    }

    state.attacker = winner; // chi vince attacca
    state.turn += 1;

    state.pending[0] = null;
    state.pending[1] = null;
    UI.p0UseSoldier.checked = false;
    UI.p1UseSoldier.checked = false;

    state.phase = PHASE.ATTACK;
    renderAll();
    syncButtons();
    saveGame();
    maybeCpuAuto();
  }

  function removeFromHand(playerId, cardId){
    const hand = state.players[playerId].hand;
    const idx = hand.findIndex(c => c.id === cardId);
    if(idx >= 0) hand.splice(idx, 1);
  }

  function refillToThree(playerId){
    const P = state.players[playerId];
    while(P.hand.length < 3 && P.deck.length > 0){
      P.hand.push(P.deck.pop());
    }
  }

  // ---------- CPU ----------
  function isCpu(playerId){
    return state && state.mode === "cpu" && playerId === 1;
  }

  function maybeCpuAuto(){
    if(!state) return;
    const actor = currentActor();
    if(actor === null) return;
    if(!isCpu(actor)) return;

    setTimeout(() => {
      cpuPlay(actor);
      confirmCurrent();
    }, 220);
  }

  function cpuPlay(playerId){
    const P = state.players[playerId];

    let best = null;
    for(const c of P.hand){
      const single = makePlay(playerId, c, null);
      if(!best || single.value > best.value) best = single;

      if(c.type === "nobile"){
        const s = computeBestSoldier(P.hand, c.id);
        if(s){
          const combo = makePlay(playerId, c, s);
          if(combo.value > best.value) best = combo;
        }
      }
    }
    state.pending[playerId] = best;
    bumpTurnVersion();
    saveGame();
  }

  // ---------- Buttons / UI ----------
  function syncButtons(){
    if(!state){
      if(UI.btnAction) UI.btnAction.disabled = true;
      return;
    }

    const A = state.attacker;
    const D = 1 - A;
    const actor = currentActor();

    let label = "Conferma";
    let enabled = false;

    if(state.phase === PHASE.ATTACK){
      label = "Conferma";
      enabled = (actor === A) && !!state.pending[A] && !isCpu(A);
    }else if(state.phase === PHASE.DEFENSE){
      label = "Conferma";
      enabled = (actor === D) && !!state.pending[D] && !isCpu(D);
    }else if(state.phase === PHASE.RESOLVE){
      label = "Continua";
      // Lasciamo sempre cliccabile: in CPU in genere risolve da solo, ma così non si blocca mai.
      enabled = true;
    }else if(state.phase === PHASE.END){
      label = "Fine partita";
      enabled = false;
    }

    if(UI.btnAction){
      UI.btnAction.textContent = label;
      UI.btnAction.disabled = !enabled;
    }
  }


  function bindComboToggle(playerId){
    const cb = playerId === 0 ? UI.p0UseSoldier : UI.p1UseSoldier;
    cb.addEventListener("change", () => {
      if(!state) return;
      const actor = currentActor();
      if(actor !== playerId) { cb.checked = false; return; }

      const pending = state.pending[playerId];
      const main = pending?.main || null;

      if(cb.checked){
        if(!canAddSoldier(main)){
          cb.checked = false;
        }else{
          const hasSoldier = state.players[playerId].hand.some(c => c.type === "soldato" && c.id !== main.id);
          if(!hasSoldier) cb.checked = false;
        }
      }else{
        if(pending && pending.extra){
          state.pending[playerId] = makePlay(playerId, pending.main, null);
          bumpTurnVersion();
        }
      }
      renderAll();
      syncButtons();
      saveGame();
    });
  }

  // ---------- Modal ----------
  function openRules(){
    UI.modalBackdrop.removeAttribute("hidden");
    UI.rulesModal.removeAttribute("hidden");
  }
  function closeRules(){
    UI.modalBackdrop.setAttribute("hidden","");
    UI.rulesModal.setAttribute("hidden","");
  }

  
  // ---------- Online: create / join (senza sync mosse, per ora) ----------
  function showOnlineError(err){
    let msg = (err && err.message) ? err.message : String(err || "errore");
    if(msg === "online_disabled"){
      msg = "Online non attivo in questa versione.";
    }
    if(ONLINE_ENABLED){
      setOnlineBox(`⚠️ Errore online: <b>${escapeHtml(msg)}</b>`, true);
    }
    log(`⚠️ ${escapeHtml(msg)}`);
  }

  
  let onlinePollTimer = null;
  let onlinePollLastUpdatedAt = 0;
  let onlinePollLastGuestPresent = false;

  function stopOnlinePolling(){
    if(onlinePollTimer){
      clearInterval(onlinePollTimer);
      onlinePollTimer = null;
    }
  }

  function startHostWaitPolling(matchId){
    stopOnlinePolling();
    onlinePollLastUpdatedAt = 0;
    onlinePollLastGuestPresent = false;

    onlinePollTimer = setInterval(async () => {
      try{
        const data = await apiGetMatch(matchId);
        const guestPresent = !!(data && data.connected && data.connected.guest);
        const updatedAt = (data && data.updatedAt) ? Number(data.updatedAt) : 0;

        // Aggiorna messaggio se entra il guest
        if(guestPresent && !onlinePollLastGuestPresent){
          onlinePollLastGuestPresent = true;
          setOnlineBox(
            `✅ Avversario connesso.<br>` +
            `La partita sta per iniziare…`,
            true
          );
          // Usa lo stato server come base (ancora non ci sono mosse sincronizzate)
          if(data.state){
            state = data.state;
            state.gameMode = GAME_MODE.ONLINE;
            state.matchId = matchId;
            if(typeof state.turnVersion !== "number") state.turnVersion = 0;
          }
          UI.log.innerHTML = "";
          log(`Avversario connesso. Match: <b>${escapeHtml(matchId)}</b>.`);
          stopOnlinePolling();
          // entra al tavolo ora che ci sono entrambi
          startGameUi();
          return;
        }

        // Evita spam di UI: aggiorna solo se cambia davvero qualcosa
        if(updatedAt && updatedAt !== onlinePollLastUpdatedAt){
          onlinePollLastUpdatedAt = updatedAt;
        }
      }catch(e){
        // Se cade una richiesta, non buttiamo giù tutto. Ritenta al giro dopo.
      }
    }, 1500);
  }

function startGameUi(){
    stopOnlinePolling();
    UI.p0Title.textContent = `${state.players[0].name} (${state.players[0].faction})`;
    UI.p1Title.textContent = `${state.players[1].name} (${state.players[1].faction})`;

    UI.p0UseSoldier.checked = false;
    UI.p1UseSoldier.checked = false;

    UI.setup.hidden = true;
    UI.game.hidden = false;

    applyMode();
    renderAll();
    syncButtons();
  }

  async function startOnlineHost(){
    try{
      if(!ONLINE_ENABLED) throw new Error("online_disabled");
      if(!UI.btnOnline) return;
      UI.btnOnline.disabled = true;
      if(UI.btnStart) UI.btnStart.disabled = true;

      setOnlineBox("Creazione partita online in corso…", true);

      const f0 = UI.factionP0.value;
      const f1 = UI.factionP1.value;

      // Online è sempre 1v1 umano.
      const initialState = buildInitialState({
        mode: "pvp",
        f0,
        f1,
        gameMode: GAME_MODE.ONLINE,
        matchId: null,
        name0: "Giocatore 1",
        name1: "Giocatore 2",
      });

      const data = await apiCreateMatch(initialState);

      const matchId = data.matchId;
      const joinUrl = data.joinUrl || (originFromLocation() + `/?match=${encodeURIComponent(matchId)}`);
      client.playerToken = data.playerToken || null;
      client.seat = 0;

      try{
        localStorage.setItem(ONLINE.tokenKey(matchId), client.playerToken || "");
        localStorage.setItem(ONLINE.roleKey(matchId), "host");
      }catch(e){}

      // Entra subito nella partita (anche se la sync arriverà dopo).
      state = initialState;
      state.matchId = matchId;

      // Messaggio/link in setup prima di passare al tavolo
      setOnlineBox(
        `✅ Partita online creata.<br>` +
        `Condividi questo link con l’amico:<br>` +
        `<div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-top:6px;">` +
          `<input id="onlineLink" type="text" value="${escapeHtml(joinUrl)}" readonly style="flex:1; min-width:260px; padding:8px; border-radius:10px; border:1px solid rgba(255,255,255,.15); background:rgba(0,0,0,.2); color:inherit;">` +
          `<button id="btnCopyOnlineLink" class="btn btn-secondary" type="button">Copia link</button>` +
        `</div>` +
        `<div style="opacity:.85; margin-top:8px;">Nota: per ora il link serve solo a far entrare l’altro giocatore. La sincronizzazione delle mosse la aggiungiamo nel prossimo step.</div>`,
        true
      );

      // Bind copy button (creata dinamicamente)
      const copyBtn = document.getElementById("btnCopyOnlineLink");
      if(copyBtn){
        copyBtn.addEventListener("click", async () => {
          const input = document.getElementById("onlineLink");
          const txt = input ? input.value : joinUrl;
          try{
            await navigator.clipboard.writeText(txt);
            copyBtn.textContent = "Copiato ✓";
            setTimeout(() => { copyBtn.textContent = "Copia link"; }, 1200);
          }catch(e){
            // fallback: seleziona
            if(input){
              input.focus(); input.select();
            }
          }
        });
      }

      // Per ora resti nel setup e aspetti che l'avversario entri.
      setOnlineBox(
        `🕒 In attesa dell’avversario…<br>` +
        `Quando l’altro giocatore apre il link, entri automaticamente al tavolo.`,
        true
      );

      // Polling leggero solo per capire quando entra il guest (niente sync mosse ancora).
      startHostWaitPolling(matchId);

    }catch(err){
      showOnlineError(err);
      if(UI.btnOnline) UI.btnOnline.disabled = false;
      if(UI.btnStart) UI.btnStart.disabled = false;
    }
  }

  async function joinOnlineFromUrl(matchId){
    try{
      if(!ONLINE_ENABLED) throw new Error("online_disabled");
      setOnlineBox("Collegamento alla partita online…", true);

      const data = await apiJoinMatch(matchId);
      client.playerToken = data.playerToken || null;
      client.seat = typeof data.seat === "number" ? data.seat : 1;

      try{
        localStorage.setItem(ONLINE.tokenKey(matchId), client.playerToken || "");
        localStorage.setItem(ONLINE.roleKey(matchId), "guest");
      }catch(e){}

      // Stato già “vista giocatore” (il server può fare swap per il guest).
      state = data.state;
      if(!state) throw new Error("stato_non_valido");

      state.gameMode = GAME_MODE.ONLINE;
      state.matchId = matchId;
      if(typeof state.turnVersion !== "number") state.turnVersion = 0;

      UI.log.innerHTML = "";
      log(`Sei entrato in una partita online (solo join). Match: <b>${escapeHtml(matchId)}</b>.`);
      startGameUi();

    }catch(err){
      showOnlineError(err);
      // se fallisce, resta nel setup
      UI.setup.hidden = false;
      UI.game.hidden = true;
    }
  }

// ---------- Bind ----------
  UI.btnStart.addEventListener("click", () => { setOnlineBox("", false); newGame(); });
  if(UI.btnOnline){
  UI.btnOnline.disabled = !ONLINE_ENABLED || UI.btnOnline.disabled;
  UI.btnOnline.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if(!ONLINE_ENABLED){ showOnlineError(new Error("online_disabled")); return; }
    startOnlineHost();
  });
}
  UI.btnNew.addEventListener("click", resetToSetup);

  UI.btnRules.addEventListener("click", openRules);
  UI.btnCloseRules.addEventListener("click", closeRules);
  UI.modalBackdrop.addEventListener("click", closeRules);
  document.addEventListener("keydown", (e) => {
    if(e.key === "Escape" && !UI.rulesModal.hidden) closeRules();
  });
  // Unico bottone azione: conferma (attacco/difesa) oppure continua (risoluzione)
  if(UI.btnAction){
    UI.btnAction.addEventListener("click", () => {
      if(!state) return;
      if(state.phase === PHASE.ATTACK || state.phase === PHASE.DEFENSE){
        confirmCurrent();
        return;
      }
      if(state.phase === PHASE.RESOLVE){
        resolveHand();
      }
    });
  }



  bindComboToggle(0);
  bindComboToggle(1);

  // Sicurezza: assicura che la modale sia chiusa all'avvio
  closeRules();

  // Auto-ripristino: se c'è una partita salvata, riparte da lì.
  (async function boot(){
    if(BOOT.matchId){
      if(ONLINE_ENABLED){
        await joinOnlineFromUrl(BOOT.matchId);
        return;
      }
      // online disattivato: ignora matchId
    }
    if(!loadGame()) resetToSetup();
  })();
})();
