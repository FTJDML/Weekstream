import type { VacancyFull } from "../vacancy";
import {
  CefrLevel,
  ContractType,
  Importance,
  Seniority,
  WorkModel,
} from "../enums";
import { euro, formatDate, splitList } from "../utils";

/**
 * De contextbouwer is de plek waar publieke en interne informatie worden
 * gescheiden. Voor publieke output (vacaturetekst, kanaalvarianten) krijgt de
 * AI ALLEEN `buildPublicContext()`. Interne velden bestaan daar simpelweg
 * niet, dus ze kunnen ook niet "per ongeluk" uitlekken.
 */

export type ContextField = { id: string; label: string; value: string };

function field(
  id: string,
  label: string,
  value: unknown,
): ContextField | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "boolean") {
    return { id, label, value: value ? "ja" : "nee" };
  }
  if (Array.isArray(value)) {
    if (!value.length) return null;
    return { id, label, value: value.join("; ") };
  }
  return { id, label, value: String(value) };
}

function compact(items: (ContextField | null)[]): ContextField[] {
  return items.filter((x): x is ContextField => x !== null);
}

// ---------------------------------------------------------------------------

export type PublicContext = {
  vacancyTitle: string;
  language: "NL" | "EN";
  tone: string;
  length: string;
  fields: ContextField[];
  expectations: {
    id: string;
    title: string;
    outcome: string;
    activities: string;
    stakeholder: string;
    timeframe: string;
    responsibilityLevel: string;
    successCriteria: string;
  }[];
  mustHaves: { id: string; description: string }[];
  preferences: { id: string; description: string }[];
  languages: {
    id: string;
    language: string;
    importance: string;
    levels: string;
    reason: string;
    neededFor: string;
  }[];
  certificates: { id: string; name: string; importance: string; alternatives: string }[];
  attractiveness: ContextField[];
  /** Velden die de gebruiker (nog) niet heeft ingevuld. */
  missing: string[];
};

