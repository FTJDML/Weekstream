/* Acceptatietest voor de CGI Retail Hiring Studio.
 *
 *   npm install playwright     # eenmalig
 *   node acceptatie.mjs
 *
 * De pagina wordt over http bediend in plaats van via setContent: alleen dan
 * werken herladen en de browseropslag echt, en dat is precies wat we willen
 * controleren. De test loopt de route van een hiring manager af — van een lege
 * intake tot de drie documenten — en controleert onderweg de dingen die stuk
 * mogen gaan: gegevensverlies, dubbele eisen, interne informatie in publieke
 * tekst, en de rolverdeling. */

import { chromium } from "playwright";
import { readFileSync } from "fs";
import { createServer } from "http";

const html = readFileSync(new URL("./hiring-studio-demo.html", import.meta.url), "utf8");
const MARK = '<header class="appbar';
const doc = `<!doctype html><html data-theme="light"><head><meta charset="utf-8">${html.split(MARK)[0]}</head><body>${MARK + html.split(MARK).slice(1).join(MARK)}</body></html>`;

const server = createServer((q, r) => { r.writeHead(200, { "content-type": "text/html; charset=utf-8" }); r.end(doc); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port + "/";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome" });
const p = await (await browser.newContext({ viewport: { width: 1600, height: 1050 } })).newPage();
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
p.on("console", (m) => {
  if (m.type() !== "error") return;
  if (/fonts\.(googleapis|gstatic)|ERR_CONNECTION/.test(m.text())) return;   /* geen netwerk in de sandbox */
  errs.push("console: " + m.text());
});

await p.goto(base, { waitUntil: "domcontentloaded" });
await p.evaluate(() => { try { localStorage.clear(); } catch (e) { /* geen opslag */ } });
await p.reload({ waitUntil: "domcontentloaded" });
await p.waitForTimeout(400);

let fails = 0;
async function step(label, fn) {
  const n = errs.length;
  try { await fn(); } catch (e) { errs.push("STAP " + label + ": " + e.message); }
  await p.waitForTimeout(160);
  const neu = errs.slice(n);
  if (neu.length) fails++;
  console.log((neu.length ? "FAIL " : "ok   ") + label + (neu.length ? " → " + neu.join(" | ") : ""));
}
const goHash = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(280); };
const click = async (t) => { await p.getByRole("button", { name: t, exact: false }).first().click(); await p.waitForTimeout(320); };
const appText = async () => (await p.locator("#app").innerText());
const lower = async () => (await appText()).toLowerCase();
const paper = async () => (await p.locator(".paper").innerText()).toLowerCase();
const asUser = async (id) => { await p.locator('select[data-bind="session.user"]').selectOption(id); await p.waitForTimeout(320); };

const VID = "v-data-ai";

/* ---------- 1. de route van een nieuwe vacature ---------- */

await step("wizard: alleen titel en hiring manager zijn nodig om te starten", async () => {
  await goHash("#/nieuw");
  await click("Volgende"); await click("Volgende");
  const t = await lower();
  if (!/publieke functietitel ontbreekt/.test(t)) throw new Error("de wizard vraagt de titel niet");
  await p.evaluate(() => { WIZ.step = 0; queueRender(); }); await p.waitForTimeout(250);
  await p.fill('input[data-bind="wiz.publicTitle"]', "Senior Retail Data Analyst");
  await p.locator('input[data-bind="wiz.publicTitle"]').blur();
  await p.selectOption('select[data-bind="wiz.hiringManagerId"]', "u-floris");
  await p.waitForTimeout(200);
  await click("Volgende");
  await p.fill('input[data-bind="wiz.desiredStartDate"]', "2026-12-01");
  await p.locator('input[data-bind="wiz.desiredStartDate"]').blur();
  await p.fill('textarea[data-bind="wiz.profileBrief"]',
    "Ik zoek een data analist of data scientist met drie jaar retailervaring die zelfstandig bij de klant een " +
    "forecastvraagstuk kan oppakken en het resultaat aan de commerciële kant kan uitleggen. Daarnaast wil ik dat " +
    "deze persoon het datafundament in Azure helpt neerzetten en een junior collega begeleidt.");
  await p.locator('textarea[data-bind="wiz.profileBrief"]').blur();
  await p.waitForTimeout(200);
  await click("Volgende"); await click("Vacature aanmaken");
  if (!/\/aanvraag$/.test(await p.evaluate(() => location.hash))) throw new Error("kwam niet op de aanvraag uit");
});
const NEW = await p.evaluate(() => location.hash.split("/")[2]);

await step("stap 1 vraagt alleen wat nodig is", async () => {
  const t = await appText();
  for (const s of ["Publieke functietitel", "Interne CGI-rolnaam", "Afdeling", "Functieniveau", "Prioriteit",
    "Omschrijf zo uitgebreid mogelijk", "Contractvorm", "Uren per week", "Gewenste startdatum", "Salarisrange",
    "Hiring manager", "Recruiter"]) if (!t.includes(s)) throw new Error("veld ontbreekt: " + s);
  for (const s of ["Klantsegment", "Nieuw of vervanging", "Commerciële status", "Aantal hires",
    "Externe referenties", "Reden voor deze prioriteit", "Wat gebeurt er als hij niet tijdig"])
    if (t.includes(s)) throw new Error("verwijderd veld staat er nog: " + s);
  /* Standplaats, werkmodel en dagen op locatie mogen wel als vaste waarde te
     zien zijn, maar niet meer als invoerveld. */
  for (const b of ["need.location", "need.workModel", "need.onsiteDays", "need.hires"])
    if (await p.locator('#app [data-bind$="' + b + '"]').count()) throw new Error(b + " is nog een invoerveld");
});

await step("stap 1 leest terug wat de tool uit de omschrijving opmaakt", async () => {
  const t = await lower();
  if (!/rolfamilie/.test(t)) throw new Error("geen samenvatting van de invoer");
  if (!/must-have\(s\)/.test(t)) throw new Error("geen aantal voorstellen");
});

await step("standplaats, werkmodel en zoekgebied staan vast en zijn zichtbaar", async () => {
  const t = await appText();
  for (const s of ["Amsterdam", "Hybride", "Randstad"]) if (!t.includes(s)) throw new Error(s + " staat er niet");
  if (await p.locator('#app select[data-bind$="need.location"]').count()) throw new Error("standplaats is nog een keuzeveld");
});

await step("elk veld op stap 1 achter elkaar invullen breekt de pagina niet", async () => {
  await goHash("#/vacature/v-managed/aanvraag");
  const binds = await p.evaluate(() => Array.from(document.querySelectorAll("#app [data-bind]"))
    .map((e) => ({ b: e.dataset.bind, t: e.tagName, ty: e.type })).filter((x) => x.b !== "session.user"));
  if (binds.length < 8) throw new Error("te weinig velden gevonden");
  for (const f of binds) {
    const el = p.locator('[data-bind="' + f.b + '"]').first();
    if (f.t === "SELECT") { const o = await el.locator("option").all(); if (o.length > 1) await el.selectOption(await o[o.length - 1].getAttribute("value")); }
    else if (f.ty === "checkbox") await el.click();
    else if (f.ty === "date") await el.fill("2026-11-02");
    else if (f.ty === "number") await el.fill("6");
    else await el.fill("Testwaarde");
    await p.waitForTimeout(50);
    if (!(await p.locator(".appbar").count())) throw new Error("de pagina brak bij " + f.b);
  }
});

await step("typen laat de cursor staan", async () => {
  await goHash("#/vacature/" + NEW + "/aanvraag");
  const el = p.locator('#app input[data-bind$="publicTitle"]').first();
  await el.click();
  await el.press("End");
  await p.keyboard.type(" Retail");
  await p.waitForTimeout(320);
  if (!(await el.inputValue()).endsWith(" Retail")) throw new Error("de tekst kwam niet volledig aan");
});

/* ---------- 2. de rol ---------- */

await step("stap 2 stelt de rol voor uit je eigen omschrijving", async () => {
  await goHash("#/vacature/" + NEW + "/rol");
  if (!/uit jouw omschrijving/.test(await lower())) throw new Error("geen voorstellen uit de omschrijving");
  /* Er passen vijf verwachtingen in een vacature, dus kiezen — niet alles erin. */
  const boxes = await p.locator('#app input[data-bind^="sel.expectations."]').all();
  if (boxes.length < 2) throw new Error("geen keuzelijst met taken");
  await boxes[0].click(); await boxes[1].click(); await p.waitForTimeout(250);
  await click("Zet de aangevinkte erin");
  const n = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).expectations.length, NEW);
  if (n !== 2) throw new Error("er staan " + n + " verwachtingen in plaats van 2");
});

