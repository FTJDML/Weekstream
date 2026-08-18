import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/lib/auth";
import { listVacancyRows } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { HealthBadge, PriorityBadge } from "@/components/badges";
import { CopyButton } from "@/components/copy-button";
import { EmptyState } from "@/components/ui/empty";
import { FunnelStage, PriorityLevel, RejectionReason } from "@/lib/enums";
import { FUNNEL_GROUPS } from "@/lib/funnel";
import { formatDate, isoWeekLabel } from "@/lib/utils";

/** Eenvoudige staafweergave; kleur is nooit de enige informatiedrager. */
function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(Math.round((value / max) * 100), 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {value}
          {max > 0 ? ` van ${max} (${pct}%)` : ""}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!can(user, "reports.view")) {
    return (
      <EmptyState
        title="Geen rechten"
        description="Je huidige rol mag geen rapportages bekijken."
      />
    );
  }

  const [rows, rejections, changeLogs] = await Promise.all([
    listVacancyRows(),
    prisma.rejectionReasonEntry.findMany({
      include: { vacancy: { select: { publicTitle: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.changeLog.findMany({
      where: { action: "GENERATE" },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { vacancy: { select: { id: true, publicTitle: true } } },
    }),
  ]);

  const open = rows.filter((r) => r.status !== "CLOSED");

  // Funneltotalen over alle vacatures.
  const totals: Record<string, number> = {};
  const targets: Record<string, number> = {};
  for (const r of rows) {
    for (const [stage, count] of Object.entries(r.funnel)) {
      totals[stage] = (totals[stage] ?? 0) + count;
    }
  }
  const targetRows = await prisma.funnelTarget.findMany();
  for (const t of targetRows) {
    targets[t.stage] = (targets[t.stage] ?? 0) + t.target;
  }

  // Afwijzingsredenen samenvatten.
  const rejectionTotals = new Map<string, number>();
  for (const r of rejections) {
    rejectionTotals.set(
      r.reason,
      (rejectionTotals.get(r.reason) ?? 0) + r.count,
    );
  }
  const rejectionMax = Math.max(1, ...rejectionTotals.values());
  const rejectionSorted = [...rejectionTotals.entries()].sort(
    (a, b) => b[1] - a[1],
  );

  // Verdeling over prioriteit en health.
  const byPriority = PriorityLevel.values.map((level) => ({
    level,
    count: open.filter((r) => r.priority === level).length,
  }));
  const byHealth = (["ON_TRACK", "AT_RISK", "OFF_TRACK", "ON_HOLD"] as const).map(
    (health) => ({ health, count: open.filter((r) => r.health === health).length }),
  );

  const exportText = [
    `RECRUITMENTRAPPORTAGE — week ${isoWeekLabel()}`,
    "",
    "Portfolio:",
    ...byPriority.map((p) => `- ${PriorityLevel.label(p.level)}: ${p.count}`),
    ...byHealth.map((h) => `- ${h.health}: ${h.count}`),
    "",
    "Funnel (gerealiseerd / doel):",
    ...FUNNEL_GROUPS.flatMap((g) =>
      g.stages.map(
        (s) => `- ${FunnelStage.label(s)}: ${totals[s] ?? 0} / ${targets[s] ?? 0}`,
      ),
    ),
    "",
    "Afwijzingsredenen (registratie na eigen beoordeling recruiter):",
    ...rejectionSorted.map(
      ([reason, count]) => `- ${RejectionReason.label(reason)}: ${count}`,
    ),
  ].join("\n");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1>Rapportages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Alle cijfers komen uit handmatige registratie door recruiters. Er is
            geen ATS-koppeling in deze versie.
          </p>
        </div>
        <CopyButton text={exportText} label="Rapportage kopiëren" variant="secondary" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Verdeling over prioriteit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {byPriority.map((p) => (
              <div key={p.level} className="flex items-center justify-between gap-3">
                <PriorityBadge level={p.level} />
                <span className="text-sm tabular-nums">{p.count} vacatures</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Verdeling over health</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {byHealth.map((h) => (
              <div key={h.health} className="flex items-center justify-between gap-3">
                <HealthBadge health={h.health} />
                <span className="text-sm tabular-nums">{h.count} vacatures</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Funnel over alle vacatures</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {FUNNEL_GROUPS.map((group) => (
            <div key={group.label} className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group.label}
              </p>
              {group.stages.map((stage) => (
                <Bar
                  key={stage}
                  label={FunnelStage.label(stage)}
                  value={totals[stage] ?? 0}
                  max={targets[stage] ?? 0}
                />
              ))}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Afwijzingsredenen</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border-l-4 border-l-sky-500 bg-sky-50 p-3 text-sm text-sky-900">
            Deze informatie is alleen bedoeld voor funnelanalyse en
            strategieverbetering. De recruiter registreert dit ná zijn of haar
            eigen beoordeling; de applicatie wijst niemand af.
          </div>
          {rejectionSorted.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nog geen afwijzingsredenen geregistreerd.
            </p>
          ) : (
            <div className="space-y-3">
              {rejectionSorted.map(([reason, count]) => (
                <Bar
                  key={reason}
                  label={RejectionReason.label(reason)}
                  value={count}
                  max={rejectionMax}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vacatureoverzicht</CardTitle>
        </CardHeader>
        <CardContent className="p-0 pt-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vacature</TableHead>
                <TableHead>Prioriteit</TableHead>
                <TableHead>Health</TableHead>
                <TableHead className="text-right">Hires</TableHead>
                <TableHead>Startdatum</TableHead>
                <TableHead className="text-right">Screens</TableHead>
                <TableHead className="text-right">Offers</TableHead>
                <TableHead className="text-right">Hires gerealiseerd</TableHead>
                <TableHead>Laatste update</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Link
                      href={`/vacatures/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.publicTitle}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <PriorityBadge level={r.priority} short />
                  </TableCell>
                  <TableCell>
                    <HealthBadge health={r.health} />
                  </TableCell>
                  <TableCell className="text-right">{r.hires}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatDate(r.desiredStartDate)}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.funnel.RECRUITER_SCREENS ?? 0}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.funnel.OFFERS ?? 0}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.funnel.HIRES ?? 0}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatDate(r.lastUpdate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI-gebruik (laatste 20 generaties)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {changeLogs.length === 0 ? (
            <p className="text-muted-foreground">Nog niets gegenereerd.</p>
          ) : (
            changeLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-start gap-2 border-b pb-2 last:border-b-0">
                <Badge variant="outline">{log.entity}</Badge>
                <span className="min-w-0 flex-1">
                  {log.vacancy && (
                    <Link
                      href={`/vacatures/${log.vacancy.id}`}
                      className="text-xs text-muted-foreground hover:underline"
                    >
                      {log.vacancy.publicTitle}
                    </Link>
                  )}
                  <span className="block">{log.summary}</span>
                </span>
                <span className="whitespace-nowrap text-xs text-muted-foreground">
                  {formatDate(log.createdAt)} · {log.actorName ?? "Systeem"}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