export function buildPublicContext(
  v: VacancyFull,
  language: "NL" | "EN" = "NL",
): PublicContext {
  const need = v.need;
  const p = v.candidateProfile;
  const cfg = v.publicationConfig;
  const missing: string[] = [];
  const note = (label: string) => missing.push(label);

  if (!need?.location) note("Standplaats");
  if (!v.expectations.length) note("Functieverwachtingen");
  if (!p?.mustHaves.length) note("Must-haves");
  if (!v.attractiveness?.whatToBuild) note("Functiespecifieke aantrekkelijkheid");

  const fields = compact([
    field("vacancy.publicTitle", "Publieke functietitel", v.publicTitle),
    field("need.businessUnit", "Businessunit", v.businessUnit),
    field(
      "need.seniority",
      "Functieniveau",
      need?.seniority ? Seniority.label(need.seniority) : null,
    ),
    field("need.hires", "Aantal hires", need?.hires),
    field("need.location", "Standplaats", need?.location),
    field(
      "need.workModel",
      "Werkmodel",
      need?.workModel ? WorkModel.label(need.workModel) : null,
    ),
    field("need.onsiteDays", "Dagen op locatie per week", need?.onsiteDays),
    field(
      "need.travel",
      "Reisbereidheid",
      need?.travelRequired ? need?.travelNotes || "vereist" : null,
    ),
    field(
      "need.contractType",
      "Contractvorm",
      need?.contractType ? ContractType.label(need.contractType) : null,
    ),
    field("need.hoursPerWeek", "Uren per week", need?.hoursPerWeek),
    // Salaris uitsluitend wanneer publicatie-instelling dat toestaat.
    cfg?.includeSalary
      ? field(
          "need.salaryRange",
          "Salarisindicatie",
          need?.salaryMin && need?.salaryMax
            ? `${euro(need.salaryMin)} – ${euro(need.salaryMax)} bruto per maand`
            : null,
        )
      : null,
    field(
      "profile.availability",
      "Inzetbaarheid",
      p?.availabilityPublic && p?.onsitePresenceRequired
        ? p.onsitePresenceRequired
        : null,
    ),
    field(
      "profile.region",
      "Regio",
      p?.availabilityPublic ? p?.desiredRegion : null,
    ),
    field(
      "profile.educationLevel",
      "Minimaal opleidingsniveau",
      p?.educationPublic && p?.educationRequired ? p.educationLevel : null,
    ),
    field(
      "profile.educationField",
      "Opleidingsrichting",
      p?.educationPublic && p?.educationRequired ? p.educationField : null,
    ),
    field(
      "profile.equivalentExperience",
      "Vergelijkbare ervaring toegestaan",
      p?.educationPublic ? p?.equivalentExperienceAllowed : null,
    ),
    field(
      "profile.minYearsExperience",
      "Minimaal relevante ervaring (jaren)",
      p?.experiencePublic ? p?.minYearsExperience : null,
    ),
    field(
      "profile.sectors",
      "Relevante sectoren",
      p?.experiencePublic ? splitList(p?.desiredSectors) : null,
    ),
    field(
      "profile.retailExperience",
      "Retailervaring",
      p?.experiencePublic && p?.retailExperienceRequired
        ? p.retailExperienceType || "vereist"
        : null,
    ),
    field(
      "profile.consultancyExperience",
      "Consultancyervaring vereist",
      p?.experiencePublic ? p?.consultancyExperienceRequired : null,
    ),
    field(
      "profile.workRight",
      "Werkrecht bij start vereist",
      p?.workRightRequiredAtStart,
    ),
    field(
      "profile.sponsorship",
      "Visumsponsoring beschikbaar",
      p?.sponsorshipAvailable,
    ),
    field(
      "publication.closingDate",
      "Sluitingsdatum",
      cfg?.includeClosingDate && cfg?.closingDate
        ? formatDate(cfg.closingDate)
        : null,
    ),
    field(
      "publication.recruiter",
      "Contactpersoon recruitment",
      cfg?.mentionRecruiter ? v.recruiter?.name : null,
    ),
    field(
      "publication.hiringManager",
      "Contactpersoon hiring manager",
      cfg?.mentionHiringManager ? v.hiringManager?.name : null,
    ),
    field(
      "publication.documents",
      "Gevraagde documenten",
      [
        cfg?.cvRequired ? "cv" : null,
        cfg?.coverLetterRequired ? "motivatiebrief" : null,
        cfg?.portfolioRequired ? "portfolio" : null,
      ].filter(Boolean),
    ),
  ]);

  return {
    vacancyTitle: v.publicTitle,
    language,
    tone: cfg?.tone ?? "BUSINESS",
    length: cfg?.length ?? "NORMAL",
    fields,
    expectations: v.expectations
      .filter((e) => e.isPublic)
      .map((e) => ({
        id: `expectation.${e.id}`,
        title: e.title,
        outcome: e.outcome ?? "",
        activities: e.activities ?? "",
        stakeholder: e.stakeholder ?? "",
        timeframe: e.timeframe ?? "",
        responsibilityLevel: e.responsibilityLevel ?? "",
        successCriteria: e.successCriteria ?? "",
      })),
    mustHaves: (p?.mustHaves ?? [])
      .filter((m) => m.isPublic)
      .map((m) => ({ id: `mustHave.${m.id}`, description: m.description })),
    preferences: (p?.preferences ?? [])
      .filter((x) => x.isPublic)
      .map((x) => ({ id: `preference.${x.id}`, description: x.description })),
    languages: (p?.languages ?? [])
      .filter((l) => l.isPublic)
      .map((l) => ({
        id: `language.${l.id}`,
        language: l.language,
        importance: Importance.label(l.importance),
        levels: [
          l.speaking ? `spreken ${CefrLevel.label(l.speaking)}` : null,
          l.writing ? `schrijven ${CefrLevel.label(l.writing)}` : null,
          l.reading ? `lezen ${CefrLevel.label(l.reading)}` : null,
        ]
          .filter(Boolean)
          .join(", "),
        reason: l.businessReason ?? "",
        neededFor: l.neededFor ?? "",
      })),
    certificates: (p?.certificates ?? [])
      .filter((c) => c.isPublic)
      .map((c) => ({
        id: `certificate.${c.id}`,
        name: c.name,
        importance: Importance.label(c.importance),
        alternatives: c.alternativeAllowed ? (c.alternatives ?? "") : "",
      })),
    attractiveness: compact([
      field(
        "attractiveness.whatToBuild",
        "Wat kan iemand opbouwen",
        v.attractiveness?.whatToBuild,
      ),
      field("attractiveness.autonomy", "Autonomie", v.attractiveness?.autonomy),
      field(
        "attractiveness.professionalGrowth",
        "Inhoudelijke ontwikkeling",
        v.attractiveness?.professionalGrowth,
      ),
      field(
        "attractiveness.technologies",
        "Technologieën en methoden",
        v.attractiveness?.technologies,
      ),
      field(
        "attractiveness.clientEnvironment",
        "Klantomgeving",
        v.attractiveness?.clientEnvironment,
      ),
      field(
        "attractiveness.careerPath",
        "Doorgroeimogelijkheden",
        v.attractiveness?.careerPath,
      ),
      field(
        "attractiveness.differentiator",
        "Wat deze functie onderscheidt",
        v.attractiveness?.differentiator,
      ),
      field(
        "attractiveness.publicNotes",
        "Extra publieke toelichting",
        v.attractiveness?.publicNotes,
      ),
    ]),
    missing,
  };
}