await step("de omschrijving wordt gelezen: taken naar de rol, eisen naar het profiel", async () => {
  const read = await p.evaluate((id) => {
    const v = DB.vacancies.find((x) => x.id === id);
    return { tasks: readBrief(v).tasks.map((t) => t.title),
      reqs: readBrief(v).requirements.map((r) => r.text) };
  }, NEW);
  if (read.tasks.length < 2) throw new Error("te weinig taken gevonden: " + JSON.stringify(read.tasks));
  if (!read.reqs.length) throw new Error("geen eisen gevonden");
  /* Een taak is geen kandidaatprofiel: "ik zoek een data analist met drie jaar
     ervaring" hoort bij de eisen, niet bij de functieverwachtingen. */
  read.tasks.forEach((t) => {
    if (/^(ik|we|wij)\b/i.test(t)) throw new Error("een taak begint met een meta-aanloop: " + t);
    if (/\bjaar\b|\bervaring\b/i.test(t)) throw new Error("een eis is als taak geïnterpreteerd: " + t);
    if (/…$/.test(t)) throw new Error("een taak is afgekapt met puntjes: " + t);
    if (t.split(" ").length < 3) throw new Error("een taak is te kort: " + t);
  });
  /* En een eis moet een leesbare Nederlandse regel zijn, geen halve bijzin. */
  read.reqs.forEach((r) => {
    if (/^(ik|we|wij|belangrijk is|verder wil)\b/i.test(r)) throw new Error("een eis heeft nog een meta-aanloop: " + r);
    if (!/[.]$/.test(r)) throw new Error("een eis eindigt niet op een punt: " + r);
  });
  /* De vier taken uit de voorbeeldomschrijving moeten er allemaal in zitten,
     ook de laatste zin van de laatste alinea. */
  const props = await p.evaluate((id) => proposeExpectations(DB.vacancies.find((x) => x.id === id))
    .filter((x) => x.from === "Jouw omschrijving").map((x) => x.title), NEW);
  if (!props.some((t) => /junior/i.test(t))) throw new Error("de laatste taak uit de omschrijving is overgeslagen");
});

