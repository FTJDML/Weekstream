import "server-only";
import { getAiProvider } from "..";
import { strategyResultSchema, type StrategyResult } from "../contracts";
import { AI_GUARDRAILS, AI_INTERNAL_ADDENDUM } from "../guardrails";
import {
  buildInternalContext,
  renderFields,
  type InternalContext,
} from "../context";
import type { VacancyFull } from "../../vacancy";
import { ChannelType, PriorityLevel } from "../../enums";
import { euro, formatDate, splitList } from "../../utils";
import type { PriorityDefault } from "@prisma/client";

type Lang = "NL" | "EN";

export async function generateRecruitmentStrategy(
  vacancy: VacancyFull,
  opts: { language: Lang; priorityDefault?: PriorityDefault | null },
) {
  const ctx = buildInternalContext(vacancy, opts.language);
  const provider = getAiProvider();
  const level = vacancy.priority?.level ?? "P3_STANDARD";

  const prompt = [
    `Stel een concrete, uitvoerbare recruitmentstrategie op voor onderstaande vacature.`,
    `De strategie moet acties, eigenaren, timing en meetpunten bevatten — niet alleen beschrijvende tekst.`,
    `Taal: ${opts.language === "NL" ? "Nederlands" : "Engels"}.`,
    `Prioriteitsniveau: ${PriorityLevel.label(level)}.`,
    opts.priorityDefault
      ? `Standaardmotion bij dit niveau: feedback-SLA ${opts.priorityDefault.feedbackSlaHours} uur, eerste herkalibratie na ${opts.priorityDefault.firstRecalibrationDays} werkdagen, reviewcadans ${opts.priorityDefault.reviewCadence}.`
      : "",
    ``,
    `## Interne context`,
    renderFields("Interne gegevens", ctx.internalFields),
    ``,
    renderFields("Publieke basisgegevens", ctx.fields),
    ``,
    `Must-haves (met reden en verificatiewijze):`,
    ctx.internalMustHaves
      .map(
        (m) =>
          `- [${m.id}] ${m.description}${m.whyNecessary ? ` | noodzakelijk omdat: ${m.whyNecessary}` : ""}${m.howVerified ? ` | controle: ${m.howVerified}` : ""}`,
      )
      .join("\n") || "(geen)",
    ``,
    `Voorkeuren:`,
    ctx.internalPreferences
      .map((m) => `- [${m.id}] ${m.description}${m.whyDesired ? ` | gewenst omdat: ${m.whyDesired}` : ""}`)
      .join("\n") || "(geen)",
    ``,
    `Blockers en reviewpunten (INTERN — nooit publiceren):`,
    ctx.blockers
      .map((b) => `- [${b.id}] (${b.kind}) ${b.description}${b.reason ? ` | reden: ${b.reason}` : ""}`)
      .join("\n") || "(geen)",
    ``,
    `Targetbedrijven:`,
    ctx.targetCompanies
      .map(
        (t) =>
          `- [${t.id}] ${t.name} | titels: ${t.titles || "n.v.t."} | prioriteit: ${t.priority} | benaderen toegestaan: ${t.outreachAllowed ? "ja" : "nee"}${t.conflict ? " | LET OP: account- of klantconflict" : ""}`,
      )
      .join("\n") || "(geen)",
    ``,
    `Kanalen die de recruiter wil gebruiken:`,
    ctx.channels
      .filter((c) => c.inUse)
      .map((c) => `- ${c.channel}${c.persona ? ` | persona: ${c.persona}` : ""}${c.message ? ` | boodschap: ${c.message}` : ""}`)
      .join("\n") || "(geen)",
    ``,
    `Sourcinghints uit de voorkeuren: ${ctx.sourcingHints.join("; ") || "(geen)"}`,
    ``,
    ctx.missing.length
      ? `## Ontbrekende informatie (verzin niets, zet waarschuwingen)\n${ctx.missing.map((m) => `- ${m}`).join("\n")}`
      : "",
    ``,
    `## Opdracht`,
    `1. Strategy Card: kern van de functie, ideale kandidaat, minimaal acceptabel profiel, taalvereiste, werkrecht- en sponsorshipbeleid, locatie- en reisverwachting, salarisrange, grootste recruitmentrisico.`,
    `2. Drie talentpersona's: DIRECT (directe match), ADJACENT (aangrenzend), POTENTIAL (potentieel).`,
    `3. Kanaalstrategie per gekozen kanaal met doelpersona, doel, wekelijkse activiteit, eigenaar, kernboodschap, evaluatiemoment en de regel wanneer je stopt, aanpast of opschaalt.`,
    `4. Wekelijkse activiteiten met aantallen, passend bij het prioriteitsniveau. Aantallen zijn suggesties.`,
    `5. Risico- en fallbackplan: markt-, proces- en kandidaatrisico, eerste criterium dat opnieuw besproken kan worden, alternatieve sector, alternatieve functietitel, extra kanaal.`,
    ``,
    `Antwoord uitsluitend als JSON volgens het schema met de sleutels: strategyCard, personas, channelPlan, weeklyActivities, riskPlan, warnings.`,
  ]
    .filter((x) => x !== "")
    .join("\n");

  return provider.generate<StrategyResult>({
    task: "recruitmentStrategy",
    system: `${AI_GUARDRAILS}\n\n${AI_INTERNAL_ADDENDUM}`,
    userPrompt: prompt,
    schema: strategyResultSchema,
    mock: () => mockStrategy(vacancy, ctx, opts),
  });
}

