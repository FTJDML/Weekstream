import { prisma } from "./db";
import { Prisma } from "@prisma/client";
import { computeHealth, type HealthResult } from "./health";
import { getSettings } from "./settings";
import { isoWeekLabel, previousWeekLabel } from "./utils";

export const vacancyInclude = {
  dcs: true,
  hiringManager: true,
  recruiter: true,
  need: true,
  priority: true,
  publicationConfig: true,
  attractiveness: true,
  candidateProfile: {
    include: {
      languages: { orderBy: { sortOrder: "asc" } },
      certificates: { orderBy: { sortOrder: "asc" } },
      mustHaves: { orderBy: { sortOrder: "asc" } },
      preferences: { orderBy: { sortOrder: "asc" } },
      blockers: { orderBy: { sortOrder: "asc" } },
    },
  },
  expectations: { orderBy: { sortOrder: "asc" } },
  channels: { orderBy: { sortOrder: "asc" } },
  targetCompanies: { orderBy: { sortOrder: "asc" } },
  jobTitles: { orderBy: { sortOrder: "asc" } },
  linkedInInput: true,
  linkedInStrategy: true,
  recruiterScript: true,
  strategy: { include: { personas: { orderBy: { sortOrder: "asc" } } } },
  textBlocks: {
    orderBy: { sortOrder: "asc" },
    include: {
      standardBlock: true,
      history: { orderBy: { version: "desc" }, take: 10 },
    },
  },
  channelVariants: true,
  funnelTargets: { orderBy: { sortOrder: "asc" } },
  funnelActuals: true,
  weeklyActivities: { orderBy: { sortOrder: "asc" } },
  weeklyUpdates: { orderBy: { weekLabel: "desc" }, include: { author: true } },
  decisions: { orderBy: { createdAt: "desc" } },
  actionItems: { orderBy: { deadline: "asc" } },
  interviewStages: {
    orderBy: { sortOrder: "asc" },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  },
  scorecard: { orderBy: { sortOrder: "asc" } },
  approvals: true,
  rejections: { orderBy: { createdAt: "desc" } },
  changeLogs: { orderBy: { createdAt: "desc" }, take: 60, include: { actor: true } },
} satisfies Prisma.VacancyInclude;

export type VacancyFull = Prisma.VacancyGetPayload<{
  include: typeof vacancyInclude;
}>;

export async function getVacancyFull(id: string): Promise<VacancyFull | null> {
  return prisma.vacancy.findUnique({ where: { id }, include: vacancyInclude });
}

/** Totalen per funnelstage over alle weken. */
export function funnelTotals(v: {
  funnelActuals: { stage: string; count: number }[];
}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of v.funnelActuals) {
    out[a.stage] = (out[a.stage] ?? 0) + a.count;
  }
  return out;
}

export function funnelWeek(
  v: { funnelActuals: { stage: string; count: number; weekLabel: string }[] },
  weekLabel: string,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of v.funnelActuals) {
    if (a.weekLabel === weekLabel) out[a.stage] = (out[a.stage] ?? 0) + a.count;
  }
  return out;
}

/** Percentage funnelrealisatie t.o.v. doel op de instroomkant. */
export function funnelAttainmentPct(v: {
  funnelTargets: { stage: string; target: number }[];
  funnelActuals: { stage: string; count: number }[];
}): number | null {
  const keyStages = [
    "OUTBOUND_APPROACHED",
    "RECRUITER_SCREENS",
    "RECRUITER_QUALIFIED",
  ];
  const totals = funnelTotals(v);
  let target = 0;
  let actual = 0;
  for (const stage of keyStages) {
    const t = v.funnelTargets.find((x) => x.stage === stage)?.target ?? 0;
    target += t;
    actual += totals[stage] ?? 0;
  }
  if (target === 0) return null;
  return Math.round((actual / target) * 100);
}

export async function healthFor(v: VacancyFull): Promise<HealthResult> {
  const settings = await getSettings();
  return healthForSync(v, settings);
}

export function healthForSync(
  v: VacancyFull,
  settings: Awaited<ReturnType<typeof getSettings>>,
): HealthResult {
  const totals = funnelTotals(v);
  const lastWeek = previousWeekLabel(isoWeekLabel());
  const lastWeekActuals = funnelWeek(v, lastWeek);
  const now = new Date();

  return computeHealth(
    {
      status: v.status,
      healthOverride: v.healthOverride,
      hires: v.need?.hires ?? 1,
      desiredStartDate: v.need?.desiredStartDate ?? null,
      lastUpdateAt: v.weeklyUpdates[0]?.submittedAt ?? null,
      overdueActions: v.actionItems.filter(
        (a) => a.status === "OPEN" && a.deadline && a.deadline < now,
      ).length,
      qualifiedCandidates:
        (totals.RECRUITER_QUALIFIED ?? 0) + (totals.POSITIVE_RESPONSES ?? 0),
      sourcingActivityLastWeek:
        (lastWeekActuals.OUTBOUND_APPROACHED ?? 0) +
        (lastWeekActuals.OUTBOUND_PROFILES_REVIEWED ?? 0),
      funnelAttainmentPct: funnelAttainmentPct(v),
      missingHiringManagerFeedback: v.weeklyUpdates.some(
        (u) =>
          !!u.biggestBottleneck &&
          /feedback/i.test(u.biggestBottleneck) &&
          u.weekLabel === lastWeek,
      ),
    },
    settings,
  );
}

/** Oudste openstaande actie in dagen — proxy voor "oudste kandidaat zonder actie". */
export function oldestNoActionDays(v: VacancyFull): number | null {
  const explicit = v.weeklyUpdates[0]?.oldestCandidateNoActionDays;
  if (explicit != null) return explicit;
  const open = v.actionItems.filter((a) => a.status === "OPEN");
  if (!open.length) return null;
  const oldest = open.reduce(
    (min, a) => (a.createdAt < min ? a.createdAt : min),
    open[0].createdAt,
  );
  return Math.round((Date.now() - oldest.getTime()) / 86_400_000);
}
