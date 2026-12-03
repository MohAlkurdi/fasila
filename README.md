<div align="center">

# Fasila · فاصلة

**An open type family for Arabic and Latin.**<br>
Five families · one weight axis, 100–900 · upright and italic · the new Saudi Riyal sign ⃁

[**Website**](https://mohalkurdi.github.io/fasila/) ·
[**Download**](https://mohalkurdi.github.io/fasila/downloads/Fasila.zip) ·
[Releases](https://github.com/MohAlkurdi/fasila/releases) ·
[License](fonts/OFL.txt)

<a href="https://mohalkurdi.github.io/fasila/"><img src="docs/hero.png" alt="The word Fasila drawn as live Bézier outlines, with its metric lines and point handles" width="100%"></a>

</div>

> *Fasila* (فاصلة) is Arabic for **comma**: the small mark that lets a sentence breathe.

## Why Fasila

- **Two scripts, one rhythm.** Arabic is scaled to the Latin x-height and shares one line height, so mixed text sits on the same lines.
- **Greek and Cyrillic too.** Monotonic and polytonic Greek and the Cyrillic alphabets, in every family and weight.
- **Five voices.** Sans, Round, Text, Serif and Mono, all from one design.
- **Variable.** One `wght` axis from Thin 100 to Black 900 (Mono to 700), with matching italics.
- **Ready for prices.** The Saudi Riyal sign, U+20C1 `⃁`, in every family and weight.
- **Free.** SIL Open Font License 1.1: use it in apps, sites, print and logos, commercial or not.

<a href="https://mohalkurdi.github.io/fasila/#specimen-book"><img src="docs/book.jpg" alt="A spread of the Fasila specimen book, rendered in WebGL" width="100%"></a>

## Download

**[Fasila.zip](https://mohalkurdi.github.io/fasila/downloads/Fasila.zip)** has all 10 fonts as TTF (desktop) and WOFF2 (web), plus the license.

| Family | Upright | Italic |
| --- | --- | --- |
| Fasila Sans | [TTF](fonts/FasilaSans%5Bwght%5D.ttf) | [TTF](fonts/FasilaSans-Italic%5Bwght%5D.ttf) |
| Fasila Round | [TTF](fonts/FasilaRound%5Bwght%5D.ttf) | [TTF](fonts/FasilaRound-Italic%5Bwght%5D.ttf) |
| Fasila Text | [TTF](fonts/FasilaText%5Bwght%5D.ttf) | [TTF](fonts/FasilaText-Italic%5Bwght%5D.ttf) |
| Fasila Serif | [TTF](fonts/FasilaSerif%5Bwght%5D.ttf) | [TTF](fonts/FasilaSerif-Italic%5Bwght%5D.ttf) |
| Fasila Mono | [TTF](fonts/FasilaMono%5Bwght%5D.ttf) | [TTF](fonts/FasilaMono-Italic%5Bwght%5D.ttf) |

**Desktop:** unzip, open the `ttf` folder and double-click each font to install.

**Web:** copy the `webfonts` folder into your site and add:

```css
@font-face {
  font-family: "Fasila Sans";
  src: url("webfonts/FasilaSans[wght].woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}

body { font-family: "Fasila Sans", system-ui, sans-serif; }
```

## The site

[mohalkurdi.github.io/fasila](https://mohalkurdi.github.io/fasila/) is a specimen you can play with:

- a hero that draws the letters as live Bézier outlines you can drag
- a twelve-page specimen book you can turn, in WebGL
- a type tester, weight and family comparisons, and the full character set

## Repository

| Folder | What it holds |
| --- | --- |
| [`fonts/`](fonts) | The fonts and their license |
| [`build/`](build) | Scripts that build the fonts and export outlines for the site |
| [`web/`](web) | The Astro site and the three.js specimen book |

## License

The fonts are under the [SIL Open Font License 1.1](fonts/OFL.txt). The copyright notices are in that file.
