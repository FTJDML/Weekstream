import { chromium } from "playwright";
import { readFileSync } from "fs";
import { createServer } from "http";

const html = readFileSync(new URL("./hiring-studio-demo.html", import.meta.url), "utf8");
const MARK = '<header class="appbar';
const head = html.split(MARK)[0];
const bodyHtml = MARK + html.split(MARK).slice(1).join(MARK);
const doc = `<!doctype html><html data-theme="light"><head><meta charset="utf-8">${head}</head><body>${bodyHtml}</body></html>`;

/* Over http bedienen in plaats van setContent: alleen dan werken herladen en
   de browseropslag echt, en dat is precies wat we willen controleren. */
const server = createServer((req, res) => { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(doc); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port + "/";

const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome" });
const ctx = await browser.newContext({ viewport: { width: 1680, height: 1050 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
/* Google Fonts is in deze sandbox niet bereikbaar; dat is geen fout van de app. */
page.on("console", (m) => {
  if (m.type() !== "error") return;
  if (/ERR_CONNECTION_RESET|fonts\.googleapis|fonts\.gstatic/.test(m.text())) return;
  errors.push("console: " + m.text());
});

await page.goto(base, { waitUntil: "domcontentloaded" });
await page.evaluate(() => { try { localStorage.clear(); } catch (e) { /* geen opslag */ } });
await page.reload({ waitUntil: "domcontentloaded" });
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

await step("elk veld op stap 1 invullen breekt de pagina niet", async () => {
  await goHash("#/vacature/v-managed/aanvraag");
  const details = await page.locator("details.disclose summary").all();
  for (const d of details) { await d.click(); await page.waitForTimeout(80); }
  const before = await page.locator("[data-bind]").count();
  const binds = await page.evaluate(() => Array.from(document.querySelectorAll("[data-bind]"))
    .map((e) => ({ b: e.dataset.bind, t: e.tagName, ty: e.type })).filter((x) => x.b !== "session.user"));
  for (const f of binds) {
    const loc = page.locator('[data-bind="' + f.b + '"]').first();
    if (!(await loc.count()) || !(await loc.isVisible())) continue;
    if (f.ty === "checkbox") await loc.click();
    else if (f.t === "SELECT") { const o = await loc.locator("option").nth(1).getAttribute("value"); if (o) await loc.selectOption(o); }
    else if (f.ty === "date") await loc.fill("2026-11-02");
    else if (f.ty === "number") await loc.fill("3");
    else { await loc.fill("Test"); await loc.blur(); }
    await page.waitForTimeout(60);
    const t = await bodyText();
    if (t.includes("staat niet in deze browser")) throw new Error("vacature kwijt na veld " + f.b);
  }
  await page.waitForTimeout(300);
  const after = await page.locator("[data-bind]").count();
  if (after < before - 4) throw new Error("velden verdwenen: " + before + " -> " + after);
});

await step("typen springt niet weg en herlaadt de pagina niet", async () => {
  await goHash("#/vacature/v-managed/aanvraag");
  const ta = page.locator('textarea[data-bind$="need.whyNeeded"]');
  await ta.click();
  await page.keyboard.type("Regel een");
  await page.keyboard.press("Tab");
  await page.waitForTimeout(250);
  const focused = await page.evaluate(() => (document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.bind : null));
  if (!focused) throw new Error("focus is verdwenen na Tab");
  const val = await ta.inputValue();
  if (!val.includes("Regel een")) throw new Error("ingevoerde tekst is niet bewaard: " + val);
});

await step("werk overleeft een herlaadactie", async () => {
  const ok = await page.evaluate(() => !!STORE);
  if (!ok) { console.log("     (opslag niet beschikbaar in deze testomgeving — overgeslagen)"); return; }
  await goHash("#/vacature/v-managed/aanvraag");
  await page.locator('input[data-bind$=".publicTitle"]').fill("Bewaartest Retail");
  await page.locator('input[data-bind$=".publicTitle"]').blur();
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);
  const t = await bodyText();
  if (!t.includes("Bewaartest Retail")) throw new Error("wijziging is na herladen verdwenen");
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) { /* geen opslag */ } });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);
  const t2 = await bodyText();
  if (t2.includes("Bewaartest Retail")) throw new Error("opslag wissen zet de voorbeeldgegevens niet terug");
});