// ---------------------------------------------------------------------------

const ACTIVITY_TEMPLATES: Record<
  string,
  { activity: string; targetPerWeek: number; note: string }[]
> = {
  P1_CRITICAL: [
    { activity: "Profielen beoordelen (LinkedIn Recruiter)", targetPerWeek: 60, note: "Actieve sourcing vanaf dag één" },
    { activity: "Persoonlijke outreaches versturen", targetPerWeek: 25, note: "Gepersonaliseerd, geen standaardbericht" },
    { activity: "Follow-ups versturen", targetPerWeek: 25, note: "Twee follow-ups per benaderde kandidaat" },
    { activity: "Recruiterscreens uitvoeren", targetPerWeek: 4, note: "" },
    { activity: "Referralacties uitzetten", targetPerWeek: 3, note: "Binnen het CGI-netwerk" },
    { activity: "Targetbedrijven onderzoeken", targetPerWeek: 3, note: "" },
    { activity: "Midweekse pulse met hiring manager", targetPerWeek: 1, note: "Alleen bij P1" },
  ],
  P2_HIGH: [
    { activity: "Profielen beoordelen (LinkedIn Recruiter)", targetPerWeek: 40, note: "Actieve sourcing vanaf dag één" },
    { activity: "Persoonlijke outreaches versturen", targetPerWeek: 15, note: "" },
    { activity: "Follow-ups versturen", targetPerWeek: 15, note: "" },
    { activity: "Recruiterscreens uitvoeren", targetPerWeek: 3, note: "" },
    { activity: "Referralacties uitzetten", targetPerWeek: 2, note: "" },
    { activity: "Targetbedrijven onderzoeken", targetPerWeek: 2, note: "" },
  ],
  P3_STANDARD: [
    { activity: "Inbound sollicitaties beoordelen", targetPerWeek: 15, note: "Inbound is hier de basis" },
    { activity: "Profielen beoordelen (LinkedIn Recruiter)", targetPerWeek: 20, note: "Gerichte sourcing" },
    { activity: "Persoonlijke outreaches versturen", targetPerWeek: 8, note: "" },
    { activity: "Recruiterscreens uitvoeren", targetPerWeek: 2, note: "" },
  ],
  P4_PIPELINE: [
    { activity: "Talent mapping: profielen in kaart brengen", targetPerWeek: 15, note: "Nog geen volledige vacaturemotion" },
    { activity: "Targetbedrijven en profielen verzamelen", targetPerWeek: 3, note: "" },
    { activity: "Netwerkgesprekken (kennismaking)", targetPerWeek: 1, note: "" },
  ],
};

