import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HealthBadge, PriorityBadge, StatusBadge } from "@/components/badges";
import { Separator } from "@/components/ui/separator";
import type { VacancyFull } from "@/lib/vacancy";
import type { HealthResult } from "@/lib/health";
import { definitionOfReady } from "@/lib/readiness";
import { daysUntil, euro, formatDate } from "@/lib/utils";
import { Seniority, WorkModel } from "@/lib/enums";

/** Vaste samenvatting aan de rechterzijde, op elk tabblad hetzelfde. */
export function SummaryPanel({
  vacancy,
  health,
}: {
  vacancy: VacancyFull;
  health: HealthResult;
}) {
  const need = vacancy.need;
  const dor = definitionOfReady(vacancy);
  const open = dor.filter((i) => !i.ok);
  const dtd = daysUntil(need?.desiredStartDate);
  const mustHaves = vacancy.candidateProfile?.mustHaves ?? [];
  const langMust = (vacancy.candidateProfile?.languages ?? []).filter(
    (l) => l.importance === "MUST_HAVE",
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Samenvatting</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <PriorityBadge level={vacancy.priority?.level} />
            <HealthBadge health={health.health} />
            <StatusBadge status={vacancy.status} />
          </div>

          <dl className="space-y-2">
            <Row label="Vacature-ID" value={vacancy.internalId} />
            <Row label="Businessunit" value={vacancy.businessUnit ?? "—"} />
            <Row
              label="Niveau"
              value={need?.seniority ? Seniority.label(need.seniority) : "—"}
            />
            <Row label="Aantal hires" value={String(need?.hires ?? 1)} />
            <Row
              label="Startdatum"
              value={
                need?.desiredStartDate
                  ? `${formatDate(need.desiredStartDate)}${
                      dtd !== null
                        ? dtd >= 0
                          ? ` (over ${dtd} dagen)`
                          : ` (${Math.abs(dtd)} dagen te laat)`
                        : ""
                    }`
                  : "—"
              }
            />
            <Row
              label="Standplaats"
              value={
                need?.location
                  ? `${need.location}${need.workModel ? ` · ${WorkModel.label(need.workModel)}` : ""}${
                      need.onsiteDays ? ` · ${need.onsiteDays} dagen op locatie` : ""
                    }`
                  : "—"
              }
            />
            <Row
              label="Salarisrange (intern)"
              value={
                need?.salaryMin && need?.salaryMax
                  ? `${euro(need.salaryMin)} – ${euro(need.salaryMax)}`
                  : "—"
              }
            />
            <Row label="Hiring manager" value={vacancy.hiringManager?.name ?? "—"} />
            <Row
              label="Recruiter"
              value={vacancy.recruiter?.name ?? "Niet toegewezen"}
            />
            <Row
              label="Sponsorship"
              value={
                vacancy.candidateProfile?.sponsorshipAvailable
                  ? "Mogelijk"
                  : "Niet beschikbaar"
              }
            />
            <Row
              label="Taaleis"
              value={
                langMust.length
                  ? langMust
                      .map((l) => `${l.language} ${l.speaking ?? ""}`.trim())
                      .join(", ")
                  : "Geen harde eis"
              }
            />
            <Row
              label="Must-haves"
              value={`${mustHaves.length} van maximaal 5`}
            />
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Health: {health.label}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          {health.reasons.map((r) => (
            <p key={r}>· {r}</p>
          ))}
          {health.overridden && (
            <p className="pt-1 text-xs">
              Health is handmatig vastgezet en wordt niet berekend.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Definition of Ready — {dor.length - open.length}/{dor.length}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {open.length === 0 ? (
            <p className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Volledig. De vacature mag naar
              &ldquo;Klaar voor publicatie&rdquo;.
            </p>
          ) : (
            open.slice(0, 6).map((item) => (
              <p key={item.key} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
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
                    <span className="block text-xs text-muted-foreground">
                      {item.detail}
                    </span>
                  )}
                </span>
              </p>
            ))
          )}
          {open.length > 6 && (
            <p className="text-xs text-muted-foreground">
              en {open.length - 6} meer — zie tabblad Goedkeuringen en historie.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

export { Separator };
