// Finds free-licence photo candidates (CC0, public domain, CC BY) for every
// product on Openverse and writes contact sheets to pick from.
// Usage: node presentation/tools/photo-candidates.mjs <outdir>
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

export const QUERIES = {
  "select-acetaminophen-500": "paracetamol tablets",
  "select-ibuprofen-200": "ibuprofen tablets",
  "select-naproxen-220": "naproxen tablets",
  "select-aspirin-81": "aspirin tablets",
  "heat-wrap-back": "heating pad",
  "select-daytime-cold": "softgel",
  "select-cough-syrup": "cough syrup",
  "select-loratadine-10": "blister pack tablets",
  "saline-nasal-spray": "nasal spray",
  "honey-lozenges": "cough drops",
  "select-vitamin-d3": "vitamin D capsules",
  "select-multivitamin-50": "multivitamin tablets",
  "kids-gummy-vitamins": "gummy vitamins",
  "select-vitamin-c": "vitamin c",
  "select-bandages-assorted": "adhesive bandages",
  "first-aid-kit-family": "first aid kit",
  "antiseptic-wipes": "alcohol swab",
  "instant-cold-pack": "ice pack",
  "gentle-moisturizer": "lotion pump bottle",
  "spf-50-sunscreen": "sunscreen",
  "soft-toothbrush-2": "toothbrush",
  "lip-balm-shea": "lip balm",
  "digital-thermometer": "digital thermometer",
  "bp-monitor-arm": "blood pressure monitor",
  "weekly-pill-organizer": "pill organizer",
  "reading-glasses-2": "reading glasses",
  "bulldog-mug": "coffee mug",
  "get-well-basket": "gift basket",
  "scented-candle": "candle jar",
  "rx-benzonatate-100": "capsules",
  "rx-amoxicillin-500": "amoxicillin capsules",
  "rx-lisinopril-10": "prescription pills",
  "rx-atorvastatin-20": "prescription pill bottle",
  "rx-levothyroxine-50": "tablets medicine white",
  "wheelchair-folding": "wheelchair",
  "rollator-walker": "rollator",
  "folding-walker": "walking frame zimmer",
  "shower-chair": "shower chair",
  "knee-brace-hinged": "knee brace",
  "wrist-brace": "wrist brace",
  "compression-socks": "compression stockings",
  "gel-insoles": "shoe insoles",
  "walking-cane": "walking cane",
  "clove-oil": "cloves",
  "peppermint-spirits": "peppermint",
  "camphor-blocks": "camphor tablets",
  "raw-catnip": "catnip",
  "epsom-salt": "epsom salt",
};

const out = process.argv[2];
if (!out) throw new Error("usage: photo-candidates.mjs <outdir>");
mkdirSync(out, { recursive: true });

const all = {};
const OK = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/i;
for (const [slug, q] of Object.entries(QUERIES)) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q + " filetype:bitmap")}&gsrlimit=24&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=900`;
  let data;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": "student-project-photo-picker/1.0" } });
    const text = await res.text();
    try { data = JSON.parse(text); break; } catch { if (attempt > 6) throw new Error(text.slice(0, 80)); await new Promise((r) => setTimeout(r, 5000 * (attempt + 1))); }
  }
  const pages = Object.values(data.query?.pages ?? {}).sort((a, b) => a.index - b.index);
  all[slug] = pages
    .map((p) => {
      const ii = p.imageinfo?.[0];
      if (!ii) return null;
      const m = ii.extmetadata ?? {};
      const strip = (v) => (v ?? "").replace(/<[^>]+>/g, "").trim();
      return {
        title: p.title,
        url: ii.thumburl,
        thumb: ii.thumburl,
        page: ii.descriptionurl,
        license: strip(m.LicenseShortName?.value),
        license_url: m.LicenseUrl?.value ?? "",
        creator: strip(m.Artist?.value).slice(0, 120),
        w: ii.width,
        h: ii.height,
      };
    })
    .filter((c) => c && OK.test(c.license) && c.w >= 600)
    .slice(0, 12)
    .map((c, i) => ({ i, ...c }));
  process.stdout.write(`${slug}:${all[slug].length} `);
  await new Promise((r) => setTimeout(r, 1500));
}
writeFileSync(join(out, "candidates.json"), JSON.stringify(all, null, 1));

// Contact sheets, 6 products per sheet.
const slugs = Object.keys(all);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
for (let s = 0; s * 6 < slugs.length; s++) {
  const rows = slugs.slice(s * 6, s * 6 + 6).map(
    (slug) => `<div class=row><b>${slug}</b><div class=grid>${all[slug]
      .map((c) => `<figure><img src="${c.thumb}"><figcaption>${c.i}</figcaption></figure>`)
      .join("")}</div></div>`,
  );
  await page.setContent(
    `<style>body{margin:8px;font:14px sans-serif}.row{margin-bottom:6px}.grid{display:flex;gap:4px}figure{margin:0;position:relative}img{width:140px;height:105px;object-fit:cover;display:block}figcaption{position:absolute;top:0;left:0;background:#000;color:#fff;padding:1px 5px;font-weight:bold}</style>${rows.join("")}`,
    { waitUntil: "networkidle", timeout: 60000 },
  ).catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, `sheet-${s}.jpg`), fullPage: true, type: "jpeg", quality: 70 });
}
await browser.close();
console.log("\nsheets done");