function mockStrategy(
  v: VacancyFull,
  ctx: InternalContext,
  opts: { language: Lang; priorityDefault?: PriorityDefault | null },
): StrategyResult {
  const need = v.need;
  const p = v.candidateProfile;
  const level = v.priority?.level ?? "P3_STANDARD";
  const warnings: string[] = [];
  const nl = opts.language === "NL";

  if (!ctx.internalMustHaves.length)
    warnings.push("Geen must-haves vastgesteld; het minimaal acceptabele profiel is daardoor niet scherp.");
  if (!v.targetCompanies.length)
    warnings.push("Geen targetbedrijven ingevuld; de kanaalstrategie voor LinkedIn Recruiter blijft algemeen.");
  if (!need?.salaryMin || !need?.salaryMax)
    warnings.push("Interne salarisrange ontbreekt; salaris kan niet als argument of risico worden gewogen.");
  if (!v.channels.some((c) => c.inUse))
    warnings.push("Er zijn nog geen kanalen aangevinkt op het tabblad Recruitmentaanpak.");

  const mustHaveList = ctx.internalMustHaves.map((m) => m.description);
  const firstExpectation = v.expectations[0];
  const langMust = (p?.languages ?? []).filter((l) => l.importance === "MUST_HAVE");
  const primaryTitles = splitList(p?.desiredCurrentTitles);
  const altTitles = splitList(p?.alternativeTitles);
  const employers = splitList(p?.desiredEmployers);
  const sectors = splitList(p?.desiredSectors);
  const altSectors = splitList(p?.alternativeSectors);

  const roleCore = firstExpectation
    ? `${v.publicTitle}: ${firstExpectation.outcome || firstExpectation.title}${firstExpectation.stakeholder ? ` voor ${firstExpectation.stakeholder}` : ""}.`
    : `${v.publicTitle} binnen ${v.businessUnit ?? "Retail & Consumer Services"}.`;

  const strategyCard = {
    roleCore,
    idealCandidate: [
      primaryTitles.length ? `Nu actief als ${primaryTitles.slice(0, 3).join(" / ")}` : null,
      p?.minYearsExperience ? `${p.minYearsExperience}+ jaar relevante ervaring` : null,
      p?.retailExperienceRequired
        ? `retailervaring (${p.retailExperienceType || "aantoonbaar"})`
        : null,
      p?.consultancyExperienceRequired ? "consultancy-achtergrond" : null,
      employers.length ? `bij voorkeur vanuit ${employers.slice(0, 4).join(", ")}` : null,
    ]
      .filter(Boolean)
      .join("; ") || "Nog niet scherp: vul het kandidaatprofiel verder in.",
    minimumAcceptable: [
      mustHaveList.length
        ? `Voldoet aan alle must-haves: ${mustHaveList.join("; ")}`
        : "Must-haves ontbreken nog",
      langMust.length
        ? `taal: ${langMust.map((l) => `${l.language} ${l.speaking ?? ""}`).join(", ")}`
        : null,
      altSectors.length
        ? `sector mag ook ${altSectors.join(" of ")} zijn wanneer de retailcontext snel leerbaar is`
        : null,
    ]
      .filter(Boolean)
      .join(". "),
    keyLanguageRequirement: langMust.length
      ? langMust
          .map(
            (l) =>
              `${l.language} — spreken ${l.speaking ?? "?"}, schrijven ${l.writing ?? "?"}${l.businessReason ? ` (${l.businessReason})` : ""}`,
          )
          .join(" | ")
      : "Geen harde taaleis vastgelegd",
    workRightPolicy: p?.sponsorshipAvailable
      ? `Visumsponsoring is mogelijk voor deze vacature.${p.sponsorshipNotes ? ` ${p.sponsorshipNotes}` : ""}`
      : `Geen visumsponsoring voor deze vacature. Kandidaat moet ${p?.workRightRequiredAtStart ? "op de startdatum" : ""} zelfstandig in Nederland mogen werken.${p?.sponsorshipNotes ? ` ${p.sponsorshipNotes}` : ""}`,
    locationExpectation: [
      need?.location ? `Standplaats ${need.location}` : null,
      need?.workModel ? need.workModel.toLowerCase() : null,
      need?.onsiteDays ? `${need.onsiteDays} dagen per week op locatie` : null,
      need?.travelRequired ? `reisbereidheid: ${need.travelNotes || "vereist"}` : "geen structurele reisverplichting",
    ]
      .filter(Boolean)
      .join(", "),
    salaryRangeText:
      need?.salaryMin && need?.salaryMax
        ? `${euro(need.salaryMin)} – ${euro(need.salaryMax)} bruto per maand (intern; ${v.publicationConfig?.includeSalary ? "mag publiek worden genoemd" : "niet publiek"})`
        : "Nog niet vastgesteld",
    biggestRisk: buildBiggestRisk(v, ctx),
  };

  const personas: StrategyResult["personas"] = [
    {
      kind: "DIRECT" as const,
      name: nl ? "Directe match" : "Direct match",
      titles: primaryTitles.length ? primaryTitles : [v.publicTitle],
      employers: employers,
      experience:
        [
          p?.minYearsExperience ? `${p.minYearsExperience}+ jaar` : null,
          sectors.length ? `in ${sectors.join(", ")}` : null,
          p?.achievedResults ? `heeft aantoonbaar ${p.achievedResults}` : null,
        ]
          .filter(Boolean)
          .join(" ") || "Nog niet gespecificeerd",
      coreSkills: splitList(v.linkedInInput?.requiredSkills),
      switchMotivation: v.attractiveness?.differentiator
        ? `Zoekt ${lowerFirst(v.attractiveness.differentiator)}`
        : "Zoekt meer inhoudelijke diepgang en klantimpact",
      cgiProposition:
        v.attractiveness?.whatToBuild ??
        "Bouwen aan een groeiend retail-portfolio met eigenaarschap",
      transferableSkills: "",
      mayLack: "",
      learnableFast: "",
      whySuccessful: "",
    },
    {
      kind: "ADJACENT" as const,
      name: nl ? "Aangrenzende match" : "Adjacent match",
      titles: altTitles.length ? altTitles : primaryTitles.slice(0, 2),
      employers: [],
      experience: altSectors.length
        ? `Aangrenzende sectoren: ${altSectors.join(", ")}`
        : "Aangrenzende sectoren nog niet ingevuld",
      coreSkills: splitList(v.linkedInInput?.desiredSkills),
      switchMotivation: "Wil de stap naar retail en klantgerichte consultancy maken",
      cgiProposition: v.attractiveness?.professionalGrowth ?? "",
      transferableSkills: splitList(v.linkedInInput?.requiredSkills)
        .slice(0, 4)
        .join(", "),
      mayLack: p?.retailExperienceRequired
        ? "Diepe retail-domeinkennis mag ontbreken wanneer de overige must-haves sterk zijn"
        : "Sectorspecifieke ervaring mag ontbreken",
      learnableFast:
        "Retailprocessen en CGI-methodiek; opbouw binnen het eerste half jaar met begeleiding vanuit het team",
      whySuccessful: "",
    },
    {
      kind: "POTENTIAL" as const,
      name: nl ? "Potentiële match" : "Potential match",
      titles: [
        ...altTitles.slice(0, 2),
        ...(primaryTitles[0] ? [`Medior ${primaryTitles[0]}`] : []),
      ],
      employers: [],
      experience: p?.minYearsExperience
        ? `Ongeveer ${Math.max((p.minYearsExperience ?? 5) - 2, 1)} jaar ervaring, met sterke groeicurve`
        : "Beperktere ervaring met sterke groeicurve",
      coreSkills: splitList(v.linkedInInput?.requiredSkills).slice(0, 3),
      switchMotivation: "Zoekt versnelling in verantwoordelijkheid en klantcontact",
      cgiProposition: v.attractiveness?.careerPath ?? "",
      transferableSkills: "Analytisch vermogen, stakeholdercommunicatie, projectritme",
      mayLack: "Zelfstandig eindverantwoordelijk zijn voor een klanttraject",
      learnableFast: "Domeinkennis en methodiek",
      whySuccessful:
        "Dit profiel is succesvol wanneer de must-haves op kern-skills en taal geraakt worden en er begeleiding vanuit het team beschikbaar is. Dit profiel bespreek je expliciet met de hiring manager voordat je opschaalt.",
    },
  ];

  const activeChannels = v.channels.filter((c) => c.inUse);
  const channelPlan = (activeChannels.length
    ? activeChannels
    : [{ channel: "LINKEDIN_RECRUITER", customName: null, targetPersona: null, keyMessage: null } as never]
  ).map((c: { channel: string; customName: string | null; targetPersona: string | null; keyMessage: string | null }) => {
    const name = c.customName || ChannelType.label(c.channel);
    const persona =
      c.targetPersona ||
      (c.channel === "LINKEDIN_RECRUITER" || c.channel === "AGENCY"
        ? "Directe match"
        : c.channel === "REFERRAL"
          ? "Directe en aangrenzende match"
          : "Aangrenzende match");
    return {
      channel: name,
      targetPersona: persona,
      purpose: CHANNEL_PURPOSE[c.channel] ?? "Bereik vergroten binnen de doelgroep",
      weeklyActivity: CHANNEL_WEEKLY[c.channel]?.(level) ?? "Wekelijks evalueren en bijstellen",
      owner: v.recruiter?.name ?? "Verantwoordelijke recruiter",
      keyMessage:
        c.keyMessage ||
        strategyCard.idealCandidate.split(";")[0] ||
        `Werken aan ${v.publicTitle} binnen CGI Retail`,
      evaluationMoment: `Na ${opts.priorityDefault?.firstRecalibrationDays ?? 15} werkdagen, daarna elke maandagreview`,
      stopAdjustScaleRule:
        c.channel === "LINKEDIN_RECRUITER"
          ? "Responsratio onder 20% na 30 outreaches: boodschap en titels herzien. Boven 35%: outreachvolume opschalen."
          : c.channel === "AGENCY"
            ? "Geen bruikbaar profiel binnen twee weken: bureau-briefing herzien of stoppen."
            : "Geen relevante instroom na twee evaluatiemomenten: kanaal pauzeren en budget herverdelen.",
    };
  });

  const template =
    parseActivityTemplate(opts.priorityDefault?.activityTemplate) ??
    ACTIVITY_TEMPLATES[level] ??
    ACTIVITY_TEMPLATES.P3_STANDARD;

  return {
    strategyCard,
    personas,
    channelPlan,
    weeklyActivities: template.map((t) => ({
      activity: t.activity,
      targetPerWeek: t.targetPerWeek,
      owner: v.recruiter?.name ?? "",
      note: t.note,
    })),
    riskPlan: {
      marketRisk: buildMarketRisk(v),
      processRisk: `Feedback-SLA van ${opts.priorityDefault?.feedbackSlaHours ?? 72} uur bij de hiring manager wordt niet gehaald, waardoor kandidaten afhaken.`,
      candidateRisk:
        need?.salaryMin && need?.salaryMax
          ? `Kandidaten met dit profiel zitten regelmatig boven ${euro(need.salaryMax)}; salarisverwachting vroeg in het proces toetsen.`
          : "Salarisverwachting is niet te toetsen zolang de interne range ontbreekt.",
      firstCriterionToRevisit:
        ctx.internalMustHaves.length > 1
          ? ctx.internalMustHaves[ctx.internalMustHaves.length - 1].description
          : (p?.retailExperienceRequired
              ? "Retailervaring als harde eis"
              : "Aantal jaren ervaring"),
      alternativeSector: altSectors.join(", ") || "Nog niet ingevuld",
      alternativeTitle: altTitles.join(", ") || "Nog niet ingevuld",
      extraChannel: activeChannels.some((c) => c.channel === "AGENCY")
        ? "Specialistisch platform of community-event"
        : "Recruitmentbureau met retail-specialisatie",
    },
    warnings,
  };
}

