/* Test voor de twee laatste punten:
 *   A) de automatische planning plant nooit terug in de tijd
 *   B) de drie documenten zijn te downloaden als pdf
 *
 * De pdf wordt in de pagina gemaakt; hier halen we de bytes op en controleren
 * we of het echt een leesbare pdf is: kop, objecten, kruistabel die naar de
 * juiste plek wijst, en de tekst van het document erin.
 *
 *   node pdf.mjs
 */

import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "fs";
import { createServer } from "http";

const html = readFileSync(new URL("./hiring-studio-demo.html", import.meta.url), "utf8");
const MARK = '<header class="appbar';
const doc = `<!doctype html><html data-theme="light"><head><meta charset="utf-8">${html.split(MARK)[0]}</head><body>${MARK + html.split(MARK).slice(1).join(MARK)}</body></html>`;

const server = createServer((q, r) => { r.writeHead(200, { "content-type": "text/html; charset=utf-8" }); r.end(doc); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port + "/";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome" });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1050 }, acceptDownloads: true });
const p = await ctx.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
p.on("console", (m) => {
  if (m.type() !== "error") return;
  if (/fonts\.(googleapis|gstatic)|ERR_CONNECTION/.test(m.text())) return;
  errs.push("console: " + m.text());
});

await p.goto(base, { waitUntil: "domcontentloaded" });
await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await p.reload({ waitUntil: "domcontentloaded" });
await p.waitForTimeout(400);

let fails = 0;
function ok(label, cond, extra) {
  if (cond) { console.log("  ok   " + label); return; }
  fails++;
  console.log("  FOUT " + label + (extra ? "\n         " + extra : ""));
}

/* ---------------- A) planning nooit terug in de tijd ---------------- */

console.log("\nA) planning");

const planCases = await p.evaluate(() => {
  const iso = (d) => d.toISOString().slice(0, 10);
  const day = 86400000;
  const today = new Date(); today.setHours(9, 0, 0, 0);
  const mk = (offsetDays) => {
    const v = JSON.parse(JSON.stringify(DB.vacancies[0]));
    v.need.desiredStartDate = offsetDays === null ? "" : new Date(today.getTime() + offsetDays * day).toISOString();
    v.need.latestStartDate = "";
    return v;
  };
  const out = {};
  [["ruim", 200], ["precies", 90], ["kort", 30], ["heelkort", 5], ["morgen", 1], ["vandaag", 0], ["verleden", -40], ["leeg", null]]
    .forEach(([name, off]) => {
      const v = mk(off);
      const keys = ["intakeDone", "publishDate", "firstShortlist", "hmInterviewsFrom", "decisionBy", "offerBy"];
      const plan = proposePlan(v) || {};
      Object.assign(v.plan, plan);
      out[name] = {
        start: v.need.desiredStartDate ? iso(new Date(v.need.desiredStartDate)) : "",
        today: iso(today),
        plan: Object.fromEntries(keys.map((k) => [k, plan[k] ? iso(new Date(plan[k])) : ""])),
        warnings: planWarnings(v),
      };
    });
  return out;
});

const FUTURE = ["publishDate", "firstShortlist", "hmInterviewsFrom", "decisionBy", "offerBy"];
for (const [name, c] of Object.entries(planCases)) {
  const past = FUTURE.filter((k) => c.plan[k] && c.plan[k] < c.today);
  ok("geval “" + name + "”: geen mijlpaal voor vandaag", past.length === 0, JSON.stringify(c.plan));
  if (c.start && c.start >= c.today) {
    const after = FUTURE.filter((k) => c.plan[k] && c.plan[k] > c.start);
    ok("geval “" + name + "”: niets na de startdatum " + c.start, after.length === 0, JSON.stringify(c.plan));
  }
  const order = FUTURE.map((k) => c.plan[k]).filter(Boolean);
  ok("geval “" + name + "”: mijlpalen in de juiste volgorde",
    order.every((d, i) => i === 0 || d >= order[i - 1]), JSON.stringify(order));
}
ok("ruime periode: live over ~90 dagen voor de start",
  planCases.ruim.plan.publishDate < planCases.ruim.start, JSON.stringify(planCases.ruim.plan));
ok("startdatum in het verleden geeft een waarschuwing",
  planCases.verleden.warnings.some((w) => /verleden/i.test(w)), JSON.stringify(planCases.verleden.warnings));
ok("korte doorlooptijd geeft een waarschuwing",
  planCases.kort.warnings.some((w) => /90|kort|krap|dagen/i.test(w)), JSON.stringify(planCases.kort.warnings));
ok("zonder startdatum een waarschuwing", planCases.leeg.warnings.length > 0, JSON.stringify(planCases.leeg.warnings));

/* de knop in de app: opnieuw voorstellen mag nooit iets in het verleden zetten */
const vid = await p.evaluate(() => DB.vacancies[0].id);
await p.goto(base + "#/vacature/" + vid + "/plan", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(500);
const minAttrs = await p.evaluate(() => {
  const today = new Date(); today.setHours(9, 0, 0, 0);
  const iso = today.toISOString().slice(0, 10);
  const inputs = Array.from(document.querySelectorAll('input[type="date"][data-bind*=".plan."]'));
  return { total: inputs.length, iso: iso,
    zonderMin: inputs.filter((i) => !i.min && !/intakeDone/.test(i.dataset.bind)).map((i) => i.dataset.bind),
    waarden: inputs.map((i) => [i.dataset.bind, i.value, i.min]) };
});
ok("elke toekomstige mijlpaal heeft een ondergrens van vandaag",
  minAttrs.total >= 5 && minAttrs.zonderMin.length === 0, JSON.stringify(minAttrs));

await p.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((x) => /opnieuw voorstellen/i.test(x.textContent));
  if (b) b.click();
});
await p.waitForTimeout(500);
const naKlik = await p.evaluate(() => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const v = DB.vacancies.find((x) => x.id === route.id);
  return ["publishDate", "firstShortlist", "hmInterviewsFrom", "decisionBy", "offerBy"]
    .map((k) => [k, v.plan[k], v.plan[k] ? new Date(v.plan[k]) >= today : true]);
});
ok("na “opnieuw voorstellen” staat niets in het verleden", naKlik.every((r) => r[2]), JSON.stringify(naKlik));