await step("vacatureoverzicht rendert met 3 vacatures", async () => {
  await goHash("#/vacatures");
  const rows = await page.locator("tbody tr").count();
  if (rows !== 3) throw new Error("verwachtte 3 vacatures, kreeg " + rows);
  const t = await bodyText();
  for (const n of ["Mirjam", "JK", "Chris", "Kimberley"]) if (!t.includes(n)) throw new Error("teamlid ontbreekt: " + n);
  if (!t.toLowerCase().includes("aangevraagd door")) throw new Error("kolom Aangevraagd door ontbreekt");
});

await step("de zes stappen staan in de bedoelde volgorde en zijn navigeerbaar", async () => {
  await goHash("#/vacature/" + VID + "/aanvraag");
  const tabs = await page.locator("nav.steprail a").allTextContents();
  const expect = ["De aanvraag", "De rol", "Het profiel", "De vacaturetekst", "De opdracht aan recruitment", "De overdracht"];
  expect.forEach((e, i) => { if (!(tabs[i] || "").includes(e)) throw new Error("stap " + (i + 1) + " is '" + tabs[i] + "', verwachtte '" + e + "'"); });
  await page.getByRole("button", { name: "Volgende: Rol" }).click();
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => location.hash)).endsWith("/rol")) throw new Error("volgende-stapknop navigeert niet");
  await page.getByRole("button", { name: "Terug: Aanvraag" }).click();
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => location.hash)).endsWith("/aanvraag")) throw new Error("terugknop navigeert niet");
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

for (const tab of ["aanvraag", "rol", "profiel", "tekst", "plan", "overdracht"])
  await step("tab " + tab, async () => {
    await goHash("#/vacature/" + VID + "/" + tab);
    const cards = await page.locator(".section, .card, .paper").count();
    if (cards < 1) throw new Error("geen inhoud");
  });

