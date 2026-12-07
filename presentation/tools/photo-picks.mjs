// Downloads the chosen Wikimedia Commons photo for each product, crops it to
// the product card's 8:7 shape, saves public/products/photos/<slug>.webp and
// writes src/lib/product-photos.ts with the credit and license for each.
// Usage: node presentation/tools/photo-picks.mjs <candidates.json>
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// slug → [candidate slug, index] or a Commons file title.
const PICKS = {
  "select-acetaminophen-500": ["select-acetaminophen-500", 11],
  "select-ibuprofen-200": ["select-ibuprofen-200", 5],
  "select-naproxen-220": ["select-naproxen-220", 0],
  "select-aspirin-81": ["select-aspirin-81", 4],
  "heat-wrap-back": ["heat-wrap-back", 3],
  "select-daytime-cold": ["select-daytime-cold", 6],
  "select-cough-syrup": ["select-cough-syrup", 2],
  "select-loratadine-10": ["select-loratadine-10", 1],
  "saline-nasal-spray": ["saline-nasal-spray", 4],
  "honey-lozenges": ["honey-lozenges", 3],
  "select-vitamin-d3": ["select-daytime-cold", 0],
  "select-multivitamin-50": ["select-multivitamin-50", 3],
  "kids-gummy-vitamins": ["kids-gummy-vitamins", 0],
  "select-vitamin-c": ["select-vitamin-c", 9],
  "select-bandages-assorted": ["select-bandages-assorted", 11],
  "first-aid-kit-family": ["first-aid-kit-family", 9],
  "antiseptic-wipes": ["antiseptic-wipes", 3],
  "instant-cold-pack": ["instant-cold-pack", 11],
  "gentle-moisturizer": "File:White moisturizer.jpg",
  "spf-50-sunscreen": ["spf-50-sunscreen", 0],
  "soft-toothbrush-2": ["soft-toothbrush-2", 0],
  "lip-balm-shea": ["lip-balm-shea", 3],
  "digital-thermometer": ["digital-thermometer", 10],
  "bp-monitor-arm": ["bp-monitor-arm", 0],
  "weekly-pill-organizer": ["weekly-pill-organizer", 6],
  "reading-glasses-2": ["reading-glasses-2", 0],
  "bulldog-mug": ["bulldog-mug", 1],
  "get-well-basket": ["get-well-basket", 0],
  "scented-candle": ["scented-candle", 4],
  "rx-benzonatate-100": ["rx-benzonatate-100", 11],
  "rx-amoxicillin-500": ["rx-amoxicillin-500", 4],
  "rx-lisinopril-10": ["rx-lisinopril-10", 4],
  "rx-atorvastatin-20": ["rx-atorvastatin-20", 8],
  "rx-levothyroxine-50": ["rx-levothyroxine-50", 8],
  "wheelchair-folding": ["wheelchair-folding", 5],
  "rollator-walker": ["rollator-walker", 3],
  "folding-walker": ["folding-walker", 2],
  "shower-chair": ["shower-chair", 9],
  "knee-brace-hinged": "File:Orthotics - Knee Brace (36209261475).jpg",
  "wrist-brace": ["wrist-brace", 1],
  "compression-socks": ["compression-socks", 8],
  "gel-insoles": ["gel-insoles", 9],
  "walking-cane": ["walking-cane", 8],
  "clove-oil": ["clove-oil", 4],
  "peppermint-spirits": ["peppermint-spirits", 0],
  "camphor-blocks": ["camphor-blocks", 0],
  "raw-catnip": ["raw-catnip", 4],
  "epsom-salt": ["epsom-salt", 8],
};

