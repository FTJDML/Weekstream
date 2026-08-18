import { chromium } from "playwright";
import { readFileSync } from "fs";

const html = readFileSync(new URL("./hiring-studio-demo.html", import.meta.url), "utf8");
const MARK = '<header class="appbar';
const head = html.split(MARK)[0];
const bodyHtml = MARK + html.split(MARK).slice(1).join(MARK);
const doc = `<!doctype html><html data-theme="light"><head><meta charset="utf-8">${head}</head><body>${bodyHtml}</body></html>`;

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome" });
const ctx = await browser.newContext({ viewport: { width: 1680, height: 1050 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

await page.setContent(doc, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);

let fails = 0;
async function step(label, fn) {
  const before = errors.length;
  try { await fn(); } catch (e) { errors.push("STAP " + label + ": " + e.message); }
  await page.waitForTimeout(200);
  const neu = errors.slice(before);
  if (neu.length) fails++;
  console.log((neu.length ? "FAIL " : "ok   ") + label + (neu.length ? " → " + neu.join(" | ") : ""));
}

const goHash = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(260); };
const clickText = async (t) => { await page.getByRole("button", { name: t, exact: false }).first().click(); await page.waitForTimeout(260); };
const bodyText = () => page.locator("body").innerText();
/* innerText past CSS text-transform toe; documentkoppen staan in kapitalen. */
const paperText = async () => (await page.locator(".paper").innerText()).toLowerCase();
const has = (t, s) => t.includes(s.toLowerCase());

const VID = "v-data-ai";
const asUser = async (id) => { await page.locator('select[data-bind="session.user"]').selectOption(id); await page.waitForTimeout(300); };

await step("vacatureoverzicht rendert met 3 vacatures", async () => {
  const rows = await page.locator("tbody tr").count();
  if (rows !== 3) throw new Error("verwachtte 3 vacatures, kreeg " + rows);
  const t = await bodyText();
  for (const n of ["Mirjam", "JK", "Chris", "Kimberley"]) if (!t.includes(n)) throw new Error("teamlid ontbreekt: " + n);
});

await step("verwijderde onderdelen zijn weg", async () => {
  const t = await bodyText();
  for (const bad of ["Dashboard", "Maandagreview", "Weekly execution", "Rapportages", "Health"]) {
    if (t.includes(bad)) throw new Error("nog aanwezig: " + bad);
  }
  const kpis = await page.locator(".kpi").count();
  if (kpis) throw new Error("KPI-tegels bestaan nog");
});

await step("onbekende route valt terug op vacatures", async () => {
  await goHash("#/dashboard");
  const h1 = await page.locator("h1").first().textContent();
  if (!h1.includes("Vacatures")) throw new Error("kreeg h1: " + h1);
});

for (const [label, hash] of [["beheer", "#/beheer"], ["nieuwe vacature", "#/nieuw"], ["vacatures", "#/vacatures"]])
  await step(label + " rendert", async () => {
    await goHash(hash);
    const h1 = await page.locator("h1").first().textContent();
    if (!h1 || !h1.trim()) throw new Error("geen h1");
  });

for (const tab of ["rol", "profiel", "tekst", "strategie", "linkedin", "documenten"])
  await step("tab " + tab, async () => {
    await goHash("#/vacature/" + VID + "/" + tab);
    const cards = await page.locator(".card, .paper").count();
    if (cards < 1) throw new Error("geen inhoud");
  });

await step("rol & context bevat verwachtingen en aantrekkelijkheid", async () => {
  await goHash("#/vacature/" + VID + "/rol");
  const t = await bodyText();
  if (!t.includes("Functieverwachtingen")) throw new Error("functieverwachtingen ontbreken");
  if (!t.includes("Functiespecifieke aantrekkelijkheid")) throw new Error("aantrekkelijkheid ontbreekt");
  if (t.includes("Headcount goedgekeurd") || t.includes("Budget goedgekeurd")) throw new Error("goedkeuringsvinkjes staan er nog");
  if (t.includes("herbeoordeling")) throw new Error("herbeoordelingsdatum staat er nog");
  for (const s of ["Prioriteit", "Reden voor prioriteit", "Externe referenties", "ATS-vacature-ID"])
    if (!t.includes(s)) throw new Error("teruggezet onderdeel ontbreekt: " + s);
});

await step("kandidaatprofiel bevat de teruggezette detailvelden", async () => {
  await goHash("#/vacature/" + VID + "/profiel");
  const t = await bodyText();
  for (const s of ["Certificaten", "Hoe verifieert recruitment dit?", "Hoe bespreekt of toetst recruitment dit?",
    "Wie mag een uitzondering goedkeuren?", "Wie beslist over een uitzondering?", "Aantal jaren is een harde eis",
    "Specifiek gebied", "Beschikbaar vanaf", "Internationale reisbereidheid", "Eerdere functietitels"])
    if (!t.includes(s)) throw new Error("veld ontbreekt: " + s);
  await page.locator("details.disclose summary").filter({ hasText: "Opleiding" }).first().click();
  await page.waitForTimeout(240);
  const t2 = await bodyText();
  for (const s of ["Specifieke opleiding vereist", "Andere toegestane richtingen", "Must-have of voorkeur"])
    if (!t2.includes(s)) throw new Error("opleidingsveld ontbreekt: " + s);
});

await step("taalkaart heeft Native en optionele velden", async () => {
  await goHash("#/vacature/" + VID + "/profiel");
  const opts = await page.locator('select[data-bind*="languages#l1.speaking"] option').allTextContents();
  if (!opts.includes("Native")) throw new Error("Native ontbreekt: " + opts.join(","));
  if (opts.includes("C1")) throw new Error("CEFR-codes staan er nog");
  const t = await bodyText();
  if (!t.includes("Voor welke werkzaamheden is de taal nodig?")) throw new Error("werkzaamhedenveld ontbreekt");
});

await step("vijf must-haves is het maximum", async () => {
  await goHash("#/vacature/" + VID + "/profiel");
  const t = await bodyText();
  if (!t.includes("5 van maximaal 5 — maximum bereikt")) throw new Error("maximummelding ontbreekt");
  const add = page.getByRole("button", { name: "Must-have toevoegen" }).first();
  if (!(await add.isDisabled())) throw new Error("toevoegknop is niet uitgeschakeld bij 5 must-haves");
  await page.locator('button[data-act="removeItem"][data-list="profile.mustHaves"]').last().click();
  await page.waitForTimeout(240);
  if (await add.isDisabled()) throw new Error("toevoegknop blijft uit na verwijderen");
  await add.click();
  await page.waitForTimeout(240);
  if (!(await page.locator('button[data-act="removeItem"][data-list="profile.mustHaves"]').count() === 5)) throw new Error("terug op 5 mislukt");
});

await step("alle AI-blokken genereren", async () => {
  await goHash("#/vacature/" + VID + "/tekst");
  await clickText("Alle AI-blokken genereren");
  const txt = await page.locator("article.vacancytext").innerText();
  if (!txt.includes("Wij zoeken een Senior Data")) throw new Error("pitch niet in preview");
  if (txt.includes("5.800") || txt.includes("Twee nieuwe retailklanten hebben")) throw new Error("INTERNE INFO IN PUBLIEKE OUTPUT");
  if (!txt.includes("Nederlands")) throw new Error("taaleis niet in tekst");
});

await step("vaste CGI-teksten invoegen", async () => {
  await clickText("Vaste CGI-teksten invoegen");
  const txt = await page.locator("article.vacancytext").innerText();
  if (!txt.includes("CGI Partner")) throw new Error("employer-brandingtekst ontbreekt");
});

await step("blok bewerken en vergrendelen", async () => {
  await goHash("#/vacature/" + VID + "/tekst?block=PITCH");
  const ta = page.locator('textarea[data-bind*="textBlocks#PITCH|NL.content"]');
  await ta.fill("HANDMATIGE PITCH voor de test.");
  await ta.blur();
  await page.waitForTimeout(260);
  await clickText("Vergrendelen");
  const t = await bodyText();
  if (!t.includes("Vergrendeld")) throw new Error("vergrendelstatus ontbreekt");
});

await step("bulkgeneratie raakt vergrendeld blok niet", async () => {
  await clickText("Alle AI-blokken genereren");
  const txt = await page.locator("article.vacancytext").innerText();
  if (!txt.includes("HANDMATIGE PITCH")) throw new Error("vergrendeld blok is overschreven");
});

await step("kanaalvarianten genereren", async () => {
  await clickText("Varianten genereren");
  const t = await bodyText();
  for (const label of ["Websiteversie", "LinkedIn-vacature", "LinkedIn-post", "Referraltekst"])
    if (!t.includes(label)) throw new Error("variant ontbreekt: " + label);
});

await step("Engelse blokkenset toevoegen en genereren", async () => {
  await goHash("#/vacature/" + VID + "/tekst");
  await clickText("Engels toevoegen");
  await clickText("Alle AI-blokken genereren");
  const txt = await page.locator("article.vacancytext").innerText();
  if (!txt.includes("We are looking for")) throw new Error("Engelse pitch ontbreekt");
});

await step("stale-markering na wijziging bronveld", async () => {
  await goHash("#/vacature/" + VID + "/rol");
  const ta = page.locator('textarea[data-bind$="attractiveness.differentiator"]');
  await ta.fill("Aangepast onderscheidend punt voor de test.");
  await ta.blur();
  await page.waitForTimeout(300);
  await goHash("#/vacature/" + VID + "/tekst");
  const t = await bodyText();
  if (!t.includes("Opnieuw controleren")) throw new Error("geen blok op opnieuw controleren");
  if (!t.includes("Vergrendeld")) throw new Error("vergrendeld blok verloor zijn slot");
});

await step("eigendom: hiring manager ziet het recruitmentplan als van recruitment", async () => {
  await goHash("#/vacature/" + VID + "/strategie");
  const t = await bodyText();
  if (!t.includes("wordt vastgelegd door")) throw new Error("eigendomsmelding ontbreekt");
  const disabled = await page.locator('input[data-bind$="plan.publishDate"]:disabled').count();
  if (!disabled) throw new Error("planning is niet op lezen gezet voor de hiring manager");
  await clickText("Toch aanpassen");
  const nu = await page.locator('input[data-bind$="plan.publishDate"]:disabled').count();
  if (nu) throw new Error("Toch aanpassen zette het blok niet open");
});

await step("recruitmentplan: input ingeklapt aanwezig, zonder dubbele velden", async () => {
  await asUser("u-kimberley");
  await goHash("#/vacature/" + VID + "/strategie");
  const t = await bodyText();
  if (!t.includes("Input voor recruitment")) throw new Error("inputsectie ontbreekt");
  await page.locator("details.disclose summary").first().click();
  await page.waitForTimeout(240);
  const t2 = await bodyText();
  for (const bad of ["Naam bij custom kanaal", "Eigenaar", "Budget", "Doelpersona", "Kernboodschap", "Resultaat tot nu toe", "Vereiste skills"])
    if (t2.includes(bad)) throw new Error("dubbel/overbodig veld nog aanwezig: " + bad);
  const low = t2.toLowerCase();
  for (const s of ["Zoektermen die moeten voorkomen", "Functietitels voor sourcing", "Extra instructies", "Startdatum"])
    if (!low.includes(s.toLowerCase())) throw new Error("veld ontbreekt: " + s);
});

await step("planning voorstellen vult de mijlpalen", async () => {
  await goHash("#/vacature/" + VID + "/strategie");
  await clickText("Planning voorstellen");
  const val = await page.locator('input[data-bind$="plan.firstShortlist"]').inputValue();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) throw new Error("geen shortlistdatum: " + val);
});

await step("strategie genereren met drie persona's", async () => {
  await clickText("Recruitmentstrategie genereren");
  const t = await bodyText();
  for (const p of ["Directe match", "Aangrenzende match", "Potentiële match"])
    if (!t.includes(p)) throw new Error("persona ontbreekt: " + p);
  if (!t.includes("Strategy Card")) throw new Error("strategy card ontbreekt");
});

await step("funnel terugrekenen", async () => {
  await clickText("Funnel terugrekenen");
  const val = await page.locator('input[data-bind$="funnelTargets.OUTBOUND_APPROACHED"]').inputValue();
  if (!(Number(val) > 0)) throw new Error("geen funneldoel: " + val);
});

await step("gespreksleidraad en reviewcriteria genereren", async () => {
  await clickText("Gespreksleidraad genereren");
  const t = await bodyText();
  if (!t.includes("Nederlands in de werkcontext")) throw new Error("taalsectie ontbreekt");
  if (!t.includes("Geen automatische score of beslissing")) throw new Error("disclaimer ontbreekt");
});

await step("LinkedIn-strategie met drie booleans", async () => {
  await goHash("#/vacature/" + VID + "/linkedin");
  await clickText("LinkedIn-strategie genereren");
  const bools = await page.locator(".boolean").allTextContents();
  if (bools.length < 3) throw new Error("minder dan 3 booleans: " + bools.length);
  if (!bools.some((b) => b.includes("NOT ("))) throw new Error("geen uitsluiting in de boolean");
  if (!bools.every((b) => b.includes('"'))) throw new Error("boolean zonder quotes");
});

await step("document 1: vacaturetekst", async () => {
  await goHash("#/vacature/" + VID + "/documenten?doc=vacaturetekst");
  const t = await paperText();
  if (!has(t, "Senior Data & AI Consultant Retail")) throw new Error("titel ontbreekt");
  if (!has(t, "Dit breng je mee")) throw new Error("blokken ontbreken");
  if (t.includes("5.800") || has(t, "Twee nieuwe retailklanten hebben")) throw new Error("INTERNE INFO IN PUBLIEK DOCUMENT");
});

await step("document 2: profielprofiel voor recruitment", async () => {
  await goHash("#/vacature/" + VID + "/documenten?doc=profiel");
  const t = await paperText();
  for (const s of ["Kern van de rol", "Ideale kandidaat", "Minimaal acceptabel profiel", "Must-haves en waar je op let",
    "Waar vinden we dit profiel", "Reviewcriteria voor de screen"])
    if (!has(t, s)) throw new Error("sectie ontbreekt: " + s);
  if (!has(t, "Kimberley")) throw new Error("recruiter ontbreekt");
  if (!has(t, "geen automatische score")) throw new Error("disclaimer over geen automatische beslissing ontbreekt");
});

await step("document 3: recruitmentplan en deadlines", async () => {
  await goHash("#/vacature/" + VID + "/documenten?doc=plan");
  const t = await paperText();
  for (const s of ["Planning", "Kanalen en wekelijkse inzet", "Funneldoelen", "Selectieproces", "Risico"])
    if (!has(t, s)) throw new Error("sectie ontbreekt: " + s);
  if (!has(t, "Eerste shortlist bij hiring manager")) throw new Error("mijlpaal ontbreekt");
});

await step("documenten hebben print- en kopieerknop", async () => {
  const print = await page.getByRole("button", { name: "Printen" }).count();
  const copy = await page.getByRole("button", { name: "Kopieer als tekst" }).count();
  if (!print || !copy) throw new Error("knoppen ontbreken");
});

await step("wizard maakt vacature met alleen titel, unit en hiring manager", async () => {
  await goHash("#/nieuw");
  await page.locator('input[data-bind="wiz.publicTitle"]').fill("Testrol Retail Analytics");
  await page.locator('input[data-bind="wiz.publicTitle"]').blur();
  await page.waitForTimeout(240);
  await page.locator('select[data-bind="wiz.businessUnit"]').selectOption("Retail Consulting");
  await page.waitForTimeout(240);
  await page.locator('select[data-bind="wiz.hiringManagerId"]').selectOption("u-floris");
  await page.waitForTimeout(240);
  await clickText("Volgende");
  await clickText("Volgende");
  const t = await bodyText();
  if (!t.includes("Klaar om aan te maken")) throw new Error("nog geblokkeerd: " + t.slice(0, 200));
  await clickText("Vacature aanmaken");
  const h1 = await page.locator("h1").first().textContent();
  if (!h1.includes("Testrol Retail Analytics")) throw new Error("vacature niet aangemaakt, h1=" + h1);
});

await step("nieuwe vacature blijft bewerkbaar zonder blokkade", async () => {
  const nid = await page.evaluate(() => DB.vacancies[DB.vacancies.length - 1].id);
  for (const tab of ["profiel", "tekst", "strategie", "documenten"]) {
    await goHash("#/vacature/" + nid + "/" + tab);
    const cards = await page.locator(".card, .paper").count();
    if (cards < 1) throw new Error("tab " + tab + " leeg");
  }
  await asUser("u-floris");
  await goHash("#/vacature/" + nid + "/profiel");
  await clickText("Must-have toevoegen");
  const n = await page.locator('button[data-act="removeItem"][data-list="profile.mustHaves"]').count();
  if (n !== 1) throw new Error("must-have niet toegevoegd");
});

await step("voortgang loopt op na invullen", async () => {
  const nid = await page.evaluate(() => DB.vacancies[DB.vacancies.length - 1].id);
  const before = await page.evaluate((id) => moduleProgress(DB.vacancies.find((v) => v.id === id)).profiel, nid);
  await page.evaluate((id) => {
    const v = DB.vacancies.find((x) => x.id === id);
    if (!v.profile.mustHaves.length) v.profile.mustHaves.push({ id: "mx", description: "", isPublic: true });
    v.profile.mustHaves[0].description = "Test";
    v.profile.languages.push({ id: "lx", language: "Nederlands", importance: "MUST_HAVE", speaking: "NATIVE", writing: "VLOEIEND", neededFor: "", businessReason: "", isPublic: true });
    v.profile.minYearsExperience = 5;
    v.profile.onsitePresenceRequired = "Twee dagen per week";
    v.profile.desiredCurrentTitles = "Data Analyst";
  }, nid);
  const after = await page.evaluate((id) => moduleProgress(DB.vacancies.find((v) => v.id === id)).profiel, nid);
  if (!(after > before) || after !== 100) throw new Error("voortgang " + before + " → " + after + " (verwachtte 100)");
});

await step("eigendom: recruiter ziet het kandidaatprofiel als van de hiring manager", async () => {
  await asUser("u-natrah");
  await goHash("#/vacature/" + VID + "/profiel");
  const t = await bodyText();
  if (!t.includes("wordt vastgelegd door")) throw new Error("eigendomsmelding ontbreekt");
  const dis = await page.locator('textarea[data-bind*="mustHaves"]:disabled').count();
  if (!dis) throw new Error("profiel is niet op lezen gezet voor de recruiter");
  await clickText("Toch aanpassen");
  const nu = await page.locator('textarea[data-bind*="mustHaves"]:disabled').count();
  if (nu) throw new Error("Toch aanpassen werkte niet");
  await asUser("u-mirjam");
  const dis2 = await page.locator('textarea[data-bind*="mustHaves"]:disabled').count();
  if (dis2) throw new Error("hiring manager kan het eigen profiel niet bewerken");
});

await step("prioriteit P1-P4 werkt en legt vast wie hem zette", async () => {
  await goHash("#/vacature/" + VID + "/rol");
  const selp = page.locator('select[data-bind$="priority.level"]');
  const opts = await selp.locator("option").allTextContents();
  if (opts.length !== 4) throw new Error("verwachtte 4 prioriteitsniveaus, kreeg " + opts.length);
  await selp.selectOption("P1_CRITICAL");
  await page.waitForTimeout(300);
  const t = await bodyText();
  if (!t.includes("Mirjam")) throw new Error("vastgesteld-door ontbreekt");
  const sla = await page.evaluate(() => priorityDefaults(vacancy("v-data-ai")).slaHours);
  if (sla !== 24) throw new Error("standaardinzet volgt de prioriteit niet: " + sla);
  await selp.selectOption("P2_HIGH");
  await page.waitForTimeout(300);
});

await step("beheer toont team, vaste teksten, prioriteitsniveaus en verantwoordelijkheden", async () => {
  await goHash("#/beheer");
  const t = await bodyText();
  for (const s of ["Vaste CGI-teksten", "Team", "Standaardinzet per prioriteitsniveau", "Keuzelijsten", "AI-provider", "Wie mag wat wijzigen"])
    if (!t.includes(s)) throw new Error("sectie ontbreekt: " + s);
  for (const n of ["Mirjam", "JK", "Chris", "Floris", "Kimberley", "Natrah"])
    if (!t.includes(n)) throw new Error("teamlid ontbreekt: " + n);
});

await step("CGI-stijl: rood woordmerk en huisstijlkleuren", async () => {
  await goHash("#/vacatures");
  const logo = await page.locator(".appbar .logo").first();
  if ((await logo.textContent()).trim() !== "CGI") throw new Error("woordmerk ontbreekt");
  const color = await logo.evaluate((el) => getComputedStyle(el).color);
  if (color !== "rgb(227, 25, 55)") throw new Error("woordmerk niet CGI-rood: " + color);
  const btnBg = await page.getByRole("button", { name: "Nieuwe vacature" }).first().evaluate((el) => getComputedStyle(el).backgroundColor);
  if (btnBg !== "rgb(227, 25, 55)") throw new Error("primaire knop niet CGI-rood: " + btnBg);
});

await step("darkmode rendert", async () => {
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await page.waitForTimeout(240);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const fg = await page.evaluate(() => getComputedStyle(document.body).color);
  if (bg !== "rgb(17, 13, 28)") throw new Error("bodyachtergrond: " + bg);
  if (fg !== "rgb(239, 236, 245)") throw new Error("tekstkleur: " + fg);
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
});

await step("geen horizontale paginascroll", async () => {
  for (const h of ["#/vacatures", "#/beheer", "#/vacature/" + VID + "/tekst", "#/vacature/" + VID + "/strategie",
    "#/vacature/" + VID + "/documenten?doc=profiel"]) {
    await goHash(h);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 2) throw new Error(h + " scrollt " + over + "px");
  }
});

console.log("");
const real = errors.filter((e) => !/ERR_CONNECTION_RESET|fonts\.googleapis|fonts\.gstatic/.test(e));
console.log(fails ? fails + " stap(pen) gefaald" : "alle stappen ok");
if (real.length) { console.log("resterende meldingen:"); real.forEach((e) => console.log("  - " + e)); }
await browser.close();
process.exit(fails ? 1 : 0);
