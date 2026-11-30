// Doria VS Fieschi - generatore carte (base)
// Nota: valori sovrapposti sono voluti (Soldati 1–15, Eventi 10–19, Nobili 16–30)

(function(){
  function makeDeck(faction){
    const cards = [];
    // Soldati 1..15
    for(let v=1; v<=15; v++){
      cards.push({
        id: `${faction}-S-${v}`,
        faction,
        type: "soldato",
        value: v,
        name: `Soldato ${v}`
      });
    }
    // Eventi 10..19 (10 carte)
    for(let v=10; v<=19; v++){
      cards.push({
        id: `${faction}-E-${v}`,
        faction,
        type: "evento",
        value: v,
        name: `Evento ${v}`
      });
    }
    // Nobili 16..30
    for(let v=16; v<=30; v++){
      cards.push({
        id: `${faction}-N-${v}`,
        faction,
        type: "nobile",
        value: v,
        name: `Nobile ${v}`
      });
    }
    return cards;
  }

  window.DVF = window.DVF || {};
  window.DVF.CARDS = {
    DORIA: makeDeck("DORIA"),
    FIESCHI: makeDeck("FIESCHI"),
  };
})();
