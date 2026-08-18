import type { VacancyFull } from "./vacancy";

export type ReadinessItem = {
  key: string;
  label: string;
  ok: boolean;
  detail?: string;
  /** Naar welke tab moet de gebruiker om dit op te lossen. */
  tab?: string;
};

/**
 * Definition of Ready — een vacature mag pas naar "Klaar voor publicatie"
 * wanneer alle punten hieronder groen zijn.
 */
export function definitionOfReady(v: VacancyFull): ReadinessItem[] {
  const p = v.candidateProfile;
  const mustHaves = p?.mustHaves ?? [];
  const langs = p?.languages ?? [];
  const textBlocks = v.textBlocks.filter((b) => b.include);
  const textApproved =
    textBlocks.length > 0 &&
    textBlocks.every((b) => b.status === "APPROVED" || b.status === "LOCKED");

  const items: ReadinessItem[] = [
    {
      key: "owner",
      label: "Eigenaar en hiring manager zijn ingevuld",
      ok: !!v.hiringManagerId && !!v.dcsId,
      detail: !v.hiringManagerId ? "Hiring manager ontbreekt" : undefined,
      tab: "vacaturebehoefte",
    },
    {
      key: "priority",
      label: "Prioriteit is vastgesteld",
      ok: !!v.priority?.level && !!v.priority?.reason,
      detail: !v.priority?.reason ? "Reden voor prioriteit ontbreekt" : undefined,
      tab: "vacaturebehoefte",
    },
    {
      key: "vpApproval",
      label: "P1 is goedgekeurd door de VP (indien P1)",
      ok:
        v.priority?.level !== "P1_CRITICAL" || v.priority?.vpApproved === true,
      detail:
        v.priority?.level === "P1_CRITICAL" && !v.priority?.vpApproved
          ? "P1 vereist VP-goedkeuring"
          : undefined,
      tab: "goedkeuringen",
    },
    {
      key: "startDate",
      label: "Startdatum is bekend",
      ok: !!v.need?.desiredStartDate,
      tab: "vacaturebehoefte",
    },
    {
      key: "salary",
      label: "Salarisrange is bekend",
      ok: !!v.need?.salaryMin && !!v.need?.salaryMax,
      tab: "vacaturebehoefte",
    },
    {
      key: "mustHaves",
      label: "Maximaal vijf must-haves zijn vastgesteld",
      ok: mustHaves.length > 0 && mustHaves.length <= 5,
      detail:
        mustHaves.length === 0
          ? "Nog geen must-haves"
          : mustHaves.length > 5
            ? `${mustHaves.length} must-haves — maximaal 5 toegestaan`
            : undefined,
      tab: "kandidaatprofiel",
    },
    {
      key: "languagePolicy",
      label: "Taal, locatie en sponsorshipbeleid zijn ingevuld",
      // Het sponsorshipbeleid is een aan/uit-keuze en heeft dus altijd een
      // waarde; getoetst wordt of het kandidaatprofiel bestaat en of de
      // taalvereiste en de standplaats zijn vastgelegd.
      ok: !!p && langs.length > 0 && !!v.need?.location,
      detail: !p
        ? "Kandidaatprofiel is nog niet ingevuld"
        : !langs.length
          ? "Geen taalvereiste vastgelegd"
          : !v.need?.location
            ? "Standplaats ontbreekt"
            : undefined,
      tab: "kandidaatprofiel",
    },
    {
      key: "text",
      label: "Vacaturetekst is goedgekeurd",
      ok: textApproved,
      detail: textApproved
        ? undefined
        : `${textBlocks.filter((b) => b.status !== "APPROVED" && b.status !== "LOCKED").length} blok(ken) nog niet goedgekeurd`,
      tab: "vacaturetekst",
    },
    {
      key: "recruiter",
      label: "Recruiter is toegewezen",
      ok: !!v.recruiterId,
      tab: "vacaturebehoefte",
    },
    {
      key: "strategy",
      label: "Recruitmentstrategie is gegenereerd en goedgekeurd",
      ok:
        !!v.strategy &&
        (v.strategy.status === "APPROVED" || !!v.strategy.approvedAt),
      detail: !v.strategy
        ? "Nog niet gegenereerd"
        : v.strategy.approvedAt
          ? undefined
          : "Nog niet goedgekeurd",
      tab: "recruitmentstrategie",
    },
    {
      key: "linkedin",
      label: "LinkedIn-strategie is beschikbaar",
      ok: !!v.linkedInStrategy && v.linkedInStrategy.status !== "MISSING",
      tab: "linkedin-strategie",
    },
    {
      key: "interview",
      label: "Interviewproces is vastgelegd",
      ok: v.interviewStages.length > 0,
      tab: "recruitmentstrategie",
    },
    {
      key: "weeklyTargets",
      label: "Wekelijkse doelen zijn ingesteld",
      ok: v.weeklyActivities.length > 0 && v.funnelTargets.length > 0,
      detail:
        v.funnelTargets.length === 0 ? "Funneldoelen ontbreken" : undefined,
      tab: "weekly-execution",
    },
  ];

  return items;
}

export function isReadyToPublish(v: VacancyFull): boolean {
  return definitionOfReady(v).every((i) => i.ok);
}

export function readinessScore(v: VacancyFull): { done: number; total: number } {
  const items = definitionOfReady(v);
  return { done: items.filter((i) => i.ok).length, total: items.length };
}

/** Voortgang per intakemodule, voor de voortgangsindicator. */
export function moduleProgress(v: VacancyFull) {
  const need = v.need;
  const needFields = [
    need?.hires,
    need?.seniority,
    need?.desiredStartDate,
    need?.salaryMin,
    need?.contractType,
    need?.location,
    need?.workModel,
    need?.whyNeeded,
    need?.impactIfUnfilled,
  ];
  const p = v.candidateProfile;
  const profileFields = [
    p?.desiredRegion,
    (p?.languages.length ?? 0) > 0 ? "x" : null,
    (p?.mustHaves.length ?? 0) > 0 ? "x" : null,
    (p?.preferences.length ?? 0) > 0 ? "x" : null,
    p?.minYearsExperience,
    p?.desiredSectors,
  ];
  const approachFields = [
    v.channels.some((c) => c.inUse) ? "x" : null,
    v.targetCompanies.length ? "x" : null,
    v.linkedInInput?.primaryTitles,
    v.linkedInInput?.requiredSkills,
  ];
  const textFields = [
    v.expectations.length ? "x" : null,
    v.attractiveness?.whatToBuild,
    v.textBlocks.filter((b) => b.include && b.content).length ? "x" : null,
  ];

  const pct = (arr: unknown[]) =>
    Math.round(
      (arr.filter((x) => x !== null && x !== undefined && x !== "").length /
        arr.length) *
        100,
    );

  return {
    need: pct(needFields),
    profile: pct(profileFields),
    approach: pct(approachFields),
    text: pct(textFields),
    strategy: v.strategy ? (v.strategy.approvedAt ? 100 : 60) : 0,
    linkedin: v.linkedInStrategy ? 100 : 0,
    weekly:
      v.funnelTargets.length && v.weeklyActivities.length
        ? 100
        : v.funnelTargets.length || v.weeklyActivities.length
          ? 50
          : 0,
  };
}
