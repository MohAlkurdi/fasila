// The printed sides of the specimen book, in order. Side 2i is the front of sheet i, side 2i+1 its back.
// Images come from /sheets/ via scripts/render-pages.mjs; these lines are their alt text.
export const PAGES = [
  "Cover: فاصلة in large outlined letters with their Bézier points, and Fasila in pixel lettering, on blue.",
  "Type specimen: pixel lettering, and the word fasila drawn as outlines with Bézier points on its metric lines.",
  "Two scripts: a and ع drawn as outlines filled with their own point coordinates, with sample text in Latin and Arabic at weights 400 and 700.",
  "Nine weights, from Thin 100 to Black 900, with فاصلة on its metric lines.",
  "One axis: the letter S at weights 100, 400 and 900 laid over each other, with lines joining matching points.",
  "The Riyal sign, U+20C1, as an outline with its points, on a field of prices.",
  "The Riyal in use: prices and an example invoice in Arabic and English.",
  "Five families: Sans, Round, Text, Serif and Mono, each setting Fasila and فاصلة.",
  "Reading: a paragraph in Arabic and in English, set in Fasila Text.",
  "Mono: Il1|O0, box drawing and the 256 braille patterns, light on dark.",
  "Character set: Latin, Arabic, figures and symbols in a grid with their code points.",
  "Back cover: colophon and licenses.",
];
export const pageFile = (i) => `pages/${String(i).padStart(2, "0")}.jpg`;
