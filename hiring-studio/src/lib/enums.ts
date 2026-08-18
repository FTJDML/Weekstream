import { z } from "zod";

/**
 * Alle enums leven in de applicatielaag (String-kolommen in de database) zodat
 * de Prisma-provider zonder migratiepijn van SQLite naar PostgreSQL kan.
 * Elke enum heeft: (1) een Zod-schema voor validatie en (2) Nederlandse labels.
 */

function labelled<T extends readonly [string, ...string[]]>(
  values: T,
  labels: Record<T[number], string>,
) {
  return {
    values,
    schema: z.enum(values),
    labels,
    label: (v: string) => labels[v as T[number]] ?? v,
    options: values.map((v) => ({ value: v, label: labels[v as T[number]] })),
  };
}

export const Role = labelled(["VP", "DCS", "RECRUITER", "ADMIN"] as const, {
  VP: "VP",
  DCS: "DCS / hiring manager",
  RECRUITER: "Recruiter",
  ADMIN: "Recruitmentlead / beheerder",
});

export const Visibility = labelled(["PUBLIC", "INTERNAL"] as const, {
  PUBLIC: "Publiek",
  INTERNAL: "Intern",
});

export const Importance = labelled(
  ["MUST_HAVE", "PREFERENCE", "SOURCING_HINT"] as const,
  {
    MUST_HAVE: "Must-have",
    PREFERENCE: "Voorkeur",
    SOURCING_HINT: "Sourcinghint",
  },
);

export const PriorityLevel = labelled(
  ["P1_CRITICAL", "P2_HIGH", "P3_STANDARD", "P4_PIPELINE"] as const,
  {
    P1_CRITICAL: "P1 — Kritiek",
    P2_HIGH: "P2 — Hoog",
    P3_STANDARD: "P3 — Standaard",
    P4_PIPELINE: "P4 — Pipeline",
  },
);

export const PriorityShort: Record<string, string> = {
  P1_CRITICAL: "P1",
  P2_HIGH: "P2",
  P3_STANDARD: "P3",
  P4_PIPELINE: "P4",
};

export const Health = labelled(
  ["ON_TRACK", "AT_RISK", "OFF_TRACK", "ON_HOLD"] as const,
  {
    ON_TRACK: "On track",
    AT_RISK: "At risk",
    OFF_TRACK: "Off track",
    ON_HOLD: "On hold",
  },
);

export const TextSource = labelled(
  ["AI", "STANDARD", "STANDARD_PLUS_CUSTOM", "CUSTOM"] as const,
  {
    AI: "AI",
    STANDARD: "Standaard",
    STANDARD_PLUS_CUSTOM: "Standaard + custom",
    CUSTOM: "Volledig custom",
  },
);

export const TextStatus = labelled(
  ["MISSING", "GENERATED", "EDITED", "STALE", "APPROVED", "LOCKED"] as const,
  {
    MISSING: "Ontbreekt",
    GENERATED: "Gegenereerd",
    EDITED: "Handmatig aangepast",
    STALE: "Opnieuw controleren",
    APPROVED: "Goedgekeurd",
    LOCKED: "Vergrendeld",
  },
);

export const VacancyStatus = labelled(
  [
    "CONCEPT",
    "INTAKE_INCOMPLETE",
    "READY_FOR_REVIEW",
    "TEXT_IN_REVIEW",
    "STRATEGY_IN_REVIEW",
    "READY_TO_PUBLISH",
    "ACTIVE",
    "INTERVIEWING",
    "OFFER",
    "ON_HOLD",
    "CLOSED",
  ] as const,
  {
    CONCEPT: "Concept",
    INTAKE_INCOMPLETE: "Intake incompleet",
    READY_FOR_REVIEW: "Klaar voor review",
    TEXT_IN_REVIEW: "Tekst in review",
    STRATEGY_IN_REVIEW: "Strategie in review",
    READY_TO_PUBLISH: "Klaar voor publicatie",
    ACTIVE: "Actief",
    INTERVIEWING: "Interviewfase",
    OFFER: "Offerfase",
    ON_HOLD: "On hold",
    CLOSED: "Gesloten",
  },
);

