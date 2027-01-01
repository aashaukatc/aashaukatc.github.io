// Pre-merge checks for the static site. Run from the repository root: node scripts/validate-site.mjs
import fs from "node:fs";
import path from "node:path";

const SITE = "https://aftabshaukat.me/";
const pages = fs.readdirSync(".").filter((f) => f.endsWith(".html"));
const errors = [];
const html = Object.fromEntries(pages.map((p) => [p, fs.readFileSync(p, "utf8")]));
const ids = Object.fromEntries(pages.map((p) => [p, new Set([...html[p].matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const sitemap = fs.readFileSync("sitemap.xml", "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const titles = new Map();

for (const p of pages) {
  const s = html[p];
  const bad = (m) => errors.push(`${p}: ${m}`);
  const url = SITE + (p === "index.html" ? "" : p);
  if ((s.match(/<h1[\s>]/g) || []).length !== 1) bad("needs exactly one h1");
  if (!s.includes(`<link rel="canonical" href="${url}">`)) bad("canonical is wrong or missing");
  if (!locs.includes(url)) bad("missing from sitemap.xml");
  const title = s.match(/<title>([^<]+)</)?.[1] ?? "";
  const desc = s.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "";
  if (!title || titles.has(title)) bad("title is missing or repeated");
  titles.set(title, p);
  if (desc.length < 70 || desc.length > 170) bad(`description is ${desc.length} characters`);

  const blocks = [...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (!blocks.length) bad("structured data missing");
  for (const [, raw] of blocks) {
    try {
      const graph = JSON.parse(raw)["@graph"];
      if (graph.find((n) => n["@type"] === "Person")?.name !== "Muhammad Aftab Shaukat") bad("Person node is wrong");
      const text = s.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
      for (const q of graph.find((n) => n["@type"] === "FAQPage")?.mainEntity ?? [])
        if (!text.includes(q.name) || !text.includes(q.acceptedAnswer.text)) bad(`FAQ text differs from the page: ${q.name}`);
    } catch (e) { bad(`structured data: ${e.message}`); }
  }
  for (const [tag] of s.matchAll(/<img\b[^>]*>/g))
    if (!/\salt="[^"]+"/.test(tag) || !/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) bad(`image needs alt, width and height: ${tag.slice(0, 90)}`);
  for (const [, raw] of s.matchAll(/\s(?:href|src|srcset)="([^"]+)"/g)) {
    const link = raw.replace(/&amp;/g, "&");
    if (/^https:\/\//.test(link)) continue;
    if (/^(http:|mailto:|tel:|javascript:)/.test(link)) { bad(`link type not allowed: ${link}`); continue; }
    const [file, hash] = link.split("#");
    const target = file === "" ? p : file.split("?")[0] === "/" ? "index.html" : file.split("?")[0].replace(/^\//, "");
    if (!fs.existsSync(path.join(".", target))) bad(`broken link: ${link}`);
    else if (hash && ids[target] && !ids[target].has(hash)) bad(`missing anchor: ${link}`);
  }
  for (const [mail] of s.matchAll(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi)) if (mail !== "info@rootrcm.com") bad(`email address: ${mail}`);
  if (/\+?92[\s-]?3\d{2}[\s-]?\d{6,7}|\b03\d{2}[\s-]?\d{7}\b/.test(s)) bad("phone number");
}
for (const loc of locs) if (!fs.existsSync(loc.replace(SITE, "") || "index.html")) errors.push(`sitemap lists a missing page: ${loc}`);

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`Passed: ${pages.length} pages, ${locs.length} sitemap entries.`);