await step("een omschrijving met kopjes en opsommingen wordt op zijn structuur gelezen", async () => {
  const doc = ["Medior Data Scientist",
    "Wij zoeken een medior data scientist met minimaal drie jaar relevante werkervaring.",
    "Belangrijkste verantwoordelijkheden",
    "Je bent verantwoordelijk voor het:",
    "* vertalen van businessvraagstukken naar concrete data- en AI-use-cases;",
    "* ontwerpen en ontwikkelen van logische en semantische datamodellen;",
    "* presenteren van bevindingen en oplossingen aan klanten en collega's.",
    "Wat we inhoudelijk verwachten",
    "De kandidaat beschikt over:",
    "* sterke praktische kennis van Python en SQL;",
    "* professionele beheersing van zowel Nederlands als Engels.",
    "Certificeringen",
    "* Microsoft Azure of Microsoft Fabric data engineering;",
    "* machine learning.",
    "Ervaringsniveau en afbakening",
    "We zoeken geen senior data architect of programmamanager."].join("\n");
  const r = await p.evaluate((d) => {
    const v = DB.vacancies.find((x) => x.id === "v-managed");
    v.need.profileBrief = d;
    const rb = readBrief(v);
    return { taken: rb.tasks.map((t) => t.title), eisen: rb.requirements.map((x) => x.text),
      certs: rb.certificates.map((c) => c.name), talen: rb.languages.map((l) => l.language + " " + l.level) };
  }, doc);
  /* De drie verantwoordelijkheden zijn taken, en niets anders. */
  if (r.taken.length !== 3) throw new Error("verwacht 3 taken, kreeg " + r.taken.length + ": " + JSON.stringify(r.taken));
  if (!r.taken.some((t) => /^Vertalen van businessvraagstukken/.test(t))) throw new Error("taak niet letterlijk overgenomen: " + JSON.stringify(r.taken));
  /* De eisen komen uit de eisen-sectie, en de titelregel is geen eis. */
  if (!r.eisen.some((x) => /Python en SQL/.test(x))) throw new Error("eis ontbreekt: " + JSON.stringify(r.eisen));
  if (r.eisen.some((x) => /^Medior Data Scientist/.test(x))) throw new Error("de titelregel is als eis gelezen");
  /* Een negatieve afbakening is geen eis en geen taak. */
  const alles = r.taken.concat(r.eisen).join(" | ");
  if (/senior data architect/.test(alles)) throw new Error("de negatieve afbakening is meegenomen");
  /* Certificeringen en talen komen uit hun eigen sectie. */
  if (r.certs.length !== 2) throw new Error("verwacht 2 certificeringen, kreeg " + JSON.stringify(r.certs));
  if (!r.talen.includes("Nederlands C1") || !r.talen.includes("Engels C1"))
    throw new Error("taalniveau niet uit de tekst gehaald: " + JSON.stringify(r.talen));
});

await step("de Nederlandse stamvorming klopt, zodat werkwoorden worden herkend", async () => {
  const uit = await p.evaluate(() => ({
    vertalen: verbStem("vertalen"), werken: verbStem("werken"), opstellen: verbStem("opstellen"),
    documenteren: verbStem("documenteren"), verzamelen: verbStem("verzamelen"), houden: verbStem("houden"),
    kentVertaalt: !!VERB_LOOKUP["vertaalt"], kentWerkt: !!VERB_LOOKUP["werkt"],
    kentPresenteert: !!VERB_LOOKUP["presenteert"],
  }));
  const wil = { vertalen: "vertaal", werken: "werk", opstellen: "opstel", documenteren: "documenteer",
    verzamelen: "verzamel", houden: "houd" };
  Object.entries(wil).forEach(([k, v2]) => { if (uit[k] !== v2) throw new Error(k + " → " + uit[k] + " (verwacht " + v2 + ")"); });
  if (!uit.kentVertaalt || !uit.kentWerkt || !uit.kentPresenteert) throw new Error("een vervoegde vorm wordt niet herkend");
});

await step("hoogstens één eis over ervaringsjaren, en geen dubbele eisen", async () => {
  const must = await p.evaluate((id) => suggestFor(DB.vacancies.find((x) => x.id === id)).mustHaves.map((m) => m.text), NEW);
  const jaren = must.filter((m) => /(\d+|twee|drie|vier|vijf|zes|zeven|acht|negen|tien)\s*\+?\s*jaar/i.test(m));
  if (jaren.length > 1) throw new Error(jaren.length + " eisen over ervaringsjaren: " + JSON.stringify(jaren));
  const dubbel = await p.evaluate((list) => {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++)
      if (saysTheSame(list[i], list[j])) return [list[i], list[j]];
    return null;
  }, must);
  if (dubbel) throw new Error("twee eisen zeggen hetzelfde: " + JSON.stringify(dubbel));
});

await step("bij elke verwachting staat uit welke zin die komt", async () => {
  await goHash("#/vacature/" + NEW + "/rol");
  const t = await lower();
  if (!(await p.locator("#app .subcard").count())) throw new Error("geen verwachtingen op het scherm");
  if (!/uit je omschrijving:/.test(t)) throw new Error("de bronzin staat niet bij de verwachting");
  /* De titel is een taak, niet de hele zin: die twee moeten verschillen. */
  const first = await p.evaluate((id) => { const e = DB.vacancies.find((x) => x.id === id).expectations[0];
    return { title: e.title, note: e.sourceNote }; }, NEW);
  if (!first.note) throw new Error("de bronzin is niet meegekomen");
  if (first.title === first.note) throw new Error("de titel is gewoon de hele zin: " + first.title);
  if (first.title.length >= first.note.length) throw new Error("de titel is niet ingekort");
});

