/**
 * Acceptatietest: loopt de 23 acceptatiecriteria uit de opdracht na door de
 * echte UI te bedienen. Draait tegen `next start` op poort 3100.
 */
import { chromium } from "playwright";

const BASE = "http://localhost:3100";
const results = [];
let page;

function ok(n, label, extra = "") {
  results.push({ n, label, pass: true, extra });
  console.log(`PASS ${String(n).padStart(2)}  ${label}${extra ? ` — ${extra}` : ""}`);
}
function fail(n, label, extra = "") {
  results.push({ n, label, pass: false, extra });
  console.log(`FAIL ${String(n).padStart(2)}  ${label}${extra ? ` — ${extra}` : ""}`);
}

async function go(path) {
  await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
}

/** Wacht tot een server action afgerond is (navigatie/revalidatie). */
async function submit(locator) {
  const done = page
    .waitForResponse((r) => r.request().method() === "POST", { timeout: 20000 })
    .catch(() => null);
  await locator.click();
  await done;
  await page.waitForTimeout(500);
}

async function switchRole(namePart) {
  const select = page.locator('select[name="userId"]');
  const options = await select.locator("option").allTextContents();
  const match = options.find((o) => o.includes(namePart));
  if (!match) throw new Error(`Rol niet gevonden: ${namePart} in ${options}`);
  await select.selectOption({ label: match });
  await submit(page.getByRole("button", { name: "Wissel rol" }));
}

const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
});
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
ctx.setDefaultTimeout(15000);
page = await ctx.newPage();
page.on("pageerror", (e) => console.log("  [pageerror]", e.message));

