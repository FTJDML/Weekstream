import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/lib/auth";
import { createVacancy } from "@/app/actions/vacancy";
import { Wizard } from "@/components/wizard";
import { Field, FieldGroup, FieldRow } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty";
import {
  ContractType,
  NewOrReplace,
  PriorityLevel,
  Seniority,
  WorkModel,
} from "@/lib/enums";

async function picklist(listKey: string) {
  const rows = await prisma.picklistOption.findMany({
    where: { listKey, active: true },
    orderBy: { sortOrder: "asc" },
  });
  return rows.map((r) => ({ value: r.value, label: r.labelNl }));
}

export default async function NewVacancyPage() {
  const user = await getCurrentUser();
  if (!can(user, "vacancy.create")) {
    return (
      <EmptyState
        title="Geen rechten"
        description="Je huidige rol mag geen vacature aanmaken. Wissel links van rol om dit te demonstreren."
      />
    );
  }

  const [users, units, locations] = await Promise.all([
    prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    picklist("businessUnit"),
    picklist("location"),
  ]);

  const dcsOptions = users
    .filter((u) => u.role === "DCS")
    .map((u) => ({ value: u.id, label: u.name }));
  const hmOptions = users
    .filter((u) => u.role === "DCS" || u.role === "VP")
    .map((u) => ({ value: u.id, label: u.name }));
  const recruiterOptions = users
    .filter((u) => u.role === "RECRUITER" || u.role === "ADMIN")
    .map((u) => ({ value: u.id, label: u.name }));

  return (
    <form action={createVacancy} className="space-y-6">
      <div>
        <h1>Nieuwe vacature</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Vul de vacaturebehoefte in vier korte stappen in. Kandidaatprofiel,
          recruitmentaanpak en vacaturetekst volgen daarna per module.
        </p>
      </div>

      <Wizard
        submitLabel="Vacature aanmaken"
        summary={
          <Card>
            <CardHeader>
              <CardTitle>Wat gebeurt hierna?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                Na het aanmaken opent het kandidaatprofiel. De vacature krijgt
                status <strong>Concept</strong>.
              </p>
              <ol className="list-decimal space-y-1 pl-5">
                <li>Kandidaatprofiel vastleggen</li>
                <li>Recruitmentaanpak en kanalen bepalen</li>
                <li>Functieverwachtingen en aantrekkelijkheid</li>
                <li>Vacaturetekst per blok genereren</li>
                <li>Recruitment- en LinkedIn-strategie</li>
                <li>Wekelijkse doelen instellen</li>
              </ol>
              <p>
                Informatie die je hier invult wordt hergebruikt in alle outputs;
                je voert niets twee keer in.
              </p>
            </CardContent>
          </Card>
        }
        steps={[
          {
            id: "basis",
            title: "Basisgegevens",
            description:
              "Wie is verantwoordelijk en om welke rol gaat het? Het interne vacature-ID wordt automatisch gegenereerd als je het leeg laat.",
            content: (
              <FieldGroup>
                <FieldRow>
                  <Field
                    label="Publieke functietitel"
                    htmlFor="publicTitle"
                    required
                    visibility="PUBLIC"
                    hint="De titel zoals kandidaten die zien. Gebruik het niveau in de titel als dat relevant is, bijvoorbeeld 'Senior'."
                  >
                    <Input
                      id="publicTitle"
                      name="publicTitle"
                      placeholder="Senior Data & AI Consultant Retail"
                    />
                  </Field>
                  <Field
                    label="Interne CGI-rolnaam"
                    htmlFor="internalRole"
                    required={false}
                    visibility="INTERNAL"
                    hint="De CGI-rolbenaming en het interne niveau; komt nooit in de vacaturetekst."
                  >
                    <Input
                      id="internalRole"
                      name="internalRole"
                      placeholder="Consultant — Senior Consultant (Data & AI)"
                    />
                  </Field>
                </FieldRow>
                <FieldRow>
                  <Field
                    label="Interne vacature-ID"
                    htmlFor="internalId"
                    required={false}
                    visibility="INTERNAL"
                  >
                    <Input
                      id="internalId"
                      name="internalId"
                      placeholder="Automatisch (CGI-RCS-jaar-nummer)"
                    />
                  </Field>
                  <Field
                    label="Businessunit"
                    htmlFor="businessUnit"
                    required
                    visibility="PUBLIC"
                  >
                    <Select
                      id="businessUnit"
                      name="businessUnit"
                      placeholder="Kies een businessunit"
                      options={units}
                    />
                  </Field>
                </FieldRow>
                <FieldRow cols={3}>
                  <Field label="DCS" htmlFor="dcsId" required visibility="INTERNAL">
                    <Select
                      id="dcsId"
                      name="dcsId"
                      placeholder="Kies DCS"
                      options={dcsOptions}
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
                      placeholder="Kies hiring manager"
                      options={hmOptions}
                    />
                  </Field>
                  <Field
                    label="Verantwoordelijke recruiter"
                    htmlFor="recruiterId"
                    required={false}
                    visibility="INTERNAL"
                    hint="Mag later worden toegewezen, maar is verplicht vóór publicatie."
                  >
                    <Select
                      id="recruiterId"
                      name="recruiterId"
                      placeholder="Nog niet toegewezen"
                      options={recruiterOptions}
                    />
                  </Field>
                </FieldRow>
              </FieldGroup>
            ),
          },
          {
            id: "behoefte",
            title: "Vacaturebehoefte",
            description:
              "Waarom, wanneer en onder welke voorwaarden is iemand nodig?",
            content: (
              <div className="space-y-8">
                <FieldGroup title="Omvang en niveau">
                  <FieldRow cols={4}>
                    <Field label="Aantal hires" htmlFor="hires" required>
                      <Input
                        id="hires"
                        name="hires"
                        type="number"
                        min={1}
                        defaultValue={1}
                      />
                    </Field>
                    <Field label="Functieniveau" htmlFor="seniority" required>
                      <Select
                        id="seniority"
                        name="seniority"
                        defaultValue="SENIOR"
                        options={Seniority.options}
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
                        defaultValue="NEW"
                        options={NewOrReplace.options}
                      />
                    </Field>
                    <Field label="Uren per week" htmlFor="hoursPerWeek" required>
                      <Input
                        id="hoursPerWeek"
                        name="hoursPerWeek"
                        type="number"
                        min={8}
                        max={40}
                        defaultValue={40}
                      />
                    </Field>
                  </FieldRow>
                </FieldGroup>

                <FieldGroup title="Timing">
                  <FieldRow>
                    <Field
                      label="Gewenste startdatum"
                      htmlFor="desiredStartDate"
                      required
                    >
                      <Input
                        id="desiredStartDate"
                        name="desiredStartDate"
                        type="date"
                      />
                    </Field>
                    <Field
                      label="Laatst acceptabele startdatum"
                      htmlFor="latestStartDate"
                      required={false}
                      hint="Gebruikt om te bepalen of een vacature nog op koers ligt."
                    >
                      <Input
                        id="latestStartDate"
                        name="latestStartDate"
                        type="date"
                      />
                    </Field>
                  </FieldRow>
                </FieldGroup>

                <FieldGroup title="Voorwaarden">
                  <FieldRow cols={3}>
                    <Field
                      label="Interne salarisrange minimum"
                      htmlFor="salaryMin"
                      required
                      visibility="INTERNAL"
                      hint="Bruto per maand bij een fulltime dienstverband."
                    >
                      <Input
                        id="salaryMin"
                        name="salaryMin"
                        type="number"
                        placeholder="5800"
                      />
                    </Field>
                    <Field
                      label="Interne salarisrange maximum"
                      htmlFor="salaryMax"
                      required
                      visibility="INTERNAL"
                    >
                      <Input
                        id="salaryMax"
                        name="salaryMax"
                        type="number"
                        placeholder="7400"
                      />
                    </Field>
                    <Field label="Contractvorm" htmlFor="contractType" required>
                      <Select
                        id="contractType"
                        name="contractType"
                        defaultValue="PERMANENT"
                        options={ContractType.options}
                      />
                    </Field>
                  </FieldRow>
                  <FieldRow cols={3}>
                    <Field
                      label="Standplaats"
                      htmlFor="location"
                      required
                      visibility="PUBLIC"
                    >
                      <Select
                        id="location"
                        name="location"
                        placeholder="Kies een standplaats"
                        options={locations}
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
                        defaultValue="HYBRID"
                        options={WorkModel.options}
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
                        placeholder="3"
                      />
                    </Field>
                  </FieldRow>
                  <div className="flex items-center gap-2">
                    <Checkbox id="travelRequired" name="travelRequired" />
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
                      placeholder="Reizen binnen Nederland naar klantlocaties in Amsterdam, Utrecht en Rotterdam."
                    />
                  </Field>
                </FieldGroup>

                <FieldGroup title="Onderbouwing">
                  <Field
                    label="Waarom is deze vacature nodig?"
                    htmlFor="whyNeeded"
                    required
                    visibility="INTERNAL"
                    hint="Wordt gebruikt voor de recruitmentstrategie en de interne briefing, niet in de vacaturetekst."
                  >
                    <Textarea id="whyNeeded" name="whyNeeded" rows={3} />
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
                    />
                  </Field>
                  <div className="flex flex-wrap gap-6">
                    <div className="flex items-center gap-2">
                      <Checkbox id="headcountApproved" name="headcountApproved" />
                      <label htmlFor="headcountApproved" className="text-sm">
                        Headcount goedgekeurd
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="budgetApproved" name="budgetApproved" />
                      <label htmlFor="budgetApproved" className="text-sm">
                        Budget goedgekeurd
                      </label>
                    </div>
                  </div>
                </FieldGroup>
              </div>
            ),
          },
          {
            id: "prioriteit",
            title: "Prioriteit",
            description:
              "Prioriteit gaat over belang en urgentie. Health — of de uitvoering op koers ligt — wordt apart bijgehouden en hoeft hier niet te worden ingevuld.",
            content: (
              <div className="space-y-8">
                <FieldGroup>
                  <FieldRow>
                    <Field
                      label="Prioriteitsniveau"
                      htmlFor="priorityLevel"
                      required
                      hint="P1 is uitsluitend voor vacatures met een klantcommitment of harde deadline en vereist VP-goedkeuring."
                    >
                      <Select
                        id="priorityLevel"
                        name="priorityLevel"
                        defaultValue="P3_STANDARD"
                        options={PriorityLevel.options}
                      />
                    </Field>
                    <Field
                      label="Datum waarop prioriteit opnieuw wordt beoordeeld"
                      htmlFor="priorityReviewDate"
                      required={false}
                      hint="Verplicht bij P1: zo blijft P1 niet onbeperkt staan."
                    >
                      <Input
                        id="priorityReviewDate"
                        name="priorityReviewDate"
                        type="date"
                      />
                    </Field>
                  </FieldRow>
                  <Field
                    label="Reden voor prioriteit"
                    htmlFor="priorityReason"
                    required
                    visibility="INTERNAL"
                  >
                    <Textarea
                      id="priorityReason"
                      name="priorityReason"
                      rows={3}
                      placeholder="Bijvoorbeeld: gekoppeld aan een gegund klantprogramma met startdatum in Q4."
                    />
                  </Field>
                  <FieldRow>
                    <Field
                      label="Business- of klantdeadline"
                      htmlFor="businessDeadline"
                      required={false}
                    >
                      <Input
                        id="businessDeadline"
                        name="businessDeadline"
                        type="date"
                      />
                    </Field>
                    <div className="flex items-end gap-2 pb-2">
                      <Checkbox id="revenueCritical" name="revenueCritical" />
                      <label htmlFor="revenueCritical" className="text-sm">
                        Vacature is omzet- of klantkritisch
                      </label>
                    </div>
                  </FieldRow>
                </FieldGroup>

                <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                  <p className="font-medium">Standaardmotion per niveau</p>
                  <ul className="mt-2 space-y-1 text-muted-foreground">
                    <li>
                      <strong>P1</strong> — VP-goedkeuring, sourcing vanaf dag
                      één, elke maandag inhoudelijk, feedback-SLA 24 uur,
                      herkalibratie na 5 werkdagen.
                    </li>
                    <li>
                      <strong>P2</strong> — sourcing vanaf dag één, elke maandag,
                      feedback-SLA 48 uur, herkalibratie na 10 werkdagen.
                    </li>
                    <li>
                      <strong>P3</strong> — inbound plus gerichte sourcing,
                      feedback-SLA 3 werkdagen, herkalibratie na 15 werkdagen.
                    </li>
                    <li>
                      <strong>P4</strong> — talent mapping, maandelijkse review,
                      nog geen volledige vacaturemotion.
                    </li>
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Alle termijnen zijn aanpasbaar in Instellingen.
                  </p>
                </div>
              </div>
            ),
          },
          {
            id: "externe-referenties",
            title: "Externe referenties",
            description:
              "Optioneel. Er is geen ATS-integratie; deze velden zijn alleen om terug te kunnen vinden waar de vacature verder leeft.",
            content: (
              <FieldGroup>
                <FieldRow cols={3}>
                  <Field
                    label="ATS-vacature-ID"
                    htmlFor="atsVacancyId"
                    required={false}
                    visibility="INTERNAL"
                  >
                    <Input id="atsVacancyId" name="atsVacancyId" />
                  </Field>
                  <Field
                    label="ATS-vacaturelink"
                    htmlFor="atsVacancyUrl"
                    required={false}
                    visibility="INTERNAL"
                  >
                    <Input id="atsVacancyUrl" name="atsVacancyUrl" type="url" />
                  </Field>
                  <Field
                    label="LinkedIn-vacaturelink"
                    htmlFor="linkedInJobUrl"
                    required={false}
                    visibility="INTERNAL"
                  >
                    <Input
                      id="linkedInJobUrl"
                      name="linkedInJobUrl"
                      type="url"
                    />
                  </Field>
                </FieldRow>
              </FieldGroup>
            ),
          },
        ]}
      />
    </form>
  );
}
