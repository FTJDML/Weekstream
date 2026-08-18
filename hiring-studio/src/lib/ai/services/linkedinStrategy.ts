import "server-only";
import { getAiProvider } from "..";
import {
  linkedInStrategyResultSchema,
  type LinkedInStrategyResult,
} from "../contracts";
import { AI_GUARDRAILS, AI_INTERNAL_ADDENDUM } from "../guardrails";
import { buildInternalContext, renderFields } from "../context";
import type { VacancyFull } from "../../vacancy";
import { euro, splitList } from "../../utils";

type Lang = "NL" | "EN";

export async function generateLinkedInStrategy(
  vacancy: VacancyFull,
  opts: { language: Lang },
) {
  const ctx = buildInternalContext(vacancy, opts.language);
  const provider = getAiProvider();

  const prompt = [
    `Stel een LinkedIn Recruiter-strategie op voor onderstaande vacature.`,
    `Taal van de outreachteksten: ${vacancy.linkedInInput?.outreachLanguage ?? "NL"}. Taal van de overige output: ${opts.language === "NL" ? "Nederlands" : "Engels"}.`,
    ``,
    `## Input van de recruiter`,
    renderFields("LinkedIn-input", ctx.linkedInInput),
    ``,
    `## Overige context`,
    renderFields("Interne gegevens", ctx.internalFields),
    ``,
    renderFields("Publieke basisgegevens", ctx.fields),
    ``,
    `Must-haves: ${ctx.internalMustHaves.map((m) => m.description).join("; ") || "(geen)"}`,
    `Voorkeuren: ${ctx.internalPreferences.map((m) => m.description).join("; ") || "(geen)"}`,
    `Targetbedrijven: ${ctx.targetCompanies.map((t) => t.name).join("; ") || "(geen)"}`,
    `Bedrijven met account- of klantconflict (NIET benaderen): ${ctx.targetCompanies.filter((t) => t.conflict || !t.outreachAllowed).map((t) => t.name).join("; ") || "(geen)"}`,
    `Argumenten waarom de rol aantrekkelijk is: ${ctx.attractiveness.map((a) => a.value).join(" | ") || "(geen)"}`,
    ``,
    `## Opdracht`,
    `Lever: samenvatting doelgroep, drie talentpersona's, primaire en alternatieve functietitels, skills, sectoren, targetbedrijven, regio's, talen, certificaten, drie zoekvarianten (BROAD, TARGETED, ALTERNATIVE) met filters én een Boolean string, verwachte false positives, handmatige controlepunten, zoekvolgorde, een eerste outreachbericht, twee follow-ups, argumenten waarom de rol aantrekkelijk is, KPI's, evaluatiemoment en aanbevolen aanpassingen bij onvoldoende resultaat.`,
    `Extra voorgestelde functietitels en targetbedrijven zet je in suggestedExtraTitles en suggestedExtraCompanies; de applicatie labelt die als "AI-suggestie — nog goedkeuren".`,
    `De Boolean strings moeten direct te kopiëren zijn naar LinkedIn Recruiter en gebruik maken van AND / OR / NOT en aanhalingstekens.`,
    `Beoordeel geen individuele kandidaten en geef geen afwijzingscriteria die de recruiter automatisch moet toepassen.`,
    ``,
    `Antwoord uitsluitend als JSON volgens het schema.`,
  ].join("\n");

  return provider.generate<LinkedInStrategyResult>({
    task: "linkedInStrategy",
    system: `${AI_GUARDRAILS}\n\n${AI_INTERNAL_ADDENDUM}`,
    userPrompt: prompt,
    schema: linkedInStrategyResultSchema,
    mock: () => mockLinkedIn(vacancy, opts),
  });
}

// ---------------------------------------------------------------------------

function q(list: string[]): string {
  return list.map((s) => `"${s.trim()}"`).join(" OR ");
}

/** Plakt Boolean-fragmenten samen zonder dubbele spaties. */
function joinBoolean(parts: string[]): string {
  return parts.filter((p) => p.trim().length).join(" ").replace(/\s+/g, " ").trim();
}

