import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  ApprovalBadge,
  TextStatusBadge,
} from "@/components/badges";
import { EmptyState } from "@/components/ui/empty";
import type { VacancyFull } from "@/lib/vacancy";
import { funnelTotals } from "@/lib/vacancy";
import { moduleProgress } from "@/lib/readiness";
import { ApprovalScope, FunnelStage, TextBlockKey } from "@/lib/enums";
import { formatDate, formatDateTime, isoWeekLabel } from "@/lib/utils";

export function TabOverview({ vacancy }: { vacancy: VacancyFull }) {
  const progress = moduleProgress(vacancy);
  const totals = funnelTotals(vacancy);
  const week = isoWeekLabel();
  const openActions = vacancy.actionItems.filter((a) => a.status === "OPEN");
  const openDecisions = vacancy.decisions.filter((d) => d.status === "OPEN");
  const latest = vacancy.weeklyUpdates[0];

  const modules: { label: string; pct: number; tab: string }[] = [
    { label: "Vacaturebehoefte", pct: progress.need, tab: "vacaturebehoefte" },
    { label: "Kandidaatprofiel", pct: progress.profile, tab: "kandidaatprofiel" },
    { label: "Recruitmentaanpak", pct: progress.approach, tab: "recruitmentaanpak" },
    { label: "Vacaturetekst", pct: progress.text, tab: "vacaturetekst" },
    { label: "Recruitmentstrategie", pct: progress.strategy, tab: "recruitmentstrategie" },
    { label: "LinkedIn-strategie", pct: progress.linkedin, tab: "linkedin-strategie" },
    { label: "Weekly execution", pct: progress.weekly, tab: "weekly-execution" },
  ];

  const funnelHighlights: (keyof typeof FunnelStage.labels)[] = [
    "INBOUND_APPLICATIONS",
    "RECRUITER_QUALIFIED",
    "OUTBOUND_APPROACHED",
    "POSITIVE_RESPONSES",
    "RECRUITER_SCREENS",
    "HM_INTERVIEWS",
    "FINAL_CANDIDATES",
    "OFFERS",
    "HIRES",
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Voortgang per module</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((m) => (
            <Link
              key={m.tab}
              href={`/vacatures/${vacancy.id}?tab=${m.tab}`}
              className="space-y-1.5 rounded-md p-2 transition-colors hover:bg-accent"
            >
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{m.label}</span>
                <span className="text-muted-foreground">{m.pct}%</span>
              </div>
              <Progress value={m.pct} />
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pipeline (totaal, handmatig geregistreerd)</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
              {funnelHighlights.map((stage) => (
                <div key={stage}>
                  <dt className="text-xs text-muted-foreground">
                    {FunnelStage.label(stage)}
                  </dt>
                  <dd className="text-lg font-semibold">
                    {totals[stage] ?? 0}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      / doel{" "}
                      {vacancy.funnelTargets.find((t) => t.stage === stage)
                        ?.target ?? "—"}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Laatste wekelijkse update</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {latest ? (
              <>
                <p className="text-xs text-muted-foreground">
                  Week {latest.weekLabel} · {latest.author?.name ?? "onbekend"} ·{" "}
                  {formatDateTime(latest.submittedAt)}
                </p>
                {latest.resultsLastWeek && (
                  <Block label="Resultaten" value={latest.resultsLastWeek} />
                )}
                {latest.biggestBottleneck && (
                  <Block label="Grootste bottleneck" value={latest.biggestBottleneck} />
                )}
                {latest.decisionNeeded && (
                  <Block label="Beslissing nodig" value={latest.decisionNeeded} />
                )}
                {latest.nextWeekActions && (
                  <Block label="Acties komende week" value={latest.nextWeekActions} />
                )}
              </>
            ) : (
              <EmptyState
                title="Nog geen wekelijkse update"
                description={`Leg de eerste update voor week ${week} vast op het tabblad Weekly execution.`}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Openstaande acties ({openActions.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {openActions.length === 0 && (
              <p className="text-muted-foreground">Geen openstaande acties.</p>
            )}
            {openActions.map((a) => {
              const overdue = a.deadline && a.deadline < new Date();
              return (
                <div key={a.id} className="flex items-start justify-between gap-3">
                  <span>{a.action}</span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground">
                    {a.owner ?? "—"}
                    <br />
                    {a.deadline ? (
                      <span className={overdue ? "text-red-700" : undefined}>
                        {formatDate(a.deadline)}
                        {overdue ? " (te laat)" : ""}
                      </span>
                    ) : (
                      "geen deadline"
                    )}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Openstaande beslissingen ({openDecisions.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {openDecisions.length === 0 && (
              <p className="text-muted-foreground">Geen openstaande beslissingen.</p>
            )}
            {openDecisions.map((d) => (
              <div key={d.id}>
                <p className="font-medium">{d.topic}</p>
                {d.context && (
                  <p className="text-xs text-muted-foreground">{d.context}</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Status vacaturetekst</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {vacancy.textBlocks
              .filter((b) => b.include)
              .map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-2">
                  <span>{TextBlockKey.label(b.blockKey)}</span>
                  <TextStatusBadge status={b.status} />
                </div>
              ))}
            <Button asChild variant="secondary" size="sm" className="mt-3">
              <Link href={`/vacatures/${vacancy.id}?tab=vacaturetekst`}>
                Naar teksteditor
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Goedkeuringen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {ApprovalScope.values.map((scope) => {
              const a = vacancy.approvals.find((x) => x.scope === scope);
              if (scope === "PRIORITY_P1" && vacancy.priority?.level !== "P1_CRITICAL")
                return null;
              if (scope === "STANDARD_TEXTS") return null;
              return (
                <div key={scope} className="flex items-center justify-between gap-3">
                  <span>{ApprovalScope.label(scope)}</span>
                  {a ? (
                    <ApprovalBadge status={a.status} />
                  ) : (
                    <Badge variant="neutral">Niet aangevraagd</Badge>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Block({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap">{value}</p>
    </div>
  );
}