const UA = { "User-Agent": "student-project-photo-picker/1.0" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (v) => (v ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

async function json(url) {
  for (let attempt = 0; ; attempt++) {
    const text = await (await fetch(url, { headers: UA })).text();
    try {
      return JSON.parse(text);
    } catch {
      if (attempt > 6) throw new Error(text.slice(0, 80));
      console.log(`  api busy, retry ${attempt + 1}`);
      await sleep(5000 * (attempt + 1));
    }
  }
}

/** Look a Commons file up by title: 1200px URL plus credit fields. */
async function lookup(title) {
  // Wikimedia only serves standard thumbnail sizes quickly (960, 500, 330...);
  // originals are rate-limited. Ask for the biggest standard size that is
  // smaller than the original.
  const ask = (width) =>
    json(
      `https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=${encodeURIComponent(title)}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=${width}`,
    ).then((data) => Object.values(data.query.pages)[0]);
  let page = await ask(960);
  const original = page.imageinfo[0].width;
  if (original <= 960) page = await ask(original > 500 ? 500 : 330);
  const ii = page.imageinfo[0];
  const m = ii.extmetadata ?? {};
  return {
    title: page.title,
    url: ii.thumburl,
    page: ii.descriptionurl,
    license: strip(m.LicenseShortName?.value),
    license_url: m.LicenseUrl?.value ?? "",
    creator: strip(m.Artist?.value).slice(0, 120) || "Unknown",
  };
}

const candidates = JSON.parse(readFileSync(process.argv[2], "utf8"));
const outDir = "public/products/photos";
mkdirSync(outDir, { recursive: true });
const tmp = join(tmpdir(), "goodson-photo.jpg");
const credits = {};
// Resume: keep photos (and credits) already saved by an earlier run.
const creditsFile = join(outDir, "credits.json");
const existing = existsSync(creditsFile) ? JSON.parse(readFileSync(creditsFile, "utf8")) : {};

for (const [slug, pick] of Object.entries(PICKS)) {
  const done = credits[slug] === undefined && existsSync(join(outDir, `${slug}.webp`)) && existing[slug];
  if (done) {
    credits[slug] = existing[slug];
    continue;
  }
  const title = typeof pick === "string" ? pick : candidates[pick[0]][pick[1]].title;
  const info = await lookup(title);
  let bytes;
  for (let attempt = 0; ; attempt++) {
    bytes = Buffer.from(await (await fetch(info.url, { headers: UA })).arrayBuffer());
    const isImage = (bytes[0] === 0xff && bytes[1] === 0xd8) || (bytes[0] === 0x89 && bytes[1] === 0x50) || bytes.subarray(0, 3).toString() === "GIF";
    if (isImage) break;
    console.log(`  ${slug}: not an image yet (${bytes.subarray(0, 40).toString().replace(/\s+/g, ' ')}), retry ${attempt + 1}`);
    if (attempt > 6) throw new Error(`Not an image for ${slug}: ${bytes.subarray(0, 60).toString()}`);
    await sleep(8000 * (attempt + 1));
  }
  writeFileSync(tmp, bytes);
  // Center-crop to 8:7, scale to 800×700, save as WebP.
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-y", "-i", tmp,
    "-vf", "crop='min(iw,ih*8/7)':'min(ih,iw*7/8)',scale=800:700",
    "-frames:v", "1", `${tmp}.png`,
  ]);
  execFileSync("cwebp", ["-quiet", "-q", "78", `${tmp}.png`, "-o", join(outDir, `${slug}.webp`)]);
  credits[slug] = { title: info.title.replace(/^File:/, ""), creator: info.creator, license: info.license, licenseUrl: info.license_url, source: info.page };
  writeFileSync(creditsFile, JSON.stringify({ ...existing, ...credits }, null, 1));
  process.stdout.write(`${slug} `);
  await sleep(2500);
}
rmSync(creditsFile, { force: true });
rmSync(tmp, { force: true });
rmSync(`${tmp}.png`, { force: true });

writeFileSync(
  "src/lib/product-photos.ts",
  `/**
 * Product photos (public/products/photos/<slug>.webp) and their credits.
 * GENERATED by presentation/tools/photo-picks.mjs. Do not edit by hand.
 * All photos are free-licensed images from Wikimedia Commons (CC0, public
 * domain, CC BY or CC BY-SA), cropped and resized; the cropped versions are
 * shared under the same license as each original. Credited on /credits.
 */
export type PhotoCredit = { title: string; creator: string; license: string; licenseUrl: string; source: string };

export const PRODUCT_PHOTOS: Record<string, PhotoCredit> = ${JSON.stringify(credits, null, 2)};

/** The photo URL for a product, or null when it has none (then a drawing is shown). */
export function productPhoto(slug: string): string | null {
  return slug in PRODUCT_PHOTOS ? \`/products/photos/\${slug}.webp\` : null;
}
`,
);
console.log("\ndone");