function mockLinkedIn(
  v: VacancyFull,
  opts: { language: Lang },
): LinkedInStrategyResult {
  const li = v.linkedInInput;
  const p = v.candidateProfile;
  const need = v.need;
  const warnings: string[] = [];

  const primary = splitList(li?.primaryTitles).length
    ? splitList(li?.primaryTitles)
    : splitList(p?.desiredCurrentTitles);
  const alternative = splitList(li?.alternativeTitles).length
    ? splitList(li?.alternativeTitles)
    : splitList(p?.alternativeTitles);
  const required = splitList(li?.requiredSkills);
  const desired = splitList(li?.desiredSkills);
  const sectors = splitList(li?.sectors).length
    ? splitList(li?.sectors)
    : splitList(p?.desiredSectors);
  const companies = splitList(li?.targetCompanies).length
    ? splitList(li?.targetCompanies)
    : v.targetCompanies.filter((t) => t.outreachAllowed && !t.accountConflict).map((t) => t.companyName);
  const regions = splitList(li?.regions).length
    ? splitList(li?.regions)
    : [need?.location, p?.desiredRegion].filter(Boolean) as string[];
  const languages = splitList(li?.languages).length
    ? splitList(li?.languages)
    : (p?.languages ?? []).map((l) => `${l.language} ${l.speaking ?? ""}`.trim());
  const certificates = splitList(li?.certificates).length
    ? splitList(li?.certificates)
    : (p?.certificates ?? []).map((c) => c.name);
  const exclude = splitList(li?.excludeKeywords);

  if (!primary.length)
    warnings.push("Geen primaire functietitels ingevuld; de searches zijn daardoor niet scherp.");
  if (!required.length)
    warnings.push("Geen vereiste skills ingevuld; de Boolean strings gebruiken alleen titels.");
  if (!companies.length)
    warnings.push("Geen targetbedrijven beschikbaar; de gerichte search kan niet op bedrijf filteren.");
  const blocked = v.targetCompanies.filter((t) => t.accountConflict || !t.outreachAllowed);
  if (blocked.length)
    warnings.push(
      `Niet benaderen wegens account- of klantconflict: ${blocked.map((t) => t.companyName).join(", ")}.`,
    );

  const nlLang = (li?.outreachLanguage ?? "NL") !== "EN";
  const sender = li?.sender || v.recruiter?.name || "de verantwoordelijke recruiter";
  const location = need?.location ?? "Nederland";
  const workModelText = [
    need?.workModel === "HYBRID" ? "hybride" : need?.workModel === "REMOTE" ? "remote" : "op locatie",
    need?.onsiteDays ? `${need.onsiteDays} dagen per week op locatie` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const reasons = [
    v.attractiveness?.differentiator,
    v.attractiveness?.whatToBuild,
    v.attractiveness?.autonomy,
    v.attractiveness?.technologies,
    v.attractiveness?.careerPath,
  ].filter(Boolean) as string[];
  if (reasons.length < 2)
    warnings.push("Minder dan twee aantrekkelijkheidsargumenten beschikbaar voor de outreach.");

  const salaryLine =
    li?.mentionSalaryInFirstMessage && need?.salaryMin && need?.salaryMax
      ? nlLang
        ? `De indicatie voor deze rol ligt tussen ${euro(need.salaryMin)} en ${euro(need.salaryMax)} bruto per maand.`
        : `The indicative range for this role is ${euro(need.salaryMin)} to ${euro(need.salaryMax)} gross per month.`
      : null;
  if (li?.mentionSalaryInFirstMessage && (!need?.salaryMin || !need?.salaryMax))
    warnings.push("Salaris moet in het eerste bericht genoemd worden, maar de range ontbreekt.");

  const titleBool = q([...primary, ...alternative]);
  const primaryBool = q(primary);
  const skillBool = required.length ? q(required) : "";
  const desiredBool = desired.length ? q(desired) : "";
  const companyBool = companies.length ? q(companies) : "";
  const sectorBool = sectors.length ? q(sectors) : "";
  const excludeBool = exclude.length ? `NOT (${q(exclude)})` : "";

  const searches: LinkedInStrategyResult["searches"] = [
    {
      variant: "BROAD",
      name: "1. Brede search — bereik en marktbeeld",
      goal: "Vaststellen hoe groot de pool werkelijk is en welke titels in de markt gebruikt worden.",
      filters: {
        jobTitles: [...primary, ...alternative],
        skills: required.slice(0, 3),
        industries: sectors,
        companies: [],
        locations: regions,
        languages: languages,
        yearsInCurrentRole: "",
        excludeKeywords: exclude,
      },
      boolean: joinBoolean([
        titleBool ? `(${titleBool})` : "",
        skillBool ? `AND (${skillBool})` : "",
        excludeBool,
      ]),
      expectedVolume: `Richtlijn: 3 tot 6 keer het gewenste aantal van ${li?.desiredCandidateCount ?? 40} kandidaten.`,
      expectedFalsePositives: [
        "Recruiters en salesprofielen met dezelfde trefwoorden in hun profiel",
        "Profielen met de juiste titel maar zonder aantoonbare projectinhoud",
        sectors.length
          ? `Profielen uit ${sectors[0]} zonder daadwerkelijke retailcontext`
          : "Profielen zonder relevante sectorcontext",
      ],
      manualChecks: [
        "Controleer of de projectinhoud aansluit bij de functieverwachtingen",
        "Controleer taalniveau op basis van profieltaal en publicaties — dit toets je in de recruiterscreen",
        p?.sponsorshipAvailable
          ? "Sponsorship is beschikbaar; werkrecht toets je in het gesprek"
          : "Bespreek werkrecht in het eerste gesprek; er is geen sponsorship voor deze vacature",
      ],
    },
    {
      variant: "TARGETED",
      name: "2. Gerichte search — directe match bij targetbedrijven",
      goal: "De directe match vinden bij de vastgestelde targetbedrijven.",
      filters: {
        jobTitles: primary,
        skills: required,
        industries: sectors,
        companies,
        locations: regions,
        languages,
        yearsInCurrentRole: "1 tot 5 jaar in de huidige rol",
        excludeKeywords: exclude,
      },
      boolean: joinBoolean([
        primaryBool ? `(${primaryBool})` : "",
        skillBool ? `AND (${skillBool})` : "",
        companyBool ? `AND (${companyBool})` : "",
        excludeBool,
      ]),
      expectedVolume: "Kleiner volume, hogere relevantie. Verwacht 20 tot 60 profielen.",
      expectedFalsePositives: [
        "Medewerkers bij het targetbedrijf in een andere discipline",
        blocked.length
          ? `Profielen bij ${blocked.map((t) => t.companyName).join(", ")} — niet benaderen`
          : "Alumni die niet meer bij het bedrijf werken terwijl je huidige medewerkers zoekt",
      ],
      manualChecks: [
        "Controleer per bedrijf of outreach is toegestaan (account- of klantconflict)",
        "Controleer of het profiel de gevraagde verantwoordelijkheid daadwerkelijk draagt",
      ],
    },
    {
      variant: "ALTERNATIVE",
      name: "3. Alternatieve search — aangrenzend en potentieel",
      goal: "Aangrenzende profielen vinden wanneer de directe pool te klein blijkt.",
      filters: {
        jobTitles: alternative.length ? alternative : primary,
        skills: [...required.slice(0, 2), ...desired],
        industries: splitList(p?.alternativeSectors).length
          ? splitList(p?.alternativeSectors)
          : sectors,
        companies: [],
        locations: regions,
        languages,
        yearsInCurrentRole: "",
        excludeKeywords: exclude,
      },
      boolean: joinBoolean([
        alternative.length ? `(${q(alternative)})` : primaryBool ? `(${primaryBool})` : "",
        desiredBool ? `AND (${desiredBool})` : skillBool ? `AND (${skillBool})` : "",
        sectorBool ? `AND (${sectorBool})` : "",
        excludeBool,
      ]),
      expectedVolume: "Groter volume, lagere directe relevantie. Gebruik pas na search 1 en 2.",
      expectedFalsePositives: [
        "Profielen met de juiste skills maar zonder klantgerichte ervaring",
        "Profielen die te ver van het gevraagde niveau af zitten",
      ],
      manualChecks: [
        "Bespreek dit profieltype eerst met de hiring manager voordat je opschaalt",
        "Toets welke ontbrekende kennis binnen drie maanden leerbaar is",
      ],
    },
  ];

  const firstBody = nlLang
    ? [
        `Hoi {{voornaam}},`,
        ``,
        `Ik zie dat je bij {{bedrijf}} werkt aan ${required[0] ? required[0].toLowerCase() : "vergelijkbare vraagstukken"}. Wij zoeken bij CGI Retail & Consumer Services een ${v.publicTitle}${location ? ` met standplaats ${location}` : ""}.`,
        ``,
        reasons[0] ? `Wat deze rol interessant maakt: ${lowerFirst(reasons[0])}` : "",
        reasons[1] ? `Daarnaast: ${lowerFirst(reasons[1])}` : "",
        salaryLine ?? "",
        ``,
        `Zou je open staan voor een kort, informeel gesprek van 20 minuten om te kijken of het past?`,
        ``,
        `Groet,`,
        sender,
      ]
        .filter((l) => l !== "")
        .join("\n")
    : [
        `Hi {{firstName}},`,
        ``,
        `I noticed you work on ${required[0] ? required[0].toLowerCase() : "similar topics"} at {{company}}. At CGI Retail & Consumer Services we are looking for a ${v.publicTitle}${location ? ` based in ${location}` : ""}.`,
        ``,
        reasons[0] ? `What makes this role interesting: ${lowerFirst(reasons[0])}` : "",
        salaryLine ?? "",
        ``,
        `Would you be open to a short, informal 20-minute conversation?`,
        ``,
        `Best,`,
        sender,
      ]
        .filter((l) => l !== "")
        .join("\n");

  return {
    audienceSummary: [
      `Doelgroep: ${primary.join(", ") || "nog niet gespecificeerd"}`,
      sectors.length ? `binnen ${sectors.join(", ")}` : null,
      regions.length ? `in ${regions.join(", ")}` : null,
      languages.length ? `taal: ${languages.join(", ")}` : null,
      p?.sponsorshipAvailable ? "sponsorship mogelijk" : "geen sponsorship beschikbaar",
      workModelText ? `werkmodel: ${workModelText}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    personas: [
      {
        kind: "DIRECT" as const,
        name: "Directe match",
        titles: primary,
        employers: companies,
        experience: p?.minYearsExperience ? `${p.minYearsExperience}+ jaar` : "",
        coreSkills: required,
        switchMotivation: reasons[0] ?? "",
        cgiProposition: v.attractiveness?.whatToBuild ?? "",
        transferableSkills: "",
        mayLack: "",
        learnableFast: "",
        whySuccessful: "",
      },
      {
        kind: "ADJACENT" as const,
        name: "Aangrenzende match",
        titles: alternative,
        employers: [],
        experience: splitList(p?.alternativeSectors).join(", "),
        coreSkills: desired.length ? desired : required.slice(0, 2),
        switchMotivation: reasons[1] ?? "",
        cgiProposition: v.attractiveness?.professionalGrowth ?? "",
        transferableSkills: required.slice(0, 3).join(", "),
        mayLack: p?.retailExperienceRequired ? "Retail-domeinkennis" : "Sectorkennis",
        learnableFast: "Retailprocessen en CGI-methodiek",
        whySuccessful: "",
      },
      {
        kind: "POTENTIAL" as const,
        name: "Potentiële match",
        titles: [...alternative.slice(0, 1), ...primary.slice(0, 1).map((t) => `Medior ${t}`)],
        employers: [],
        experience: "Sterke groeicurve, iets minder jaren ervaring",
        coreSkills: required.slice(0, 2),
        switchMotivation: reasons[2] ?? "",
        cgiProposition: v.attractiveness?.careerPath ?? "",
        transferableSkills: "Analyse, stakeholdercommunicatie",
        mayLack: "Zelfstandige eindverantwoordelijkheid",
        learnableFast: "Domeinkennis",
        whySuccessful: "Alleen na afstemming met de hiring manager opschalen.",
      },
    ],
    primaryTitles: primary,
    alternativeTitles: alternative,
    skills: [...required, ...desired],
    sectors,
    targetCompanies: companies,
    regions,
    languages,
    certificates,
    searches,
    searchOrder: [
      "1. Start met de gerichte search (search 2) — hoogste relevantie, kleinste volume.",
      "2. Vul aan met de brede search (search 1) om het marktbeeld en de titels te valideren.",
      "3. Zet de alternatieve search (search 3) pas in wanneer de eerste twee onvoldoende opleveren, en stem het profiel eerst af met de hiring manager.",
    ],
    outreach: {
      first: {
        subject: nlLang
          ? `${v.publicTitle} bij CGI Retail — kort gesprek?`
          : `${v.publicTitle} at CGI Retail — open to a chat?`,
        body: firstBody,
      },
      followUp1: {
        timing: nlLang ? "Na 4 werkdagen" : "After 4 business days",
        body: nlLang
          ? [
              `Hoi {{voornaam}},`,
              ``,
              `Korte follow-up op mijn vorige bericht. ${reasons[1] ? `Wat ik nog niet noemde: ${lowerFirst(reasons[1])}` : "Ik hoor graag of dit iets voor je is."}`,
              ``,
              `Als het nu niet past, hoor ik dat ook graag — dan laat ik het hierbij. Ken je iemand voor wie dit wél interessant is, dan is een tip zeer welkom.`,
              ``,
              sender,
            ].join("\n")
          : [
              `Hi {{firstName}},`,
              ``,
              `A short follow-up on my previous message. ${reasons[1] ? `One thing I did not mention: ${lowerFirst(reasons[1])}` : ""}`,
              ``,
              `If the timing is not right, just let me know and I will leave it here. A referral is very welcome too.`,
              ``,
              sender,
            ].join("\n"),
      },
      followUp2: {
        timing: nlLang ? "Na 10 werkdagen" : "After 10 business days",
        body: nlLang
          ? [
              `Hoi {{voornaam}},`,
              ``,
              `Laatste bericht van mijn kant. Mocht je later dit jaar toch willen kijken wat er bij CGI Retail speelt, stuur dan gerust een bericht — ik houd je graag op de hoogte van vergelijkbare rollen${location ? ` in ${location}` : ""}.`,
              ``,
              `Succes met je werk bij {{bedrijf}}.`,
              ``,
              sender,
            ].join("\n")
          : [
              `Hi {{firstName}},`,
              ``,
              `Last message from my side. If you would like to look at what is happening at CGI Retail later this year, feel free to reach out.`,
              ``,
              sender,
            ].join("\n"),
      },
    },
    whyAttractive: reasons,
    kpis: [
      { metric: "Profielen beoordeeld per week", target: String(li?.desiredCandidateCount ?? 40) },
      { metric: "Outreaches per week", target: v.priority?.level === "P1_CRITICAL" ? "25" : "15" },
      { metric: "Responsratio", target: "minimaal 30%" },
      { metric: "Positieve responsratio", target: "minimaal 12% van de outreaches" },
      { metric: "Recruiterscreens per week", target: v.priority?.level === "P1_CRITICAL" ? "4" : "3" },
    ],
    evaluationMoment:
      "Na 30 verstuurde outreaches, en daarna bij elke maandagreview.",
    adjustmentsIfUnderperforming: [
      "Responsratio onder 20%: herschrijf de openingsregel en maak het eerste bericht korter en concreter.",
      "Veel reacties maar weinig kwalificatie: scherp de titels en skills in de gerichte search aan.",
      "Te klein volume: zet de alternatieve search in en verruim de regio na afstemming met de hiring manager.",
      "Veel afhakers op locatie of reizen: bespreek met management of het aantal dagen op locatie flexibel is.",
      p?.sponsorshipAvailable
        ? "Weinig kandidaten met werkrecht: benut expliciet dat sponsorship mogelijk is in de outreach."
        : "Veel kandidaten zonder werkrecht: benoem in de outreach expliciet dat er geen sponsorship is.",
    ],
    suggestedExtraTitles: suggestExtraTitles(primary),
    suggestedExtraCompanies: suggestExtraCompanies(sectors, companies),
    warnings,
  };
}

/**
 * Suggesties worden afgeleid van de al ingevulde titels (varianten en
 * synoniemen), niet van externe kennis. Ze worden in de UI gelabeld als
 * "AI-suggestie — nog goedkeuren".
 */
function suggestExtraTitles(primary: string[]): string[] {
  const SENIORITY = /\b(senior|lead|principal|head|chief|director|manager)\b/i;
  const out = new Set<string>();
  for (const t of primary) {
    // Alleen een seniority-prefix wanneer de titel er nog geen heeft.
    if (!SENIORITY.test(t)) {
      out.add(`Lead ${t}`);
      out.add(`Principal ${t}`);
    }
    if (/consultant/i.test(t)) {
      out.add(t.replace(/consultant/i, "Adviseur"));
      out.add(t.replace(/consultant/i, "Specialist"));
    }
    if (/\bmanager\b/i.test(t)) out.add(t.replace(/\bmanager\b/i, "Lead"));
    if (/\bsenior\b/i.test(t)) out.add(t.replace(/\bsenior\b/i, "Lead"));
  }
  for (const t of primary) out.delete(t);
  return [...out].slice(0, 8);
}

function suggestExtraCompanies(sectors: string[], existing: string[]): string[] {
  if (!sectors.length) return [];
  const have = new Set(existing.map((e) => e.toLowerCase()));
  return sectors
    .map((s) => `Onderzoek aanvullende ${s}-organisaties in de doelregio`)
    .filter((s) => !have.has(s.toLowerCase()))
    .slice(0, 4);
}

function lowerFirst(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}