await step("stap 1 vraagt de case uit, stap 2 de rol", async () => {
  await goHash("#/vacature/" + VID + "/aanvraag");
  const t = await bodyText();
  for (const x of ["Waarom bestaat deze vacature?", "Nieuw of vervanging", "Commerciële status",
    "Voor welke klant of welk programma?", "Wat gebeurt er als hij niet tijdig gevuld is?",
    "Omvang, timing en voorwaarden", "Waar werkt iemand?", "Wie zijn betrokken?"])
    if (!t.includes(x)) throw new Error("ontbreekt op stap 1: " + x);
  if (t.includes("Headcount goedgekeurd")) throw new Error("goedkeuringsvinkjes staan er nog");
  const bu = page.locator('input[value="Retail & Consumer Services"]').first();
  if (!(await bu.count()) || !(await bu.isDisabled())) throw new Error("afdeling staat niet vast");
  const contract = await page.locator('select[data-bind$="need.contractType"] option').allTextContents();
  if (contract.join(",") !== "Fulltime,Parttime,Stage,Traineeship") throw new Error("contractvormen: " + contract.join(","));

  await goHash("#/vacature/" + VID + "/rol");
  const t2 = await bodyText();
  for (const x of ["Wat gaat iemand doen?", "Wat maakt juist deze rol aantrekkelijk?",
    "staat al in de vaste tekstblokken", "Wanneer is het gelukt?"])
    if (!t2.includes(x)) throw new Error("ontbreekt op stap 2: " + x);
  if (/\*/.test(await page.locator(".section").nth(1).innerText())) {
    /* de aantrekkelijkheidssectie mag geen verplichte velden hebben */
    const reqs = await page.locator(".section").nth(1).locator(".req").count();
    if (reqs) throw new Error("aantrekkelijkheid bevat nog een verplicht veld");
  }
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

await step("nieuwe vacature: stap 3 vult zichzelf uit stap 1 en 2", async () => {
  const nid = await page.evaluate(() => {
    const v = blankVacancy();
    v.publicTitle = "Data Analyst Retail";
    v.practice = "Data & AI";
    v.hiringManagerId = "u-mirjam";
    v.recruiterId = "u-kimberley";
    v.need.location = "Utrecht";
    v.need.desiredStartDate = new Date(Date.now() + 90 * 86400000).toISOString();
    v.attractiveness.differentiator = "Je werkt aan één retailklant van analyse tot productie.";
    v.expectations.push({ id: "ex1", title: "Rapportages omzetten in beslissingen",
      outcome: "besluiten die aantoonbaar op data rusten", activities: "analyseert en presenteert aan de business",
      stakeholder: "de commercie van een retailer", timeframe: "eerste half jaar", responsibilityLevel: "",
      successCriteria: "De business gebruikt de analyses aantoonbaar.", isPublic: true });
    v.profile.mustHaves.push({ id: "mm1", description: "Minimaal drie jaar ervaring met retaildata en rapportage.",
      whyNecessary: "", howVerified: "Recruiterscreen", isPublic: true, altEvidence: true });
    DB.vacancies.push(v);
    return v.id;
  });
  await goHash("#/vacature/" + nid + "/tekst");
  await page.waitForTimeout(600);
  const txt = (await page.locator("article.jobtext").innerText()).toLowerCase();
  if (!txt.includes("data analyst retail")) throw new Error("pitch is niet automatisch gevuld");
  if (!txt.includes("dit breng je mee")) throw new Error("“Dit breng je mee” is niet automatisch gevuld");
  if (!txt.includes("drie jaar ervaring met retaildata")) throw new Error("must-have staat niet in de tekst");
  const left = await page.locator(".blocklist").innerText();
  if (!/Wordt gevuld uit|ontbreekt|Vaste tekst/i.test(left)) throw new Error("geen reden bij een leeg blok");
});

await step("suggesties: dropdown en aanvinken vullen het profiel", async () => {
  const nid = await page.evaluate(() => DB.vacancies[DB.vacancies.length - 1].id);
  await asUser("u-mirjam");
  await goHash("#/vacature/" + nid + "/profiel");
  const t = await bodyText();
  if (!t.includes("Voorstellen op basis van stap 1")) throw new Error("suggestiekaart ontbreekt");
  if (!t.includes("Data, analytics & AI")) throw new Error("rolfamilie niet herkend uit de titel");
  if (!/3 jaar ervaring als richtlijn/.test(t)) throw new Error("jaren niet afgeleid: " + t.slice(0, 400));

  const before = await page.evaluate((id) => DB.vacancies.find((v) => v.id === id).profile.mustHaves.length, nid);
  await page.locator('input[data-bind="sel.mustHaves.0"]').check();
  await page.waitForTimeout(200);
  await page.locator('input[data-bind="sel.mustHaves.1"]').check();
  await page.waitForTimeout(200);
  await page.locator('button[data-act="addSuggestions"][data-kind="mustHaves"]').click();
  await page.waitForTimeout(300);
  const after = await page.evaluate((id) => DB.vacancies.find((v) => v.id === id).profile.mustHaves.length, nid);
  if (after !== before + 2) throw new Error("must-haves: " + before + " -> " + after);
  if (!(await bodyText()).includes("Overgenomen suggestie")) throw new Error("suggestielabel ontbreekt op de kaart");

  const opts = await page.locator('select[data-bind="newCert"] option').allTextContents();
  if (!opts.some((o) => /DP-203|PL-300/.test(o))) throw new Error("certificaatdropdown bevat geen data-certificaten: " + opts.join("|"));
  await page.locator('select[data-bind="newCert"]').selectOption({ index: 1 });
  await page.waitForTimeout(200);
  await page.locator('button[data-act="addCertFromList"]').click();
  await page.waitForTimeout(300);
  const certs = await page.evaluate((id) => DB.vacancies.find((v) => v.id === id).profile.certificates.length, nid);
  if (certs !== 1) throw new Error("certificaat niet toegevoegd via de dropdown");
});

await step("suggesties: zoektermen laten voorstellen", async () => {
  const nid = await page.evaluate(() => DB.vacancies[DB.vacancies.length - 1].id);
  await goHash("#/vacature/" + nid + "/plan");
  await page.locator("details.disclose summary").first().click();
  await page.waitForTimeout(240);
  await clickText("Zoektermen voorstellen");
  const kw = await page.locator('input[data-bind$="search.mustKeywords"]').inputValue();
  const titles = await page.locator('input[data-bind$="search.primaryTitles"]').inputValue();
  if (!/SQL|Python/.test(kw)) throw new Error("zoektermen niet gevuld: " + kw);
  if (!/Data Analyst|Data Scientist/.test(titles)) throw new Error("titels niet gevuld: " + titles);
});

await step("verouderde blokken bijwerken raakt alleen die blokken", async () => {
  await goHash("#/vacature/" + VID + "/rol");
  const ta = page.locator('textarea[data-bind$="attractiveness.technologies"]');
  await ta.fill("Azure, Databricks en generatieve AI in de retailketen.");
  await ta.blur();
  await page.waitForTimeout(300);
  await goHash("#/vacature/" + VID + "/tekst");
  const t = await bodyText();
  if (!t.includes("Opnieuw controleren")) throw new Error("geen verouderd blok");
  await clickText("Verouderde blokken bijwerken");
  const na = await bodyText();
  if (na.includes("Opnieuw controleren")) throw new Error("verouderde blokken zijn niet bijgewerkt");
  if (!na.includes("Vergrendeld")) throw new Error("vergrendeld blok verloor zijn slot");
});

await step("alle AI-blokken genereren", async () => {
  await goHash("#/vacature/" + VID + "/tekst");
  await clickText("Alle AI-blokken genereren");
  const txt = await page.locator("article.jobtext").innerText();
  if (!txt.includes("Wij zoeken een Senior Data")) throw new Error("pitch niet in preview");
  if (txt.includes("5.800") || txt.includes("Twee nieuwe retailklanten hebben")) throw new Error("INTERNE INFO IN PUBLIEKE OUTPUT");
  if (!txt.includes("Nederlands")) throw new Error("taaleis niet in tekst");
});

await step("vaste CGI-teksten invoegen", async () => {
  await clickText("Vaste CGI-teksten invoegen");
  const txt = await page.locator("article.jobtext").innerText();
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
  const txt = await page.locator("article.jobtext").innerText();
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
  const txt = await page.locator("article.jobtext").innerText();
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

await step("eigendom: recruitment ziet de opdracht als van de hiring manager", async () => {
  await asUser("u-kimberley");
  await goHash("#/vacature/" + VID + "/plan");
  const t = await bodyText();
  if (!t.includes("wordt vastgelegd door")) throw new Error("eigendomsmelding ontbreekt voor de recruiter");
  if (!t.includes("de hiring manager")) throw new Error("de hiring manager wordt niet als eigenaar genoemd");
  const disabled = await page.locator('input[data-bind$="plan.publishDate"]:disabled').count();
  if (!disabled) throw new Error("de planning is niet op lezen gezet voor de recruiter");
  await clickText("Toch aanpassen");
  const nu = await page.locator('input[data-bind$="plan.publishDate"]:disabled').count();
  if (nu) throw new Error("Toch aanpassen zette het blok niet open");
  await asUser("u-mirjam");
});

await step("de opdracht bevat de input zonder dubbele velden", async () => {
  await goHash("#/vacature/" + VID + "/plan");
  const t = await bodyText();
  if (!t.includes("Input voor recruitment")) throw new Error("inputsectie ontbreekt");
  await page.locator("details.disclose summary").first().click();
  await page.waitForTimeout(240);
  const t2 = await bodyText();
  for (const bad of ["Naam bij custom kanaal", "Eigenaar", "Budget", "Doelpersona", "Kernboodschap", "Resultaat tot nu toe", "Vereiste skills"])
    if (t2.includes(bad)) throw new Error("dubbel/overbodig veld nog aanwezig: " + bad);
  const low = t2.toLowerCase();
  for (const s of ["Zoektermen die moeten voorkomen", "Functietitels voor sourcing", "Extra instructies", "Startdatum",
    "Waar zoeken we — en waar niet", "Waar we níet zoeken", "Toelichting op het zoekgebied"])
    if (!low.includes(s.toLowerCase())) throw new Error("veld ontbreekt: " + s);
  if (!low.includes("niet benaderen")) throw new Error("uitsluiting van bedrijven ontbreekt");
});

await step("planning voorstellen vult de mijlpalen", async () => {
  await goHash("#/vacature/" + VID + "/plan");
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

await step("LinkedIn-uitwerking zit in de opdracht en levert drie booleans", async () => {
  await goHash("#/vacature/" + VID + "/plan");
  await page.locator("details.disclose summary").filter({ hasText: "LinkedIn Recruiter-uitwerking" }).first().click();
  await page.waitForTimeout(260);
  await clickText("LinkedIn-strategie genereren");
  const bools = await page.locator(".boolean").allTextContents();
  if (bools.length < 3) throw new Error("minder dan 3 booleans: " + bools.length);
  if (!bools.some((b) => b.includes("NOT ("))) throw new Error("geen uitsluiting in de boolean");
  if (!bools.every((b) => b.includes('"'))) throw new Error("boolean zonder quotes");
});

await step("document 1: vacaturetekst", async () => {
  await goHash("#/vacature/" + VID + "/overdracht?doc=vacaturetekst");
  const t = await paperText();
  if (!has(t, "Senior Data & AI Consultant Retail")) throw new Error("titel ontbreekt");
  if (!has(t, "Dit breng je mee")) throw new Error("blokken ontbreken");
  if (t.includes("5.800") || has(t, "Twee nieuwe retailklanten hebben")) throw new Error("INTERNE INFO IN PUBLIEK DOCUMENT");
});

await step("document 2: profielprofiel voor recruitment", async () => {
  await goHash("#/vacature/" + VID + "/overdracht?doc=profiel");
  const t = await paperText();
  for (const s of ["Kern van de rol", "Ideale kandidaat", "Minimaal acceptabel profiel", "Must-haves en waar je op let",
    "Waar vinden we dit profiel", "Reviewcriteria voor de screen"])
    if (!has(t, s)) throw new Error("sectie ontbreekt: " + s);
  if (!has(t, "Kimberley")) throw new Error("recruiter ontbreekt");
  if (!has(t, "geen automatische score")) throw new Error("disclaimer over geen automatische beslissing ontbreekt");
});

await step("document 3: recruitmentplan en deadlines", async () => {
  await goHash("#/vacature/" + VID + "/overdracht?doc=plan");
  const t = await paperText();
  for (const s of ["Planning", "Zoekgebied", "Kanalen en wekelijkse inzet", "Funneldoelen", "Selectieproces", "Risico"])
    if (!has(t, s)) throw new Error("sectie ontbreekt: " + s);
  if (!has(t, "Niet zoeken")) throw new Error("uitgesloten gebied ontbreekt in het plan");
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
  for (const tab of ["profiel", "tekst", "plan", "overdracht"]) {
    await goHash("#/vacature/" + nid + "/" + tab);
    const cards = await page.locator(".section, .card, .paper").count();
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
  await goHash("#/vacature/" + VID + "/aanvraag");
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
  for (const s of ["Vaste CGI-teksten", "Team", "Standaardinzet per prioriteitsniveau", "Keuzelijsten", "AI-provider",
    "Wie mag wat wijzigen", "Demo-opslag"])
    if (!t.includes(s)) throw new Error("sectie ontbreekt: " + s);
  if (!t.includes("voorbeeldteksten, niet de officiële CGI-teksten")) throw new Error("waarschuwing over voorbeeldteksten ontbreekt");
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
  if (bg !== "rgb(19, 19, 23)") throw new Error("bodyachtergrond: " + bg);
  if (fg !== "rgb(241, 241, 244)") throw new Error("tekstkleur: " + fg);
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
});

await step("geen horizontale paginascroll", async () => {
  for (const h of ["#/vacatures", "#/beheer", "#/vacature/" + VID + "/tekst", "#/vacature/" + VID + "/plan",
    "#/vacature/" + VID + "/overdracht?doc=profiel"]) {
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
server.close();
process.exit(fails ? 1 : 0);