// ---------------------------------------------------------------------------

export type InternalContext = PublicContext & {
  internalFields: ContextField[];
  blockers: {
    id: string;
    description: string;
    kind: string;
    reason: string;
    discussInStage: string;
    recruiterNote: string;
  }[];
  internalMustHaves: {
    id: string;
    description: string;
    whyNecessary: string;
    howVerified: string;
  }[];
  internalPreferences: { id: string; description: string; whyDesired: string }[];
  targetCompanies: {
    id: string;
    name: string;
    titles: string;
    priority: string;
    outreachAllowed: boolean;
    conflict: boolean;
  }[];
  channels: { channel: string; inUse: boolean; persona: string; message: string }[];
  linkedInInput: ContextField[];
  sourcingHints: string[];
};

export function buildInternalContext(
  v: VacancyFull,
  language: "NL" | "EN" = "NL",
): InternalContext {
  const base = buildPublicContext(v, language);
  const need = v.need;
  const p = v.candidateProfile;
  const li = v.linkedInInput;

  const internalFields = compact([
    field("vacancy.internalId", "Interne vacature-ID", v.internalId),
    field("vacancy.internalRole", "Interne CGI-rolnaam", v.internalRole),
    field("vacancy.dcs", "DCS", v.dcs?.name),
    field("vacancy.hiringManager", "Hiring manager", v.hiringManager?.name),
    field("vacancy.recruiter", "Recruiter", v.recruiter?.name),
    field("priority.level", "Prioriteitsniveau", v.priority?.level),
    field("priority.reason", "Reden voor prioriteit", v.priority?.reason),
    field(
      "priority.businessDeadline",
      "Business- of klantdeadline",
      v.priority?.businessDeadline ? formatDate(v.priority.businessDeadline) : null,
    ),
    field(
      "priority.revenueCritical",
      "Omzet- of klantkritisch",
      v.priority?.revenueCritical,
    ),
    field("need.whyNeeded", "Waarom is deze vacature nodig", need?.whyNeeded),
    field(
      "need.impactIfUnfilled",
      "Impact als de vacature niet tijdig wordt ingevuld",
      need?.impactIfUnfilled,
    ),
    field(
      "need.salaryRangeInternal",
      "Interne salarisrange",
      need?.salaryMin && need?.salaryMax
        ? `${euro(need.salaryMin)} – ${euro(need.salaryMax)}`
        : null,
    ),
    field(
      "need.desiredStartDate",
      "Gewenste startdatum",
      need?.desiredStartDate ? formatDate(need.desiredStartDate) : null,
    ),
    field(
      "need.latestStartDate",
      "Laatst acceptabele startdatum",
      need?.latestStartDate ? formatDate(need.latestStartDate) : null,
    ),
    field(
      "profile.sponsorshipNotes",
      "Toelichting sponsorship",
      p?.sponsorshipNotes,
    ),
    field(
      "profile.desiredCurrentTitles",
      "Gewenste huidige functietitels",
      splitList(p?.desiredCurrentTitles),
    ),
    field(
      "profile.alternativeTitles",
      "Alternatieve functietitels",
      splitList(p?.alternativeTitles),
    ),
    field(
      "profile.desiredPreviousTitles",
      "Gewenste eerdere functietitels",
      splitList(p?.desiredPreviousTitles),
    ),
    field(
      "profile.desiredEmployers",
      "Gewenste werkgevers",
      splitList(p?.desiredEmployers),
    ),
    field(
      "profile.alternativeSectors",
      "Alternatieve sectoren",
      splitList(p?.alternativeSectors),
    ),
    field(
      "profile.achievedResults",
      "Eerder behaalde relevante resultaten",
      p?.achievedResults,
    ),
    field(
      "profile.desiredComplexity",
      "Gewenste project- of klantcomplexiteit",
      p?.desiredComplexity,
    ),
    field(
      "profile.travelWillingness",
      "Reisbereidheid kandidaat",
      p?.travelWillingness,
    ),
  ]);

  return {
    ...base,
    internalFields,
    blockers: (p?.blockers ?? []).map((b) => ({
      id: `blocker.${b.id}`,
      description: b.description,
      kind: b.kind,
      reason: b.reason ?? "",
      discussInStage: b.discussInStage ?? "",
      recruiterNote: b.recruiterNote ?? "",
    })),
    internalMustHaves: (p?.mustHaves ?? []).map((m) => ({
      id: `mustHave.${m.id}`,
      description: m.description,
      whyNecessary: m.whyNecessary ?? "",
      howVerified: m.howVerified ?? "",
    })),
    internalPreferences: (p?.preferences ?? []).map((x) => ({
      id: `preference.${x.id}`,
      description: x.description,
      whyDesired: x.whyDesired ?? "",
    })),
    targetCompanies: v.targetCompanies.map((t) => ({
      id: `targetCompany.${t.id}`,
      name: t.companyName,
      titles: [t.desiredTitles, t.alternativeTitles].filter(Boolean).join("; "),
      priority: t.priority,
      outreachAllowed: t.outreachAllowed,
      conflict: t.accountConflict,
    })),
    channels: v.channels.map((c) => ({
      channel: c.customName || c.channel,
      inUse: c.inUse,
      persona: c.targetPersona ?? "",
      message: c.keyMessage ?? "",
    })),
    linkedInInput: compact([
      field("linkedin.primaryTitles", "Belangrijkste functietitels", splitList(li?.primaryTitles)),
      field("linkedin.alternativeTitles", "Alternatieve titels", splitList(li?.alternativeTitles)),
      field("linkedin.requiredSkills", "Vereiste skills", splitList(li?.requiredSkills)),
      field("linkedin.desiredSkills", "Gewenste skills", splitList(li?.desiredSkills)),
      field("linkedin.sectors", "Sectoren", splitList(li?.sectors)),
      field("linkedin.targetCompanies", "Targetbedrijven", splitList(li?.targetCompanies)),
      field("linkedin.regions", "Regio's", splitList(li?.regions)),
      field("linkedin.languages", "Talen", splitList(li?.languages)),
      field("linkedin.certificates", "Certificaten", splitList(li?.certificates)),
      field("linkedin.excludeKeywords", "Uitsluitwoorden", splitList(li?.excludeKeywords)),
      field("linkedin.searchBreadth", "Breedte van de search", li?.searchBreadth),
      field("linkedin.desiredCandidateCount", "Gewenst aantal kandidaten", li?.desiredCandidateCount),
      field("linkedin.outreachLanguage", "Outreachtaal", li?.outreachLanguage),
      field("linkedin.sender", "Afzender", li?.sender),
      field(
        "linkedin.mentionSalary",
        "Salaris in eerste bericht noemen",
        li?.mentionSalaryInFirstMessage,
      ),
    ]),
    sourcingHints: (p?.preferences ?? [])
      .filter((x) => x.useAsSourcingHint)
      .map((x) => x.description),
  };
}

/** Rendert een context als leesbare, compacte prompt-sectie. */
export function renderFields(title: string, fields: ContextField[]): string {
  if (!fields.length) return `${title}: (geen gegevens ingevuld)`;
  return `${title}:\n${fields
    .map((f) => `- [${f.id}] ${f.label}: ${f.value}`)
    .join("\n")}`;
}