const CHANNEL_PURPOSE: Record<string, string> = {
  CGI_WEBSITE: "Basisvindbaarheid en conversie van eigen traffic",
  LINKEDIN_JOB: "Bereik binnen de passief zoekende doelgroep",
  LINKEDIN_RECRUITER: "Gerichte outbound op de directe en aangrenzende match",
  REFERRAL: "Warme instroom via het CGI-netwerk",
  AGENCY: "Extra bereik wanneer outbound onvoldoende oplevert",
  SPECIALIST_PLATFORM: "Bereik binnen een specialistische niche",
  GENERAL_JOB_PLATFORM: "Volume in de inbound-instroom",
  EVENT_COMMUNITY: "Zichtbaarheid en netwerkopbouw in de vakcommunity",
  ADVERTISING: "Merkzichtbaarheid rond de vacature",
  CUSTOM: "Aanvullend bereik",
};

const CHANNEL_WEEKLY: Record<string, (level: string) => string> = {
  LINKEDIN_RECRUITER: (level) =>
    level === "P1_CRITICAL"
      ? "60 profielen beoordelen, 25 outreaches, 25 follow-ups"
      : level === "P2_HIGH"
        ? "40 profielen beoordelen, 15 outreaches, 15 follow-ups"
        : "20 profielen beoordelen, 8 outreaches",
  REFERRAL: () => "2 tot 3 gerichte referralverzoeken binnen het team",
  CGI_WEBSITE: () => "Inbound sollicitaties binnen 2 werkdagen beoordelen",
  LINKEDIN_JOB: () => "Vacature-advertentie monitoren, wekelijks bijstellen op basis van views",
  AGENCY: () => "Wekelijkse terugkoppeling met het bureau over aangedragen profielen",
};