await step("de aantrekkelijkheidsvelden zijn vervangen door vaste CGI-tekst", async () => {
  const t = await appText();
  if (/Wat maakt juist deze rol aantrekkelijk|Wat kan iemand hier opbouwen|Hoeveel autonomie/.test(t))
    throw new Error("een verwijderd veld staat er nog");
  if (!/Wat CGI biedt staat al vast/.test(t)) throw new Error("de standaardisatie wordt niet uitgelegd");
  if (!/Wat bieden wij jou in deze rol/.test(t)) throw new Error("het vaste blok wordt niet genoemd");
});

/* ---------- 3. het profiel ---------- */

await step("stap 3 begint bij taal, met Nederlands en Engels al klaar", async () => {
  await goHash("#/vacature/" + NEW + "/profiel");
  const t = await appText();
  const iTaal = t.indexOf("Taal"), iMust = t.indexOf("Must-haves (maximaal 5)");
  if (iTaal < 0 || iMust < 0 || iMust < iTaal) throw new Error("must-haves staan niet onderaan");
  if (!/Nederlands/.test(t) || !/Engels/.test(t)) throw new Error("Nederlands en Engels staan niet standaard klaar");
});

await step("het taalniveau is een echte keuze en komt terug in de tekst", async () => {
  await p.locator('#app select[data-bind$=".level"]').first().selectOption("NATIVE");
  await p.waitForTimeout(320);
  if (!/moedertaal/.test(await lower())) throw new Error("het gekozen niveau komt niet terug");
  await p.locator('#app select[data-bind$=".level"]').first().selectOption("C1");
  await p.waitForTimeout(320);
});

await step("stap 3 heeft taal, opleiding, werkrecht en visum als eigen onderdeel", async () => {
  const t = await lower();
  for (const s of ["op deze stap", "taal en niveau", "certificaten", "ervaring", "opleiding",
    "waar vinden we dit profiel", "werkrecht, visum en woonplaats", "must-haves"])
    if (!t.includes(s)) throw new Error("onderdeel ontbreekt op stap 3: " + s);
  /* De drie punten die eerder onvindbaar waren, moeten echte velden zijn. */
  for (const b of ["profile.sponsorshipAvailable", "profile.workRightRequiredAtStart",
    "profile.mustBeBasedInNL", "profile.educationLevel", "profile.educationField"])
    if (!(await p.locator('#app [data-bind$="' + b + '"]').count())) throw new Error("veld ontbreekt: " + b);
  /* En de stappenrail moet ze noemen, anders zoek je ze niet. */
  const rail = await p.locator(".steprail").innerText();
  if (!/werkrecht/i.test(rail) || !/opleiding/i.test(rail)) throw new Error("de rail noemt ze niet: " + rail);
});

await step("verwijderde profielonderdelen zijn echt weg", async () => {
  const t = await appText();
  for (const s of ["Aandachtspunten voor de screen", "Verdieping voor de gespreksleidraad", "Type retailervaring",
    "Eerder behaalde relevante resultaten", "Interessante werkgevers", "Alternatieve sectoren", "Reisbereidheid",
    "Beschikbaar vanaf", "Voorkeuren (maximaal 5)"])
    if (t.includes(s)) throw new Error("staat er nog: " + s);
});

await step("opleiding staat open, met alle opties", async () => {
  const t = await appText();
  for (const s of ["Minimaal niveau", "Opleidingsrichting", "Andere toegestane richtingen",
    "Specifieke opleiding vereist", "Vergelijkbare ervaring toegestaan"])
    if (!t.includes(s)) throw new Error("optie ontbreekt: " + s);
  if (await p.locator('#app details:has-text("Opleiding")').count() > 0) {
    const open = await p.locator('#app details:has-text("Opleiding")').first().getAttribute("open");
    if (open === null) throw new Error("opleiding staat nog ingeklapt");
  }
});

await step("sectoren en regio staan vast, met een vinkje om te verbreden", async () => {
  const t = await appText();
  if (!/Retail, Consumer services, Consultancy/.test(t)) throw new Error("de vaste sectoren staan er niet");
  if (!/Buiten deze sectoren mag ook/.test(t) || !/Buiten de Randstad mag ook/.test(t)) throw new Error("de vinkjes ontbreken");
});

await step("must-have voorstellen aanvinken en overnemen", async () => {
  const boxes = await p.locator('#app input[data-bind^="sel.mustHaves."]').all();
  if (!boxes.length) throw new Error("geen must-have voorstellen");
  await boxes[0].click(); await p.waitForTimeout(250);
  await p.locator('.subcard:has(input[data-bind^="sel.mustHaves."])').first()
    .getByRole("button", { name: "Geselecteerde toevoegen" }).click();
  await p.waitForTimeout(350);
  if (!/must-have 1/.test(await lower())) throw new Error("de must-have is niet toegevoegd");
});

await step("titelvoorstellen vullen de zoektitels aan", async () => {
  const boxes = await p.locator('#app input[data-bind^="sel.titles."]').all();
  if (!boxes.length) throw new Error("geen titelvoorstellen");
  await boxes[0].click(); await p.waitForTimeout(250);
  await p.locator('.subcard:has(input[data-bind^="sel.titles."])').first()
    .getByRole("button", { name: "Geselecteerde toevoegen" }).click();
  await p.waitForTimeout(350);
  if (!(await p.locator('#app input[data-bind$="profile.desiredCurrentTitles"]').first().inputValue()))
    throw new Error("de titels zijn niet gevuld");
});

