import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VacancyTable } from "@/components/vacancy-table";
import { VacancyFilterBar } from "@/components/filters";
import { filterOptions, listVacancyRows, type VacancyFilters } from "@/lib/queries";

function readFilters(
  sp: Record<string, string | string[] | undefined>,
): VacancyFilters {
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

export default async function VacanciesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const filters = readFilters(sp);
  const [allRows, rows, options] = await Promise.all([
    listVacancyRows(),
    listVacancyRows(filters),
    filterOptions(),
  ]);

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
          <h1>Vacatures</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} van {allRows.length} vacatures. P1 staat altijd
            bovenaan, daarna sorteert de lijst op health.
          </p>
        </div>
        <Button asChild>
          <Link href="/vacatures/nieuw">
            <Plus /> Nieuwe vacature
          </Link>
        </Button>
      </div>

      <VacancyFilterBar
        action="/vacatures"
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
