/*
 * Re-generate assets/fonts/fonts.css with the local WOFF2 files embedded.
 * This keeps the race-day page fully self-contained (including file:// use)
 * while keeping the original font files and licenses in the repo.
 *
 * Run: node tools/embed-fonts.js
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const files = [
  ["Barlow Condensed", "500", "normal", "barlow-condensed-500.woff2"],
  ["Barlow Condensed", "600", "normal", "barlow-condensed-600.woff2"],
  ["Barlow Condensed", "700", "normal", "barlow-condensed-700.woff2"],
  ["Playfair Display", "600", "italic", "playfair-display-600-italic.woff2"],
  ["Playfair Display", "600 700", "normal", "playfair-display-600.woff2"]
];

let out = [
  "/* Casino Night Derby — self-hosted Google Fonts (SIL Open Font License).",
  "   Fonts are embedded as base64 so the site also works from disk and on an isolated projector.",
  "   License texts: assets/fonts/OFL-PlayfairDisplay.txt and OFL-BarlowCondensed.txt. */",
  ""
].join("\n");

for (const [family, weight, style, file] of files) {
  const fontPath = path.join(root, "assets", "fonts", file);
  const b64 = fs.readFileSync(fontPath).toString("base64");
  out +=
    "@font-face{font-family:'" +
    family +
    "';font-style:" +
    style +
    ";font-weight:" +
    weight +
    ";font-display:swap;src:url(data:font/woff2;base64," +
    b64 +
    ") format('woff2');}\n";
}

const target = path.join(root, "assets", "fonts", "fonts.css");
fs.writeFileSync(target, out);
console.log("Wrote", path.relative(root, target), fs.statSync(target).size, "bytes");
