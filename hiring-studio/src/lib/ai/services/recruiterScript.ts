import "server-only";
import { getAiProvider } from "..";
import {
  recruiterScriptResultSchema,
  type RecruiterScriptResult,
} from "../contracts";
import { AI_GUARDRAILS, AI_INTERNAL_ADDENDUM } from "../guardrails";
import { buildInternalContext, renderFields } from "../context";
import type { VacancyFull } from "../../vacancy";
import { euro } from "../../utils";

type Lang = "NL" | "EN";

export async function generateRecruiterScript(
  vacancy: VacancyFull,
  opts: { language: Lang; minutes?: number },
) {
  const ctx = buildInternalContext(vacancy, opts.language);
  const provider = getAiProvider();
  const minutes = opts.minutes ?? 30;

  const prompt = [
    `Stel een recruiter-gespreksleidraad op van ongeveer ${minutes} minuten voor de recruiterscreen.`,
    `Taal: ${opts.language === "NL" ? "Nederlands" : "Engels"}.`,
    ``,
    `Vaste opbouw met zes secties:`,
    `1. Introductie — CGI, de functie, doel en opbouw van het gesprek.`,
    `2. Praktische aansluiting — de recruiter bespreekt dit HANDMATIG. Lever hier alleen de checkpoints (beschikbaarheid, standplaats en reizen, werkrecht, sponsorship, uren, salarisrange, Nederlands taalniveau). Geen beoordelingsvragen, geen scores.`,
    `3. Relevante ervaring — genereer vragen die direct voortkomen uit de functieverwachtingen, must-haves, eerder gewenste resultaten, retailervaring en consultancyervaring. Zet in "derivedFrom" het bronveld-ID.`,
    `4. Nederlands in de werkcontext — alleen wanneer professioneel Nederlands noodzakelijk is. Genereer dan een inhoudelijke werkvraag in het Nederlands (geen taaltest, maar een echte werksituatie).`,
    `5. Motivatie — waarom deze rol, waarom CGI, gewenste volgende stap, belangrijkste overstapmotieven.`,
    `6. Afronding — kandidaatvragen, vervolgproces, beschikbaarheid, verwachte terugkoppeling.`,
    ``,
    `Lever ook scorecardCriteria: de criteria waarop de recruiter handmatig bewijs vastlegt. Geen gewichten en geen totaalscore.`,
    ``,
    `## Context`,
    renderFields("Interne gegevens", ctx.internalFields),
    ``,
    `Functieverwachtingen:`,
    ctx.expectations
      .map((e) => `- [${e.id}] ${e.title} | ${e.outcome} | ${e.activities} | succes: ${e.successCriteria}`)
      .join("\n") || "(geen)",
    ``,
    `Must-haves:`,
    ctx.internalMustHaves
      .map((m) => `- [${m.id}] ${m.description} | controle: ${m.howVerified}`)
      .join("\n") || "(geen)",
    ``,
    `Taalvereisten:`,
    ctx.languages.map((l) => `- [${l.id}] ${l.language} ${l.levels} — nodig voor: ${l.neededFor}`).join("\n") ||
      "(geen)",
    ``,
    `Blockers en reviewpunten (bespreekonderwerpen, geen automatische afwijzing):`,
    ctx.blockers.map((b) => `- [${b.id}] (${b.kind}) ${b.description} — fase: ${b.discussInStage}`).join("\n") ||
      "(geen)",
    ``,
    `Antwoord uitsluitend als JSON volgens het schema: totalMinutes, sections, scorecardCriteria, warnings.`,
  ].join("\n");

  return provider.generate<RecruiterScriptResult>({
    task: "recruiterScript",
    system: `${AI_GUARDRAILS}\n\n${AI_INTERNAL_ADDENDUM}`,
    userPrompt: prompt,
    schema: recruiterScriptResultSchema,
    mock: () => mockScript(vacancy, minutes),
  });
}

// ---------------------------------------------------------------------------

