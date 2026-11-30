// levels.js — Puzzle
// Struttura attesa assets:
// assets/puzzle_personaggi/01.webp ... 24.webp
// assets/puzzle_palazzi/01.webp ... 24.webp
// assets/puzzle_cibo/01.webp ... 24.webp
// assets/puzzle_tradizioni/01.webp ... 24.webp
// assets/puzzle_stemmi/01.webp ... 24.webp

const PUZZLE_ROUNDS_PER_GAME = 5;

const PUZZLE_CATEGORIES = [
  { id: "personaggi", label: "Personaggi", folder: "puzzle_personaggi", count: 24 },
  { id: "palazzi", label: "Palazzi", folder: "puzzle_palazzi", count: 24 },
  { id: "cibo", label: "Cibo", folder: "puzzle_cibo", count: 24 },
  { id: "tradizioni", label: "Tradizioni", folder: "puzzle_tradizioni", count: 24 },
  { id: "stemmi", label: "Stemmi", folder: "puzzle_stemmi", count: 24 },
  { id: "mix", label: "Mix", folder: null, count: null },
];

const PUZZLE_DIFFICULTIES = [
  { id: "easy", label: "Facile (3×3)", size: 3 },
  { id: "medium", label: "Medio (4×4)", size: 4 },
  { id: "hard", label: "Difficile (5×5)", size: 5 },
];

function pad2(n){ return String(n).padStart(2,"0"); }

function buildCategoryImageList(categoryId){
  const cat = PUZZLE_CATEGORIES.find(c => c.id === categoryId);
  if (!cat) return [];
  if (cat.id === "mix"){
    // Mix virtuale: concatena tutte le categorie (escluso mix)
    const all = [];
    for (const c of PUZZLE_CATEGORIES){
      if (c.id === "mix") continue;
      all.push(...buildCategoryImageList(c.id));
    }
    return all;
  }

  const out = [];
  for (let i=1; i<=cat.count; i++){
    out.push(`assets/${cat.folder}/${pad2(i)}.webp`);
  }
  return out;
}

function sampleUnique(arr, n){
  const a = arr.slice();
  for (let i=a.length-1; i>0; i--){
    const j = Math.floor(Math.random()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a.slice(0, Math.min(n, a.length));
}
