import { prisma } from "./db";
import { getSettings } from "./settings";
import { healthForSync, funnelTotals, oldestNoActionDays, vacancyInclude } from "./vacancy";
import type { VacancyFull } from "./vacancy";
import { isoWeekLabel, previousWeekLabel } from "./utils";
import { OPEN_STATUSES } from "./enums";

export type VacancyRow = {
  id: string;
  internalId: string;
  publicTitle: string;
  businessUnit: string | null;
  status: string;
  priority: string | null;
  priorityReason: string | null;
  vpApproved: boolean;
  health: string;
  healthReasons: string[];
  hires: number;
  desiredStartDate: Date | null;
  recruiter: string | null;
  recruiterId: string | null;
  hiringManager: string | null;
  hiringManagerId: string | null;
  funnel: Record<string, number>;
  funnelLastWeek: Record<string, number>;
  lastUpdate: Date | null;
  decisionNeeded: string | null;
  nextAction: string | null;
  nextActionOwner: string | null;
  nextActionDeadline: Date | null;
  bottleneck: string | null;
  oldestNoActionDays: number | null;
  openDecisions: number;
  overdueActions: number;
};

export type VacancyFilters = {
  priority?: string;
  health?: string;
  businessUnit?: string;
  recruiterId?: string;
  hiringManagerId?: string;
  status?: string;
  startMonth?: string; // YYYY-MM
  q?: string;
};

function toRow(v: VacancyFull, settings: Awaited<ReturnType<typeof getSettings>>): VacancyRow {
  const health = healthForSync(v, settings);
  const now = new Date();
  const lastWeek = previousWeekLabel(isoWeekLabel());
  const latest = v.weeklyUpdates[0] ?? null;
  const openActions = v.actionItems.filter((a) => a.status === "OPEN");
  const next = openActions[0] ?? null;

  const funnelLastWeek: Record<string, number> = {};
  for (const a of v.funnelActuals) {
    if (a.weekLabel === lastWeek)
      funnelLastWeek[a.stage] = (funnelLastWeek[a.stage] ?? 0) + a.count;
  }

  return {
    id: v.id,
    internalId: v.internalId,
    publicTitle: v.publicTitle,
    businessUnit: v.businessUnit,
    status: v.status,
    priority: v.priority?.level ?? null,
    priorityReason: v.priority?.reason ?? null,
    vpApproved: v.priority?.vpApproved ?? false,
    health: health.health,
    healthReasons: health.reasons,
    hires: v.need?.hires ?? 1,
    desiredStartDate: v.need?.desiredStartDate ?? null,
    recruiter: v.recruiter?.name ?? null,
    recruiterId: v.recruiterId,
    hiringManager: v.hiringManager?.name ?? null,
    hiringManagerId: v.hiringManagerId,
    funnel: funnelTotals(v),
    funnelLastWeek,
    lastUpdate: latest?.submittedAt ?? null,
    decisionNeeded:
      v.decisions.find((d) => d.status === "OPEN")?.topic ??
      latest?.decisionNeeded ??
      null,
    nextAction: next?.action ?? latest?.nextWeekActions ?? null,
    nextActionOwner: next?.owner ?? latest?.owner ?? null,
    nextActionDeadline: next?.deadline ?? latest?.deadline ?? null,
    bottleneck: latest?.biggestBottleneck ?? null,
    oldestNoActionDays: oldestNoActionDays(v),
    openDecisions: v.decisions.filter((d) => d.status === "OPEN").length,
    overdueActions: openActions.filter((a) => a.deadline && a.deadline < now)
      .length,
  };
}

const PRIORITY_ORDER: Record<string, number> = {
  P1_CRITICAL: 0,
  P2_HIGH: 1,
  P3_STANDARD: 2,
  P4_PIPELINE: 3,
};

const HEALTH_ORDER: Record<string, number> = {
  OFF_TRACK: 0,
  AT_RISK: 1,
  ON_TRACK: 2,
  ON_HOLD: 3,
};

export async function listVacancyRows(
  filters: VacancyFilters = {},
): Promise<VacancyRow[]> {
  const settings = await getSettings();
  const vacancies = await prisma.vacancy.findMany({
    include: vacancyInclude,
    orderBy: { createdAt: "desc" },
  });

  let rows = vacancies.map((v) => toRow(v, settings));

  if (filters.priority) rows = rows.filter((r) => r.priority === filters.priority);
  if (filters.health) rows = rows.filter((r) => r.health === filters.health);
  if (filters.businessUnit)
    rows = rows.filter((r) => r.businessUnit === filters.businessUnit);
  if (filters.recruiterId)
    rows = rows.filter((r) =>
      filters.recruiterId === "NONE"
        ? !r.recruiterId
        : r.recruiterId === filters.recruiterId,
    );
  if (filters.hiringManagerId)
    rows = rows.filter((r) => r.hiringManagerId === filters.hiringManagerId);
  if (filters.status) rows = rows.filter((r) => r.status === filters.status);
  if (filters.startMonth)
    rows = rows.filter(
      (r) =>
        r.desiredStartDate &&
        r.desiredStartDate.toISOString().slice(0, 7) === filters.startMonth,
    );
  if (filters.q) {
    const q = filters.q.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.publicTitle.toLowerCase().includes(q) ||
        r.internalId.toLowerCase().includes(q) ||
        (r.businessUnit ?? "").toLowerCase().includes(q),
    );
  }

  // P1 altijd bovenaan, daarna slechtste health eerst.
  rows.sort(
    (a, b) =>
      (PRIORITY_ORDER[a.priority ?? "P3_STANDARD"] ?? 9) -
        (PRIORITY_ORDER[b.priority ?? "P3_STANDARD"] ?? 9) ||
      (HEALTH_ORDER[a.health] ?? 9) - (HEALTH_ORDER[b.health] ?? 9) ||
      (a.desiredStartDate?.getTime() ?? Infinity) -
        (b.desiredStartDate?.getTime() ?? Infinity),
  );

  return rows;
}

export type DashboardKpis = {
  activeVacancies: number;
  p1Vacancies: number;
  offTrack: number;
  withoutRecruiter: number;
  openDecisions: number;
  overdueActions: number;
  offers: number;
  hiresThisMonth: number;
};

export function dashboardKpis(rows: VacancyRow[]): DashboardKpis {
  const openStatuses = OPEN_STATUSES as readonly string[];
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  return {
    activeVacancies: rows.filter((r) => openStatuses.includes(r.status)).length,
    p1Vacancies: rows.filter((r) => r.priority === "P1_CRITICAL").length,
    offTrack: rows.filter((r) => r.health === "OFF_TRACK").length,
    withoutRecruiter: rows.filter(
      (r) => !r.recruiterId && r.status !== "CLOSED",
    ).length,
    openDecisions: rows.reduce((s, r) => s + r.openDecisions, 0),
    overdueActions: rows.reduce((s, r) => s + r.overdueActions, 0),
    offers: rows.reduce((s, r) => s + (r.funnel.OFFERS ?? 0), 0),
    hiresThisMonth: rows.reduce((s, r) => s + (r.funnel.HIRES ?? 0), 0),
  };
}

export async function filterOptions() {
  const [units, users] = await Promise.all([
    prisma.vacancy.findMany({
      select: { businessUnit: true },
      distinct: ["businessUnit"],
    }),
    prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  return {
    businessUnits: units
      .map((u) => u.businessUnit)
      .filter((u): u is string => !!u),
    recruiters: users.filter((u) => u.role === "RECRUITER" || u.role === "ADMIN"),
    hiringManagers: users.filter((u) => u.role === "DCS" || u.role === "VP"),
  };
}