/** Statussen waarin een vacature als "levend" meetelt op het dashboard. */
export const OPEN_STATUSES = [
  "ACTIVE",
  "INTERVIEWING",
  "OFFER",
  "READY_TO_PUBLISH",
] as const;

export const Seniority = labelled(
  ["JUNIOR", "MEDIOR", "SENIOR", "LEAD", "PRINCIPAL", "MANAGER"] as const,
  {
    JUNIOR: "Junior",
    MEDIOR: "Medior",
    SENIOR: "Senior",
    LEAD: "Lead",
    PRINCIPAL: "Principal",
    MANAGER: "Manager",
  },
);

export const NewOrReplace = labelled(["NEW", "REPLACEMENT"] as const, {
  NEW: "Nieuwe functie",
  REPLACEMENT: "Vervanging",
});

export const ContractType = labelled(
  ["PERMANENT", "FIXED_TERM", "INTERNSHIP", "TRAINEE"] as const,
  {
    PERMANENT: "Vast contract",
    FIXED_TERM: "Tijdelijk contract",
    INTERNSHIP: "Stage",
    TRAINEE: "Traineeship",
  },
);

export const WorkModel = labelled(["HYBRID", "REMOTE", "ONSITE"] as const, {
  HYBRID: "Hybride",
  REMOTE: "Remote",
  ONSITE: "On-site",
});

export const CefrLevel = labelled(
  ["A1", "A2", "B1", "B2", "C1", "C2"] as const,
  { A1: "A1", A2: "A2", B1: "B1", B2: "B2", C1: "C1", C2: "C2" },
);

export const BlockerKind = labelled(
  ["HARD_BLOCKER", "REVIEW_POINT"] as const,
  { HARD_BLOCKER: "Harde blocker", REVIEW_POINT: "Reviewpunt" },
);

export const RankPriority = labelled(["HIGH", "MEDIUM", "LOW"] as const, {
  HIGH: "Hoog",
  MEDIUM: "Midden",
  LOW: "Laag",
});

export const ChannelType = labelled(
  [
    "CGI_WEBSITE",
    "LINKEDIN_JOB",
    "LINKEDIN_RECRUITER",
    "REFERRAL",
    "AGENCY",
    "SPECIALIST_PLATFORM",
    "GENERAL_JOB_PLATFORM",
    "EVENT_COMMUNITY",
    "ADVERTISING",
    "CUSTOM",
  ] as const,
  {
    CGI_WEBSITE: "CGI-website",
    LINKEDIN_JOB: "LinkedIn-vacature",
    LINKEDIN_RECRUITER: "LinkedIn Recruiter",
    REFERRAL: "Referral",
    AGENCY: "Recruitmentbureau",
    SPECIALIST_PLATFORM: "Specialistisch platform",
    GENERAL_JOB_PLATFORM: "Algemeen vacatureplatform",
    EVENT_COMMUNITY: "Event of community",
    ADVERTISING: "Advertentie",
    CUSTOM: "Custom kanaal",
  },
);

export const OutputChannel = labelled(
  [
    "WEBSITE",
    "LINKEDIN_JOB",
    "LINKEDIN_POST",
    "REFERRAL",
    "JOB_PLATFORM",
  ] as const,
  {
    WEBSITE: "Websiteversie",
    LINKEDIN_JOB: "LinkedIn-vacature",
    LINKEDIN_POST: "LinkedIn-post",
    REFERRAL: "Referraltekst",
    JOB_PLATFORM: "Recruitmentplatform",
  },
);

export const OutputLanguage = labelled(["NL", "EN", "BOTH"] as const, {
  NL: "Nederlands",
  EN: "Engels",
  BOTH: "Beide",
});

export const ContentLanguage = labelled(["NL", "EN"] as const, {
  NL: "Nederlands",
  EN: "Engels",
});

