// Memoia - livelli base (max 6x8 su mobile)
// Nota: livelli e timer sono volutamente "generosi". Li ritocchiamo dopo.
window.LEVELS = {
  easy: {
    label: "Facile",
    levels: [
      { rows: 4, cols: 4 },
      { rows: 6, cols: 4 },
      { rows: 6, cols: 6 }
    ]
  },
  medium: {
    label: "Medio",
    levels: [
      { rows: 6, cols: 4 },
      { rows: 6, cols: 6 },
      { rows: 8, cols: 6 }
    ]
  },
  hard: {
    label: "Difficile",
    levels: [
      { rows: 6, cols: 6 },
      { rows: 8, cols: 6 },
      { rows: 8, cols: 6 }
    ]
  }
};
