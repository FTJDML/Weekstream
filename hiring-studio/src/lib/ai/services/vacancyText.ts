import "server-only";
import { getAiProvider } from "..";
import {
  channelVariantResultSchema,
  vacancyTextResultSchema,
  type ChannelVariantResult,
  type TextBlockResult,
  type VacancyTextResult,
} from "../contracts";
import {
  AI_GUARDRAILS,
  AI_PUBLIC_TEXT_ADDENDUM,
} from "../guardrails";
import { buildPublicContext, renderFields, type PublicContext } from "../context";
import type { VacancyFull } from "../../vacancy";
import { BLOCK_SPECS, Length, TextBlockKey, Tone } from "../../enums";

type Lang = "NL" | "EN";

const T = {
  NL: {
    intro: "Wij zoeken",
    at: "bij CGI Retail & Consumer Services",
    responsibilitiesLead: "In deze rol",
    bringLead: "Wat je meeneemt",
    niceLead: "Daarnaast zien we graag",
    offerLead: "Wat deze rol je biedt",
    whereLead: "Waar kom je terecht",
    applyLead: "Solliciteren",
  },
  EN: {
    intro: "We are looking for",
    at: "at CGI Retail & Consumer Services",
    responsibilitiesLead: "In this role",
    bringLead: "What you bring",
    niceLead: "In addition, we would like to see",
    offerLead: "What this role offers you",
    whereLead: "Where you will land",
    applyLead: "Applying",
  },
} as const;

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