export const Tone = labelled(
  ["BUSINESS", "PERSONAL", "ENERGETIC"] as const,
  { BUSINESS: "Zakelijk", PERSONAL: "Persoonlijk", ENERGETIC: "Energiek" },
);

export const Length = labelled(["SHORT", "NORMAL", "EXTENSIVE"] as const, {
  SHORT: "Kort",
  NORMAL: "Normaal",
  EXTENSIVE: "Uitgebreid",
});

export const SearchBreadth = labelled(
  ["NARROW", "BALANCED", "BROAD"] as const,
  { NARROW: "Smal", BALANCED: "Gebalanceerd", BROAD: "Breed" },
);

export const PersonaKind = labelled(
  ["DIRECT", "ADJACENT", "POTENTIAL"] as const,
  {
    DIRECT: "Directe match",
    ADJACENT: "Aangrenzende match",
    POTENTIAL: "Potentiële match",
  },
);

export const FunnelStage = labelled(
  [
    "INBOUND_APPLICATIONS",
    "RECRUITER_REVIEWED",
    "RECRUITER_QUALIFIED",
    "OUTBOUND_PROFILES_REVIEWED",
    "OUTBOUND_APPROACHED",
    "RESPONSES",
    "POSITIVE_RESPONSES",
    "RECRUITER_SCREENS",
    "HM_INTERVIEWS",
    "DEEP_DIVE_OR_CASE",
    "FINAL_CANDIDATES",
    "OFFERS",
    "OFFERS_ACCEPTED",
    "HIRES",
  ] as const,
  {
    INBOUND_APPLICATIONS: "Inbound sollicitaties",
    RECRUITER_REVIEWED: "Door recruiter beoordeeld",
    RECRUITER_QUALIFIED: "Recruiter-qualified",
    OUTBOUND_PROFILES_REVIEWED: "Outbound profielen beoordeeld",
    OUTBOUND_APPROACHED: "Outbound benaderd",
    RESPONSES: "Reacties",
    POSITIVE_RESPONSES: "Positieve reacties",
    RECRUITER_SCREENS: "Recruiterscreens",
    HM_INTERVIEWS: "Hiring-managerinterviews",
    DEEP_DIVE_OR_CASE: "Verdiepend gesprek of case",
    FINAL_CANDIDATES: "Finale kandidaten",
    OFFERS: "Aanbiedingen",
    OFFERS_ACCEPTED: "Geaccepteerde aanbiedingen",
    HIRES: "Hires",
  },
);

export const RejectionReason = labelled(
  [
    "INSUFFICIENT_DUTCH",
    "SPONSORSHIP_NEEDED",
    "LOCATION_TRAVEL_MISMATCH",
    "INSUFFICIENT_RELEVANT_EXPERIENCE",
    "INSUFFICIENT_SENIORITY",
    "SALARY_EXPECTATION",
    "AVAILABILITY",
    "ROLE_CONTENT",
    "CANDIDATE_WITHDREW",
    "OTHER",
  ] as const,
  {
    INSUFFICIENT_DUTCH: "Onvoldoende Nederlands",
    SPONSORSHIP_NEEDED: "Sponsorship nodig, niet beschikbaar",
    LOCATION_TRAVEL_MISMATCH: "Niet passend bij locatie of reisverwachting",
    INSUFFICIENT_RELEVANT_EXPERIENCE: "Onvoldoende relevante ervaring",
    INSUFFICIENT_SENIORITY: "Onvoldoende senioriteitsniveau",
    SALARY_EXPECTATION: "Salarisverwachting",
    AVAILABILITY: "Beschikbaarheid",
    ROLE_CONTENT: "Functie-inhoud",
    CANDIDATE_WITHDREW: "Kandidaat heeft zich teruggetrokken",
    OTHER: "Anders",
  },
);

