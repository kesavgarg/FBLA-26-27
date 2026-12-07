// Renders the project's documentation files as branded PDFs.
// Usage (from the project root): node presentation/tools/docs.mjs presentation/documentation
import { chromium } from "@playwright/test";
import { marked } from "marked";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const REPO = "https://github.com/kesavgarg/FBLA-26-27/blob/main/";
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });

const DOCS = [
  ["README.md", "1-README.pdf", "README"],
  ["docs/source-code.md", "2-Source-Code.pdf", "Source code"],
  ["docs/libraries.md", "3-Libraries-and-Templates.pdf", "Libraries & templates"],
  ["docs/attribution.md", "4-Attribution.pdf", "Attribution"],
  ["docs/user-guide.md", "5-User-Guide.pdf", "User guide"],
];

const css = `
@page { size: Letter; margin: 0.6in 0.65in 0.65in; @bottom-left { content: "Goodson Drug Co. · Documentation"; font: 500 8.5pt Inter; color: #8A99AB; } @bottom-right { content: counter(page) " / " counter(pages); font: 600 8.5pt Inter; color: #5B6B7F; } }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 400 10.2pt/1.55 Inter, sans-serif; color: #18324B; }
.band { display:flex; align-items:center; justify-content:space-between; border-bottom: 3px solid #1F6FA8; padding-bottom: 10px; margin-bottom: 18px; }
.band .brand { display:flex; align-items:center; gap: 10px; font: 600 10pt Inter; }
.mark { width: 30px; height: 30px; border-radius: 8px; background: #D9EEFB; border: 1px solid #A9D8F5; color: #18324B; font: 600 16pt/30px Fraunces, serif; text-align: center; }
.mark sup { color: #1F6FA8; font: 700 8pt Inter; }
.tag { font: 600 8.5pt Inter; letter-spacing: .08em; text-transform: uppercase; color: #1F6FA8; background: #F1F8FC; border: 1px solid #D9EEFB; border-radius: 999px; padding: 4px 10px; }
h1 { font: 600 25pt/1.15 Fraunces, serif; margin: 0 0 12px; letter-spacing: -0.01em; }
h2 { font: 650 14pt Inter; margin: 22px 0 8px; padding-top: 6px; border-top: 1px solid #E5EDF3; break-after: avoid; }
h3 { font: 650 11.5pt Inter; margin: 16px 0 6px; break-after: avoid; }
p, li { margin: 6px 0; }
a { color: #1F6FA8; text-decoration: none; border-bottom: 1px solid #A9D8F5; }
blockquote { margin: 10px 0; padding: 10px 14px; background: #F1F8FC; border-left: 3px solid #1F6FA8; border-radius: 6px; }
blockquote p { margin: 0; }
code { font: 500 8.6pt "JetBrains Mono", monospace; background: #F1F8FC; border: 1px solid #E5EDF3; border-radius: 4px; padding: 0 3px; color: #12456E; }
pre { background: #0E2235; color: #D9EEFB; padding: 10px 14px; border-radius: 8px; break-inside: avoid; }
pre code { background: none; border: 0; color: inherit; padding: 0; }
table { width: 100%; border-collapse: collapse; margin: 8px 0 12px; font-size: 9.2pt; break-inside: auto; }
th { text-align: left; font: 600 8.4pt Inter; text-transform: uppercase; letter-spacing: .05em; color: #5B6B7F; border-bottom: 2px solid #E5EDF3; padding: 6px 7px; }
td { border-bottom: 1px solid #E5EDF3; padding: 6px 7px; vertical-align: top; }
tr { break-inside: avoid; }
hr { border: 0; border-top: 1px solid #E5EDF3; margin: 16px 0; }
`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [src, out, label] of DOCS) {
  const dir = path.dirname(src);
  const md = fs.readFileSync(path.join(ROOT, src), "utf8");
  // Relative links become their GitHub addresses, so they work from the PDF.
  marked.use({
    walkTokens(token) {
      if (token.type === "link" && !/^(https?:|mailto:|#)/.test(token.href)) token.href = REPO + path.normalize(path.join(dir, token.href));
    },
  });
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;650;700&family=Fraunces:opsz,wght@9..144,600&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>${css}</style></head><body>
<div class="band"><span class="brand"><span class="mark">G<sup>+</sup></span>Goodson Drug Co. · Digital Pharmacy Ordering Platform</span><span class="tag">${label}</span></div>
${marked.parse(md)}
<p style="margin-top:18px;font-size:8.5pt;color:#8A99AB">Source: <a href="${REPO}${src}">${REPO}${src}</a></p>
</body></html>`;
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: path.join(OUT, out), format: "Letter", printBackground: true, preferCSSPageSize: true });
  console.log("wrote", out);
}
await browser.close();
