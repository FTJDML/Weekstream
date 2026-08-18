import Link from "next/link";
import { cn } from "@/lib/utils";

export const VACANCY_TABS = [
  { id: "overzicht", label: "Overzicht" },
  { id: "vacaturebehoefte", label: "Vacaturebehoefte" },
  { id: "kandidaatprofiel", label: "Kandidaatprofiel" },
  { id: "recruitmentaanpak", label: "Recruitmentaanpak" },
  { id: "vacaturetekst", label: "Vacaturetekst" },
  { id: "recruitmentstrategie", label: "Recruitmentstrategie" },
  { id: "linkedin-strategie", label: "LinkedIn-strategie" },
  { id: "weekly-execution", label: "Weekly execution" },
  { id: "goedkeuringen", label: "Goedkeuringen en historie" },
] as const;

export type VacancyTabId = (typeof VACANCY_TABS)[number]["id"];

export function isVacancyTab(value: string | undefined): value is VacancyTabId {
  return VACANCY_TABS.some((t) => t.id === value);
}

/**
 * Tabs zijn links met een `tab`-parameter in de URL. Elk tabblad blijft
 * daardoor een server component en is direct deelbaar als link.
 */
export function VacancyTabNav({
  vacancyId,
  active,
  progress,
}: {
  vacancyId: string;
  active: VacancyTabId;
  progress?: Partial<Record<VacancyTabId, number>>;
}) {
  return (
    <nav className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
      {VACANCY_TABS.map((tab) => {
        const pct = progress?.[tab.id];
        return (
          <Link
            key={tab.id}
            href={`/vacatures/${vacancyId}?tab=${tab.id}`}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              tab.id === active
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            {pct !== undefined && (
              <span
                className={cn(
                  "rounded px-1 text-[10px] font-semibold",
                  pct === 100
                    ? "bg-emerald-100 text-emerald-800"
                    : pct === 0
                      ? "bg-slate-200 text-slate-600"
                      : "bg-amber-100 text-amber-900",
                )}
                title={`Voortgang ${pct}%`}
              >
                {pct}%
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
