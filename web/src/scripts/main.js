// One entry, so the build emits a single script.
import { startHero } from "./hero.js";
import { initBook } from "./book.js";
import { initRiyal, initFeatures, initTerminal, initGlyphs, initTester } from "./tools.js";

initBook(); initRiyal(); initFeatures(); initTerminal(); initGlyphs(); initTester();
startHero();