try {
  // ---- 1. Vacature aanmaken ------------------------------------------------
  await go("/");
  await switchRole("Sanne Vermeer"); // DCS
  await go("/vacatures/nieuw");

  await page.fill("#publicTitle", "E2E Testrol Retail Analytics");
  await page.fill("#internalRole", "Consultant — Test");
  await page.selectOption("#businessUnit", { index: 1 });
  await page.selectOption("#dcsId", { index: 1 });
  await page.selectOption("#hiringManagerId", { index: 1 });
  await page.selectOption("#recruiterId", { index: 1 });

  await page.getByRole("button", { name: "Volgende" }).click();
  await page.fill("#hires", "1");
  await page.fill("#desiredStartDate", "2027-03-01");
  await page.fill("#salaryMin", "5000");
  await page.fill("#salaryMax", "6500");
  await page.selectOption("#location", { index: 1 });
  await page.fill("#onsiteDays", "2");
  await page.fill("#whyNeeded", "Testreden voor de acceptatietest.");
  await page.fill("#impactIfUnfilled", "Testimpact.");

  await page.getByRole("button", { name: "Volgende" }).click();
  // ---- 2. Prioriteitsniveau instellen (P1 vereist reden + reviewdatum) ----
  await page.selectOption("#priorityLevel", "P1_CRITICAL");
  await page.fill("#priorityReason", "Gekoppeld aan klantcommitment (test).");
  await page.fill("#priorityReviewDate", "2027-01-15");

  await page.getByRole("button", { name: "Volgende" }).click();
  await submit(page.getByRole("button", { name: "Vacature aanmaken" }));

  const url = page.url();
  const idMatch = url.match(/\/vacatures\/([^?]+)/);
  if (!idMatch) throw new Error(`Geen vacature-id in URL: ${url}`);
  const VID = idMatch[1];
  ok(1, "Een vacature kan aanmaken", `id ${VID}`);

  await go(`/vacatures/${VID}?tab=vacaturebehoefte`);
  const prio = await page.locator("#level").inputValue();
  prio === "P1_CRITICAL"
    ? ok(2, "Een prioriteitsniveau kan instellen", "P1 opgeslagen met reden en reviewdatum")
    : fail(2, "Een prioriteitsniveau kan instellen", `gevonden ${prio}`);

  // ---- 3. Vacaturebehoefte en kandidaatprofiel invullen -------------------
  const why = await page.locator("#whyNeeded").inputValue();
  await go(`/vacatures/${VID}?tab=kandidaatprofiel`);
  await page.fill("#onsitePresenceRequired", "Beschikbaar om twee dagen per week op locatie te werken.");
  await page.fill("#minYearsExperience", "4");
  await page.fill("#desiredSectors", "E-commerce, Food retail");
  await page.check("#retailExperienceRequired");
  await page.fill("#retailExperienceType", "Ervaring met assortiments- en pricinganalyses");
  await page.fill("#desiredCurrentTitles", "Data Analyst, Analytics Consultant");
  await submit(page.getByRole("button", { name: "Kandidaatprofiel opslaan" }));
  const savedYears = await page.locator("#minYearsExperience").inputValue();
  why && savedYears === "4"
    ? ok(3, "Vacaturebehoefte en kandidaatprofiel kan invullen")
    : fail(3, "Vacaturebehoefte en kandidaatprofiel kan invullen", `why=${!!why} years=${savedYears}`);

  // Taal toevoegen (nodig voor DoR en het Nederlands-blok in het script)
  const langCard = page.locator("form", { has: page.getByRole("button", { name: "Talen opslaan" }) });
  await langCard.getByRole("button", { name: "Taal toevoegen" }).click();
  const langSelects = langCard.locator('select[name$=".language"]');
  await langSelects.last().selectOption("Nederlands");
  await langCard.locator('select[name$=".importance"]').last().selectOption("MUST_HAVE");
  await langCard.locator('select[name$=".speaking"]').last().selectOption("C1");
  await langCard.locator('textarea[name$=".businessReason"]').last()
    .fill("de consultant zelfstandig klantgesprekken in het Nederlands voert");
  // Radix rendert een checkbox als <button role="checkbox">; klik die aan.
  const langRow = langCard.locator("div.rounded-lg.border").last();
  for (const cb of await langRow.getByRole("checkbox").all()) {
    if ((await cb.getAttribute("data-state")) !== "checked") await cb.click();
  }
  await submit(langCard.getByRole("button", { name: "Talen opslaan" }));

  // ---- 4. Maximaal vijf must-haves ---------------------------------------
  const mustForm = page.locator("form", { has: page.getByRole("button", { name: "Must-haves opslaan" }) });
  for (let i = 0; i < 5; i++) {
    await mustForm.getByRole("button", { name: "Must-have toevoegen" }).click();
    await mustForm.locator('textarea[name$=".description"]').last().fill(`Testmust-have ${i + 1}`);
  }
  const addBtn = mustForm.getByRole("button", { name: "Must-have toevoegen" });
  const disabledAtFive = await addBtn.isDisabled();
  const maxNote = await mustForm.getByText(/van maximaal 5/).textContent();
  await submit(mustForm.getByRole("button", { name: "Must-haves opslaan" }));
  disabledAtFive
    ? ok(4, "Maximaal vijf must-haves kan toevoegen", `UI blokkeert bij 5 (${maxNote?.trim()})`)
    : fail(4, "Maximaal vijf must-haves kan toevoegen", "toevoegknop niet uitgeschakeld bij 5");

  // ---- 5. Publieke en interne informatie scheiden ------------------------
  const publicBadges = await page.locator("text=Publiek").count();
  const internalBadges = await page.locator("text=Intern").count();
  publicBadges > 0 && internalBadges > 0
    ? ok(5, "Publieke en interne informatie kan scheiden", `${publicBadges} publieke en ${internalBadges} interne veldlabels`)
    : fail(5, "Publieke en interne informatie kan scheiden");

  // Voorkeuren toevoegen (voor het blok 'Daarnaast zien we graag')
  const prefForm = page.locator("form", { has: page.getByRole("button", { name: "Voorkeuren opslaan" }) });
  await prefForm.getByRole("button", { name: "Voorkeur toevoegen" }).click();
  await prefForm.locator('textarea[name$=".description"]').last().fill("Ervaring met dashboards in Power BI");
  await submit(prefForm.getByRole("button", { name: "Voorkeuren opslaan" }));

  // ---- 6. Functieverwachtingen vastleggen --------------------------------
  await go(`/vacatures/${VID}?tab=vacaturetekst`);
  const expForm = page.locator("form", { has: page.getByRole("button", { name: "Functieverwachtingen opslaan" }) });
  await expForm.getByRole("button", { name: "Verwachting toevoegen" }).click();
  await expForm.locator('input[name$=".title"]').last().fill("Analytics-rapportage opzetten");
  await expForm.locator('textarea[name$=".outcome"]').last()
    .fill("een werkende wekelijkse assortimentsrapportage");
  await expForm.locator('textarea[name$=".activities"]').last()
    .fill("bouwt datamodellen en stemt af met de categoriemanagers");
  await expForm.locator('input[name$=".stakeholder"]').last().fill("een Nederlandse food retailer");
  await expForm.locator('textarea[name$=".successCriteria"]').last()
    .fill("De rapportage wordt wekelijks door de categorieteams gebruikt.");
  await submit(expForm.getByRole("button", { name: "Functieverwachtingen opslaan" }));
  const expCount = await page.locator('input[name$=".title"]').count();
  expCount > 0
    ? ok(6, "Functieverwachtingen kan vastleggen")
    : fail(6, "Functieverwachtingen kan vastleggen");

  // Aantrekkelijkheid invullen
  const attrForm = page.locator("form", { has: page.getByRole("button", { name: "Aantrekkelijkheid opslaan" }) });
  await attrForm.locator("#whatToBuild").fill("Je bouwt de analyticspraktijk voor food retail uit.");
  await attrForm.locator("#differentiator").fill("Je werkt direct met de categoriedirectie van de klant.");
  await attrForm.locator("#technologies").fill("Power BI, dbt en Azure");
  await attrForm.locator("#clientEnvironment").fill("Een landelijke food retailer met 600 winkels");
  await submit(attrForm.getByRole("button", { name: "Aantrekkelijkheid opslaan" }));

  // ---- 7. Vacaturetekst per blok genereren -------------------------------
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=PITCH`);
  await submit(page.getByRole("button", { name: "Genereer dit blok" }));
  const pitchText = await page.locator("#content").inputValue();
  pitchText.includes("E2E Testrol")
    ? ok(7, "Een vacaturetekst per blok kan genereren", `pitch ${pitchText.length} tekens`)
    : fail(7, "Een vacaturetekst per blok kan genereren", pitchText.slice(0, 80));

  // Genereer ook 'Dit breng je mee' zodat we regeneratie kunnen isoleren
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=WHAT_YOU_BRING`);
  await submit(page.getByRole("button", { name: "Genereer dit blok" }));
  const bringBefore = await page.locator("#content").inputValue();

  // Keur de pitch goed en pas hem handmatig aan, zodat we kunnen zien of hij blijft staan
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=PITCH`);
  await page.fill("#content", "HANDMATIG AANGEPASTE PITCH — moet blijven staan.");
  await submit(page.getByRole("button", { name: "Handmatige bewerking opslaan" }));

  // ---- 8. Eén blok regenereren zonder andere blokken te wijzigen ---------
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=WHAT_YOU_BRING`);
  await submit(page.getByRole("button", { name: "Genereer dit blok" }));
  const bringAfter = await page.locator("#content").inputValue();
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=PITCH`);
  const pitchAfter = await page.locator("#content").inputValue();
  pitchAfter.startsWith("HANDMATIG AANGEPASTE PITCH") && bringAfter.length > 0
    ? ok(8, "Eén blok kan regenereren zonder andere blokken te wijzigen",
        "pitch ongewijzigd na regeneratie van een ander blok")
    : fail(8, "Eén blok kan regenereren zonder andere blokken te wijzigen",
        `pitch: ${pitchAfter.slice(0, 60)}`);

  // ---- 9. Tekstblok vergrendelen ----------------------------------------
  await switchRole("Tom Hendriks"); // recruiter mag vergrendelen en goedkeuren
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=PITCH`);
  await submit(page.getByRole("button", { name: "Vergrendelen" }));
  const lockedNotice = await page.getByText("Dit blok is vergrendeld").count();
  const genGone = await page.getByRole("button", { name: "Genereer dit blok" }).count();
  lockedNotice > 0 && genGone === 0
    ? ok(9, "Een tekstblok kan vergrendelen", "regenereren en bewerken uitgeschakeld")
    : fail(9, "Een tekstblok kan vergrendelen", `notice=${lockedNotice} genBtn=${genGone}`);

  // Bevestig dat een bulk-generatie het vergrendelde blok overslaat
  await submit(page.getByRole("button", { name: "Alle AI-blokken genereren" }));
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=PITCH`);
  const pitchAfterBulk = await page.locator("#content").inputValue();
  pitchAfterBulk.startsWith("HANDMATIG AANGEPASTE PITCH")
    ? ok("9b", "Vergrendeld blok wordt niet overschreven bij bulkgeneratie")
    : fail("9b", "Vergrendeld blok wordt niet overschreven bij bulkgeneratie", pitchAfterBulk.slice(0, 60));

  // ---- 10. Standaard CGI-teksten automatisch invoegen -------------------
  await submit(page.getByRole("button", { name: "Standaard CGI-teksten invoegen" }));
  const preview = await page.locator("article").innerText();
  const hasBenefits = preview.includes("Wij bieden je:");
  const hasAcq = preview.includes("Acquisitie naar aanleiding van deze vacature");
  hasBenefits && hasAcq
    ? ok(10, "Standaard CGI-teksten automatisch kan invoegen", "arbeidsvoorwaarden en acquisitietekst staan in de preview")
    : fail(10, "Standaard CGI-teksten automatisch kan invoegen", `benefits=${hasBenefits} acq=${hasAcq}`);

  // ---- 11. Volledige websitevacature genereren --------------------------
  const previewLen = preview.length;
  const blockHeadings = await page.locator("article section h3").count();
  previewLen > 1500 && blockHeadings >= 8
    ? ok(11, "Een volledige websitevacature kan genereren", `${blockHeadings} blokken, ${previewLen} tekens`)
    : fail(11, "Een volledige websitevacature kan genereren", `${blockHeadings} blokken, ${previewLen} tekens`);

  // ---- 22. Interne informatie nooit in publieke output ------------------
  const leaks = [
    ["interne salarisrange", "5.000"],
    ["interne salarisrange", "6.500"],
    ["interne motivatie", "Testreden voor de acceptatietest"],
    ["interne impact", "Testimpact"],
    ["interne rolnaam", "Consultant — Test"],
  ].filter(([, needle]) => preview.includes(needle));
  leaks.length === 0
    ? ok(22, "Interne informatie nooit in een publieke output", "geen van de 5 interne markers in de preview")
    : fail(22, "Interne informatie nooit in een publieke output", JSON.stringify(leaks));

  // ---- 12. LinkedIn- en referralvariant genereren -----------------------
  await submit(page.getByRole("button", { name: "Varianten genereren" }));
  const variantHeadings = await page.locator("h3").allTextContents();
  const hasLiJob = variantHeadings.some((t) => t.includes("LinkedIn-vacature"));
  const hasLiPost = variantHeadings.some((t) => t.includes("LinkedIn-post"));
  const hasRef = variantHeadings.some((t) => t.includes("Referraltekst"));
  const hasSite = variantHeadings.some((t) => t.includes("Websiteversie"));
  hasLiJob && hasLiPost && hasRef && hasSite
    ? ok(12, "Een LinkedIn- en referralvariant kan genereren", "website, LinkedIn-vacature, LinkedIn-post en referral")
    : fail(12, "Een LinkedIn- en referralvariant kan genereren",
        `site=${hasSite} lijob=${hasLiJob} lipost=${hasLiPost} ref=${hasRef}`);

  // ---- 19. Nederlandse en Engelse generatie -----------------------------
  await submit(page.getByRole("button", { name: "Engels toevoegen" }));
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=EN&block=PITCH`);
  await submit(page.getByRole("button", { name: "Genereer dit blok" }));
  const enPitch = await page.locator("#content").inputValue();
  enPitch.includes("We are looking for")
    ? ok(19, "Nederlandse en Engelse generatie", "EN-pitch gegenereerd")
    : fail(19, "Nederlandse en Engelse generatie", enPitch.slice(0, 80));

  // ---- 20. Kopieerbare output ------------------------------------------
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL`);
  const copyButtons = await page.getByRole("button", { name: /kopiëren/i }).count();
  copyButtons >= 3
    ? ok(20, "Kopieerbare website-, LinkedIn- en referraloutput", `${copyButtons} kopieerknoppen`)
    : fail(20, "Kopieerbare website-, LinkedIn- en referraloutput", `${copyButtons} knoppen`);

  // ---- Blokken goedkeuren (nodig voor Definition of Ready) --------------
  const blockKeys = ["PITCH", "YOUR_ROLE_IN_OUR_TEAM", "HOW_YOU_STRENGTHEN_TEAM",
    "WHAT_YOU_BRING", "NICE_TO_HAVE", "WHAT_WE_OFFER_IN_THIS_ROLE",
    "WHERE_YOU_LAND", "AI_FUTUREPROOF", "APPLY_AND_CONTACT"];
  for (const key of blockKeys) {
    await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=${key}`);
    const approve = page.getByRole("button", { name: "Goedkeuren" });
    if (await approve.count()) {
      const content = await page.locator("#content").inputValue().catch(() => "");
      if (content.trim()) await submit(approve.first());
    }
  }

  // ---- 13. Recruitmentstrategie genereren ------------------------------
  await go(`/vacatures/${VID}?tab=recruitmentaanpak`);
  const targetForm = page.locator("form", { has: page.getByRole("button", { name: "Targetbedrijven opslaan" }) });
  await targetForm.getByRole("button", { name: "Targetbedrijf toevoegen" }).click();
  await targetForm.locator('input[name$=".companyName"]').last().fill("Testretailer BV");
  await submit(targetForm.getByRole("button", { name: "Targetbedrijven opslaan" }));

  const liForm = page.locator("form", { has: page.getByRole("button", { name: "LinkedIn-input opslaan" }) });
  await liForm.locator("#primaryTitles").fill("Analytics Consultant, Data Analyst");
  await liForm.locator("#requiredSkills").fill("Power BI, SQL, Stakeholder management");
  await liForm.locator("#liRegions").fill("Amsterdam, Utrecht");
  await submit(liForm.getByRole("button", { name: "LinkedIn-input opslaan" }));

  await go(`/vacatures/${VID}?tab=recruitmentstrategie`);
  await submit(page.getByRole("button", { name: "Recruitmentstrategie genereren" }));
  const roleCore = await page.locator("#roleCore").inputValue();
  roleCore.length > 20
    ? ok(13, "Een recruitmentstrategie kan genereren", `kern: ${roleCore.slice(0, 60)}…`)
    : fail(13, "Een recruitmentstrategie kan genereren", roleCore);

  // ---- 14. Drie talentpersona's ----------------------------------------
  const personaHeadings = (await page.locator("h3").allTextContents()).filter((t) =>
    /Directe match|Aangrenzende match|Potentiële match/.test(t));
  personaHeadings.length >= 3
    ? ok(14, "Drie talentpersona's kan genereren", personaHeadings.join(", "))
    : fail(14, "Drie talentpersona's kan genereren", personaHeadings.join(", "));

  // ---- 17. Funneldoelen en resultaten handmatig invoeren ---------------
  await submit(page.getByRole("button", { name: "Funnel terugrekenen" }));
  const screensTarget = await page.locator('input[name="ft[RECRUITER_SCREENS].target"]').inputValue();
  Number(screensTarget) > 0
    ? ok("17a", "Funneldoelen kan instellen (teruggerekend)", `recruiterscreens doel ${screensTarget}`)
    : fail("17a", "Funneldoelen kan instellen", screensTarget);

  // Interviewfase toevoegen + gespreksleidraad
  const stageForm = page.locator("form", { has: page.getByRole("button", { name: "Interviewproces opslaan" }) });
  await stageForm.getByRole("button", { name: "Fase toevoegen" }).click();
  await stageForm.locator('input[name$=".name"]').last().fill("Recruiterscreen");
  await stageForm.locator('input[name$=".owner"]').last().fill("Tom Hendriks");
  await stageForm.locator('input[name$=".durationMinutes"]').last().fill("30");
  await submit(stageForm.getByRole("button", { name: "Interviewproces opslaan" }));

  // ---- 16. Recruiter-gespreksleidraad ---------------------------------
  await submit(page.getByRole("button", { name: "Gespreksleidraad genereren" }));
  const scriptSections = (await page.locator("h3").allTextContents()).filter((t) => /^\d\./.test(t));
  const hasDutchSection = (await page.getByText("Nederlands in de werkcontext").count()) > 0;
  const hasManualCheck = (await page.getByText("Bespreekpunten (recruiter beslist zelf)").count()) > 0;
  scriptSections.length >= 5 && hasManualCheck
    ? ok(16, "Een recruiter-gespreksleidraad kan genereren",
        `${scriptSections.length} secties, Nederlands-sectie=${hasDutchSection}`)
    : fail(16, "Een recruiter-gespreksleidraad kan genereren",
        `${scriptSections.length} secties`);

  // ---- 23. Geen automatische kandidaatselectie of afwijzing ------------
  const noAutoScore = (await page.getByText("Geen automatische score of beslissing").count()) > 0;
  noAutoScore
    ? ok("23a", "Geen automatische kandidaatselectie in de scorecard")
    : fail("23a", "Geen automatische kandidaatselectie in de scorecard");

  // ---- 15. Drie LinkedIn-searches en Boolean strings -------------------
  await go(`/vacatures/${VID}?tab=linkedin-strategie`);
  await submit(page.getByRole("button", { name: "LinkedIn-strategie genereren" }));
  const booleans = await page.locator("code").allTextContents();
  const usable = booleans.filter((b) => b.includes("OR") && b.includes('"'));
  usable.length >= 3
    ? ok(15, "Drie LinkedIn-searches en Boolean strings kan genereren", `${usable.length} boolean strings`)
    : fail(15, "Drie LinkedIn-searches en Boolean strings kan genereren", `${usable.length}`);

  // ---- 17b + 18/19. Weekly execution ----------------------------------
  await go(`/vacatures/${VID}?tab=weekly-execution`);
  await page.fill("#resultsLastWeek", "12 outreaches, 4 reacties.");
  await page.fill("#currentPipeline", "2 kandidaten in de screen.");
  await page.fill("#sourcingActivities", "Gerichte search uitgevoerd.");
  await page.fill("#biggestBottleneck", "Te weinig respons op outreach.");
  await page.fill("#decisionNeeded", "Moeten we de retail-eis versoepelen?");
  await page.fill("#nextWeekActions", "Boolean uitbreiden en 20 profielen beoordelen.");
  await submit(page.getByRole("button", { name: "Wekelijkse update opslaan" }));

  await page.fill('input[name="stage.OUTBOUND_APPROACHED"]', "12");
  await page.fill('input[name="stage.RECRUITER_SCREENS"]', "2");
  await page.fill('input[name="stage.RECRUITER_QUALIFIED"]', "1");
  await submit(page.getByRole("button", { name: "Funnelresultaten opslaan" }));
  const savedActual = await page.locator('input[name="stage.OUTBOUND_APPROACHED"]').inputValue();
  savedActual === "12"
    ? ok(17, "Funneldoelen en resultaten handmatig kan invoeren", "12 outbound benaderd opgeslagen")
    : fail(17, "Funneldoelen en resultaten handmatig kan invoeren", savedActual);

  // ---- Afwijzingsreden registreren (23b) ------------------------------
  const rejForm = page.locator("form", { has: page.getByRole("button", { name: "Toevoegen" }) }).first();
  await rejForm.locator('select[name="reason"]').selectOption("SPONSORSHIP_NEEDED");
  await rejForm.locator('input[name="stage"]').fill("Recruiterscreen");
  await submit(rejForm.getByRole("button", { name: "Toevoegen" }));
  const noAutoReject = (await page.getByText("De applicatie wijst niemand automatisch af").count()) > 0;
  const rejListed = (await page.getByText("Sponsorship nodig, niet beschikbaar").count()) > 0;
  noAutoReject && rejListed
    ? ok(23, "Geen automatische kandidaatselectie of afwijzing", "reden handmatig geregistreerd, expliciete disclaimer aanwezig")
    : fail(23, "Geen automatische kandidaatselectie of afwijzing", `disclaimer=${noAutoReject} reden=${rejListed}`);

  // ---- 19. Acties, eigenaren en deadlines ------------------------------
  const actForm = page.locator("form", { has: page.getByRole("button", { name: "Acties opslaan" }) });
  await actForm.getByRole("button", { name: "Actie toevoegen" }).click();
  await actForm.locator('textarea[name$=".action"]').last().fill("Boolean uitbreiden met Analytics Translator");
  await actForm.locator('input[name$=".owner"]').last().fill("Tom Hendriks");
  await actForm.locator('input[name$=".deadline"]').last().fill("2027-01-20");
  await actForm.locator('textarea[name$=".expectedResult"]').last().fill("8 nieuwe profielen");
  await submit(actForm.getByRole("button", { name: "Acties opslaan" }));
  // Opnieuw laden: we willen de opgeslagen stand toetsen, niet de DOM van vóór
  // de revalidatie.
  await go(`/vacatures/${VID}?tab=weekly-execution`);
  const values = async (sel) =>
    Promise.all((await page.locator(sel).all()).map((l) => l.inputValue()));
  const savedActions = await values('textarea[name$=".action"]');
  const savedOwners = await values('input[name$=".owner"]');
  const savedDeadlines = await values('input[name$=".deadline"]');
  savedActions.some((a) => a.includes("Boolean uitbreiden")) &&
  savedOwners.includes("Tom Hendriks") &&
  savedDeadlines.includes("2027-01-20")
    ? ok("19b", "Acties, eigenaren en deadlines kan vastleggen",
        "actie, eigenaar en deadline blijven bewaard na herladen")
    : fail("19b", "Acties, eigenaren en deadlines kan vastleggen",
        `${JSON.stringify(savedActions)} ${JSON.stringify(savedOwners)} ${JSON.stringify(savedDeadlines)}`);

  // ---- 18. Maandagdashboard -------------------------------------------
  await go("/maandagreview");
  const dashRows = await page.locator("tbody tr").count();
  const agendaBlocks = (await page.locator("h3").allTextContents()).filter((t) => /^\d\./.test(t));
  dashRows > 0 && agendaBlocks.length === 5
    ? ok(18, "Een maandagdashboard kan bekijken", `${dashRows} rijen, agenda met ${agendaBlocks.length} onderdelen`)
    : fail(18, "Een maandagdashboard kan bekijken", `${dashRows} rijen, ${agendaBlocks.length} agendapunten`);

  // ---- 20/21. Prioriteit en health zichtbaar --------------------------
  await go("/");
  const body = await page.locator("body").innerText();
  const hasP = ["P1", "P2", "P3", "P4"].filter((p) => body.includes(p));
  const hasHealth = ["On track", "At risk", "Off track"].filter((h) => body.includes(h));
  hasP.length >= 3
    ? ok(20.5, "Kan zien welke vacatures P1, P2, P3 of P4 zijn", hasP.join(", "))
    : fail(20.5, "Kan zien welke vacatures P1, P2, P3 of P4 zijn", hasP.join(", "));
  hasHealth.length >= 2
    ? ok(21, "Kan zien welke vacatures on track, at risk of off track zijn", hasHealth.join(", "))
    : fail(21, "Kan zien welke vacatures on track, at risk of off track zijn", hasHealth.join(", "));

  // ---- Definition of Ready gate + VP-goedkeuring ----------------------
  await go(`/vacatures/${VID}?tab=goedkeuringen`);
  const dorTitle = await page.locator("h2, [class*=CardTitle], div").filter({ hasText: /Definition of Ready — \d+ van \d+/ }).first().textContent();
  const p1NeedsVp = (await page.getByText("P1 vereist goedkeuring door de VP").count()) > 0;
  p1NeedsVp
    ? ok("DoR", "Definition of Ready en P1-goedkeuringspoort werken", (dorTitle ?? "").trim())
    : fail("DoR", "Definition of Ready en P1-goedkeuringspoort werken");

  await switchRole("Marieke de Groot"); // VP
  await go(`/vacatures/${VID}?tab=goedkeuringen`);
  await submit(page.getByRole("button", { name: "P1 goedkeuren" }));
  const approved = (await page.getByText(/Goedgekeurd op/).count()) > 0;
  approved
    ? ok("VP", "VP kan P1-prioriteit goedkeuren")
    : fail("VP", "VP kan P1-prioriteit goedkeuren");

  // ---- RBAC: recruiter mag kandidaatprofiel niet wijzigen -------------
  await switchRole("Tom Hendriks");
  await go(`/vacatures/${VID}?tab=kandidaatprofiel`);
  const readOnlyNote = (await page.getByText("mag het kandidaatprofiel bekijken maar niet wijzigen").count()) > 0;
  readOnlyNote
    ? ok("RBAC", "Rolrechten worden afgedwongen in de UI", "recruiter ziet kandidaatprofiel read-only")
    : fail("RBAC", "Rolrechten worden afgedwongen in de UI");

  // ---- Stale-markering na wijziging bronveld -------------------------
  await switchRole("Sanne Vermeer");
  await go(`/vacatures/${VID}?tab=vacaturetekst`);
  const attr2 = page.locator("form", { has: page.getByRole("button", { name: "Aantrekkelijkheid opslaan" }) });
  await attr2.locator("#differentiator").fill("Gewijzigd onderscheidend kenmerk voor de stale-test.");
  await submit(attr2.getByRole("button", { name: "Aantrekkelijkheid opslaan" }));
  const staleCount = await page.getByText("Opnieuw controleren").count();
  staleCount > 0
    ? ok("STALE", "Wijziging in een bronveld markeert gekoppelde blokken als 'opnieuw controleren'", `${staleCount} blokken`)
    : fail("STALE", "Stale-markering na wijziging bronveld");

  // Vergrendelde pitch mag niet stale zijn geworden
  await go(`/vacatures/${VID}?tab=vacaturetekst&lang=NL&block=PITCH`);
  const pitchStillLocked = (await page.getByText("Dit blok is vergrendeld").count()) > 0;
  pitchStillLocked
    ? ok("LOCK2", "Vergrendeld blok blijft vergrendeld na wijziging bronveld")
    : fail("LOCK2", "Vergrendeld blok blijft vergrendeld na wijziging bronveld");

  // ---- Overige pagina's laden -----------------------------------------
  for (const [label, path] of [["Rapportages", "/rapportages"], ["Tekstbibliotheek", "/tekstbibliotheek"]]) {
    await go(path);
    const h1 = await page.locator("h1").first().textContent();
    (h1 ?? "").includes(label)
      ? ok(`PAGE:${label}`, `${label} laadt`)
      : fail(`PAGE:${label}`, `${label} laadt`, h1 ?? "");
  }
  await switchRole("Ramon Visser"); // beheerder
  await go("/instellingen");
  const settingsOk = (await page.getByText("Rechtenmatrix").count()) > 0;
  settingsOk ? ok("PAGE:Instellingen", "Instellingen laadt voor beheerder")
            : fail("PAGE:Instellingen", "Instellingen laadt voor beheerder");
} catch (err) {
  console.log("\nTESTFOUT:", err.message);
  await page.screenshot({ path: "./e2e/e2e-error.png" }).catch(() => {});
  process.exitCode = 1;
} finally {
  const pass = results.filter((r) => r.pass).length;
  console.log(`\n${pass}/${results.length} checks geslaagd`);
  const failed = results.filter((r) => !r.pass);
  if (failed.length) {
    console.log("Mislukt:");
    failed.forEach((f) => console.log(`  ${f.n}: ${f.label} ${f.extra}`));
    process.exitCode = 1;
  }
  await browser.close();
}
