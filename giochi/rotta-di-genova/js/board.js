/* board.js - gestione tabellone (nodi/pedine/zoom/pan) */
/* Versione "mappa": tabellone a dimensione fissa + pan/zoom (stile mappe) */
(function(){
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Board {
    constructor({viewportEl, boardEl, onNodeClick, onLandmarkClick}){
      this.viewportEl = viewportEl;
      this.smallScreen = window.matchMedia("(max-width: 980px)");
      this.panel = document.querySelector(".layout > .panel");
      this.boardEl = boardEl;
      this.onNodeClick = onNodeClick;
      this.onLandmarkClick = onLandmarkClick;

      // "Piano" fisso: il layout è in percentuali, ma il piano deve avere una dimensione stabile.
      this.baseSize = 1000; // px (puoi cambiare, ma NON deve dipendere dalla viewport)
      this._ensureFixedBoardSize();

      this.scale = 1;
      this.tx = 0;
      this.ty = 0;

      // Pan / pinch
      this.isDragging = false;
      this.dragStart = {x:0,y:0, tx:0, ty:0};

      this.activePointers = new Map(); // pointerId -> {x,y}
      this.pinch = null; // {startDist, startScale, centerX, centerY}

      this.nodes = new Map();     // id -> nodeEl
      this.tokens = new Map();    // playerId -> tokenEl
      this.trackSvg = null;

      this._bindPanZoom();
      this._applyTransform(true);
    }

    _ensureFixedBoardSize(){
      // Se CSS non l'ha già fatto, imposto qui una dimensione fissa.
      // Così il tabellone NON cambia proporzioni quando cambia la finestra.
      if(!this.boardEl.style.width)  this.boardEl.style.width  = `${this.baseSize}px`;
      if(!this.boardEl.style.height) this.boardEl.style.height = `${this.baseSize}px`;
      this.boardEl.style.transformOrigin = "0 0";
    }

    clear(){
      this.nodes.clear();
      this.tokens.clear();
      this.boardEl.innerHTML = "";
      this.trackSvg = null;
    }

    _getLayoutDecor(){
      try{
        return window.GOG_LAYOUT?.trackDecor || null;
      }catch(_e){
        return null;
      }
    }

    _getLayoutLandmarks(){
      try{
        return window.GOG_LAYOUT?.landmarks || [];
      }catch(_e){
        return [];
      }
    }

_getLayoutTrackSegments(){
  try{
    return window.GOG_LAYOUT?.trackSegments || null;
  }catch(_e){
    return null;
  }
}


    buildTrackFromSquares(squares){
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("class", "track-svg");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

      const pts = squares
        .slice()
        .sort((a,b)=>a.id-b.id)
        .map(s => [s.pos.x, s.pos.y]);

      if(pts.length < 2){
        this.boardEl.appendChild(svg);
        this.trackSvg = svg;
        return;
      }

      const d = ["M", pts[0][0], pts[0][1]];
      for(let i=1;i<pts.length;i++){
        d.push("L", pts[i][0], pts[i][1]);
      }

      // --- DECOR ---
      // Supporta:
      // - placement: "track"  (default) = lungo il percorso
      // - placement: "scatter"          = in spazi vuoti del tabellone (lontano da percorso/caselle/landmarks)
      const decor = this._getLayoutDecor();
      if(decor?.enabled && Array.isArray(decor.images) && decor.images.length){
        const placement = decor.placement || "track";
        const size = Math.max(3, decor.size || 10);
        const opacity = (typeof decor.opacity === "number") ? decor.opacity : 0.55;

        const g = document.createElementNS(ns, "g");
        g.setAttribute("class", placement === "scatter" ? "board-decor" : "track-decor");

        const mkImg = (href, x, y, rotDeg = 0) => {
          const img = document.createElementNS(ns, "image");
          img.setAttribute("href", href);
          img.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", href);
          img.setAttribute("x", String(x - size/2));
          img.setAttribute("y", String(y - size/2));
          img.setAttribute("width", String(size));
          img.setAttribute("height", String(size));
          img.setAttribute("opacity", String(opacity));
          img.setAttribute("preserveAspectRatio", "xMidYMid slice");
          if(rotDeg){
            img.setAttribute("transform", `rotate(${rotDeg} ${x} ${y})`);
          }
          return img;
        };

        if(placement === "scatter"){
          // RNG deterministico (seed) per non cambiare i decor ad ogni refresh
          const seed = (typeof decor.seed === "number") ? decor.seed : 1337;
          let s = seed >>> 0;
          const rand = () => {
            // xorshift32
            s ^= (s << 13) >>> 0;
            s ^= (s >> 17) >>> 0;
            s ^= (s << 5) >>> 0;
            return (s >>> 0) / 4294967296;
          };

          const dist2 = (ax, ay, bx, by) => {
            const dx = ax - bx, dy = ay - by;
            return dx*dx + dy*dy;
          };

          const segDist2 = (px, py, ax, ay, bx, by) => {
            // distanza quadratica punto-segmento
            const vx = bx - ax, vy = by - ay;
            const wx = px - ax, wy = py - ay;
            const c1 = vx*wx + vy*wy;
            if(c1 <= 0) return dist2(px, py, ax, ay);
            const c2 = vx*vx + vy*vy;
            if(c2 <= c1) return dist2(px, py, bx, by);
            const t = c1 / c2;
            const projx = ax + t*vx, projy = ay + t*vy;
            return dist2(px, py, projx, projy);
          };

          const minDistToNodes = (decor.minDistToNodes ?? 7);        // in punti su 0..100
          const minDistToTrack = (decor.minDistToTrack ?? 5);
          const minDistBetween = (decor.minDistBetween ?? 7);
          const minDistToLandmarks = (decor.minDistToLandmarks ?? 9);

          const minNodes2 = minDistToNodes * minDistToNodes;
          const minTrack2 = minDistToTrack * minDistToTrack;
          const minBetween2 = minDistBetween * minDistBetween;
          const minLms2 = minDistToLandmarks * minDistToLandmarks;

          // Punti occupati: caselle
          const nodePts = pts.slice();

          // Punti occupati: landmarks
          const lmPts = [];
          for(const lm of this._getLayoutLandmarks()){
            if(typeof lm.x === "number" && typeof lm.y === "number"){
              lmPts.push([lm.x, lm.y]);
            }
          }

          // Quanti decor piazzare
          const every = Math.max(1, decor.everyNSteps || 4);
          const count = Math.max(1, decor.count || Math.ceil(pts.length / every));

          // Area valida (evita bordi)
          const pad = Math.max(2, decor.boundsPadding ?? 6);
          const minX = pad, maxX = 100 - pad;
          const minY = pad, maxY = 100 - pad;

          const chosen = [];
          const maxAttempts = Math.max(500, count * 140);

          let imgIdx = 0;
          for(let attempt=0; attempt<maxAttempts && chosen.length < count; attempt++){
            const x = minX + rand() * (maxX - minX);
            const y = minY + rand() * (maxY - minY);

            // 1) lontano dai nodi
            let ok = true;
            for(const [nx, ny] of nodePts){
              if(dist2(x,y,nx,ny) < minNodes2){ ok = false; break; }
            }
            if(!ok) continue;

            // 2) lontano dai landmark
            for(const [lx, ly] of lmPts){
              if(dist2(x,y,lx,ly) < minLms2){ ok = false; break; }
            }
            if(!ok) continue;

            // 3) lontano dal percorso (polyline)
            for(let i=0;i<pts.length-1;i++){
              const [ax,ay] = pts[i];
              const [bx,by] = pts[i+1];
              if(segDist2(x,y,ax,ay,bx,by) < minTrack2){ ok = false; break; }
            }
            if(!ok) continue;

            // 4) non troppo vicino ad altri decor
            for(const [dx, dy] of chosen){
              if(dist2(x,y,dx,dy) < minBetween2){ ok = false; break; }
            }
            if(!ok) continue;

            chosen.push([x,y]);

            const href = decor.images[imgIdx % decor.images.length];
            const rot = (typeof decor.rotate === "number")
              ? decor.rotate
              : Math.round((rand()*2 - 1) * (decor.rotateJitter ?? 18)); // jitter +/- 18°
            g.appendChild(mkImg(href, x, y, rot));
            imgIdx++;
          }
        }else{
          // placement === "track" (vecchio comportamento)
          const every = Math.max(1, decor.everyNSteps || 3);
          let imgIdx = 0;
          for(let i=0;i<pts.length;i+=every){
            const [x,y] = pts[i];
            const href = decor.images[imgIdx % decor.images.length];
            const rot = (typeof decor.rotate === "number") ? decor.rotate : 0;
            g.appendChild(mkImg(href, x, y, rot));
            imgIdx++;
          }
        }

        // Inserisco i decor SOTTO al percorso (così il percorso resta leggibile).
        // Siccome li stiamo mettendo in zone "vuote", non verranno coperti dalle caselle.
        svg.appendChild(g);
      }

      // Percorso a segmenti (colorato)
const segs = this._getLayoutTrackSegments() || [{ from: 0, to: 80, color: "rgba(255,255,255,0.22)" }];

const byId = squares.slice().sort((a,b)=>a.id-b.id);
const minId = byId[0]?.id ?? 0;
const maxId = byId[byId.length-1]?.id ?? 0;

for(const seg of segs){
  const from = Math.max(minId, Math.min(maxId, Number(seg.from)));
  const to   = Math.max(minId, Math.min(maxId, Number(seg.to)));
  const a = Math.min(from, to);
  const b = Math.max(from, to);

  const ptsSeg = byId
    .filter(s => s.id >= a && s.id <= b)
    .map(s => [s.pos.x, s.pos.y]);

  if(ptsSeg.length < 2) continue;

  const dSeg = ["M", ptsSeg[0][0], ptsSeg[0][1]];
  for(let i=1;i<ptsSeg.length;i++) dSeg.push("L", ptsSeg[i][0], ptsSeg[i][1]);

  // “Pista” sotto (larga)
  const rail = document.createElementNS(ns, "path");
  rail.setAttribute("class", "rail");
  rail.setAttribute("d", dSeg.join(" "));
  rail.setAttribute("style", `stroke:${seg.color}; stroke-opacity:0.28;`);

  // Linea sopra (sottile)
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", dSeg.join(" "));
  path.setAttribute("style", `stroke:${seg.color};`);

  svg.appendChild(rail);
  svg.appendChild(path);
}


      this.boardEl.appendChild(svg);
      this.trackSvg = svg;
    }

    buildLandmarks(landmarks){
      if(!Array.isArray(landmarks)) return;

      for(const lm of landmarks){
        const el = document.createElement("div");
        el.className = "landmark";
        el.dataset.key = lm.key || "";
        el.style.left = `${lm.x}%`;
        el.style.top  = `${lm.y}%`;
        el.style.width = `${lm.w || 150}px`;
        el.style.height = `${lm.h || 210}px`;
        el.style.transform = `translate(-50%, -50%) rotate(${lm.rot || 0}deg)`;

        const tile = document.createElement("div");
        tile.className = "tile";
        if(lm.tile) tile.style.backgroundImage = `url('${lm.tile}')`;
        el.appendChild(tile);

        const label = document.createElement("div");
        label.className = "label";
        label.textContent = lm.title || lm.key || "—";
        el.appendChild(label);

        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.onLandmarkClick?.(lm);
        });

        this.boardEl.appendChild(el);
      }
    }

    buildNodes(squares){
      this.buildTrackFromSquares(squares);

      try{
        const lms = window.GOG_LAYOUT?.landmarks || [];
        this.buildLandmarks(lms);
      }catch(_e){}

      for(const sq of squares){
        const el = document.createElement("div");
        el.className = "node";
        el.dataset.id = String(sq.id);

        try{
          const total = (window.GOG_LAYOUT && typeof window.GOG_LAYOUT.total === "number")
            ? window.GOG_LAYOUT.total
            : (squares.length ? squares[squares.length-1].id : null);
          if(sq.id === total){
            el.classList.add("final");
          }
        }catch(_e){}

        el.dataset.era = sq.eraKey || "TBD";
        el.style.left = `${sq.pos.x}%`;
        el.style.top = `${sq.pos.y}%`;

        const w = sq.w || 54;
        const h = sq.h || 96;
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;

        const rot = (typeof sq.rot === "number") ? sq.rot : 0;
        el.style.transform = `translate(-50%, -50%) rotate(${rot}deg)`;

        const tile = document.createElement("div");
        tile.className = "tile";
        if(sq.tile){
          tile.style.backgroundImage = `url('${sq.tile}')`;
        }
        el.appendChild(tile);

        const num = document.createElement("div");
        num.className = "num";
        num.textContent = String(sq.id);
        el.appendChild(num);

        const tag = document.createElement("div");
        tag.className = "era-tag";
        tag.style.background = sq.color || "rgba(255,255,255,0.12)";
        el.appendChild(tag);

        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (ev.detail === 0) this.onNodeClick?.(sq.id);
        });

        this.boardEl.appendChild(el);
        this.nodes.set(sq.id, el);
      }
    }

    ensureTokens(players){
      for(const p of players){
        if(this.tokens.has(p.id)) continue;
        const t = document.createElement("div");
        t.className = "token";
        t.dataset.player = String(p.id);
        if (p.icon) {
  t.style.background = "transparent";
  t.style.backgroundImage = `url('${p.icon}')`;
  t.style.backgroundSize = "contain";
  t.style.backgroundRepeat = "no-repeat";
  t.style.backgroundPosition = "center";
} else {
  t.style.background = p.color; // fallback
}

        this.boardEl.appendChild(t);
        this.tokens.set(p.id, t);
      }
    }

    positionTokens(players){
      const bySquare = new Map();
      for(const p of players){
        const sid = p.pos;
        if(!bySquare.has(sid)) bySquare.set(sid, []);
        bySquare.get(sid).push(p);
      }

      for(const [sid, plist] of bySquare.entries()){
        const nodeEl = this.nodes.get(sid);
        if(!nodeEl) continue;

        const x = parseFloat(nodeEl.style.left);
        const y = parseFloat(nodeEl.style.top);

        const offsets = this._tokenOffsets(plist.length);
        plist.forEach((p, idx) => {
          const tok = this.tokens.get(p.id);
          if(!tok) return;
          tok.style.left = x + "%";
          tok.style.top = y + "%";
          tok.style.setProperty("--dx", offsets[idx].dx + "px");
          tok.style.setProperty("--dy", offsets[idx].dy + "px");
        });
      }
    }

    _tokenOffsets(n){
      const d = 13;
      if(n === 1) return [{dx:0,dy:0}];
      if(n === 2) return [{dx:-d,dy:0},{dx:d,dy:0}];
      if(n === 3) return [{dx:0,dy:-d},{dx:-d,dy:d},{dx:d,dy:d}];
      return [{dx:-d,dy:-d},{dx:d,dy:-d},{dx:-d,dy:d},{dx:d,dy:d}];
    }


    get compact(){ return this.smallScreen.matches; }

    // Il tabellone occupa tutta la finestra, ma il punto di interesse
    // va centrato nello spazio libero sopra le schede.
    freeHeight(){
      const h = this.viewportEl.clientHeight;
      if (!this.compact || !this.panel) return h;
      const top = this.viewportEl.getBoundingClientRect().top + this.viewportEl.clientTop;
      return clamp(this.panel.getBoundingClientRect().top - top, 0, h);
    }

    adjustForPanel(){
      if (!this.compact || !this.anchor || this.animating) return;
      this.ty = this.freeHeight()/2 - this.anchor.y * this.scale;
      this._applyTransform();
    }

    refreshView(){
      if (this.fitted) return this.fitToView({duration:1});
      if (!this.anchor) return this._applyTransform();
      this.tx = this.viewportEl.clientWidth/2 - this.anchor.x * this.scale;
      this.adjustForPanel();
    }

    manualView(){
      cancelAnimationFrame(this.frame);
      this.animating = false;
      this.fitted = false;
      this.anchor = null;
    }

    focusOnPercent(xPct, yPct, opts = {}){
      const {scale = 1.55, duration = 520} = opts;

      // xPct / yPct sono valori 0..1 riferiti al piano del tabellone (non alla viewport)
      const vw = this.viewportEl.clientWidth;
      const vh = this.viewportEl.clientHeight;

      const bw = this.boardEl.offsetWidth;
      const bh = this.boardEl.offsetHeight;

      const targetScale = clamp(scale, 0.4, 3.2);

      const xx = clamp(xPct, 0, 1) * bw;
      const yy = clamp(yPct, 0, 1) * bh;

      const targetTx = (vw/2) - (xx * targetScale);
      this.anchor = {x:xx,y:yy};
      this.fitted = false;
      const targetTy = this.freeHeight()/2 - yy * targetScale;

      this._animateTransform({tx: targetTx, ty: targetTy, scale: targetScale}, duration);
    }

    focusOnSquare(squareId, opts = {}){
      const {scale = 1.75, duration = 520} = opts;
      const nodeEl = this.nodes.get(squareId);
      if(!nodeEl) return;

      const xPct = parseFloat(nodeEl.style.left) / 100;
      const yPct = parseFloat(nodeEl.style.top) / 100;

      this.focusOnPercent(xPct, yPct, {scale, duration});
    }

    zoomBy(factor, center = null){
      const cx = center?.x ?? (this.viewportEl.clientWidth / 2);
      const cy = center?.y ?? (this.freeHeight() / 2);
      const anchor = this.anchor;
      this.manualView();
      if (!center) this.anchor = anchor;

      const newScale = clamp(this.scale * factor, this.compact ? Math.min(0.4,this.viewportEl.clientHeight/this.baseSize) : 0.4, 3.2);

      // Zoom verso il centro scelto (zoom a cursore)
      const beforeX = (cx - this.tx) / this.scale;
      const beforeY = (cy - this.ty) / this.scale;

      this.scale = newScale;

      const afterX = beforeX * this.scale;
      const afterY = beforeY * this.scale;

      this.tx = cx - afterX;
      this.ty = cy - afterY;

      this._applyTransform();
    }

    fitToView(opts = {}){
      const {padding = 8, duration = 280, zoomOut = 1.0} = opts;
      const vw = this.viewportEl.clientWidth;
      const vh = this.viewportEl.clientHeight;
      const bw = this.boardEl.offsetWidth;
      const bh = this.boardEl.offsetHeight;

      if(!vw || !vh || !bw || !bh){
        this.setTransform({tx: 0, ty: 0, scale: 1});
        return;
      }

      const pad = Math.max(0, padding);
      const scaleX = (vw - pad * 2) / bw;
      const scaleY = (vh - pad * 2) / bh;

      this.anchor = null;
      this.fitted = true;
      const targetScale = this.compact ? vh / bh : clamp(Math.min(scaleX, scaleY) * zoomOut, 0.4, 3.2);
      const targetTx = (vw - (bw * targetScale)) / 2;
      const targetTy = (vh - (bh * targetScale)) / 2;

      this._animateTransform({tx: targetTx, ty: targetTy, scale: targetScale}, duration);
    }

    setTransform({tx, ty, scale}){
      this.tx = tx;
      this.ty = ty;
      this.scale = scale;
      this._applyTransform();
    }

    _constrain(){
      // Mantiene il tabellone dentro la viewport (stile “mappa”, con un po' di margine)
      const margin = 90;
      const vw = this.viewportEl.clientWidth;
      const vh = this.viewportEl.clientHeight;
      const bw = this.boardEl.offsetWidth * this.scale;
      const bh = this.boardEl.offsetHeight * this.scale;

      if(!vw || !vh) return;

      if (this.compact) {
        // Consentire anche alle caselle sul bordo di raggiungere il centro.
        this.tx = clamp(this.tx, vw/2 - bw, vw/2);
        const middle = this.freeHeight() / 2;
        this.ty = clamp(this.ty, Math.min(0, middle - bh), Math.max(middle, (vh - bh) / 2));
        return;
      }
      // Se il board è più piccolo, lo centro.
      if(bw + margin * 2 <= vw){
        this.tx = (vw - bw) / 2;
      }else{
        const minTx = vw - bw - margin;
        const maxTx = margin;
        this.tx = clamp(this.tx, minTx, maxTx);
      }

      if(bh + margin * 2 <= vh){
        this.ty = (vh - bh) / 2;
      }else{
        const minTy = vh - bh - margin;
        const maxTy = margin;
        this.ty = clamp(this.ty, minTy, maxTy);
      }
    }

    _applyTransform(skipConstrain = false){
      if(!skipConstrain) this._constrain();
      // La scala di partenza è 1,6. Compensare solo sotto questa soglia.
      this.boardEl.style.setProperty("--pawn-scale", String(Math.max(1, 1.6 / this.scale)));
      this.boardEl.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
    }

    _animateTransform(target, duration){
      cancelAnimationFrame(this.frame);
      this.animating = true;
      const start = {tx: this.tx, ty: this.ty, scale: this.scale};
      const t0 = performance.now();
      const ease = (t) => t<0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;

      const tick = (now) => {
        const t = clamp((now - t0) / duration, 0, 1);
        const e = ease(t);
        this.tx = start.tx + (target.tx - start.tx) * e;
        this.ty = start.ty + (target.ty - start.ty) * e;
        this.scale = start.scale + (target.scale - start.scale) * e;
        this._applyTransform();
        if(t < 1) this.frame = requestAnimationFrame(tick);
        else {
          this.animating = false;
          this.adjustForPanel();
        }
      };
      this.frame = requestAnimationFrame(tick);
    }

    _bindPanZoom(){
      // Pan + pinch via Pointer Events
      this.viewportEl.addEventListener("pointerdown", (e) => {
        if(e.target && e.target.closest && e.target.closest(".zoom-controls, button, a, input, select, textarea")) return;

        if (e.button !== 0) return;
        const node = e.target.closest(".node");
        this.tap = !this.activePointers.size && node
          ? {id:e.pointerId, square:Number(node.dataset.id), x:e.clientX, y:e.clientY} : null;
        if (!this.tap) this.manualView();
        this.viewportEl.setPointerCapture(e.pointerId);
        this.activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});

        if(this.activePointers.size === 1){
          this.isDragging = true;
          this.dragStart = {x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty};
        }else if(this.activePointers.size === 2){
          // Inizio pinch: disattivo il drag
          this.isDragging = false;
          const pts = Array.from(this.activePointers.values());
          const dx = pts[0].x - pts[1].x;
          const dy = pts[0].y - pts[1].y;
          const dist = Math.hypot(dx, dy);

          const rect = this.viewportEl.getBoundingClientRect();
          const centerX = ((pts[0].x + pts[1].x) / 2) - rect.left;
          const centerY = ((pts[0].y + pts[1].y) / 2) - rect.top;

          this.pinch = {startDist: dist, startScale: this.scale, centerX, centerY};
        }
      });

      this.viewportEl.addEventListener("pointermove", (e) => {
        if(!this.activePointers.has(e.pointerId)) return;
        this.activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY});

        if (this.tap) {
          if (Math.hypot(e.clientX-this.tap.x,e.clientY-this.tap.y) < 8) return;
          this.tap = null;
          this.manualView();
        }

        // Pinch
        if(this.activePointers.size === 2 && this.pinch){
          const pts = Array.from(this.activePointers.values());
          const dx = pts[0].x - pts[1].x;
          const dy = pts[0].y - pts[1].y;
          const dist = Math.hypot(dx, dy);

          const factor = dist / Math.max(1, this.pinch.startDist);
          const targetScale = clamp(this.pinch.startScale * factor, this.compact ? Math.min(0.4,this.viewportEl.clientHeight/this.baseSize) : 0.4, 3.2);

          // Zoom verso il centro del pinch
          const cx = this.pinch.centerX;
          const cy = this.pinch.centerY;

          const beforeX = (cx - this.tx) / this.scale;
          const beforeY = (cy - this.ty) / this.scale;

          this.scale = targetScale;

          const afterX = beforeX * this.scale;
          const afterY = beforeY * this.scale;

          this.tx = cx - afterX;
          this.ty = cy - afterY;

          this._applyTransform();
          return;
        }

        // Drag (pan)
        if(!this.isDragging) return;
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        this.tx = this.dragStart.tx + dx;
        this.ty = this.dragStart.ty + dy;
        this._applyTransform();
      });

      const endPointer = (e) => {
        const tap = this.tap;
        this.tap = null;
        this.activePointers.delete(e.pointerId);
        if (tap && tap.id === e.pointerId && e.type === "pointerup" &&
            Math.hypot(e.clientX-tap.x,e.clientY-tap.y) < 8) {
          this.onNodeClick?.(tap.square);
        }
        if(this.activePointers.size < 2){
          this.pinch = null;
        }
        if(this.activePointers.size === 0){
          this.isDragging = false;
        }
      };
      this.viewportEl.addEventListener("pointerup", endPointer);
      this.viewportEl.addEventListener("pointercancel", endPointer);

      // Zoom con rotella (senza Ctrl, stile mappa)
      this.viewportEl.addEventListener("wheel", (e) => {
        e.preventDefault();

        const delta = -e.deltaY;
        const factor = delta > 0 ? 1.08 : 0.92;

        const rect = this.viewportEl.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;

        this.zoomBy(factor, {x: cx, y: cy});
      }, {passive:false});
    }
  }

  window.GOG_Board = Board;
})();
