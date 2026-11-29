// Pure data, safe to import at build time and in the browser.
export const FAMS = [
  { k: "sans", name: "Fasila Sans", max: 900, use: "Interfaces and display" },
  { k: "round", name: "Fasila Round", max: 900, use: "Softer interfaces" },
  { k: "text", name: "Fasila Text", max: 900, use: "Long reading" },
  { k: "serif", name: "Fasila Serif", max: 900, use: "Reading with serifs" },
  { k: "mono", name: "Fasila Mono", max: 700, use: "Code and terminals" },
];
export const WEIGHTS = [[100, "Thin"], [200, "Extra Light"], [300, "Light"], [400, "Regular"], [500, "Medium"], [600, "Semi Bold"], [700, "Bold"], [800, "Extra Bold"], [900, "Black"]];
export const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
export const stack = (f) => `"${f.name}", "Fasila Sans", system-ui, sans-serif`;