await step("een certificaat uit de lijst toevoegen", async () => {
  const before = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).profile.certificates.length, NEW);
  const opts = await p.locator('#app select[data-bind="newCert"] option').all();
  if (opts.length < 2) throw new Error("de certificatenlijst is leeg");
  await p.locator('#app select[data-bind="newCert"]').selectOption(await opts[1].getAttribute("value"));
  await p.waitForTimeout(200);
  /* De knop staat in de certificatenkaart; elders staan ook "toevoegen"-knoppen. */
  await p.locator('.card:has(select[data-bind="newCert"])')
    .getByRole("button", { name: "Toevoegen", exact: true }).click();
  await p.waitForTimeout(320);
  const after = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).profile.certificates.length, NEW);
  if (after !== before + 1) throw new Error("het certificaat is niet toegevoegd");
});

/* ---------- 4. de vacaturetekst ---------- */

await step("stap 4 vult zichzelf uit de eerste drie stappen", async () => {
  await goHash("#/vacature/" + NEW + "/tekst");
  await p.waitForTimeout(520);
  const n = await p.locator(".adblock").count();
  if (n < 5) throw new Error("slechts " + n + " blok(ken) in de tekst");
});

await step("de tekst heeft echte opmaak: koppen, opsommingen en vette aanlopen", async () => {
  if (!(await p.locator(".jobtext h3").count())) throw new Error("geen tussenkoppen");
  if (!(await p.locator(".jobtext ul li").count())) throw new Error("geen opsommingen");
  if (!(await p.locator(".jobtext strong").count())) throw new Error("geen vette aanlopen");
  if (!(await p.locator(".jobtext .lede").count())) throw new Error("de openingspitch heeft geen aanhef");
});

await step("de taaleis staat in Goed om te weten en niet in de vacature-opening", async () => {
  const t = (await p.locator(".jobtext").innerText()).toLowerCase();
  const head = t.slice(0, 320);
  if (/nederlands.*(vloeiend|c1|niveau)/.test(head)) throw new Error("de taaleis opent de vacature");
  if (!/goed om te weten/.test(t)) throw new Error("het blok Goed om te weten ontbreekt");
});

await step("geen dubbele eisen in Dit breng je mee", async () => {
  const t = (await p.locator(".jobtext").innerText()).toLowerCase();
  const bring = (t.split("dit breng je mee")[1] || "").split("daarnaast zien we graag")[0];
  if (/nederlands/.test(bring)) throw new Error("de taaleis staat twee keer in de tekst");
  const jaren = bring.split("\n").filter((l) => /\bjaar\b/.test(l)).length;
  if (jaren > 1) throw new Error("de ervaringseis staat op " + jaren + " regels");
});

await step("een blok ter plekke aanpassen en weer sluiten", async () => {
  await p.locator('.adblock-head button:has-text("Aanpassen")').first().click();
  await p.waitForTimeout(320);
  const ta = p.locator(".adblock.editing textarea").first();
  if (!(await ta.count())) throw new Error("er ging geen tekstveld open");
  await ta.fill("Wil jij bij CGI het datafundament van twee retailers neerzetten?");
  await ta.blur(); await p.waitForTimeout(320);
  await p.getByRole("button", { name: "Klaar", exact: true }).first().click(); await p.waitForTimeout(320);
  if (!/datafundament van twee retailers/.test(await p.locator(".jobtext").innerText()))
    throw new Error("de aanpassing staat niet in de tekst");
});

await step("een blok vastzetten overleeft bulkgeneratie", async () => {
  const key = await p.evaluate((id) => {
    const v = DB.vacancies.find((x) => x.id === id);
    const b = v.textBlocks.find((x) => x.lang === "NL" && x.source === "AI" && (x.content || "").trim());
    return b ? b.key : null;
  }, NEW);
  if (!key) throw new Error("geen AI-blok om vast te zetten");
  await p.evaluate((d) => { ACTIONS.toggleLock({ vid: d.id, key: d.key, lang: "NL" }); queueRender(); }, { id: NEW, key });
  await p.waitForTimeout(300);
  const before = await p.evaluate((d) => DB.vacancies.find((x) => x.id === d.id).textBlocks
    .find((b) => b.key === d.key && b.lang === "NL").content, { id: NEW, key });
  await p.evaluate((id) => { ACTIONS.genAll({ vid: id, lang: "NL" }); }, NEW);
  await p.waitForTimeout(400);
  const after = await p.evaluate((d) => DB.vacancies.find((x) => x.id === d.id).textBlocks
    .find((b) => b.key === d.key && b.lang === "NL").content, { id: NEW, key });
  if (before !== after) throw new Error("het vastgezette blok is toch overschreven");
  await p.evaluate((d) => { ACTIONS.toggleLock({ vid: d.id, key: d.key, lang: "NL" }); queueRender(); }, { id: NEW, key });
  await p.waitForTimeout(250);
});

await step("een bronveld wijzigen zet de juiste blokken op opnieuw controleren", async () => {
  await goHash("#/vacature/" + NEW + "/profiel");
  await p.locator('#app input[data-bind$="profile.minYearsExperience"]').first().fill("7");
  await p.locator('#app input[data-bind$="profile.minYearsExperience"]').first().blur();
  await p.waitForTimeout(350);
  const stale = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).textBlocks
    .filter((b) => b.status === "STALE").map((b) => b.key), NEW);
  if (!stale.includes("WHAT_YOU_BRING")) throw new Error("Dit breng je mee is niet gemarkeerd: " + stale.join(","));
});

await step("verouderde blokken bijwerken raakt alleen die blokken", async () => {
  await goHash("#/vacature/" + NEW + "/tekst");
  const pitchBefore = await p.evaluate((id) => (DB.vacancies.find((x) => x.id === id).textBlocks
    .find((b) => b.key === "PITCH" && b.lang === "NL") || {}).content, NEW);
  await click("blok(ken) bijwerken");
  const pitchAfter = await p.evaluate((id) => (DB.vacancies.find((x) => x.id === id).textBlocks
    .find((b) => b.key === "PITCH" && b.lang === "NL") || {}).content, NEW);
  if (pitchBefore !== pitchAfter) throw new Error("de openingspitch is ongevraagd veranderd");
});