export const ApprovalScope = labelled(
  [
    "CONTENT_AND_PROFILE",
    "VACANCY_TEXT",
    "RECRUITMENT_STRATEGY",
    "LINKEDIN_STRATEGY",
    "PRIORITY_P1",
    "STANDARD_TEXTS",
  ] as const,
  {
    CONTENT_AND_PROFILE: "Inhoud en kandidaatprofiel (DCS/hiring manager)",
    VACANCY_TEXT: "Vacaturetekst (recruiter)",
    RECRUITMENT_STRATEGY: "Recruitmentstrategie (recruiter)",
    LINKEDIN_STRATEGY: "LinkedIn-strategie (recruiter)",
    PRIORITY_P1: "P1-prioriteit (VP)",
    STANDARD_TEXTS: "Standaardteksten en arbeidsvoorwaarden (beheerder/HR)",
  },
);

export const ApprovalStatus = labelled(
  ["PENDING", "APPROVED", "REJECTED"] as const,
  { PENDING: "In afwachting", APPROVED: "Goedgekeurd", REJECTED: "Afgewezen" },
);

export const DecisionStatus = labelled(
  ["OPEN", "DECIDED", "PARKED"] as const,
  { OPEN: "Open", DECIDED: "Besloten", PARKED: "Geparkeerd" },
);

export const ActionStatus = labelled(
  ["OPEN", "DONE", "CANCELLED"] as const,
  { OPEN: "Open", DONE: "Afgerond", CANCELLED: "Vervallen" },
);

export const ScorecardVerdict = labelled(
  [
    "SUFFICIENT_EVIDENCE",
    "PARTIAL_EVIDENCE",
    "INSUFFICIENT_EVIDENCE",
    "TO_INVESTIGATE",
  ] as const,
  {
    SUFFICIENT_EVIDENCE: "Voldoende bewijs",
    PARTIAL_EVIDENCE: "Gedeeltelijk bewijs",
    INSUFFICIENT_EVIDENCE: "Onvoldoende bewijs",
    TO_INVESTIGATE: "Nog te onderzoeken",
  },
);

export const ScorecardAdvice = labelled(
  ["PROCEED", "DISCUSS", "DO_NOT_PROCEED"] as const,
  { PROCEED: "Door", DISCUSS: "Bespreken", DO_NOT_PROCEED: "Niet door" },
);

// ---------------------------------------------------------------------------
// Vacaturetekst — vaste blokvolgorde uit het CGI-template
// ---------------------------------------------------------------------------

export const TextBlockKey = labelled(
  [
    "CONDITIONAL_NOTICE",
    "PITCH",
    "YOUR_ROLE_IN_OUR_TEAM",
    "HOW_YOU_STRENGTHEN_TEAM",
    "WHAT_YOU_BRING",
    "NICE_TO_HAVE",
    "WHAT_WE_OFFER_IN_THIS_ROLE",
    "WHERE_YOU_LAND",
    "AI_FUTUREPROOF",
    "WHY_CGI_RETAIL",
    "BENEFITS",
    "APPLY_AND_CONTACT",
    "ACQUISITION_NOTICE",
  ] as const,
  {
    CONDITIONAL_NOTICE: "Voorwaardelijke notice",
    PITCH: "Trigger / pitch",
    YOUR_ROLE_IN_OUR_TEAM: "Jouw rol in ons team",
    HOW_YOU_STRENGTHEN_TEAM: "Hoe jij ons team versterkt",
    WHAT_YOU_BRING: "Dit breng je mee",
    NICE_TO_HAVE: "Daarnaast zien we graag",
    WHAT_WE_OFFER_IN_THIS_ROLE: "Wat bieden wij jou in deze rol?",
    WHERE_YOU_LAND: "Waar kom je terecht?",
    AI_FUTUREPROOF: "AI & Futureproof",
    WHY_CGI_RETAIL: "Waarom CGI Retail & Consumer Services?",
    BENEFITS: "Arbeidsvoorwaarden",
    APPLY_AND_CONTACT: "Solliciteren en contact",
    ACQUISITION_NOTICE: "Acquisitietekst",
  },
);

