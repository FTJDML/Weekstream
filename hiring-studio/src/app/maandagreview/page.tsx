import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/lib/auth";
import { listVacancyRows } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { buildMondayAgenda, renderAgendaText } from "@/lib/agenda";
import { completeAction, recordDecision } from "@/app/actions/weekly";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { HealthBadge, PriorityBadge } from "@/components/badges";
import { CopyButton } from "@/components/copy-button";
import { EmptyState } from "@/components/ui/empty";
import { daysUntil, formatDate, isoWeekLabel, previousWeekLabel } from "@/lib/utils";

export default async function MondayReviewPage() {
  const [rows, settings, user] = await Promise.all([
    listVacancyRows(),
    getSettings(),
    getCurrentUser(),
  ]);

  const week = isoWeekLabel();
  const prevWeek = previousWeekLabel(week);
  const open = rows.filter(
    (r) => !["CLOSED", "CONCEPT", "INTAKE_INCOMPLETE"].includes(r.status),
  );
  const agenda = buildMondayAgenda(open, settings.mondayReviewMinutes);
  const canDecide = can(user, "vacancy.decisions");

  const [openDecisions, overdueActions] = await Promise.all([
    prisma.decision.findMany({
      where: { status: "OPEN" },
      include: { vacancy: { select: { id: true, publicTitle: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.actionItem.findMany({
      where: { status: "OPEN", deadline: { lt: new Date() } },
      include: { vacancy: { select: { id: true, publicTitle: true } } },
      orderBy: { deadline: "asc" },
    }),
  ]);

  const missingUpdate = open.filter(
    (r) =>
      !r.lastUpdate ||
      (daysUntil(r.lastUpdate) ?? 0) < -8,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1>Maandagreview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Week {week} · {open.length} openstaande vacatures · agenda van circa{" "}
            {agenda.totalMinutes} minuten. Wekelijkse updates over week{" "}
            {prevWeek} vormen de basis.
          </p>
        </div>
        <CopyButton
          text={renderAgendaText(agenda, week)}
          label="Agenda kopiëren"
          variant="secondary"
        />
      </div>

      {missingUpdate.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader>
            <CardTitle>Ontbrekende wekelijkse updates</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-amber-900">
            <p>
              Deze vacatures hebben geen recente update. Vraag de recruiter dit
              vóór het overleg bij te werken.
            </p>
            {missingUpdate.map((r) => (
              <p key={r.id}>
                ·{" "}
                <Link
                  href={`/vacatures/${r.id}?tab=weekly-execution`}
                  className="hover:underline"
                >
                  {r.publicTitle}
                </Link>{" "}
                — {r.lastUpdate ? `laatst ${formatDate(r.lastUpdate)}` : "nog nooit"}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Maandagdashboard */}
      <Card>
        <CardHeader>
          <CardTitle>Maandagdashboard — één rij per vacature</CardTitle>
        </CardHeader>
        <CardContent className="p-0 pt-0">
          {open.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="Geen openstaande vacatures"
                description="Zodra een vacature op Actief staat, verschijnt hij hier."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vacature</TableHead>
                  <TableHead>Prio</TableHead>
                  <TableHead>Health</TableHead>
                  <TableHead className="text-right">Hires</TableHead>
                  <TableHead>Startdatum</TableHead>
                  <TableHead className="text-right">Dagen</TableHead>
                  <TableHead>Recruiter</TableHead>
                  <TableHead>Hiring manager</TableHead>
                  <TableHead className="text-right">Inb.</TableHead>
                  <TableHead className="text-right">Qual.</TableHead>
                  <TableHead className="text-right">Outb. beoord.</TableHead>
                  <TableHead className="text-right">Outb. benad.</TableHead>
                  <TableHead className="text-right">Pos.</TableHead>
                  <TableHead className="text-right">Screens</TableHead>
                  <TableHead className="text-right">HM</TableHead>
                  <TableHead className="text-right">Finales</TableHead>
                  <TableHead className="text-right">Offers</TableHead>
                  <TableHead className="text-right">Hires</TableHead>
                  <TableHead className="text-right">Oudste</TableHead>
                  <TableHead>Grootste bottleneck</TableHead>
                  <TableHead>Beslissing nodig</TableHead>
                  <TableHead>Actie deze week</TableHead>
                  <TableHead>Eigenaar</TableHead>
                  <TableHead>Deadline</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {open.map((r) => {
                  const dtd = daysUntil(r.desiredStartDate);
                  const n = (stage: string) => r.funnel[stage] ?? 0;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="min-w-[200px]">
                        <Link
                          href={`/vacatures/${r.id}?tab=weekly-execution`}
                          className="font-medium hover:underline"
                        >
                          {r.publicTitle}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {r.internalId}
                        </div>
                      </TableCell>
                      <TableCell>
                        <PriorityBadge level={r.priority} short />
                      </TableCell>
                      <TableCell>
                        <span title={r.healthReasons.join(" · ")}>
                          <HealthBadge health={r.health} />
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{r.hires}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDate(r.desiredStartDate)}
                      </TableCell>
                      <TableCell
                        className={
                          dtd !== null && dtd < 0
                            ? "text-right text-xs font-medium text-red-700"
                            : "text-right text-xs"
                        }
                      >
                        {dtd === null ? "—" : dtd}
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.recruiter ?? (
                          <span className="text-amber-800">niet toegewezen</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.hiringManager ?? "—"}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("INBOUND_APPLICATIONS")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("RECRUITER_QUALIFIED")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("OUTBOUND_PROFILES_REVIEWED")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("OUTBOUND_APPROACHED")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("POSITIVE_RESPONSES")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("RECRUITER_SCREENS")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("HM_INTERVIEWS")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("FINAL_CANDIDATES")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("OFFERS")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {n("HIRES")}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {r.oldestNoActionDays ?? "—"}
                      </TableCell>
                      <TableCell className="min-w-[180px] max-w-[240px] text-xs">
                        {r.bottleneck ?? "—"}
                      </TableCell>
                      <TableCell className="min-w-[180px] max-w-[240px] text-xs">
                        {r.decisionNeeded ?? "—"}
                      </TableCell>
                      <TableCell className="min-w-[180px] max-w-[240px] text-xs">
                        {r.nextAction ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {r.nextActionOwner ?? "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDate(r.nextActionDeadline)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Gegenereerde agenda */}
      <Card>
        <CardHeader>
          <CardTitle>
            Agenda maandagoverleg — circa {agenda.totalMinutes} minuten
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Automatisch samengesteld uit prioriteit, health, funnelcijfers,
            bottlenecks, beslissingen en acties. Dit overleg is geen
            statusmeeting: de nadruk ligt op resultaten, blokkades, beslissingen
            en concrete vervolgacties.
          </p>
          {agenda.items.map((item) => (
            <div key={item.title} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3>{item.title}</h3>
                <Badge variant="outline">{item.minutes} min</Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{item.purpose}</p>
              <ul className="mt-2 space-y-1 text-sm">
                {item.points.map((p, i) => (
                  <li key={`${item.title}-${i}`}>· {p}</li>
                ))}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Beslissingen vastleggen */}
        <Card>
          <CardHeader>
            <CardTitle>Beslissingen vastleggen ({openDecisions.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {openDecisions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Geen openstaande beslissingen.
              </p>
            ) : (
              openDecisions.map((d) => (
                <form
                  key={d.id}
                  action={recordDecision}
                  className="space-y-2 rounded-lg border p-3"
                >
                  <input type="hidden" name="id" value={d.id} />
                  <div>
                    <Link
                      href={`/vacatures/${d.vacancyId}?tab=weekly-execution`}
                      className="text-xs text-muted-foreground hover:underline"
                    >
                      {d.vacancy?.publicTitle}
                    </Link>
                    <p className="font-medium">{d.topic}</p>
                    {d.context && (
                      <p className="text-xs text-muted-foreground">{d.context}</p>
                    )}
                  </div>
                  {canDecide && (
                    <div className="flex flex-wrap items-end gap-2">
                      <Input
                        name="decision"
                        placeholder="Besluit"
                        className="min-w-[240px] flex-1"
                      />
                      <Button type="submit" size="sm">
                        Besluit vastleggen
                      </Button>
                    </div>
                  )}
                </form>
              ))
            )}
          </CardContent>
        </Card>

        {/* Overdue acties */}
        <Card>
          <CardHeader>
            <CardTitle>Acties over deadline ({overdueActions.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {overdueActions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Geen acties over deadline.
              </p>
            ) : (
              overdueActions.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/vacatures/${a.vacancyId}?tab=weekly-execution`}
                      className="text-xs text-muted-foreground hover:underline"
                    >
                      {a.vacancy?.publicTitle}
                    </Link>
                    <p className="text-sm">{a.action}</p>
                    <p className="text-xs text-red-700">
                      {a.owner ?? "geen eigenaar"} · deadline{" "}
                      {formatDate(a.deadline)}
                    </p>
                  </div>
                  {canDecide && (
                    <form action={completeAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <Button type="submit" size="sm" variant="outline">
                        Afronden
                      </Button>
                    </form>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