await step("Engelse blokkenset toevoegen en genereren", async () => {
  await click("Engels toevoegen");
  await p.waitForTimeout(400);
  const n = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).textBlocks.filter((b) => b.lang === "EN").length, NEW);
  if (!n) throw new Error("geen Engelse blokken");
  await goHash("#/vacature/" + NEW + "/tekst?lang=EN");
  await p.waitForTimeout(500);
  const filled = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).textBlocks
    .filter((b) => b.lang === "EN" && (b.content || "").trim()).length, NEW);
  if (!filled) throw new Error("de Engelse tekst is leeg gebleven");
  await goHash("#/vacature/" + NEW + "/tekst?lang=NL");
});

/* ---------- 5. de opdracht aan recruitment ---------- */

await step("stap 5 maakt het hele plan in één klik", async () => {
  await goHash("#/vacature/" + NEW + "/plan");
  await click("Maak het hele plan");
  const t = await appText();
  for (const s of ["De opdracht in het kort", "Planning en deadlines", "Wie zoeken we, en waar",
    "Wat recruitment wekelijks doet", "Waar recruitment op let", "Funneldoelen"])
    if (!t.includes(s)) throw new Error("sectie ontbreekt: " + s);
  const got = await p.evaluate((id) => { const v = DB.vacancies.find((x) => x.id === id);
    return { s: !!v.strategy, f: Object.keys(v.funnelTargets).length, sc: v.scorecard.length,
      li: !!v.linkedInStrategy, pl: !!v.plan.publishDate, w: v.weeklyActivities.length }; }, NEW);
  if (!got.s || !got.f || !got.sc || !got.li || !got.pl || !got.w) throw new Error("niet alles gemaakt: " + JSON.stringify(got));
});

await step("de planning plant nooit terug in de tijd", async () => {
  const KEYS = ["publishDate", "firstShortlist", "hmInterviewsFrom", "decisionBy", "offerBy"];
  const uitkomst = await p.evaluate((keys) => {
    const day = 86400000;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const bron = DB.vacancies[0];
    return [200, 90, 30, 5, 0, -40].map((off) => {
      const v = JSON.parse(JSON.stringify(bron));
      v.need.desiredStartDate = new Date(today.getTime() + off * day).toISOString();
      const plan = proposePlan(v) || {};
      const dag = (d) => new Date(d).toISOString().slice(0, 10);      /* op de dag, niet op het uur */
      const start = dag(v.need.desiredStartDate), nu = dag(today);
      return { off: off,
        verleden: keys.filter((k) => plan[k] && dag(plan[k]) < nu),
        naStart: off < 0 ? [] : keys.filter((k) => plan[k] && dag(plan[k]) > start),
        volgorde: keys.map((k) => plan[k]).filter(Boolean) };
    });
  }, KEYS);
  uitkomst.forEach((r) => {
    if (r.verleden.length) throw new Error("startdatum over " + r.off + " dagen: " + r.verleden.join(", ") + " ligt in het verleden");
    if (r.naStart.length) throw new Error("startdatum over " + r.off + " dagen: " + r.naStart.join(", ") + " ligt na de startdatum");
    r.volgorde.forEach((d, i) => { if (i && d < r.volgorde[i - 1]) throw new Error("mijlpalen in de verkeerde volgorde bij " + r.off); });
  });
  await goHash("#/vacature/" + NEW + "/plan");
  const zonderMin = await p.evaluate(() =>
    Array.from(document.querySelectorAll('input[type="date"][data-bind*=".plan."]'))
      .filter((i) => !i.min && !/intakeDone/.test(i.dataset.bind)).map((i) => i.dataset.bind));
  if (zonderMin.length) throw new Error("datumveld zonder ondergrens: " + zonderMin.join(", "));
});

await step("de LinkedIn-uitwerking levert drie zoekvarianten met Boolean strings", async () => {
  const li = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).linkedInStrategy, NEW);
  if (!li.searches || li.searches.length !== 3) throw new Error("geen drie zoekvarianten");
  li.searches.forEach((s) => { if (!s.boolean || !/AND|OR/.test(s.boolean)) throw new Error("lege Boolean bij " + s.variant); });
});

await step("de funnel rekent terug en is met de hand aan te passen", async () => {
  const f = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).funnelTargets, NEW);
  if (!(f.OUTBOUND_APPROACHED > f.RECRUITER_SCREENS)) throw new Error("de funnel loopt niet op naar boven");
  await p.locator('#app input[data-bind$="funnelTargets.HIRES"]').first().fill("2");
  await p.locator('#app input[data-bind$="funnelTargets.HIRES"]').first().blur();
  await p.waitForTimeout(300);
  if (await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).funnelTargets.HIRES, NEW) !== 2)
    throw new Error("handmatige aanpassing werkt niet");
});

/* ---------- 6. de overdracht ---------- */

await step("de drie documenten staan klaar en zijn te printen en te kopiëren", async () => {
  for (const d of ["vacaturetekst", "profiel", "plan"]) {
    await goHash("#/vacature/" + NEW + "/overdracht?doc=" + d);
    const t = await paper();
    if (t.length < 400) throw new Error(d + " is bijna leeg (" + t.length + " tekens)");
    if (!(await p.getByRole("button", { name: "Printen" }).count())) throw new Error("geen printknop bij " + d);
    if (!(await p.getByRole("button", { name: "Kopieer als tekst" }).count())) throw new Error("geen kopieerknop bij " + d);
  }
});

