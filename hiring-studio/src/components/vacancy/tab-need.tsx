import { prisma } from "@/lib/db";
import { can, type SessionUser } from "@/lib/auth";
import { savePriority, saveVacancyNeed } from "@/app/actions/vacancy";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldRow } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import type { VacancyFull } from "@/lib/vacancy";
import {
  ContractType,
  NewOrReplace,
  PriorityLevel,
  Seniority,
  WorkModel,
} from "@/lib/enums";
import { formatDate, toInputDate } from "@/lib/utils";

export async function TabNeed({
  vacancy,
  user,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
}) {
  const [users, units, locations, priorityDefaults] = await Promise.all([
    prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.picklistOption.findMany({
      where: { listKey: "businessUnit", active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.picklistOption.findMany({
      where: { listKey: "location", active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.priorityDefault.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  const need = vacancy.need;
  const p = vacancy.priority;
  const editable = can(user, "vacancy.editNeed");
  const currentDefault = priorityDefaults.find(
    (d) => d.level === (p?.level ?? "P3_STANDARD"),
  );

  const unitOptions = units.map((u) => ({ value: u.value, label: u.labelNl }));
  // Waarden die niet in de keuzelijst staan mogen niet verdwijnen.
  if (vacancy.businessUnit && !unitOptions.some((o) => o.value === vacancy.businessUnit))
    unitOptions.unshift({ value: vacancy.businessUnit, label: vacancy.businessUnit });
  const locationOptions = locations.map((l) => ({ value: l.value, label: l.labelNl }));
  if (need?.location && !locationOptions.some((o) => o.value === need.location))
    locationOptions.unshift({ value: need.location, label: need.location });

  return (
    <div className="space-y-6">
      <form action={saveVacancyNeed} className="space-y-6">
        <input type="hidden" name="vacancyId" value={vacancy.id} />

        <Card>
          <CardHeader>
            <CardTitle>Basisgegevens en verantwoordelijkheden</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldRow>
              <Field
                label="Publieke functietitel"
                htmlFor="publicTitle"
                required
                visibility="PUBLIC"
              >
                <Input
                  id="publicTitle"
                  name="publicTitle"
                  defaultValue={vacancy.publicTitle}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Interne CGI-rolnaam"
                htmlFor="internalRole"
                required={false}
                visibility="INTERNAL"
              >
                <Input
                  id="internalRole"
                  name="internalRole"
                  defaultValue={vacancy.internalRole ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow cols={4}>
              <Field label="Businessunit" htmlFor="businessUnit" required visibility="PUBLIC">
                <Select
                  id="businessUnit"
                  name="businessUnit"
                  defaultValue={vacancy.businessUnit ?? ""}
                  placeholder="Kies"
                  options={unitOptions}
                  disabled={!editable}
                />
              </Field>
              <Field label="DCS" htmlFor="dcsId" required visibility="INTERNAL">
                <Select
                  id="dcsId"
                  name="dcsId"
                  defaultValue={vacancy.dcsId ?? ""}
                  placeholder="Kies"
                  options={users
                    .filter((u) => u.role === "DCS")
                    .map((u) => ({ value: u.id, label: u.name }))}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Hiring manager"
                htmlFor="hiringManagerId"
                required
                visibility="INTERNAL"
              >
                <Select
                  id="hiringManagerId"
                  name="hiringManagerId"
                  defaultValue={vacancy.hiringManagerId ?? ""}
                  placeholder="Kies"
                  options={users
                    .filter((u) => u.role === "DCS" || u.role === "VP")
                    .map((u) => ({ value: u.id, label: u.name }))}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Verantwoordelijke recruiter"
                htmlFor="recruiterId"
                required
                visibility="INTERNAL"
              >
                <Select
                  id="recruiterId"
                  name="recruiterId"
                  defaultValue={vacancy.recruiterId ?? ""}
                  placeholder="Niet toegewezen"
                  options={users
                    .filter((u) => u.role === "RECRUITER" || u.role === "ADMIN")
                    .map((u) => ({ value: u.id, label: u.name }))}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Omvang, timing en voorwaarden</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldRow cols={4}>
              <Field label="Aantal hires" htmlFor="hires" required>
                <Input
                  id="hires"
                  name="hires"
                  type="number"
                  min={1}
                  defaultValue={need?.hires ?? 1}
                  disabled={!editable}
                />
              </Field>
              <Field label="Functieniveau" htmlFor="seniority" required>
                <Select
                  id="seniority"
                  name="seniority"
                  defaultValue={need?.seniority ?? "SENIOR"}
                  options={Seniority.options}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Nieuwe functie of vervanging"
                htmlFor="newOrReplace"
                required
              >
                <Select
                  id="newOrReplace"
                  name="newOrReplace"
                  defaultValue={need?.newOrReplace ?? "NEW"}
                  options={NewOrReplace.options}
                  disabled={!editable}
                />
              </Field>
              <Field label="Uren per week" htmlFor="hoursPerWeek" required>
                <Input
                  id="hoursPerWeek"
                  name="hoursPerWeek"
                  type="number"
                  defaultValue={need?.hoursPerWeek ?? 40}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <FieldRow cols={4}>
              <Field label="Gewenste startdatum" htmlFor="desiredStartDate" required>
                <Input
                  id="desiredStartDate"
                  name="desiredStartDate"
                  type="date"
                  defaultValue={toInputDate(need?.desiredStartDate)}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Laatst acceptabele startdatum"
                htmlFor="latestStartDate"
                required={false}
              >
                <Input
                  id="latestStartDate"
                  name="latestStartDate"
                  type="date"
                  defaultValue={toInputDate(need?.latestStartDate)}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Salarisrange minimum"
                htmlFor="salaryMin"
                required
                visibility="INTERNAL"
              >
                <Input
                  id="salaryMin"
                  name="salaryMin"
                  type="number"
                  defaultValue={need?.salaryMin ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Salarisrange maximum"
                htmlFor="salaryMax"
                required
                visibility="INTERNAL"
              >
                <Input
                  id="salaryMax"
                  name="salaryMax"
                  type="number"
                  defaultValue={need?.salaryMax ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <FieldRow cols={4}>
              <Field label="Contractvorm" htmlFor="contractType" required>
                <Select
                  id="contractType"
                  name="contractType"
                  defaultValue={need?.contractType ?? "PERMANENT"}
                  options={ContractType.options}
                  disabled={!editable}
                />
              </Field>
              <Field label="Standplaats" htmlFor="location" required visibility="PUBLIC">
                <Select
                  id="location"
                  name="location"
                  defaultValue={need?.location ?? ""}
                  placeholder="Kies"
                  options={locationOptions}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Hybride, remote of on-site"
                htmlFor="workModel"
                required
                visibility="PUBLIC"
              >
                <Select
                  id="workModel"
                  name="workModel"
                  defaultValue={need?.workModel ?? "HYBRID"}
                  options={WorkModel.options}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Aantal dagen op locatie"
                htmlFor="onsiteDays"
                required={false}
                visibility="PUBLIC"
              >
                <Input
                  id="onsiteDays"
                  name="onsiteDays"
                  type="number"
                  min={0}
                  max={5}
                  defaultValue={need?.onsiteDays ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <div className="flex items-center gap-2">
              <Checkbox
                id="travelRequired"
                name="travelRequired"
                defaultChecked={need?.travelRequired}
                disabled={!editable}
              />
              <label htmlFor="travelRequired" className="text-sm">
                Reisbereidheid vereist
              </label>
            </div>
            <Field
              label="Toelichting reisbereidheid"
              htmlFor="travelNotes"
              required={false}
              visibility="PUBLIC"
            >
              <Textarea
                id="travelNotes"
                name="travelNotes"
                defaultValue={need?.travelNotes ?? ""}
                disabled={!editable}
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Onderbouwing en goedkeuringen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <Field
              label="Waarom is deze vacature nodig?"
              htmlFor="whyNeeded"
              required
              visibility="INTERNAL"
              hint="Voedt de recruitmentstrategie en de recruiterbriefing. Komt niet in de publieke vacaturetekst."
            >
              <Textarea
                id="whyNeeded"
                name="whyNeeded"
                rows={3}
                defaultValue={need?.whyNeeded ?? ""}
                disabled={!editable}
              />
            </Field>
            <Field
              label="Wat is de impact als de vacature niet tijdig wordt ingevuld?"
              htmlFor="impactIfUnfilled"
              required
              visibility="INTERNAL"
            >
              <Textarea
                id="impactIfUnfilled"
                name="impactIfUnfilled"
                rows={3}
                defaultValue={need?.impactIfUnfilled ?? ""}
                disabled={!editable}
              />
            </Field>
            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="headcountApproved"
                  name="headcountApproved"
                  defaultChecked={need?.headcountApproved}
                  disabled={!editable}
                />
                <label htmlFor="headcountApproved" className="text-sm">
                  Headcount goedgekeurd
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="budgetApproved"
                  name="budgetApproved"
                  defaultChecked={need?.budgetApproved}
                  disabled={!editable}
                />
                <label htmlFor="budgetApproved" className="text-sm">
                  Budget goedgekeurd
                </label>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Externe referenties (optioneel)</CardTitle>
          </CardHeader>
          <CardContent>
            <FieldRow cols={3}>
              <Field label="ATS-vacature-ID" htmlFor="atsVacancyId" required={false} visibility="INTERNAL">
                <Input
                  id="atsVacancyId"
                  name="atsVacancyId"
                  defaultValue={vacancy.atsVacancyId ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field label="ATS-vacaturelink" htmlFor="atsVacancyUrl" required={false} visibility="INTERNAL">
                <Input
                  id="atsVacancyUrl"
                  name="atsVacancyUrl"
                  defaultValue={vacancy.atsVacancyUrl ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field label="LinkedIn-vacaturelink" htmlFor="linkedInJobUrl" required={false} visibility="INTERNAL">
                <Input
                  id="linkedInJobUrl"
                  name="linkedInJobUrl"
                  defaultValue={vacancy.linkedInJobUrl ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
          </CardContent>
        </Card>

        {editable && (
          <div className="flex items-center gap-3">
            <Button type="submit">Vacaturebehoefte opslaan</Button>
            <p className="text-xs text-muted-foreground">
              Wijzigingen in bronvelden zetten gekoppelde tekstblokken automatisch
              op &ldquo;opnieuw controleren&rdquo;. Vergrendelde blokken blijven
              ongewijzigd.
            </p>
          </div>
        )}
      </form>

      <form action={savePriority} className="space-y-4">
        <input type="hidden" name="vacancyId" value={vacancy.id} />
        <Card>
          <CardHeader>
            <CardTitle>Prioriteit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-sm text-muted-foreground">
              Prioriteit gaat over belang en urgentie. Health — of de uitvoering op
              koers ligt — staat hier expliciet los van en wordt berekend op het
              tabblad Weekly execution.
            </p>
            <FieldRow cols={3}>
              <Field label="Prioriteitsniveau" htmlFor="level" required>
                <Select
                  id="level"
                  name="level"
                  defaultValue={p?.level ?? "P3_STANDARD"}
                  options={PriorityLevel.options}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Datum voor herbeoordeling"
                htmlFor="reviewDate"
                required={p?.level === "P1_CRITICAL"}
                hint="Verplicht bij P1, zodat een kritieke prioriteit niet onbeperkt blijft staan."
              >
                <Input
                  id="reviewDate"
                  name="reviewDate"
                  type="date"
                  defaultValue={toInputDate(p?.reviewDate)}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Business- of klantdeadline"
                htmlFor="businessDeadline"
                required={false}
              >
                <Input
                  id="businessDeadline"
                  name="businessDeadline"
                  type="date"
                  defaultValue={toInputDate(p?.businessDeadline)}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <Field
              label="Reden voor prioriteit"
              htmlFor="reason"
              required
              visibility="INTERNAL"
            >
              <Textarea
                id="reason"
                name="reason"
                rows={3}
                defaultValue={p?.reason ?? ""}
                disabled={!editable}
              />
            </Field>
            <div className="flex items-center gap-2">
              <Checkbox
                id="revenueCritical"
                name="revenueCritical"
                defaultChecked={p?.revenueCritical}
                disabled={!editable}
              />
              <label htmlFor="revenueCritical" className="text-sm">
                Vacature is omzet- of klantkritisch
              </label>
            </div>

            <div className="grid gap-3 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Vastgesteld door</p>
                <p>
                  {p?.setByName ?? "—"}
                  {p?.setAt ? ` · ${formatDate(p.setAt)}` : ""}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">VP-goedkeuring</p>
                <p>
                  {p?.level === "P1_CRITICAL" ? (
                    p.vpApproved ? (
                      <Badge variant="success">
                        Goedgekeurd {p.vpApprovedAt ? formatDate(p.vpApprovedAt) : ""}
                      </Badge>
                    ) : (
                      <Badge variant="warning">Vereist, nog niet gegeven</Badge>
                    )
                  ) : (
                    <span className="text-muted-foreground">
                      Niet vereist bij dit niveau
                    </span>
                  )}
                </p>
              </div>
              {currentDefault && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">
                    Standaardmotion bij {currentDefault.label}
                  </p>
                  <p>
                    Feedback-SLA {currentDefault.feedbackSlaHours} uur ·
                    herkalibratie na {currentDefault.firstRecalibrationDays}{" "}
                    werkdagen · review{" "}
                    {currentDefault.reviewCadence === "WEEKLY"
                      ? "wekelijks"
                      : "maandelijks"}
                    {currentDefault.midweekPulse ? " · midweekse pulse" : ""}
                    {currentDefault.vpApprovalRequired ? " · VP-goedkeuring vereist" : ""}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        {editable && <Button type="submit">Prioriteit opslaan</Button>}
      </form>
    </div>
  );
}
