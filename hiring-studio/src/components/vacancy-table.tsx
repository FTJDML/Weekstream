import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { HealthBadge, PriorityBadge } from "@/components/badges";
import { EmptyState } from "@/components/ui/empty";
import type { VacancyRow } from "@/lib/queries";
import { daysUntil, formatDate } from "@/lib/utils";

/** Compacte pipeline-samenvatting; kolomruimte is beperkt. */
function PipelineCell({ row }: { row: VacancyRow }) {
  const f = row.funnel;
  const parts = [
    { label: "screens", value: f.RECRUITER_SCREENS ?? 0 },
    { label: "HM", value: f.HM_INTERVIEWS ?? 0 },
    { label: "finale", value: f.FINAL_CANDIDATES ?? 0 },
    { label: "offers", value: f.OFFERS ?? 0 },
  ];
  return (
    <span className="whitespace-nowrap text-xs text-muted-foreground">
      {parts.map((p) => `${p.value} ${p.label}`).join(" · ")}
    </span>
  );
}

export function VacancyTable({ rows }: { rows: VacancyRow[] }) {
  if (!rows.length) {
    return (
      <EmptyState
        title="Geen vacatures gevonden"
        description="Pas de filters aan of maak een nieuwe vacature aan."
      />
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Prioriteit</TableHead>
          <TableHead>Health</TableHead>
          <TableHead>Vacature</TableHead>
          <TableHead>Businessunit</TableHead>
          <TableHead>Hiring manager</TableHead>
          <TableHead>Recruiter</TableHead>
          <TableHead className="text-right">Hires</TableHead>
          <TableHead>Startdatum</TableHead>
          <TableHead>Pipeline</TableHead>
          <TableHead>Laatste update</TableHead>
          <TableHead>Beslissing nodig</TableHead>
          <TableHead>Volgende actie</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => {
          const dtd = daysUntil(row.desiredStartDate);
          return (
            <TableRow key={row.id}>
              <TableCell>
                <PriorityBadge level={row.priority} short />
              </TableCell>
              <TableCell>
                <span title={row.healthReasons.join(" · ")}>
                  <HealthBadge health={row.health} />
                </span>
              </TableCell>
              <TableCell className="min-w-[220px]">
                <Link
                  href={`/vacatures/${row.id}`}
                  className="font-medium hover:underline"
                >
                  {row.publicTitle}
                </Link>
                <div className="text-xs text-muted-foreground">
                  {row.internalId}
                </div>
              </TableCell>
              <TableCell className="text-sm">
                {row.businessUnit ?? "—"}
              </TableCell>
              <TableCell className="text-sm">
                {row.hiringManager ?? "—"}
              </TableCell>
              <TableCell className="text-sm">
                {row.recruiter ?? (
                  <span className="text-amber-800">Niet toegewezen</span>
                )}
              </TableCell>
              <TableCell className="text-right text-sm">{row.hires}</TableCell>
              <TableCell className="whitespace-nowrap text-sm">
                {formatDate(row.desiredStartDate)}
                {dtd !== null && (
                  <div className="text-xs text-muted-foreground">
                    {dtd >= 0 ? `over ${dtd} dagen` : `${Math.abs(dtd)} dagen te laat`}
                  </div>
                )}
              </TableCell>
              <TableCell>
                <PipelineCell row={row} />
              </TableCell>
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                {formatDate(row.lastUpdate)}
              </TableCell>
              <TableCell className="max-w-[220px] text-xs">
                {row.decisionNeeded ?? "—"}
              </TableCell>
              <TableCell className="max-w-[240px] text-xs">
                {row.nextAction ?? "—"}
                {row.nextActionOwner && (
                  <div className="text-muted-foreground">
                    {row.nextActionOwner}
                    {row.nextActionDeadline
                      ? ` · ${formatDate(row.nextActionDeadline)}`
                      : ""}
                  </div>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