await step("de drie documenten zijn te downloaden als echte pdf", async () => {
  await goHash("#/vacature/" + NEW + "/overdracht");
  const knoppen = await p.evaluate(() =>
    Array.from(document.querySelectorAll('[data-act="downloadPdf"]')).map((b) => b.dataset.kind));
  for (const d of ["vacaturetekst", "profiel", "plan"]) {
    if (!knoppen.includes(d)) throw new Error("geen downloadknop voor " + d);
  }
  const pdfs = await p.evaluate((id) => {
    const v = DB.vacancies.find((x) => x.id === id);
    return ["vacaturetekst", "profiel", "plan"].map((k) => {
      const d = documentPdf(v, k);
      const raw = Array.from(d.bytes).map((b) => String.fromCharCode(b)).join("");
      return { kind: k, filename: d.filename, size: d.bytes.length,
        kop: raw.slice(0, 8), eof: raw.trimEnd().slice(-5),
        pages: (raw.match(/\/Type \/Page[^s]/g) || []).length,
        xref: /startxref\s+(\d+)\s+%%EOF\s*$/.test(raw.trimEnd()) };
    });
  }, NEW);
  pdfs.forEach((d) => {
    if (d.kop !== "%PDF-1.4") throw new Error(d.kind + ": geen pdf-kop");
    if (d.eof !== "%%EOF") throw new Error(d.kind + ": geen pdf-einde");
    if (!d.xref) throw new Error(d.kind + ": geen kruisverwijstabel");
    if (!d.pages) throw new Error(d.kind + ": nul pagina's");
    if (d.size < 2000) throw new Error(d.kind + ": verdacht klein (" + d.size + " bytes)");
    if (!/\.pdf$/.test(d.filename)) throw new Error(d.kind + ": bestandsnaam " + d.filename);
  });
});

await step("document 1 heeft de titel één keer en de tekst met opmaak", async () => {
  await goHash("#/vacature/" + NEW + "/overdracht?doc=vacaturetekst");
  const ad = p.locator(".paper .jobtext");
  if (await ad.locator("h2").count()) throw new Error("de titel staat dubbel");
  if ((await ad.locator("h3").count()) < 3) throw new Error("te weinig tussenkoppen");
  const n = (await paper()).split("senior retail data analyst").length - 1;
  if (n !== 1) throw new Error("de titel komt " + n + "x voor");
});

await step("interne informatie komt niet in publieke output", async () => {
  const t = await paper();
  const brief = await p.evaluate((id) => DB.vacancies.find((x) => x.id === id).need.profileBrief.slice(0, 40).toLowerCase(), NEW);
  if (t.includes(brief)) throw new Error("de interne omschrijving staat in de publieke tekst");
  const sal = await p.evaluate((id) => { const n = DB.vacancies.find((x) => x.id === id).need;
    return [n.salaryMin, n.salaryMax].filter(Boolean).map(String); }, NEW);
  /* De voettekst mág uitleggen dat de range er niet in staat; het bedrag niet. */
  const body = t.split("publieke vacaturetekst")[0];
  sal.forEach((x) => { if (body.includes(x)) throw new Error("het salarisbedrag " + x + " staat in de publieke tekst"); });
});

await step("document 2 bevat de reviewcriteria zonder score of advies", async () => {
  await goHash("#/vacature/" + NEW + "/overdracht?doc=profiel");
  const t = await paper();
  for (const s of ["kern van de rol", "minimaal acceptabel profiel", "reviewcriteria voor de screen"])
    if (!t.includes(s)) throw new Error("sectie ontbreekt: " + s);
  if (!/geen automatische score, ranking of afwijzingsadvies/.test(t)) throw new Error("de disclaimer over score en advies ontbreekt");
  if (/geschiktheidsscore|totaalscore van/.test(t)) throw new Error("er staat een berekende score in");
});

/* ---------- 7. opslag, rolverdeling en huisstijl ---------- */

await step("herladen bewaart alles", async () => {
  const stored = await p.evaluate(() => (localStorage.getItem("cgi-retail-hiring-studio-v2") || "").length);
  if (!stored) throw new Error("er is niets opgeslagen vóór het herladen");
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForTimeout(500);
  const info = await p.evaluate((id) => { const v = DB.vacancies.find((x) => x.id === id);
    return { ids: DB.vacancies.map((x) => x.id), want: id, found: !!v,
      strat: !!(v && v.strategy), brief: !!(v && v.need.profileBrief), exp: v ? v.expectations.length : -1,
      stored: (localStorage.getItem("cgi-retail-hiring-studio-v2") || "").length }; }, NEW);
  if (!(info.found && info.strat && info.brief && info.exp > 0)) throw new Error("na herladen is het werk weg: " + JSON.stringify(info));
});

await step("een link naar een onbekende vacature loopt niet dood", async () => {
  await goHash("#/vacature/bestaat-niet/aanvraag");
  const t = await lower();
  if (!/staat niet in deze browser/.test(t)) throw new Error("geen uitleg");
  if (!/beschikbare vacatures/.test(t)) throw new Error("geen uitweg");
});

await step("heen en terug tussen alle stappen blijft werken", async () => {
  for (const t of ["aanvraag", "rol", "profiel", "tekst", "plan", "overdracht", "profiel", "rol", "aanvraag"]) {
    await goHash("#/vacature/" + NEW + "/" + t);
    if (!(await p.locator(".appbar").count())) throw new Error("de pagina brak op " + t);
    if ((await appText()).length < 200) throw new Error("de stap " + t + " is leeg");
  }
});