/* ---------------- B) pdf ---------------- */

console.log("\nB) pdf");

/* eerst alles laten vullen, zodat de drie documenten echte inhoud hebben */
await p.evaluate(() => {
  const v = DB.vacancies.find((x) => x.id === route.id);
  ACTIONS.genPlanAll({ vid: v.id });
  doGenerate(v, [], "NL");
  saveState();
});
await p.waitForTimeout(400);

const kinds = ["vacaturetekst", "profiel", "plan"];
const pdfs = await p.evaluate((kinds) => {
  const v = DB.vacancies.find((x) => x.id === route.id);
  return kinds.map((k) => {
    const d = documentPdf(v, k);
    return { kind: k, filename: d.filename, bytes: Array.from(d.bytes) };
  });
}, kinds);

function parsePdf(bytes) {
  const buf = Buffer.from(bytes);
  const raw = buf.toString("latin1");
  const problems = [];
  if (!raw.startsWith("%PDF-1.4")) problems.push("geen pdf-kop");
  if (!raw.trimEnd().endsWith("%%EOF")) problems.push("geen %%EOF");
  const sx = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(raw.trimEnd());
  if (!sx) problems.push("geen startxref");
  let objCount = 0;
  if (sx) {
    const at = Number(sx[1]);
    if (!raw.startsWith("xref", at)) problems.push("startxref wijst niet naar de kruistabel");
    const head = /^xref\s+(\d+)\s+(\d+)\s/.exec(raw.slice(at, at + 40));
    if (!head) problems.push("kruistabel onleesbaar");
    else {
      objCount = Number(head[2]) - 1;
      const body = raw.slice(at + head[0].length);
      for (let i = 1; i <= objCount; i++) {
        const entry = body.slice(i * 20, (i + 1) * 20);
        const m = /^(\d{10}) (\d{5}) n/.exec(entry);
        if (!m) { problems.push("kruistabelregel " + i + " onleesbaar: " + JSON.stringify(entry)); break; }
        const off = Number(m[1]);
        if (!new RegExp("^" + i + " 0 obj").test(raw.slice(off, off + 20))) {
          problems.push("object " + i + " staat niet op de opgegeven plek " + off + " (daar staat: " +
            JSON.stringify(raw.slice(off, off + 16)) + ")");
        }
      }
    }
  }
  const pages = (raw.match(/\/Type\s*\/Page[^s]/g) || []).length;
  const declared = /\/Count\s+(\d+)/.exec(raw);
  if (declared && Number(declared[1]) !== pages) problems.push("/Count " + declared[1] + " maar " + pages + " pagina's");
  /* alle tekst uit de ongecomprimeerde inhoudsstromen */
  const text = (raw.match(/\((?:\\.|[^()\\])*\)\s*Tj/g) || [])
    .map((t) => t.replace(/\)\s*Tj$/, "").slice(1).replace(/\\([()\\])/g, "$1")).join(" ");
  return { problems, pages, objCount, text, size: buf.length };
}

