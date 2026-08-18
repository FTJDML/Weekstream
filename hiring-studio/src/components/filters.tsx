import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Health, PriorityLevel, VacancyStatus } from "@/lib/enums";
import type { VacancyFilters } from "@/lib/queries";

/**
 * Filterbalk als GET-formulier: filters staan in de URL, dus deelbaar en
 * bookmarkbaar, zonder client-state.
 */
export function VacancyFilterBar({
  action,
  filters,
  options,
  startMonths,
}: {
  action: string;
  filters: VacancyFilters;
  options: {
    businessUnits: string[];
    recruiters: { id: string; name: string }[];
    hiringManagers: { id: string; name: string }[];
  };
  startMonths: string[];
}) {
  return (
    <form
      action={action}
      className="grid gap-3 rounded-lg border bg-background p-4 md:grid-cols-3 lg:grid-cols-4"
    >
      <div className="space-y-1.5">
        <Label htmlFor="f-q">Zoeken</Label>
        <Input
          id="f-q"
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder="Titel of vacature-ID"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-priority">Prioriteit</Label>
        <Select
          id="f-priority"
          name="priority"
          defaultValue={filters.priority ?? ""}
          placeholder="Alle prioriteiten"
          options={PriorityLevel.options}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-health">Health</Label>
        <Select
          id="f-health"
          name="health"
          defaultValue={filters.health ?? ""}
          placeholder="Alle health-statussen"
          options={Health.options}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-status">Status</Label>
        <Select
          id="f-status"
          name="status"
          defaultValue={filters.status ?? ""}
          placeholder="Alle statussen"
          options={VacancyStatus.options}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-unit">Businessunit</Label>
        <Select
          id="f-unit"
          name="businessUnit"
          defaultValue={filters.businessUnit ?? ""}
          placeholder="Alle businessunits"
          options={options.businessUnits.map((u) => ({ value: u, label: u }))}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-recruiter">Recruiter</Label>
        <Select
          id="f-recruiter"
          name="recruiterId"
          defaultValue={filters.recruiterId ?? ""}
          placeholder="Alle recruiters"
        >
          <option value="NONE">Zonder recruiter</option>
          {options.recruiters.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-hm">Hiring manager</Label>
        <Select
          id="f-hm"
          name="hiringManagerId"
          defaultValue={filters.hiringManagerId ?? ""}
          placeholder="Alle hiring managers"
          options={options.hiringManagers.map((r) => ({
            value: r.id,
            label: r.name,
          }))}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="f-month">Startmaand</Label>
        <Select
          id="f-month"
          name="startMonth"
          defaultValue={filters.startMonth ?? ""}
          placeholder="Alle startmaanden"
          options={startMonths.map((m) => ({
            value: m,
            label: new Intl.DateTimeFormat("nl-NL", {
              month: "long",
              year: "numeric",
            }).format(new Date(`${m}-01`)),
          }))}
        />
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit" size="sm">
          Filteren
        </Button>
        <Button type="submit" name="reset" value="1" size="sm" variant="ghost">
          Wissen
        </Button>
      </div>
    </form>
  );
}
