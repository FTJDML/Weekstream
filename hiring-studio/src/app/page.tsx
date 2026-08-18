import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VacancyTable } from "@/components/vacancy-table";
import { VacancyFilterBar } from "@/components/filters";
import {
  dashboardKpis,
  filterOptions,
  listVacancyRows,
  type VacancyFilters,
} from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { isoWeekLabel } from "@/lib/utils";

function Kpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint?: string;
  tone?: "danger" | "warning" | "default";
}) {
  return (
    <Card>
      <CardContent className="p-5 pt-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p
          className={
            tone === "danger"
              ? "mt-1 text-3xl font-semibold text-red-700"
              : tone === "warning"
                ? "mt-1 text-3xl font-semibold text-amber-800"
                : "mt-1 text-3xl font-semibold"
          }
        >
          {value}
        </p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function readFilters(sp: Record<string, string | string[] | undefined>): VacancyFilters {
  const get = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && s.length ? s : undefined;
  };
  if (get("reset")) return {};
  return {
    q: get("q"),
    priority: get("priority"),
    health: get("health"),
    status: get("status"),
    businessUnit: get("businessUnit"),
    recruiterId: get("recruiterId"),
    hiringManagerId: get("hiringManagerId"),
    startMonth: get("startMonth"),
  };
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filters = readFilters(sp);

  const [allRows, rows, options, settings] = await Promise.all([
    listVacancyRows(),
    listVacancyRows(filters),
    filterOptions(),
    getSettings(),
  ]);

  const kpis = dashboardKpis(allRows);
  const startMonths = [
    ...new Set(
      allRows
        .map((r) => r.desiredStartDate?.toISOString().slice(0, 7))
        .filter((m): m is string => !!m),
    ),
  ].sort();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1>Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Week {isoWeekLabel()} · wekelijkse update uiterlijk{" "}
            {settings.weeklyUpdateDay === "FRIDAY" ? "vrijdag" : settings.weeklyUpdateDay.toLowerCase()}{" "}
            {settings.weeklyUpdateTime}
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="secondary">
            <Link href="/maandagreview">Maandagreview</Link>
          </Button>
          <Button asChild>
            <Link href="/vacatures/nieuw">
              <Plus /> Nieuwe vacature
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Actieve vacatures"
          value={kpis.activeVacancies}
          hint="Klaar voor publicatie, actief, interview- of offerfase"
        />
        <Kpi
          label="P1-vacatures"
          value={kpis.p1Vacancies}
          hint="Kritiek — vereist VP-goedkeuring"
          tone={kpis.p1Vacancies > 0 ? "warning" : "default"}
        />
        <Kpi
          label="Off track"
          value={kpis.offTrack}
          hint="Uitvoering ligt niet op koers"
          tone={kpis.offTrack > 0 ? "danger" : "default"}
        />
        <Kpi
          label="Zonder recruiter"
          value={kpis.withoutRecruiter}
          hint="Nog geen verantwoordelijke recruiter"
          tone={kpis.withoutRecruiter > 0 ? "warning" : "default"}
        />
        <Kpi
          label="Openstaande beslissingen"
          value={kpis.openDecisions}
          hint="Te agenderen in de maandagreview"
        />
        <Kpi
          label="Overdue acties"
          value={kpis.overdueActions}
          hint="Deadline verstreken"
          tone={kpis.overdueActions > 0 ? "danger" : "default"}
        />
        <Kpi label="Offers" value={kpis.offers} hint="Uitgebrachte aanbiedingen" />
        <Kpi
          label="Hires deze maand"
          value={kpis.hiresThisMonth}
          hint="Handmatig geregistreerd"
        />
      </div>

      <VacancyFilterBar
        action="/"
        filters={filters}
        options={options}
        startMonths={startMonths}
      />

      <Card>
        <CardContent className="p-0 pt-0">
          <VacancyTable rows={rows} />
        </CardContent>
      </Card>
    </div>
  );
}