function mockScript(v: VacancyFull, minutes: number): RecruiterScriptResult {
  const p = v.candidateProfile;
  const need = v.need;
  const warnings: string[] = [];

  const dutchMust = (p?.languages ?? []).find(
    (l) =>
      /nederlands|dutch/i.test(l.language) &&
      l.importance === "MUST_HAVE" &&
      ["B2", "C1", "C2"].includes(l.speaking ?? ""),
  );

  if (!v.expectations.length)
    warnings.push("Geen functieverwachtingen ingevuld; de ervaringsvragen blijven algemeen.");
  if (!(p?.mustHaves ?? []).length)
    warnings.push("Geen must-haves vastgesteld; er zijn geen gerichte verificatievragen te genereren.");

  const experienceQuestions: RecruiterScriptResult["sections"][number]["questions"] = [];

  for (const e of v.expectations) {
    experienceQuestions.push({
      question: `Vertel over een situatie waarin je ${lowerFirst(e.outcome || e.title)} hebt gerealiseerd. Wat was jouw rol, wie waren de stakeholders en wat was het resultaat?`,
      rationale: `Toetst functieverwachting "${e.title}"${e.successCriteria ? ` (succes: ${e.successCriteria})` : ""}.`,
      language: "NL" as const,
      derivedFrom: `expectation.${e.id}`,
    });
  }

  for (const m of p?.mustHaves ?? []) {
    experienceQuestions.push({
      question: `Geef een concreet voorbeeld waaruit blijkt dat je beschikt over: ${lowerFirst(m.description)}.`,
      rationale: m.howVerified
        ? `Must-have. Afgesproken controle: ${m.howVerified}.`
        : "Must-have; leg vast welk bewijs de kandidaat geeft.",
      language: "NL" as const,
      derivedFrom: `mustHave.${m.id}`,
    });
  }

  if (p?.retailExperienceRequired) {
    experienceQuestions.push({
      question: `Welke retailorganisaties heb je van binnenuit leren kennen, en welk type vraagstuk pakte je daar op?${p.retailExperienceType ? ` We zoeken specifiek: ${p.retailExperienceType}.` : ""}`,
      rationale: "Toetst de retail-eis uit het kandidaatprofiel.",
      language: "NL" as const,
      derivedFrom: "profile.retailExperience",
    });
  }

  if (p?.consultancyExperienceRequired) {
    experienceQuestions.push({
      question:
        "Hoe ga je om met een klant die halverwege het traject van richting verandert? Geef een voorbeeld waarin je dit hebt meegemaakt.",
      rationale: "Toetst consultancy-ervaring en klantgerichtheid.",
      language: "NL" as const,
      derivedFrom: "profile.consultancyExperience",
    });
  }

  if (p?.achievedResults) {
    experienceQuestions.push({
      question: `Welk resultaat uit je loopbaan lijkt het meest op: ${lowerFirst(p.achievedResults)}? Beschrijf de aanpak en jouw aandeel daarin.`,
      rationale: "Toetst eerder behaalde relevante resultaten.",
      language: "NL" as const,
      derivedFrom: "profile.achievedResults",
    });
  }

  const practicalCheckpoints = [
    need?.desiredStartDate
      ? `Beschikbaarheid en opzegtermijn — gewenste startdatum is ${fmt(need.desiredStartDate)}${need.latestStartDate ? `, laatst acceptabel ${fmt(need.latestStartDate)}` : ""}`
      : "Beschikbaarheid en opzegtermijn",
    [
      need?.location ? `Standplaats ${need.location}` : "Standplaats",
      need?.onsiteDays ? `${need.onsiteDays} dagen per week op locatie` : null,
      need?.travelRequired ? `reizen: ${need.travelNotes || "vereist"}` : null,
    ]
      .filter(Boolean)
      .join(", "),
    "Werkrecht in Nederland op de startdatum",
    p?.sponsorshipAvailable
      ? "Sponsorship: voor deze vacature is visumsponsoring mogelijk"
      : "Sponsorship: voor deze vacature is GEEN visumsponsoring beschikbaar",
    need?.hoursPerWeek ? `Uren per week: ${need.hoursPerWeek}` : "Uren per week",
    need?.salaryMin && need?.salaryMax
      ? `Salarisverwachting toetsen tegen de interne range ${euro(need.salaryMin)} – ${euro(need.salaryMax)} (range niet noemen tenzij afgesproken)`
      : "Salarisverwachting (interne range is nog niet vastgesteld)",
    dutchMust
      ? `Nederlands taalniveau — vereist is ${dutchMust.speaking} spreken${dutchMust.writing ? `, ${dutchMust.writing} schrijven` : ""}`
      : "Nederlands taalniveau (geen harde eis vastgelegd)",
  ];

  for (const b of p?.blockers ?? []) {
    practicalCheckpoints.push(
      `${b.kind === "HARD_BLOCKER" ? "Harde voorwaarde" : "Reviewpunt"}: ${b.description}${b.recruiterNote ? ` — ${b.recruiterNote}` : ""}`,
    );
  }

  const sections: RecruiterScriptResult["sections"] = [
    {
      title: "1. Introductie",
      minutes: 4,
      intro: [
        `Stel jezelf voor en schets kort CGI Retail & Consumer Services${v.businessUnit ? ` (${v.businessUnit})` : ""}.`,
        `Leg uit dat het gaat om de rol ${v.publicTitle}${need?.location ? ` met standplaats ${need.location}` : ""}.`,
        `Geef het doel en de opbouw van het gesprek: ongeveer ${minutes} minuten, praktische aansluiting, ervaring, motivatie en vervolg.`,
      ].join(" "),
      manualCheckpoints: [],
      questions: [],
    },
    {
      title: "2. Praktische aansluiting (recruiter bespreekt handmatig)",
      minutes: 6,
      intro:
        "Loop deze punten expliciet door en leg de antwoorden vast. De applicatie neemt hierover geen beslissing; jij weegt dit zelf.",
      manualCheckpoints: practicalCheckpoints,
      questions: [],
    },
    {
      title: "3. Relevante ervaring",
      minutes: 10,
      intro:
        "Vraag door op concrete situaties: wat was de context, wat deed de kandidaat zelf, wat was het resultaat.",
      manualCheckpoints: [],
      questions: experienceQuestions.slice(0, 8),
    },
  ];

  if (dutchMust) {
    sections.push({
      title: "4. Nederlands in de werkcontext",
      minutes: 5,
      intro: `Professioneel Nederlands is noodzakelijk (${dutchMust.speaking} spreken${dutchMust.businessReason ? `, omdat ${lowerFirst(dutchMust.businessReason)}` : ""}). Voer dit deel in het Nederlands en beoordeel of het taalgebruik past bij de werkpraktijk. Dit is geen taaltest maar een inhoudelijke werkvraag.`,
      manualCheckpoints: [
        `Nodig voor: ${dutchMust.neededFor || "klantcontact en interne samenwerking"}`,
        dutchMust.howAssessed
          ? `Afgesproken wijze van toetsen: ${dutchMust.howAssessed}`
          : "Leg vast hoe het gesprek in het Nederlands verliep",
      ],
      questions: [
        {
          question:
            "Leg uit hoe je een kritische stakeholder zou meenemen in een verandering waar deze persoon aanvankelijk niet achter staat.",
          rationale:
            "Inhoudelijke werkvraag in het Nederlands; toetst zowel taalvaardigheid in de werkcontext als stakeholdermanagement.",
          language: "NL" as const,
          derivedFrom: `language.${dutchMust.id}`,
        },
        {
          question:
            "Beschrijf in het Nederlands hoe je een advies met een onwelkome boodschap aan een klant zou presenteren.",
          rationale: "Tweede werkvraag in het Nederlands, gericht op adviesvaardigheid.",
          language: "NL" as const,
          derivedFrom: `language.${dutchMust.id}`,
        },
      ],
    });
  } else {
    warnings.push(
      "Er is geen harde eis voor professioneel Nederlands vastgelegd; de sectie 'Nederlands in de werkcontext' is overgeslagen.",
    );
  }

  sections.push(
    {
      title: `${dutchMust ? "5" : "4"}. Motivatie`,
      minutes: 5,
      intro: "",
      manualCheckpoints: [],
      questions: [
        {
          question: `Wat trekt je aan deze rol als ${v.publicTitle}?`,
          rationale: "Motivatie voor de rol.",
          language: "NL" as const,
          derivedFrom: "vacancy.publicTitle",
        },
        {
          question: "Waarom CGI, en wat weet je al van onze retailpraktijk?",
          rationale: "Motivatie voor de organisatie.",
          language: "NL" as const,
          derivedFrom: "",
        },
        {
          question: "Welke volgende stap zoek je in je loopbaan, en wat wil je daarin leren?",
          rationale: "Gewenste volgende stap.",
          language: "NL" as const,
          derivedFrom: v.attractiveness?.careerPath ? "attractiveness.careerPath" : "",
        },
        {
          question:
            "Wat zijn voor jou de belangrijkste redenen om nu van werkgever te veranderen? Wat moet er in ieder geval beter zijn?",
          rationale: "Overstapmotieven; input voor de sourcingboodschap.",
          language: "NL" as const,
          derivedFrom: "",
        },
      ],
    },
    {
      title: `${dutchMust ? "6" : "5"}. Afronding`,
      minutes: 4,
      intro: [
        "Geef ruimte voor vragen van de kandidaat.",
        `Leg het vervolgproces uit${v.interviewStages.length ? `: ${v.interviewStages.map((s) => s.name).join(" → ")}` : ""}.`,
        "Vraag naar beschikbaarheid voor een volgend gesprek en geef aan wanneer de kandidaat terugkoppeling kan verwachten.",
      ].join(" "),
      manualCheckpoints: [
        "Kandidaatvragen genoteerd",
        "Vervolgproces toegelicht",
        "Beschikbaarheid voor vervolg opgehaald",
        "Datum van terugkoppeling afgesproken",
      ],
      questions: [],
    },
  );

  const scorecardCriteria: RecruiterScriptResult["scorecardCriteria"] = [
    ...(p?.mustHaves ?? []).map((m) => ({
      criterion: m.description,
      origin: "MUST_HAVE",
    })),
    ...v.expectations.map((e) => ({ criterion: e.title, origin: "EXPECTATION" })),
    ...(p?.languages ?? [])
      .filter((l) => l.importance === "MUST_HAVE")
      .map((l) => ({
        criterion: `${l.language} op ${l.speaking ?? "vereist"} niveau in de werkcontext`,
        origin: "LANGUAGE",
      })),
    { criterion: "Praktische aansluiting (locatie, reizen, uren, werkrecht)", origin: "PRACTICAL" },
    { criterion: "Salarisverwachting binnen de range", origin: "PRACTICAL" },
    { criterion: "Motivatie voor rol en CGI", origin: "PRACTICAL" },
    ...(p?.preferences ?? [])
      .slice(0, 3)
      .map((x) => ({ criterion: `Voorkeur: ${x.description}`, origin: "PREFERENCE" })),
  ];

  return {
    totalMinutes: sections.reduce((sum, s) => sum + s.minutes, 0),
    sections,
    scorecardCriteria,
    warnings,
  };
}

function lowerFirst(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function fmt(d: Date) {
  return new Intl.DateTimeFormat("nl-NL", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}
