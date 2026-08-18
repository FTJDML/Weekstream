import { z } from "zod";

/**
 * Alle AI-uitvoer is gestructureerde JSON per module. Er wordt nooit één
 * grote vrije tekst geretourneerd: elk onderdeel heeft `content`,
 * `sourceFieldIds` (herleidbaarheid) en `warnings` (ontbrekende informatie).
 */

export const aiSectionSchema = z.object({
  content: z.string(),
  sourceFieldIds: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
});
export type AiSection = z.infer<typeof aiSectionSchema>;

// --- Vacaturetekst ---------------------------------------------------------

export const textBlockResultSchema = z.object({
  blockKey: z.string(),
  content: z.string(),
  sourceFieldIds: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
});
export type TextBlockResult = z.infer<typeof textBlockResultSchema>;

export const vacancyTextResultSchema = z.object({
  blocks: z.array(textBlockResultSchema),
});
export type VacancyTextResult = z.infer<typeof vacancyTextResultSchema>;

export const channelVariantResultSchema = z.object({
  channel: z.string(),
  content: z.string(),
  warnings: z.array(z.string()).default([]),
});
export type ChannelVariantResult = z.infer<typeof channelVariantResultSchema>;

// --- Recruitmentstrategie -------------------------------------------------

export const personaSchema = z.object({
  kind: z.enum(["DIRECT", "ADJACENT", "POTENTIAL"]),
  name: z.string(),
  titles: z.array(z.string()).default([]),
  employers: z.array(z.string()).default([]),
  experience: z.string().default(""),
  coreSkills: z.array(z.string()).default([]),
  switchMotivation: z.string().default(""),
  cgiProposition: z.string().default(""),
  transferableSkills: z.string().default(""),
  mayLack: z.string().default(""),
  learnableFast: z.string().default(""),
  whySuccessful: z.string().default(""),
});
export type PersonaResult = z.infer<typeof personaSchema>;

export const strategyResultSchema = z.object({
  strategyCard: z.object({
    roleCore: z.string(),
    idealCandidate: z.string(),
    minimumAcceptable: z.string(),
    keyLanguageRequirement: z.string(),
    workRightPolicy: z.string(),
    locationExpectation: z.string(),
    salaryRangeText: z.string(),
    biggestRisk: z.string(),
  }),
  personas: z.array(personaSchema),
  channelPlan: z.array(
    z.object({
      channel: z.string(),
      targetPersona: z.string(),
      purpose: z.string(),
      weeklyActivity: z.string(),
      owner: z.string(),
      keyMessage: z.string(),
      evaluationMoment: z.string(),
      stopAdjustScaleRule: z.string(),
    }),
  ),
  weeklyActivities: z.array(
    z.object({
      activity: z.string(),
      targetPerWeek: z.number().int().min(0),
      owner: z.string().default(""),
      note: z.string().default(""),
    }),
  ),
  riskPlan: z.object({
    marketRisk: z.string(),
    processRisk: z.string(),
    candidateRisk: z.string(),
    firstCriterionToRevisit: z.string(),
    alternativeSector: z.string(),
    alternativeTitle: z.string(),
    extraChannel: z.string(),
  }),
  warnings: z.array(z.string()).default([]),
});
export type StrategyResult = z.infer<typeof strategyResultSchema>;

// --- LinkedIn Recruiter-strategie -----------------------------------------

export const linkedInSearchSchema = z.object({
  variant: z.enum(["BROAD", "TARGETED", "ALTERNATIVE"]),
  name: z.string(),
  goal: z.string(),
  filters: z.object({
    jobTitles: z.array(z.string()).default([]),
    skills: z.array(z.string()).default([]),
    industries: z.array(z.string()).default([]),
    companies: z.array(z.string()).default([]),
    locations: z.array(z.string()).default([]),
    languages: z.array(z.string()).default([]),
    yearsInCurrentRole: z.string().default(""),
    excludeKeywords: z.array(z.string()).default([]),
  }),
  boolean: z.string(),
  expectedVolume: z.string().default(""),
  expectedFalsePositives: z.array(z.string()).default([]),
  manualChecks: z.array(z.string()).default([]),
});
export type LinkedInSearch = z.infer<typeof linkedInSearchSchema>;

export const linkedInStrategyResultSchema = z.object({
  audienceSummary: z.string(),
  personas: z.array(personaSchema),
  primaryTitles: z.array(z.string()).default([]),
  alternativeTitles: z.array(z.string()).default([]),
  skills: z.array(z.string()).default([]),
  sectors: z.array(z.string()).default([]),
  targetCompanies: z.array(z.string()).default([]),
  regions: z.array(z.string()).default([]),
  languages: z.array(z.string()).default([]),
  certificates: z.array(z.string()).default([]),
  searches: z.array(linkedInSearchSchema),
  searchOrder: z.array(z.string()).default([]),
  outreach: z.object({
    first: z.object({ subject: z.string(), body: z.string() }),
    followUp1: z.object({ timing: z.string(), body: z.string() }),
    followUp2: z.object({ timing: z.string(), body: z.string() }),
  }),
  whyAttractive: z.array(z.string()).default([]),
  kpis: z.array(z.object({ metric: z.string(), target: z.string() })).default([]),
  evaluationMoment: z.string().default(""),
  adjustmentsIfUnderperforming: z.array(z.string()).default([]),
  suggestedExtraTitles: z.array(z.string()).default([]),
  suggestedExtraCompanies: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
});
export type LinkedInStrategyResult = z.infer<
  typeof linkedInStrategyResultSchema
>;

// --- Recruiter-gespreksleidraad ------------------------------------------

export const scriptSectionSchema = z.object({
  title: z.string(),
  minutes: z.number().int().min(0).default(5),
  intro: z.string().default(""),
  /** Onderwerpen die de recruiter handmatig bespreekt (geen AI-beslissing). */
  manualCheckpoints: z.array(z.string()).default([]),
  questions: z
    .array(
      z.object({
        question: z.string(),
        rationale: z.string().default(""),
        language: z.enum(["NL", "EN"]).default("NL"),
        derivedFrom: z.string().default(""),
      }),
    )
    .default([]),
});

export const recruiterScriptResultSchema = z.object({
  totalMinutes: z.number().int().min(0).default(30),
  sections: z.array(scriptSectionSchema),
  scorecardCriteria: z.array(
    z.object({ criterion: z.string(), origin: z.string().default("") }),
  ),
  warnings: z.array(z.string()).default([]),
});
export type RecruiterScriptResult = z.infer<
  typeof recruiterScriptResultSchema
>;