await step("recruitment ziet de opdracht als eigendom van de hiring manager", async () => {
  await asUser("u-kimberley");
  await goHash("#/vacature/" + NEW + "/plan");
  const t = await lower();
  if (!/wordt vastgelegd door/.test(t)) throw new Error("de eigenaar wordt niet benoemd");
  await click("Toch aanpassen");
  if (!/je hebt het zelf opengezet/.test(await lower())) throw new Error("Toch aanpassen werkt niet");
  await asUser("u-floris");
});

await step("een bestaande CGI-vacature plakken vult de vaste blokken", async () => {
  await goHash("#/beheer");
  const sample = ["Waarom CGI",
    "Bij CGI werken we als eigenaren. Iedere collega is aandeelhouder en dat verandert hoe we samenwerken.",
    "", "Wat wij je bieden", "- Een marktconform salaris", "- 25 vakantiedagen en een dertiende maand",
    "", "Interesse?", "Stuur je cv en een korte motivatie. We nemen binnen vijf werkdagen contact op."].join("\n");
  await p.fill('textarea[data-bind="pasteVacancy"]', sample);
  await p.locator('textarea[data-bind="pasteVacancy"]').blur();
  await click("Blokken herkennen");
  if ((await p.locator("pre.pasted").count()) < 3) throw new Error("te weinig tekstdelen herkend");
  await click("Geselecteerde blokken overnemen");
  const got = await p.evaluate(() => ({
    why: (DB.standardBlocks.find((b) => b.blockId === "CGI-STD-WHY-RCS") || {}).nl || "",
    ver: (DB.standardBlocks.find((b) => b.blockId === "CGI-STD-WHY-RCS") || {}).version,
    inVac: ((DB.vacancies[0].textBlocks || []).find((b) => b.standardBlockId === "CGI-STD-WHY-RCS" && b.lang === "NL") || {}).content || "",
  }));
  if (!got.why.startsWith("Bij CGI werken we als eigenaren")) throw new Error("de tekst is niet overgenomen");
  if (got.ver < 2) throw new Error("het versienummer liep niet op");
  if (!got.inVac.startsWith("Bij CGI werken we als eigenaren")) throw new Error("de vacature draagt nog de oude tekst");
});

await step("beheer toont team, vaste teksten en de rolverdeling", async () => {
  const t = await appText();
  for (const s of ["Vaste CGI-teksten", "Wie mag wat wijzigen", "Demo-opslag", "AI-provider"])
    if (!t.includes(s)) throw new Error("onderdeel ontbreekt: " + s);
  const names = await p.evaluate(() => Array.from(document.querySelectorAll('#app input[data-bind^="user."]')).map((e) => e.value));
  for (const n of ["Mirjam", "JK", "Chris", "Floris", "Kimberley", "Natrah"])
    if (!names.includes(n)) throw new Error("teamlid ontbreekt: " + n);
  for (const r of ["Gebruik uitsluitend meegeleverde informatie", "Maak geen kandidaatbeslissingen"])
    if (!t.includes(r.slice(0, 30))) throw new Error("AI-regel ontbreekt: " + r);
});

await step("demo terugzetten herstelt de voorbeeldgegevens zonder de pagina te verlaten", async () => {
  await click("Demo terugzetten");
  await p.waitForTimeout(420);
  const back = await p.evaluate(() => ({
    nl: (DB.standardBlocks.find((b) => b.blockId === "CGI-STD-WHY-RCS") || {}).nl || "",
    hash: location.hash, n: DB.vacancies.length,
  }));
  if (back.nl.startsWith("Bij CGI werken we als eigenaren")) throw new Error("de geplakte tekst staat er nog");
  if (back.hash !== "#/vacatures") throw new Error("kwam niet op de vacaturelijst uit");
  if (back.n !== 3) throw new Error("er staan " + back.n + " vacatures in plaats van 3");
  if (!(await p.locator(".appbar").count())) throw new Error("de pagina is niet meer opgebouwd");
});

await step("CGI-huisstijl: rood woordmerk en de merkkleur op één plek", async () => {
  await goHash("#/vacature/" + VID + "/aanvraag");
  const c = await p.evaluate(() => getComputedStyle(document.querySelector(".logo")).color);
  if (c !== "rgb(227, 25, 55)") throw new Error("het woordmerk is niet CGI-rood: " + c);
});

await step("darkmode rendert leesbaar", async () => {
  await p.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await p.waitForTimeout(250);
  const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const fg = await p.evaluate(() => getComputedStyle(document.body).color);
  if (bg !== "rgb(19, 19, 23)") throw new Error("achtergrond: " + bg);
  if (fg !== "rgb(241, 241, 244)") throw new Error("tekstkleur: " + fg);
  await p.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
});

await step("geen horizontale paginascroll", async () => {
  for (const h of ["#/vacatures", "#/beheer", "#/nieuw", "#/vacature/" + VID + "/aanvraag",
    "#/vacature/" + VID + "/profiel", "#/vacature/" + VID + "/tekst", "#/vacature/" + VID + "/plan",
    "#/vacature/" + VID + "/overdracht?doc=profiel"]) {
    await goHash(h);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 2) throw new Error(h + " scrollt " + over + "px");
  }
});

console.log("");
const real = errs.filter((e) => !/fonts\.(googleapis|gstatic)|ERR_CONNECTION/.test(e));
console.log(fails ? fails + " stap(pen) gefaald" : "alle stappen ok");
if (real.length) { console.log("resterende meldingen:"); real.forEach((e) => console.log("  - " + e)); }
await browser.close();
server.close();
process.exit(fails ? 1 : 0);