function buildPrompt(
  ctx: PublicContext,
  blockKeys: string[],
  language: Lang,
  perBlockInstruction: Record<string, { instruction?: string | null; length: string; tone: string; exactText?: string | null }>,
): string {
  const blockBrief = blockKeys
    .map((key) => {
      const spec = BLOCK_SPECS.find((b) => b.key === key);
      const cfg = perBlockInstruction[key];
      return [
        `### Blok ${key} — "${TextBlockKey.label(key)}"`,
        `Lengte: ${Length.label(cfg?.length ?? "NORMAL")}`,
        `Tone of voice: ${Tone.label(cfg?.tone ?? "BUSINESS")}`,
        spec?.sourceFields.length
          ? `Gebruik bij voorkeur deze bronvelden: ${spec.sourceFields.join(", ")}`
          : null,
        cfg?.instruction ? `Extra instructie van de gebruiker: ${cfg.instruction}` : null,
        cfg?.exactText
          ? `Deze tekst moet LETTERLIJK worden opgenomen: "${cfg.exactText}"`
          : null,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");

  return [
    `Genereer de gevraagde tekstblokken voor een publieke vacaturetekst.`,
    `Taal van de output: ${language === "NL" ? "Nederlands" : "Engels"}.`,
    ``,
    `## Publieke context (dit is ALLE informatie die je mag gebruiken)`,
    renderFields("Basisgegevens", ctx.fields),
    ``,
    `Functieverwachtingen (publiek):`,
    ctx.expectations.length
      ? ctx.expectations
          .map(
            (e) =>
              `- [${e.id}] ${e.title} | te bereiken: ${e.outcome} | werkzaamheden: ${e.activities} | stakeholder: ${e.stakeholder} | periode: ${e.timeframe} | verantwoordelijkheid: ${e.responsibilityLevel} | succes: ${e.successCriteria}`,
          )
          .join("\n")
      : "(geen)",
    ``,
    `Must-haves (publiek) — formuleer deze als eis:`,
    ctx.mustHaves.length
      ? ctx.mustHaves.map((m) => `- [${m.id}] ${m.description}`).join("\n")
      : "(geen)",
    ``,
    `Voorkeuren (publiek) — formuleer deze NOOIT als eis:`,
    ctx.preferences.length
      ? ctx.preferences.map((m) => `- [${m.id}] ${m.description}`).join("\n")
      : "(geen)",
    ``,
    `Taalvereisten (publiek):`,
    ctx.languages.length
      ? ctx.languages
          .map(
            (l) =>
              `- [${l.id}] ${l.language} (${l.importance}) ${l.levels}${l.reason ? ` — reden: ${l.reason}` : ""}${l.neededFor ? ` — nodig voor: ${l.neededFor}` : ""}`,
          )
          .join("\n")
      : "(geen)",
    ``,
    `Certificaten (publiek):`,
    ctx.certificates.length
      ? ctx.certificates
          .map(
            (c) =>
              `- [${c.id}] ${c.name} (${c.importance})${c.alternatives ? ` — alternatief toegestaan: ${c.alternatives}` : ""}`,
          )
          .join("\n")
      : "(geen)",
    ``,
    renderFields("Functiespecifieke aantrekkelijkheid", ctx.attractiveness),
    ``,
    ctx.missing.length
      ? `## Ontbrekende informatie\nDeze onderdelen zijn nog niet ingevuld. Verzin ze niet; zet er een waarschuwing bij:\n${ctx.missing.map((m) => `- ${m}`).join("\n")}`
      : "",
    ``,
    `## Te genereren blokken`,
    blockBrief,
    ``,
    `## Verwacht JSON-formaat`,
    `{"blocks":[{"blockKey":"PITCH","content":"...","sourceFieldIds":["need.location"],"warnings":[]}]}`,
    `Gebruik voor "content" platte tekst met \\n\\n tussen alinea's en "- " voor opsommingen. Geen HTML, geen markdown-kopjes.`,
  ]
    .filter((x) => x !== "")
    .join("\n");
}

// ---------------------------------------------------------------------------
// Deterministische mock
// ---------------------------------------------------------------------------

function bullets(items: string[]): string {
  return items.map((i) => `- ${i}`).join("\n");
}

/** Zorgt voor precies één afsluitend punt; bronvelden eindigen wisselend. */
function sentence(text: string): string {
  const t = text.trim().replace(/[.;,]+$/, "");
  return t.length ? `${t}.` : "";
}

/** Voegt een fragment in een lopende zin toe, zonder eindpunt. */
function clause(text: string): string {
  return text.trim().replace(/[.;,]+$/, "");
}

function mockBlock(
  key: string,
  ctx: PublicContext,
  language: Lang,
): TextBlockResult {
  const t = T[language];
  const get = (id: string) => ctx.fields.find((f) => f.id === id)?.value ?? "";
  const used: string[] = [];
  const warnings: string[] = [];
  const pick = (id: string) => {
    if (id) used.push(id);
    return get(id);
  };

  const location = pick("need.location");
  const workModel = pick("need.workModel");
  const unit = pick("need.businessUnit") || "Retail & Consumer Services";
  const seniority = pick("need.seniority");

  switch (key) {
    case "PITCH": {
      const differentiator = ctx.attractiveness.find(
        (a) => a.id === "attractiveness.differentiator",
      )?.value;
      if (differentiator) used.push("attractiveness.differentiator");
      const first = ctx.expectations[0];
      if (first) used.push(first.id);
      if (!location) warnings.push("Standplaats ontbreekt in de intake.");
      if (!first)
        warnings.push(
          "Er zijn geen publieke functieverwachtingen ingevuld; de pitch blijft daardoor algemeen.",
        );
      const parts = [
        `${t.intro} ${language === "NL" ? "een" : "a"} ${ctx.vacancyTitle}${seniority ? ` (${seniority})` : ""} ${t.at}${location ? ` in ${location}` : ""}.`,
        first
          ? language === "NL"
            ? sentence(
                `Je werkt aan ${clause(first.outcome || first.title)}${first.stakeholder ? ` voor ${clause(first.stakeholder)}` : ""}`,
              )
            : sentence(
                `You will work on ${clause(first.outcome || first.title)}${first.stakeholder ? ` for ${clause(first.stakeholder)}` : ""}`,
              )
          : null,
        differentiator ? sentence(differentiator) : null,
        workModel
          ? language === "NL"
            ? `Werkmodel: ${workModel}${get("need.onsiteDays") ? `, gemiddeld ${get("need.onsiteDays")} dagen per week op locatie` : ""}.`
            : `Working model: ${workModel}${get("need.onsiteDays") ? `, on average ${get("need.onsiteDays")} days a week on site` : ""}.`
          : null,
      ].filter(Boolean);
      return { blockKey: key, content: parts.join("\n\n"), sourceFieldIds: used, warnings };
    }

    case "YOUR_ROLE_IN_OUR_TEAM": {
      if (!ctx.expectations.length) {
        warnings.push(
          "Geen publieke functieverwachtingen beschikbaar; dit blok kan niet inhoudelijk worden gevuld.",
        );
        return {
          blockKey: key,
          content:
            language === "NL"
              ? "(Nog niet te genereren: vul eerst minimaal één publieke functieverwachting in.)"
              : "(Cannot be generated yet: add at least one public role expectation first.)",
          sourceFieldIds: used,
          warnings,
        };
      }
      ctx.expectations.forEach((e) => used.push(e.id));
      const e = ctx.expectations[0];
      const intro =
        language === "NL"
          ? `Als ${ctx.vacancyTitle} binnen ${unit} ben je verantwoordelijk voor ${e.outcome || e.title}.`
          : `As ${ctx.vacancyTitle} within ${unit} you are responsible for ${e.outcome || e.title}.`;
      const body = ctx.expectations
        .map((x) =>
          [
            x.title,
            x.activities ? `${language === "NL" ? "je" : "you"} ${x.activities}` : null,
            x.stakeholder ? `${language === "NL" ? "voor" : "for"} ${x.stakeholder}` : null,
            x.timeframe ? `(${x.timeframe})` : null,
          ]
            .filter(Boolean)
            .join(" — "),
        )
        .join("\n");
      const level = ctx.expectations.find((x) => x.responsibilityLevel)?.responsibilityLevel;
      return {
        blockKey: key,
        content: [
          intro,
          `${t.responsibilitiesLead}:`,
          bullets(body.split("\n")),
          level
            ? language === "NL"
              ? `Verantwoordelijkheidsniveau: ${level}.`
              : `Level of responsibility: ${level}.`
            : null,
        ]
          .filter(Boolean)
          .join("\n\n"),
        sourceFieldIds: used,
        warnings,
      };
    }

    case "HOW_YOU_STRENGTHEN_TEAM": {
      ctx.expectations.forEach((e) => used.push(e.id));
      const items = ctx.expectations
        .filter((e) => e.successCriteria || e.outcome)
        .map((e) => sentence(`${e.title}: ${clause(e.successCriteria || e.outcome)}`));
      if (!items.length)
        warnings.push(
          "Geen succescriteria ingevuld bij de functieverwachtingen; dit blok is daardoor beperkt.",
        );
      return {
        blockKey: key,
        content: items.length
          ? [
              language === "NL"
                ? "Jij versterkt ons team doordat je concreet resultaat neerzet:"
                : "You strengthen our team by delivering concrete results:",
              bullets(items),
            ].join("\n\n")
          : language === "NL"
            ? "(Nog niet te genereren: vul succescriteria in bij de functieverwachtingen.)"
            : "(Cannot be generated yet: add success criteria to the role expectations.)",
        sourceFieldIds: used,
        warnings,
      };
    }

    case "WHAT_YOU_BRING": {
      const items: string[] = [];
      const years = get("profile.minYearsExperience");
      if (years) {
        used.push("profile.minYearsExperience");
        items.push(
          language === "NL"
            ? `Minimaal ${years} jaar relevante werkervaring.`
            : `At least ${years} years of relevant work experience.`,
        );
      }
      const eduLevel = get("profile.educationLevel");
      const eduField = get("profile.educationField");
      if (eduLevel || eduField) {
        if (eduLevel) used.push("profile.educationLevel");
        if (eduField) used.push("profile.educationField");
        const alt = get("profile.equivalentExperience") === "ja";
        items.push(
          language === "NL"
            ? `Een afgeronde opleiding${eduLevel ? ` op ${clause(eduLevel)}-niveau` : ""}${eduField ? `, bij voorkeur in de richting ${clause(eduField)}` : ""}${alt ? ", of vergelijkbare ervaring" : ""}.`
            : `A completed degree${eduLevel ? ` at ${clause(eduLevel)} level` : ""}${eduField ? `, preferably in ${clause(eduField)}` : ""}${alt ? ", or comparable experience" : ""}.`,
        );
      }
      const retail = get("profile.retailExperience");
      if (retail) {
        used.push("profile.retailExperience");
        items.push(
          language === "NL"
            ? sentence(`Ervaring in retail: ${clause(retail)}`)
            : sentence(`Retail experience: ${clause(retail)}`),
        );
      }
      if (get("profile.consultancyExperience") === "ja") {
        used.push("profile.consultancyExperience");
        items.push(
          language === "NL"
            ? "Ervaring in een consultancy- of adviesrol."
            : "Experience in a consultancy or advisory role.",
        );
      }
      for (const l of ctx.languages.filter((x) => x.importance === "Must-have")) {
        used.push(l.id);
        items.push(
          language === "NL"
            ? sentence(
                `${l.language} op professioneel niveau (${l.levels})${l.reason ? `, omdat ${clause(lower(l.reason))}` : ""}`,
              )
            : sentence(
                `${l.language} at a professional level (${l.levels})${l.reason ? `, because ${clause(lower(l.reason))}` : ""}`,
              ),
        );
      }
      for (const c of ctx.certificates.filter((x) => x.importance === "Must-have")) {
        used.push(c.id);
        items.push(
          sentence(
            `${c.name}${c.alternatives ? ` (${language === "NL" ? "of vergelijkbaar" : "or comparable"}: ${clause(c.alternatives)})` : ""}`,
          ),
        );
      }
      for (const m of ctx.mustHaves) {
        used.push(m.id);
        items.push(sentence(m.description));
      }
      const workRight = get("profile.workRight");
      if (workRight === "ja") {
        used.push("profile.workRight");
        items.push(
          language === "NL"
            ? "Je mag op de startdatum zelfstandig in Nederland werken."
            : "You are permitted to work in the Netherlands independently on the start date.",
        );
      }
      if (!items.length)
        warnings.push("Geen publieke must-haves of vereisten ingevuld.");
      return {
        blockKey: key,
        content: items.length
          ? [`${t.bringLead}:`, bullets(items)].join("\n\n")
          : language === "NL"
            ? "(Nog niet te genereren: vul must-haves in op het tabblad Kandidaatprofiel.)"
            : "(Cannot be generated yet: add must-haves in the Candidate profile tab.)",
        sourceFieldIds: used,
        warnings,
      };
    }

    case "NICE_TO_HAVE": {
      const items: string[] = [];
      for (const p of ctx.preferences) {
        used.push(p.id);
        items.push(p.description);
      }
      for (const c of ctx.certificates.filter((x) => x.importance !== "Must-have")) {
        used.push(c.id);
        items.push(c.name);
      }
      for (const l of ctx.languages.filter((x) => x.importance !== "Must-have")) {
        used.push(l.id);
        items.push(`${l.language} (${l.levels})`);
      }
      if (!items.length) {
        warnings.push("Geen publieke voorkeuren ingevuld; dit blok kan uit.");
        return { blockKey: key, content: "", sourceFieldIds: used, warnings };
      }
      return {
        blockKey: key,
        content: [
          `${t.niceLead}:`,
          bullets(items),
          language === "NL"
            ? "Dit zijn voorkeuren, geen harde eisen."
            : "These are preferences, not hard requirements.",
        ].join("\n\n"),
        sourceFieldIds: used,
        warnings,
      };
    }

    case "WHAT_WE_OFFER_IN_THIS_ROLE": {
      if (!ctx.attractiveness.length) {
        warnings.push(
          "Functiespecifieke aantrekkelijkheid is niet ingevuld; er is geen inhoud om dit blok te vullen.",
        );
        return {
          blockKey: key,
          content:
            language === "NL"
              ? "(Nog niet te genereren: vul functiespecifieke aantrekkelijkheid in.)"
              : "(Cannot be generated yet: fill in role-specific attractiveness.)",
          sourceFieldIds: used,
          warnings,
        };
      }
      ctx.attractiveness.forEach((a) => used.push(a.id));
      return {
        blockKey: key,
        content: [
          `${t.offerLead}:`,
          bullets(
            ctx.attractiveness.map((a) => sentence(`${a.label}: ${clause(a.value)}`)),
          ),
          language === "NL"
            ? "De volledige arbeidsvoorwaarden staan verder in deze vacature."
            : "Full terms of employment are listed further down in this vacancy.",
        ].join("\n\n"),
        sourceFieldIds: used,
        warnings,
      };
    }

    case "WHERE_YOU_LAND": {
      const clientEnv = ctx.attractiveness.find(
        (a) => a.id === "attractiveness.clientEnvironment",
      );
      if (clientEnv) used.push(clientEnv.id);
      used.push("need.businessUnit");
      const parts = [
        language === "NL"
          ? `Je komt terecht binnen ${unit}${location ? ` met standplaats ${location}` : ""}.`
          : `You will join ${unit}${location ? `, based in ${location}` : ""}.`,
        clientEnv?.value ? sentence(clientEnv.value) : null,
        ctx.fields.find((f) => f.id === "profile.availability")?.value
          ? sentence(ctx.fields.find((f) => f.id === "profile.availability")!.value)
          : null,
      ].filter(Boolean);
      if (!clientEnv)
        warnings.push(
          "Klantomgeving is niet ingevuld; het standaard teamblok wordt aangevuld met alleen businessunit en standplaats.",
        );
      return {
        blockKey: key,
        content: parts.join("\n\n"),
        sourceFieldIds: used,
        warnings,
      };
    }

    case "AI_FUTUREPROOF": {
      const tech = ctx.attractiveness.find(
        (a) => a.id === "attractiveness.technologies",
      );
      if (!tech) {
        warnings.push("Geen technologieën of methoden ingevuld; blok kan uit.");
        return { blockKey: key, content: "", sourceFieldIds: used, warnings };
      }
      used.push(tech.id);
      const growth = ctx.attractiveness.find(
        (a) => a.id === "attractiveness.professionalGrowth",
      );
      if (growth) used.push(growth.id);
      return {
        blockKey: key,
        content: [
          language === "NL"
            ? sentence(`In deze rol werk je met ${clause(tech.value)}`)
            : sentence(`In this role you work with ${clause(tech.value)}`),
          growth?.value ? sentence(growth.value) : null,
        ]
          .filter(Boolean)
          .join("\n\n"),
        sourceFieldIds: used,
        warnings,
      };
    }

    case "APPLY_AND_CONTACT": {
      const docs = get("publication.documents");
      const recruiter = get("publication.recruiter");
      const hm = get("publication.hiringManager");
      const closing = get("publication.closingDate");
      if (docs) used.push("publication.documents");
      if (recruiter) used.push("publication.recruiter");
      if (hm) used.push("publication.hiringManager");
      if (closing) used.push("publication.closingDate");
      const parts = [
        language === "NL"
          ? `${t.applyLead} kan via de sollicitatiebutton${docs ? `. Stuur in ieder geval mee: ${docs}` : ""}.`
          : `${t.applyLead} is possible via the application button${docs ? `. Please include: ${docs}` : ""}.`,
        closing
          ? language === "NL"
            ? `Reageren kan tot en met ${closing}.`
            : `You can apply up to and including ${closing}.`
          : null,
        recruiter
          ? language === "NL"
            ? `Vragen over deze vacature? Neem contact op met ${recruiter}.`
            : `Questions about this vacancy? Please contact ${recruiter}.`
          : null,
        hm
          ? language === "NL"
            ? `Inhoudelijke vragen over de rol kun je stellen aan ${hm}.`
            : `For questions about the content of the role, contact ${hm}.`
          : null,
      ].filter(Boolean);
      if (!recruiter && !hm)
        warnings.push(
          "Er is geen contactpersoon gemarkeerd als publiek; het contactblok blijft algemeen.",
        );
      return {
        blockKey: key,
        content: parts.join("\n\n"),
        sourceFieldIds: used,
        warnings,
      };
    }

    default:
      warnings.push(
        `Blok ${key} wordt niet door AI gegenereerd (standaardtekstblok of onbekend blok).`,
      );
      return { blockKey: key, content: "", sourceFieldIds: [], warnings };
  }
}

function lower(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// ---------------------------------------------------------------------------
// Publieke service-API
// ---------------------------------------------------------------------------

export async function generateVacancyTextBlocks(
  vacancy: VacancyFull,
  opts: {
    blockKeys: string[];
    language: Lang;
    perBlock?: Record<
      string,
      {
        instruction?: string | null;
        length: string;
        tone: string;
        exactText?: string | null;
      }
    >;
  },
) {
  const ctx = buildPublicContext(vacancy, opts.language);
  const perBlock = opts.perBlock ?? {};
  const provider = getAiProvider();

  return provider.generate<VacancyTextResult>({
    task: "vacancyText",
    system: `${AI_GUARDRAILS}\n\n${AI_PUBLIC_TEXT_ADDENDUM}`,
    userPrompt: buildPrompt(ctx, opts.blockKeys, opts.language, perBlock),
    schema: vacancyTextResultSchema,
    mock: () => ({
      blocks: opts.blockKeys.map((k) => {
        const block = mockBlock(k, ctx, opts.language);
        if (opts.language === "EN" && block.content) {
          // De mock vertaalt bewust niet: hij mag geen tekst verzinnen die niet
          // in de intake staat. Met een echte AI-provider wordt dit wél
          // vertaald; hier maken we het expliciet.
          block.warnings.push(
            "Mock-AI vertaalt niet: de vaste zinnen zijn Engels, maar de inhoud uit de intake staat in het Nederlands. Configureer een AI-provider voor een volledige Engelse versie, of bewerk dit blok handmatig.",
          );
        }
        return block;
      }),
    }),
  });
}

// --- Kanaalvarianten -------------------------------------------------------

export async function generateChannelVariant(
  vacancy: VacancyFull,
  opts: { channel: string; language: Lang; masterText: string },
) {
  const ctx = buildPublicContext(vacancy, opts.language);
  const provider = getAiProvider();

  const instructions: Record<string, string> = {
    WEBSITE:
      "Neem de volledige mastervacature over, alleen opgeschoond qua opmaak. Voeg niets toe.",
    LINKEDIN_JOB:
      "Maak een verkorte vacatureversie: pitch, rol, belangrijkste eisen, locatie en werkmodel, en de call-to-action. Maximaal ongeveer 300 woorden.",
    LINKEDIN_POST:
      "Maak een korte post met: een hook van één regel, de impact van de rol, twee of drie redenen om te reageren, locatie en werkmodel, en een call-to-action.",
    REFERRAL:
      "Maak een referraltekst: wie we zoeken, waarom de rol interessant is, de belangrijkste must-haves, en hoe iemand kan worden aangedragen.",
    JOB_PLATFORM:
      "Maak een compacte versie voor een extern vacatureplatform: pitch, rol, eisen, locatie, call-to-action.",
  };

  return provider.generate<ChannelVariantResult>({
    task: "channelVariant",
    system: `${AI_GUARDRAILS}\n\n${AI_PUBLIC_TEXT_ADDENDUM}`,
    userPrompt: [
      `Maak een kanaalvariant op basis van de GOEDGEKEURDE mastervacature. Voeg geen informatie toe die niet in de mastertekst of de context staat.`,
      `Kanaal: ${opts.channel}. ${instructions[opts.channel] ?? ""}`,
      `Taal: ${opts.language === "NL" ? "Nederlands" : "Engels"}.`,
      ``,
      `## Mastervacature`,
      opts.masterText,
      ``,
      `## Aanvullende publieke context`,
      renderFields("Basisgegevens", ctx.fields),
      ``,
      `Antwoord als JSON: {"channel":"${opts.channel}","content":"...","warnings":[]}`,
    ].join("\n"),
    schema: channelVariantResultSchema,
    mock: () => mockChannelVariant(ctx, opts),
  });
}

function mockChannelVariant(
  ctx: PublicContext,
  opts: { channel: string; language: Lang; masterText: string },
): ChannelVariantResult {
  const nl = opts.language === "NL";
  const get = (id: string) => ctx.fields.find((f) => f.id === id)?.value ?? "";
  const location = get("need.location");
  const workModel = get("need.workModel");
  const warnings: string[] = [];
  if (!opts.masterText.trim())
    warnings.push("De mastervacature is nog leeg; genereer eerst de tekstblokken.");

  const sections = splitMaster(opts.masterText);
  const pitch = sections.PITCH ?? "";
  const role = sections.YOUR_ROLE_IN_OUR_TEAM ?? "";
  const bring = sections.WHAT_YOU_BRING ?? "";

  switch (opts.channel) {
    case "WEBSITE":
      return { channel: opts.channel, content: opts.masterText, warnings };

    case "LINKEDIN_JOB":
      return {
        channel: opts.channel,
        content: [
          `${ctx.vacancyTitle}${location ? ` — ${location}` : ""}${workModel ? ` (${workModel})` : ""}`,
          pitch,
          nl ? "Jouw rol" : "Your role",
          truncate(role, 700),
          nl ? "Dit breng je mee" : "What you bring",
          truncate(bring, 700),
          nl
            ? "Reageren kan via de sollicitatiebutton."
            : "Apply via the application button.",
        ]
          .filter(Boolean)
          .join("\n\n"),
        warnings,
      };

    case "LINKEDIN_POST": {
      const reasons = ctx.attractiveness.slice(0, 3).map((a) => a.value);
      if (reasons.length < 2)
        warnings.push(
          "Minder dan twee redenen beschikbaar; vul functiespecifieke aantrekkelijkheid verder in.",
        );
      // De hook vervangt de eerste pitchregel; die zegt vrijwel hetzelfde.
      const hook = ctx.attractiveness.find(
        (a) => a.id === "attractiveness.differentiator",
      )?.value;
      return {
        channel: opts.channel,
        content: [
          nl
            ? `Wij zoeken een ${ctx.vacancyTitle}${location ? ` in ${location}` : ""}.`
            : `We are hiring a ${ctx.vacancyTitle}${location ? ` in ${location}` : ""}.`,
          hook ?? firstSentence(pitch),
          nl ? "Waarom deze rol:" : "Why this role:",
          bullets(reasons),
          [location, workModel].filter(Boolean).join(" · "),
          nl
            ? "Interesse of iemand in je netwerk? Stuur me een bericht of solliciteer via de link."
            : "Interested, or do you know someone? Send me a message or apply via the link.",
        ]
          .filter(Boolean)
          .join("\n\n"),
        warnings,
      };
    }

    case "REFERRAL":
      return {
        channel: opts.channel,
        content: [
          nl
            ? `Wie zoeken we? Een ${ctx.vacancyTitle}${location ? ` met standplaats ${location}` : ""}.`
            : `Who are we looking for? A ${ctx.vacancyTitle}${location ? ` based in ${location}` : ""}.`,
          nl ? "Waarom is de rol interessant?" : "Why is the role interesting?",
          bullets(ctx.attractiveness.slice(0, 3).map((a) => a.value)),
          nl ? "Belangrijkste must-haves:" : "Key must-haves:",
          bullets(ctx.mustHaves.slice(0, 5).map((m) => m.description)),
          nl
            ? "Iemand aandragen? Stuur naam en context naar de verantwoordelijke recruiter; wij nemen zelf contact op."
            : "Want to refer someone? Send the name and context to the responsible recruiter; we will reach out ourselves.",
        ]
          .filter(Boolean)
          .join("\n\n"),
        warnings,
      };

    default:
      return {
        channel: opts.channel,
        content: [pitch, role, bring].filter(Boolean).join("\n\n"),
        warnings,
      };
  }
}

/** Mastertekst is samengesteld met markers, zodat varianten blokken kunnen hergebruiken. */
export const BLOCK_MARKER = (key: string) => `<!--block:${key}-->`;

export function splitMaster(master: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = master.split(/<!--block:([A-Z_]+)-->/g);
  for (let i = 1; i < parts.length; i += 2) {
    out[parts[i]] = (parts[i + 1] ?? "").trim();
  }
  return out;
}

function truncate(s: string, n: number) {
  return s.length <= n ? s : `${s.slice(0, n).trimEnd()}…`;
}

function firstSentence(s: string) {
  const m = s.match(/^[^.!?]+[.!?]/);
  return m ? m[0] : s.split("\n")[0] ?? "";
}