function buildBiggestRisk(v: VacancyFull, ctx: InternalContext): string {
  const p = v.candidateProfile;
  const parts: string[] = [];
  const langMust = (p?.languages ?? []).filter(
    (l) => l.importance === "MUST_HAVE" && ["C1", "C2"].includes(l.speaking ?? ""),
  );
  if (langMust.length && !p?.sponsorshipAvailable) {
    parts.push(
      `De combinatie van ${langMust.map((l) => `${l.language} ${l.speaking}`).join(" en ")} zonder visumsponsoring verkleint de pool aanzienlijk`,
    );
  }
  if (p?.retailExperienceRequired && p?.consultancyExperienceRequired) {
    parts.push("retail- én consultancyervaring samen komt relatief weinig voor");
  }
  if (v.need?.onsiteDays && v.need.onsiteDays >= 3) {
    parts.push(`${v.need.onsiteDays} dagen per week op locatie beperkt het geografische bereik`);
  }
  if (!parts.length && ctx.internalMustHaves.length >= 5) {
    parts.push("vijf gelijktijdige must-haves maken het profiel smal");
  }
  return parts.length
    ? `${parts.join("; ")}. Herkalibreer tijdig met de hiring manager.`
    : "Geen duidelijk verhoogd risico op basis van de huidige intake.";
}

function buildMarketRisk(v: VacancyFull): string {
  const p = v.candidateProfile;
  const bits = [
    p?.retailExperienceRequired ? "smalle pool door retail-eis" : null,
    (p?.languages ?? []).some((l) => l.importance === "MUST_HAVE")
      ? "harde taaleis"
      : null,
    p?.sponsorshipAvailable === false ? "geen sponsorship" : null,
  ].filter(Boolean);
  return bits.length
    ? `Beperkte beschikbare pool: ${bits.join(", ")}. Verwacht langere doorlooptijd op outbound.`
    : "Marktrisico beperkt op basis van de huidige eisen.";
}

function parseActivityTemplate(json: string | null | undefined) {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed) && parsed.length) {
      return parsed as { activity: string; targetPerWeek: number; note: string }[];
    }
    return null;
  } catch {
    return null;
  }
}

function lowerFirst(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

export { formatDate };
