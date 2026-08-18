import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { can, type SessionUser } from "@/lib/auth";
import {
  approveP1,
  decideApproval,
  requestApproval,
  setVacancyStatus,
} from "@/app/actions/vacancy";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ApprovalBadge, PriorityBadge, StatusBadge } from "@/components/badges";
import type { VacancyFull } from "@/lib/vacancy";
import { definitionOfReady } from "@/lib/readiness";
import { ApprovalScope, VacancyStatus } from "@/lib/enums";
import { formatDate, formatDateTime } from "@/lib/utils";

const APPROVER_ROLE: Record<string, string> = {
  CONTENT_AND_PROFILE: "DCS / hiring manager",
  VACANCY_TEXT: "Recruiter",
  RECRUITMENT_STRATEGY: "Recruiter",
  LINKEDIN_STRATEGY: "Recruiter",
  PRIORITY_P1: "VP",
  STANDARD_TEXTS: "Beheerder / HR",
};

export function TabApprovals({
  vacancy,
  user,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
}) {
  const dor = definitionOfReady(vacancy);
  const open = dor.filter((i) => !i.ok);
  const hidden = <input type="hidden" name="vacancyId" value={vacancy.id} />;
  const isP1 = vacancy.priority?.level === "P1_CRITICAL";

  const scopes = ApprovalScope.values.filter(
    (s) => s !== "STANDARD_TEXTS" && (s !== "PRIORITY_P1" || isP1),
  );

  return (
    <div className="space-y-6">
      {/* Definition of Ready */}
      <Card>
        <CardHeader>
          <CardTitle>
            Definition of Ready — {dor.length - open.length} van {dor.length}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Een vacature mag pas naar &ldquo;Klaar voor publicatie&rdquo; wanneer
            alle punten hieronder groen zijn. De statuswijziging wordt anders
            geweigerd.
          </p>
          <ul className="space-y-1.5 text-sm">
            {dor.map((item) => (
              <li key={item.key} className="flex items-start gap-2">
                {item.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                )}
                <span>
                  {item.tab ? (
                    <Link
                      href={`/vacatures/${vacancy.id}?tab=${item.tab}`}
                      className="hover:underline"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    item.label
                  )}
                  {item.detail && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      — {item.detail}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>

          {can(user, "vacancy.setStatus") && open.length === 0 && (
            <form action={setVacancyStatus} className="pt-2">
              {hidden}
              <input type="hidden" name="status" value="READY_TO_PUBLISH" />
              <Button type="submit" size="sm">
                Zet op &ldquo;Klaar voor publicatie&rdquo;
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Prioriteit en VP-goedkeuring */}
      <Card>
        <CardHeader>
          <CardTitle>Prioriteit en VP-goedkeuring</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <PriorityBadge level={vacancy.priority?.level} />
            <StatusBadge status={vacancy.status} />
            {vacancy.priority?.revenueCritical && (
              <Badge variant="warning">Omzet- of klantkritisch</Badge>
            )}
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Row label="Reden voor prioriteit" value={vacancy.priority?.reason ?? "—"} />
            <Row
              label="Vastgesteld door"
              value={`${vacancy.priority?.setByName ?? "—"}${
                vacancy.priority?.setAt ? ` · ${formatDate(vacancy.priority.setAt)}` : ""
              }`}
            />
            <Row
              label="Herbeoordelingsdatum"
              value={formatDate(vacancy.priority?.reviewDate)}
            />
            <Row
              label="Business- of klantdeadline"
              value={formatDate(vacancy.priority?.businessDeadline)}
            />
          </dl>

          {isP1 && (
            <div className="rounded-lg border p-4">
              <p className="font-medium">P1 vereist goedkeuring door de VP</p>
              {vacancy.priority?.vpApproved ? (
                <p className="mt-1 text-muted-foreground">
                  Goedgekeurd op {formatDate(vacancy.priority.vpApprovedAt)}.
                </p>
              ) : can(user, "vacancy.approvePriorityP1") ? (
                <form action={approveP1} className="mt-3 flex flex-wrap items-end gap-2">
                  {hidden}
                  <Input name="comment" placeholder="Opmerking (optioneel)" className="w-72" />
                  <Button type="submit" name="decision" value="approve" size="sm">
                    P1 goedkeuren
                  </Button>
                  <Button
                    type="submit"
                    name="decision"
                    value="reject"
                    size="sm"
                    variant="outline"
                  >
                    Afwijzen
                  </Button>
                </form>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  Nog niet goedgekeurd. Alleen de VP kan dit doen.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Goedkeuringen */}
      <Card>
        <CardHeader>
          <CardTitle>Goedkeuringen</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {scopes.map((scope) => {
            const approval = vacancy.approvals.find((a) => a.scope === scope);
            const canDecideThis =
              scope === "CONTENT_AND_PROFILE"
                ? can(user, "vacancy.approveContent")
                : scope === "PRIORITY_P1"
                  ? can(user, "vacancy.approvePriorityP1")
                  : can(user, "vacancy.approveStrategy");

            return (
              <div key={scope} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{ApprovalScope.label(scope)}</p>
                    <p className="text-xs text-muted-foreground">
                      Goedkeurder: {APPROVER_ROLE[scope]}
                    </p>
                  </div>
                  {approval ? (
                    <ApprovalBadge status={approval.status} />
                  ) : (
                    <Badge variant="neutral">Niet aangevraagd</Badge>
                  )}
                </div>

                {approval?.comment && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    &ldquo;{approval.comment}&rdquo;
                  </p>
                )}
                {approval?.decidedAt && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Besloten: {formatDateTime(approval.decidedAt)}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-end gap-2">
                  {(!approval || approval.status !== "PENDING") && (
                    <form action={requestApproval}>
                      {hidden}
                      <input type="hidden" name="scope" value={scope} />
                      <Button type="submit" size="sm" variant="outline">
                        Goedkeuring aanvragen
                      </Button>
                    </form>
                  )}
                  {canDecideThis && (
                    <form action={decideApproval} className="flex flex-wrap items-end gap-2">
                      {hidden}
                      <input type="hidden" name="scope" value={scope} />
                      <Input
                        name="comment"
                        placeholder="Opmerking"
                        className="w-64"
                      />
                      <Button type="submit" name="decision" value="approve" size="sm">
                        Goedkeuren
                      </Button>
                      <Button
                        type="submit"
                        name="decision"
                        value="reject"
                        size="sm"
                        variant="outline"
                      >
                        Afwijzen
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Statusverloop */}
      <Card>
        <CardHeader>
          <CardTitle>Statusverloop</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-wrap gap-2 text-xs">
            {VacancyStatus.values.map((s) => (
              <li
                key={s}
                className={
                  s === vacancy.status
                    ? "rounded-md bg-primary px-2 py-1 font-medium text-primary-foreground"
                    : "rounded-md bg-secondary px-2 py-1 text-muted-foreground"
                }
              >
                {VacancyStatus.label(s)}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Wijzigingshistorie */}
      <Card>
        <CardHeader>
          <CardTitle>Wijzigings- en versiehistorie</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {vacancy.changeLogs.length === 0 ? (
            <p className="text-muted-foreground">Nog geen wijzigingen vastgelegd.</p>
          ) : (
            vacancy.changeLogs.map((log) => (
              <div
                key={log.id}
                className="grid gap-1 border-b pb-2 last:border-b-0 sm:grid-cols-[160px_minmax(0,1fr)]"
              >
                <div className="text-xs text-muted-foreground">
                  {formatDateTime(log.createdAt)}
                  <br />
                  {log.actor?.name ?? log.actorName ?? "Systeem"}
                </div>
                <div>
                  <span className="mr-2 inline-block rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium uppercase">
                    {log.action}
                  </span>
                  {log.summary}
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({log.entity})
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