for (const d of pdfs) {
  const r = parsePdf(d.bytes);
  console.log("  · " + d.kind + ": " + r.size + " bytes, " + r.pages + " pagina('s), " + r.objCount + " objecten");
  ok(d.kind + ": geldige pdf-structuur", r.problems.length === 0, r.problems.join(" | "));
  ok(d.kind + ": meer dan nul pagina's", r.pages >= 1);
  ok(d.kind + ": bestandsnaam eindigt op .pdf en bevat de titel",
    /\.pdf$/.test(d.filename) && /CGI-/.test(d.filename), d.filename);
  ok(d.kind + ": CGI-hoofding op elke pagina", (r.text.match(/CGI/g) || []).length >= r.pages, r.text.slice(0, 200));
  ok(d.kind + ": paginanummering aanwezig", /Pagina 1 van/.test(r.text), r.text.slice(-300));
  ok(d.kind + ": tekst van het document zit erin", r.text.length > 400, String(r.text.length));
  writeFileSync(new URL("./out-" + d.kind + ".pdf", import.meta.url), Buffer.from(d.bytes));
}

/* het publieke document mag geen interne informatie bevatten */
const pub = parsePdf(pdfs[0].bytes).text;
const intern = await p.evaluate(() => {
  const v = DB.vacancies.find((x) => x.id === route.id);
  return { internalRole: v.internalRoleName || "", why: (v.need.searchDescription || "").slice(0, 40) };
});
if (intern.internalRole) {
  ok("vacaturetekst-pdf bevat de interne rolnaam niet", !pub.includes(intern.internalRole), intern.internalRole);
}

/* de drie documenten zijn ook echt via een knop te downloaden */
await p.goto(base + "#/vacature/" + vid + "/overdracht", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(600);
const knoppen = await p.evaluate(() =>
  Array.from(document.querySelectorAll('[data-act="downloadPdf"]')).map((b) => [b.dataset.kind, b.textContent.trim()]));
ok("downloadknop voor elk van de drie documenten",
  kinds.every((k) => knoppen.some((b) => b[0] === k)), JSON.stringify(knoppen));

/* in een gewone browser (geen weergave met eigen opslagvenster) moet de klik
   een echte download opleveren */
const dl = p.waitForEvent("download", { timeout: 8000 });
await p.evaluate(() => document.querySelector('[data-act="downloadPdf"]').click());
let dlName = null;
try { const f = await dl; dlName = f.suggestedFilename(); } catch (e) { /* geen download */ }
ok("klikken levert een download op", !!dlName && /\.pdf$/.test(dlName || ""), String(dlName));

/* en met een weergave die pdf niet toestaat: uitwijken naar een tekstbestand */
await p.evaluate(() => {
  window.claude = { use: () => Promise.resolve({ save: (req) => /\.pdf$/.test(req.filename)
    ? Promise.reject({ code: "extension_not_enabled", message: "nee" })
    : (window.__saved = req.filename, Promise.resolve({ status: "saved" })) }) };
  return dlProbe();
});
await p.waitForTimeout(300);
await p.evaluate(() => document.querySelector('[data-act="downloadPdf"]').click());
await p.waitForTimeout(600);
const uitwijk = await p.evaluate(() => window.__saved || null);
ok("zonder pdf-toestemming wordt het document als tekstbestand aangeboden",
  !!uitwijk && /\.md$/.test(uitwijk || ""), String(uitwijk));
const uitwijkToast = await p.evaluate(() => Array.from(document.querySelectorAll(".toast")).map((t) => t.textContent).join(" | "));
ok("en dat wordt gemeld", /tekstbestand/i.test(uitwijkToast), uitwijkToast);

/* en met een weergave die niets mag: geen knop, wel printen */
await p.evaluate(() => { window.claude = { use: () => Promise.resolve(null) }; return dlProbe(); });
await p.waitForTimeout(400);
const geenKnop = await p.evaluate(() => ({
  download: document.querySelectorAll('[data-act="downloadPdf"]').length,
  print: document.querySelectorAll('[data-act="print"]').length,
  tekst: document.body.textContent.includes("Opslaan als PDF"),
}));
ok("geen downloadknop als de weergave het niet toestaat", geenKnop.download === 0, JSON.stringify(geenKnop));
ok("dan blijft printen over, met uitleg", geenKnop.print >= 1 && geenKnop.tekst, JSON.stringify(geenKnop));

console.log("\n" + (fails || errs.length ? "MISLUKT: " + fails + " controle(s), " + errs.length + " fout(en)" : "Alles goed."));
errs.forEach((e) => console.log("  ! " + e));
await browser.close();
server.close();
process.exit(fails || errs.length ? 1 : 0);
