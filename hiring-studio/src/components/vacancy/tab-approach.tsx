import { prisma } from "@/lib/db";
import { can, type SessionUser } from "@/lib/auth";
import {
  addChannel,
  decideAiSuggestion,
  prefillLinkedInInput,
  saveChannels,
  saveJobTitles,
  saveLinkedInInput,
  saveTargetCompanies,
} from "@/app/actions/approach";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldRow } from "@/components/ui/field";
import { RepeatableCards } from "@/components/repeatable-cards";
import { AiSuggestionBadge } from "@/components/badges";
import type { VacancyFull } from "@/lib/vacancy";
import { ChannelType, OutputLanguage, RankPriority, SearchBreadth } from "@/lib/enums";
import { toInputDate } from "@/lib/utils";

export async function TabApproach({
  vacancy,
  user,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
}) {
  const editable = can(user, "vacancy.editApproach");
  const li = vacancy.linkedInInput;
  const hidden = <input type="hidden" name="vacancyId" value={vacancy.id} />;

  const sectors = await prisma.picklistOption.findMany({
    where: { listKey: "sector", active: true },
    orderBy: { sortOrder: "asc" },
  });

  const aiCompanies = vacancy.targetCompanies.filter(
    (c) => c.aiSuggested && !c.approved,
  );
  const aiTitles = vacancy.jobTitles.filter((t) => t.aiSuggested && !t.approved);
  const usedChannels = new Set(vacancy.channels.map((c) => c.channel));
  const availableChannels = ChannelType.options.filter(
    (o) => !usedChannels.has(o.value) || o.value === "CUSTOM",
  );

  return (
    <div className="space-y-6">
      {(aiCompanies.length > 0 || aiTitles.length > 0) && (
        <Card className="border-violet-200 bg-violet-50/50">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              AI-suggesties <AiSuggestionBadge />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              Deze bedrijven en titels zijn door de AI voorgesteld. Ze worden pas
              onderdeel van de aanpak nadat je ze goedkeurt.
            </p>
            {[...aiCompanies.map((c) => ({ ...c, kind: "company" as const, label: c.companyName })),
              ...aiTitles.map((t) => ({ ...t, kind: "title" as const, label: t.title }))].map(
              (item) => (
                <form
                  key={`${item.kind}-${item.id}`}
                  action={decideAiSuggestion}
                  className="flex flex-wrap items-center gap-2 rounded-md border bg-background p-2"
                >
                  <input type="hidden" name="vacancyId" value={vacancy.id} />
                  <input type="hidden" name="kind" value={item.kind} />
                  <input type="hidden" name="id" value={item.id} />
                  <span className="flex-1">
                    {item.kind === "company" ? "Bedrijf" : "Functietitel"}:{" "}
                    <strong>{item.label}</strong>
                  </span>
                  <Button
                    type="submit"
                    name="decision"
                    value="approve"
                    size="sm"
                    disabled={!editable}
                  >
                    Goedkeuren
                  </Button>
                  <Button
                    type="submit"
                    name="decision"
                    value="reject"
                    size="sm"
                    variant="outline"
                    disabled={!editable}
                  >
                    Verwerpen
                  </Button>
                </form>
              ),
            )}
          </CardContent>
        </Card>
      )}

      {/* A. Kanalen */}
      <form action={saveChannels}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>A. Kanalen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Vink aan welke kanalen je gebruikt en leg per kanaal doel, eigenaar
              en evaluatiemoment vast. Deze gegevens vormen de basis van de
              kanaalstrategie in de Recruitment Strategy Pack.
            </p>
            <RepeatableCards
              prefix="chan"
              cardLabel="Kanaal"
              addLabel="Kanaal toevoegen"
              disabled={!editable}
              items={vacancy.channels.map((c) => ({
                id: c.id,
                channel: c.channel,
                customName: c.customName,
                inUse: c.inUse,
                targetPersona: c.targetPersona,
                purpose: c.purpose,
                startDate: toInputDate(c.startDate),
                endDate: toInputDate(c.endDate),
                evaluationDate: toInputDate(c.evaluationDate),
                owner: c.owner,
                budget: c.budget,
                keyMessage: c.keyMessage,
                extraInstructions: c.extraInstructions,
                weeklyActivity: c.weeklyActivity,
                stopAdjustScaleRule: c.stopAdjustScaleRule,
                result: c.result,
              }))}
              fields={[
                {
                  kind: "select",
                  name: "channel",
                  label: "Kanaal",
                  required: true,
                  width: "half",
                  options: ChannelType.options,
                },
                {
                  kind: "text",
                  name: "customName",
                  label: "Naam bij custom kanaal",
                  width: "half",
                },
                {
                  kind: "checkbox",
                  name: "inUse",
                  label: "Gebruiken voor deze vacature",
                  width: "half",
                },
                {
                  kind: "text",
                  name: "owner",
                  label: "Eigenaar",
                  width: "half",
                },
                {
                  kind: "text",
                  name: "targetPersona",
                  label: "Doelpersona",
                  width: "half",
                },
                {
                  kind: "text",
                  name: "budget",
                  label: "Budget (optioneel)",
                  width: "half",
                },
                { kind: "date", name: "startDate", label: "Startdatum", width: "third" },
                { kind: "date", name: "endDate", label: "Einddatum", width: "third" },
                {
                  kind: "date",
                  name: "evaluationDate",
                  label: "Evaluatiedatum",
                  width: "third",
                },
                {
                  kind: "textarea",
                  name: "keyMessage",
                  label: "Kernboodschap",
                  width: "half",
                },
                {
                  kind: "textarea",
                  name: "weeklyActivity",
                  label: "Wekelijkse activiteit",
                  width: "half",
                },
                {
                  kind: "textarea",
                  name: "stopAdjustScaleRule",
                  label: "Stoppen, aanpassen of opschalen bij",
                  width: "half",
                  hint: "Maak dit meetbaar, bijvoorbeeld: responsratio onder 20% na 30 outreaches.",
                },
                {
                  kind: "textarea",
                  name: "extraInstructions",
                  label: "Extra instructies",
                  width: "half",
                },
                {
                  kind: "textarea",
                  name: "result",
                  label: "Resultaat tot nu toe",
                  width: "full",
                },
              ]}
            />
            {editable && <Button type="submit">Kanalen opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {editable && availableChannels.length > 0 && (
        <form action={addChannel} className="flex flex-wrap items-end gap-2">
          {hidden}
          <div className="space-y-1">
            <label htmlFor="newChannel" className="block text-xs text-muted-foreground">
              Standaardkanaal toevoegen
            </label>
            <Select
              id="newChannel"
              name="channel"
              options={availableChannels}
              className="w-64"
            />
          </div>
          <Input name="customName" placeholder="Naam bij custom kanaal" className="w-64" />
          <Button type="submit" variant="outline" size="sm">
            Toevoegen
          </Button>
        </form>
      )}

      {/* B. Targetbedrijven */}
      <form action={saveTargetCompanies}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>B. Targetbedrijven</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RepeatableCards
              prefix="target"
              cardLabel="Targetbedrijf"
              addLabel="Targetbedrijf toevoegen"
              disabled={!editable}
              items={vacancy.targetCompanies
                .filter((c) => c.approved)
                .map((c) => ({
                  id: c.id,
                  companyName: c.companyName,
                  businessUnit: c.businessUnit,
                  desiredTitles: c.desiredTitles,
                  alternativeTitles: c.alternativeTitles,
                  includeAlumni: c.includeAlumni,
                  priority: c.priority,
                  outreachAllowed: c.outreachAllowed,
                  accountConflict: c.accountConflict,
                  conflictNote: c.conflictNote,
                  extraInstruction: c.extraInstruction,
                }))}
              fields={[
                {
                  kind: "text",
                  name: "companyName",
                  label: "Bedrijfsnaam",
                  required: true,
                  width: "half",
                },
                {
                  kind: "text",
                  name: "businessUnit",
                  label: "Specifieke businessunit",
                  width: "half",
                },
                {
                  kind: "text",
                  name: "desiredTitles",
                  label: "Gewenste functietitels",
                  width: "half",
                },
                {
                  kind: "text",
                  name: "alternativeTitles",
                  label: "Alternatieve functietitels",
                  width: "half",
                },
                {
                  kind: "select",
                  name: "priority",
                  label: "Prioriteit",
                  width: "third",
                  options: RankPriority.options,
                },
                {
                  kind: "checkbox",
                  name: "includeAlumni",
                  label: "Ook alumni meenemen",
                  width: "third",
                },
                {
                  kind: "checkbox",
                  name: "outreachAllowed",
                  label: "Actief benaderen toegestaan",
                  width: "third",
                },
                {
                  kind: "checkbox",
                  name: "accountConflict",
                  label: "Account- of klantconflict",
                  width: "third",
                },
                {
                  kind: "textarea",
                  name: "conflictNote",
                  label: "Toelichting conflict",
                  width: "half",
                  visibility: "INTERNAL",
                },
                {
                  kind: "textarea",
                  name: "extraInstruction",
                  label: "Extra instructie",
                  width: "half",
                  visibility: "INTERNAL",
                },
              ]}
            />
            {editable && <Button type="submit">Targetbedrijven opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Functietitels */}
      <form action={saveJobTitles}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>Functietitels voor sourcing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RepeatableCards
              prefix="title"
              cardLabel="Functietitel"
              addLabel="Functietitel toevoegen"
              disabled={!editable}
              items={vacancy.jobTitles
                .filter((t) => t.approved)
                .map((t) => ({ id: t.id, title: t.title, kind: t.kind }))}
              fields={[
                {
                  kind: "text",
                  name: "title",
                  label: "Titel",
                  required: true,
                  width: "half",
                  importance: "SOURCING_HINT",
                },
                {
                  kind: "select",
                  name: "kind",
                  label: "Soort",
                  width: "half",
                  options: [
                    { value: "PRIMARY", label: "Belangrijkste titel" },
                    { value: "ALTERNATIVE", label: "Alternatieve titel" },
                    { value: "PREVIOUS", label: "Eerdere functietitel" },
                  ],
                },
              ]}
            />
            {editable && <Button type="submit">Functietitels opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* C. LinkedIn Recruiter-input */}
      <Card>
        <CardHeader>
          <CardTitle>C. LinkedIn Recruiter-input</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Deze input voedt de LinkedIn Recruiter-strategie: drie searches,
              Boolean strings en de outreach.
            </p>
            {editable && (
              <form action={prefillLinkedInInput}>
                {hidden}
                <Button type="submit" variant="outline" size="sm">
                  Overnemen uit profiel en aanpak
                </Button>
              </form>
            )}
          </div>

          <form action={saveLinkedInInput} className="space-y-6">
            {hidden}
            <FieldRow>
              <Field
                label="Belangrijkste functietitels"
                htmlFor="primaryTitles"
                required
                visibility="INTERNAL"
                importance="SOURCING_HINT"
                hint="Komma-gescheiden. Deze titels vormen de kern van de gerichte search."
              >
                <Input
                  id="primaryTitles"
                  name="primaryTitles"
                  defaultValue={li?.primaryTitles ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Alternatieve titels"
                htmlFor="altTitles"
                required={false}
                visibility="INTERNAL"
                importance="SOURCING_HINT"
              >
                <Input
                  id="altTitles"
                  name="alternativeTitles"
                  defaultValue={li?.alternativeTitles ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field
                label="Vereiste skills"
                htmlFor="requiredSkills"
                required
                visibility="INTERNAL"
                importance="MUST_HAVE"
              >
                <Input
                  id="requiredSkills"
                  name="requiredSkills"
                  defaultValue={li?.requiredSkills ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Gewenste skills"
                htmlFor="desiredSkills"
                required={false}
                visibility="INTERNAL"
                importance="PREFERENCE"
              >
                <Input
                  id="desiredSkills"
                  name="desiredSkills"
                  defaultValue={li?.desiredSkills ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field
                label="Sectoren"
                htmlFor="liSectors"
                required={false}
                visibility="INTERNAL"
                hint={`Suggesties: ${sectors.map((s) => s.labelNl).join(", ")}`}
              >
                <Input
                  id="liSectors"
                  name="sectors"
                  defaultValue={li?.sectors ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Targetbedrijven"
                htmlFor="liCompanies"
                required={false}
                visibility="INTERNAL"
              >
                <Input
                  id="liCompanies"
                  name="targetCompanies"
                  defaultValue={li?.targetCompanies ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow cols={3}>
              <Field label="Regio's" htmlFor="liRegions" required visibility="INTERNAL">
                <Input
                  id="liRegions"
                  name="regions"
                  defaultValue={li?.regions ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field label="Talen" htmlFor="liLanguages" required={false} visibility="INTERNAL">
                <Input
                  id="liLanguages"
                  name="languages"
                  defaultValue={li?.languages ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Certificaten"
                htmlFor="liCertificates"
                required={false}
                visibility="INTERNAL"
              >
                <Input
                  id="liCertificates"
                  name="certificates"
                  defaultValue={li?.certificates ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow cols={3}>
              <Field
                label="Uitsluitwoorden"
                htmlFor="excludeKeywords"
                required={false}
                visibility="INTERNAL"
                hint="Woorden die in de Boolean met NOT worden uitgesloten, bijvoorbeeld recruiter of student."
              >
                <Input
                  id="excludeKeywords"
                  name="excludeKeywords"
                  defaultValue={li?.excludeKeywords ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field label="Breedte van de search" htmlFor="searchBreadth" required>
                <Select
                  id="searchBreadth"
                  name="searchBreadth"
                  defaultValue={li?.searchBreadth ?? "BALANCED"}
                  options={SearchBreadth.options}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Gewenst aantal kandidaten"
                htmlFor="desiredCandidateCount"
                required={false}
              >
                <Input
                  id="desiredCandidateCount"
                  name="desiredCandidateCount"
                  type="number"
                  defaultValue={li?.desiredCandidateCount ?? 40}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow cols={3}>
              <Field label="Outreachtaal" htmlFor="outreachLanguage" required>
                <Select
                  id="outreachLanguage"
                  name="outreachLanguage"
                  defaultValue={li?.outreachLanguage ?? "NL"}
                  options={OutputLanguage.options}
                  disabled={!editable}
                />
              </Field>
              <Field label="Afzender" htmlFor="sender" required={false}>
                <Input
                  id="sender"
                  name="sender"
                  defaultValue={li?.sender ?? vacancy.recruiter?.name ?? ""}
                  disabled={!editable}
                />
              </Field>
              <div className="flex items-end gap-2 pb-2">
                <Checkbox
                  id="mentionSalaryInFirstMessage"
                  name="mentionSalaryInFirstMessage"
                  defaultChecked={li?.mentionSalaryInFirstMessage}
                  disabled={!editable}
                />
                <label htmlFor="mentionSalaryInFirstMessage" className="text-sm">
                  Salaris in eerste bericht noemen
                </label>
              </div>
            </FieldRow>
            <Field
              label="Extra aandachtspunten voor de search"
              htmlFor="approachNotes"
              required={false}
              visibility="INTERNAL"
            >
              <Textarea
                id="approachNotes"
                name="approachNotes"
                rows={2}
                placeholder="Optioneel; wordt meegegeven als extra instructie bij het genereren."
                disabled={!editable}
              />
            </Field>
            {editable && <Button type="submit">LinkedIn-input opslaan</Button>}
          </form>
        </CardContent>
      </Card>

      {!editable && (
        <p className="text-sm text-muted-foreground">
          De recruitmentaanpak wordt door de recruiter beheerd. Je kunt hem hier
          bekijken maar niet wijzigen.
        </p>
      )}
    </div>
  );
}