/** Vaste vacaturevolgorde met per blok de standaard-besturing. */
export type BlockSpec = {
  key: (typeof TextBlockKey.values)[number];
  order: number;
  defaultSource: (typeof TextSource.values)[number];
  /** Standaardtekstblok-ID uit de CGI-bibliotheek (indien van toepassing). */
  standardBlockId?: string;
  optional?: boolean;
  /** Welke intake-velden dit blok voeden — basis voor stale-markering. */
  sourceFields: string[];
  hint?: string;
};

export const BLOCK_SPECS: BlockSpec[] = [
  {
    key: "CONDITIONAL_NOTICE",
    order: 1,
    defaultSource: "STANDARD",
    standardBlockId: "CGI-STD-LANGUAGE-NOTICE",
    sourceFields: ["profile.languages", "profile.sponsorshipAvailable"],
    hint: "Taal- en screeningnotice; beheerd standaardblok.",
  },
  {
    key: "PITCH",
    order: 2,
    defaultSource: "AI",
    sourceFields: [
      "need.publicTitle",
      "need.location",
      "need.workModel",
      "expectations",
      "attractiveness.differentiator",
    ],
  },
  {
    key: "YOUR_ROLE_IN_OUR_TEAM",
    order: 3,
    defaultSource: "AI",
    sourceFields: ["expectations", "need.whyNeeded", "need.seniority"],
  },
  {
    key: "HOW_YOU_STRENGTHEN_TEAM",
    order: 4,
    defaultSource: "AI",
    sourceFields: ["expectations", "need.impactIfUnfilled"],
  },
  {
    key: "WHAT_YOU_BRING",
    order: 5,
    defaultSource: "AI",
    sourceFields: [
      "profile.mustHaves",
      "profile.languages",
      "profile.education",
      "profile.experience",
      "profile.certificates",
    ],
  },
  {
    key: "NICE_TO_HAVE",
    order: 6,
    defaultSource: "AI",
    sourceFields: ["profile.preferences", "profile.certificates"],
  },
  {
    key: "WHAT_WE_OFFER_IN_THIS_ROLE",
    order: 7,
    defaultSource: "AI",
    sourceFields: ["attractiveness"],
  },
  {
    key: "WHERE_YOU_LAND",
    order: 8,
    defaultSource: "STANDARD_PLUS_CUSTOM",
    standardBlockId: "CGI-STD-TEAM-RETAIL-CONSULTING",
    sourceFields: ["need.businessUnit", "attractiveness.clientEnvironment"],
  },
  {
    key: "AI_FUTUREPROOF",
    order: 9,
    defaultSource: "AI",
    optional: true,
    sourceFields: ["attractiveness.technologies"],
  },
  {
    key: "WHY_CGI_RETAIL",
    order: 10,
    defaultSource: "STANDARD",
    standardBlockId: "CGI-STD-WHY-RCS",
    sourceFields: [],
  },
  {
    key: "BENEFITS",
    order: 11,
    defaultSource: "STANDARD",
    standardBlockId: "CGI-STD-BENEFITS-FULL",
    sourceFields: [],
  },
  {
    key: "APPLY_AND_CONTACT",
    order: 12,
    defaultSource: "STANDARD_PLUS_CUSTOM",
    standardBlockId: "CGI-STD-CONTACT",
    sourceFields: ["publication.mentionRecruiter", "vacancy.recruiter"],
  },
  {
    key: "ACQUISITION_NOTICE",
    order: 13,
    defaultSource: "STANDARD",
    standardBlockId: "CGI-STD-ACQUISITION",
    sourceFields: [],
  },
];

export const AI_BLOCK_KEYS = BLOCK_SPECS.filter(
  (b) => b.defaultSource === "AI" || b.defaultSource === "STANDARD_PLUS_CUSTOM",
).map((b) => b.key);

/** Omgekeerde index: welk bronveld raakt welke tekstblokken. */
export const SOURCE_FIELD_TO_BLOCKS: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const spec of BLOCK_SPECS) {
    for (const f of spec.sourceFields) {
      map[f] = map[f] ?? [];
      map[f].push(spec.key);
    }
  }
  return map;
})();
