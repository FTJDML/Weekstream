import { prisma } from "@/lib/db";
import { can, type SessionUser } from "@/lib/auth";
import {
  saveBlockers,
  saveCandidateProfile,
  saveCertificates,
  saveLanguages,
  saveMustHaves,
  savePreferences,
} from "@/app/actions/profile";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldRow } from "@/components/ui/field";
import { RepeatableCards } from "@/components/repeatable-cards";
import type { VacancyFull } from "@/lib/vacancy";
import { BlockerKind, CefrLevel, Importance } from "@/lib/enums";
import { toInputDate } from "@/lib/utils";

export async function TabProfile({
  vacancy,
  user,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
}) {
  const p = vacancy.candidateProfile;
  const editable = can(user, "vacancy.editProfile");
  const [levels, languages, sectors, stages] = await Promise.all([
    prisma.picklistOption.findMany({
      where: { listKey: "educationLevel", active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.picklistOption.findMany({
      where: { listKey: "language", active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.picklistOption.findMany({
      where: { listKey: "sector", active: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.picklistOption.findMany({
      where: { listKey: "interviewStage", active: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  const hidden = <input type="hidden" name="vacancyId" value={vacancy.id} />;

  return (
    <div className="space-y-6">
      {/* A, C, E — vaste velden in één formulier */}
      <form action={saveCandidateProfile} className="space-y-6">
        {hidden}

        <Card>
          <CardHeader>
            <CardTitle>A. Praktische beschikbaarheid</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-sm text-muted-foreground">
              Deze voorwaarden worden door de recruiter besproken tijdens de
              normale recruiterreview of recruiterscreen. De applicatie neemt
              hierover nooit zelf een beslissing over een kandidaat.
            </p>
            <FieldRow cols={2}>
              <div className="space-y-3 rounded-md border bg-muted/20 p-3">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="sponsorshipAvailable"
                    name="sponsorshipAvailable"
                    defaultChecked={p?.sponsorshipAvailable}
                    disabled={!editable}
                  />
                  <label htmlFor="sponsorshipAvailable" className="text-sm">
                    Visumsponsoring is mogelijk voor deze vacature
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="workRightRequiredAtStart"
                    name="workRightRequiredAtStart"
                    defaultChecked={p?.workRightRequiredAtStart ?? true}
                    disabled={!editable}
                  />
                  <label htmlFor="workRightRequiredAtStart" className="text-sm">
                    Kandidaat moet op de startdatum zelfstandig in Nederland
                    mogen werken
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="mustBeBasedInNL"
                    name="mustBeBasedInNL"
                    defaultChecked={p?.mustBeBasedInNL ?? true}
                    disabled={!editable}
                  />
                  <label htmlFor="mustBeBasedInNL" className="text-sm">
                    Kandidaat moet in Nederland gevestigd of praktisch
                    inzetbaar zijn
                  </label>
                </div>
              </div>
              <Field
                label="Toelichting sponsorshipbeleid"
                htmlFor="sponsorshipNotes"
                required={false}
                visibility="INTERNAL"
                hint="Wordt gebruikt in de recruiterbriefing, bijvoorbeeld om uit te leggen dat het per vacature verschilt."
              >
                <Textarea
                  id="sponsorshipNotes"
                  name="sponsorshipNotes"
                  rows={4}
                  defaultValue={p?.sponsorshipNotes ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <FieldRow cols={3}>
              <Field
                label="Gewenste regio"
                htmlFor="desiredRegion"
                required={false}
                visibility="PUBLIC"
              >
                <Input
                  id="desiredRegion"
                  name="desiredRegion"
                  defaultValue={p?.desiredRegion ?? ""}
                  placeholder="Randstad"
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Specifiek gebied"
                htmlFor="specificArea"
                required={false}
                visibility="PUBLIC"
              >
                <Input
                  id="specificArea"
                  name="specificArea"
                  defaultValue={p?.specificArea ?? ""}
                  placeholder="Amsterdam, Utrecht, Rotterdam"
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Beschikbaar vanaf"
                htmlFor="availableFrom"
                required={false}
              >
                <Input
                  id="availableFrom"
                  name="availableFrom"
                  type="date"
                  defaultValue={toInputDate(p?.availableFrom)}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <Field
              label="Vereiste aanwezigheid op kantoor of klantlocatie"
              htmlFor="onsitePresenceRequired"
              required
              visibility="PUBLIC"
              hint="Formuleer dit als concrete inzetbaarheid, bijvoorbeeld: beschikbaar om gemiddeld drie dagen per week op klantlocaties in Amsterdam, Utrecht en Rotterdam te werken."
            >
              <Textarea
                id="onsitePresenceRequired"
                name="onsitePresenceRequired"
                rows={2}
                defaultValue={p?.onsitePresenceRequired ?? ""}
                disabled={!editable}
              />
            </Field>

            <FieldRow cols={3}>
              <Field
                label="Aantal dagen op locatie"
                htmlFor="profileOnsiteDays"
                required={false}
                visibility="PUBLIC"
              >
                <Input
                  id="profileOnsiteDays"
                  name="onsiteDays"
                  type="number"
                  min={0}
                  max={5}
                  defaultValue={p?.onsiteDays ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Reisbereidheid"
                htmlFor="travelWillingness"
                required={false}
                visibility="PUBLIC"
              >
                <Input
                  id="travelWillingness"
                  name="travelWillingness"
                  defaultValue={p?.travelWillingness ?? ""}
                  disabled={!editable}
                />
              </Field>
              <div className="flex flex-col justify-end gap-3 pb-1">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="internationalTravel"
                    name="internationalTravel"
                    defaultChecked={p?.internationalTravel}
                    disabled={!editable}
                  />
                  <label htmlFor="internationalTravel" className="text-sm">
                    Internationale reisbereidheid
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="availabilityPublic"
                    name="availabilityPublic"
                    defaultChecked={p?.availabilityPublic ?? true}
                    disabled={!editable}
                  />
                  <label htmlFor="availabilityPublic" className="text-sm">
                    Inzetbaarheid publiek opnemen
                  </label>
                </div>
              </div>
            </FieldRow>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>C. Opleiding</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="educationRequired"
                  name="educationRequired"
                  defaultChecked={p?.educationRequired}
                  disabled={!editable}
                />
                <label htmlFor="educationRequired" className="text-sm">
                  Specifieke opleiding vereist
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="equivalentExperienceAllowed"
                  name="equivalentExperienceAllowed"
                  defaultChecked={p?.equivalentExperienceAllowed ?? true}
                  disabled={!editable}
                />
                <label htmlFor="equivalentExperienceAllowed" className="text-sm">
                  Vergelijkbare ervaring toegestaan
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="educationPublic"
                  name="educationPublic"
                  defaultChecked={p?.educationPublic ?? true}
                  disabled={!editable}
                />
                <label htmlFor="educationPublic" className="text-sm">
                  Publiek opnemen
                </label>
              </div>
            </div>
            <FieldRow cols={4}>
              <Field label="Minimaal niveau" htmlFor="educationLevel" required={false}>
                <Select
                  id="educationLevel"
                  name="educationLevel"
                  defaultValue={p?.educationLevel ?? ""}
                  placeholder="Geen minimum"
                  options={levels.map((l) => ({ value: l.value, label: l.labelNl }))}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Opleidingsrichting"
                htmlFor="educationField"
                required={false}
              >
                <Input
                  id="educationField"
                  name="educationField"
                  defaultValue={p?.educationField ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Meerdere toegestane richtingen"
                htmlFor="educationAltFields"
                required={false}
              >
                <Input
                  id="educationAltFields"
                  name="educationAltFields"
                  defaultValue={p?.educationAltFields ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Must-have of voorkeur"
                htmlFor="educationImportance"
                required
              >
                <Select
                  id="educationImportance"
                  name="educationImportance"
                  defaultValue={p?.educationImportance ?? "PREFERENCE"}
                  options={Importance.options.filter(
                    (o) => o.value !== "SOURCING_HINT",
                  )}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>E. Werkervaring</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldRow cols={4}>
              <Field
                label="Minimum relevante ervaring (jaren)"
                htmlFor="minYearsExperience"
                required={false}
                visibility="PUBLIC"
              >
                <Input
                  id="minYearsExperience"
                  name="minYearsExperience"
                  type="number"
                  min={0}
                  defaultValue={p?.minYearsExperience ?? ""}
                  disabled={!editable}
                />
              </Field>
              <div className="flex items-end gap-2 pb-2">
                <Checkbox
                  id="yearsIsHardRequirement"
                  name="yearsIsHardRequirement"
                  defaultChecked={p?.yearsIsHardRequirement}
                  disabled={!editable}
                />
                <label htmlFor="yearsIsHardRequirement" className="text-sm">
                  Aantal jaren is een harde eis
                </label>
              </div>
              <div className="flex items-end gap-2 pb-2">
                <Checkbox
                  id="retailExperienceRequired"
                  name="retailExperienceRequired"
                  defaultChecked={p?.retailExperienceRequired}
                  disabled={!editable}
                />
                <label htmlFor="retailExperienceRequired" className="text-sm">
                  Retailervaring vereist
                </label>
              </div>
              <div className="flex items-end gap-2 pb-2">
                <Checkbox
                  id="consultancyExperienceRequired"
                  name="consultancyExperienceRequired"
                  defaultChecked={p?.consultancyExperienceRequired}
                  disabled={!editable}
                />
                <label
                  htmlFor="consultancyExperienceRequired"
                  className="text-sm"
                >
                  Consultancyervaring vereist
                </label>
              </div>
            </FieldRow>

            <Field
              label="Type retailervaring"
              htmlFor="retailExperienceType"
              required={false}
              visibility="PUBLIC"
            >
              <Textarea
                id="retailExperienceType"
                name="retailExperienceType"
                rows={2}
                defaultValue={p?.retailExperienceType ?? ""}
                disabled={!editable}
              />
            </Field>

            <FieldRow>
              <Field
                label="Gewenste sectoren"
                htmlFor="desiredSectors"
                required={false}
                visibility="PUBLIC"
                hint={`Komma-gescheiden. Suggesties: ${sectors.map((s) => s.labelNl).join(", ")}`}
              >
                <Input
                  id="desiredSectors"
                  name="desiredSectors"
                  defaultValue={p?.desiredSectors ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Alternatieve sectoren"
                htmlFor="alternativeSectors"
                required={false}
                visibility="INTERNAL"
                importance="SOURCING_HINT"
              >
                <Input
                  id="alternativeSectors"
                  name="alternativeSectors"
                  defaultValue={p?.alternativeSectors ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <FieldRow>
              <Field
                label="Gewenste huidige functietitels"
                htmlFor="desiredCurrentTitles"
                required={false}
                visibility="INTERNAL"
                importance="SOURCING_HINT"
              >
                <Input
                  id="desiredCurrentTitles"
                  name="desiredCurrentTitles"
                  defaultValue={p?.desiredCurrentTitles ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Alternatieve functietitels"
                htmlFor="alternativeTitles"
                required={false}
                visibility="INTERNAL"
                importance="SOURCING_HINT"
              >
                <Input
                  id="alternativeTitles"
                  name="alternativeTitles"
                  defaultValue={p?.alternativeTitles ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <FieldRow>
              <Field
                label="Gewenste eerdere functietitels"
                htmlFor="desiredPreviousTitles"
                required={false}
                visibility="INTERNAL"
                importance="SOURCING_HINT"
              >
                <Input
                  id="desiredPreviousTitles"
                  name="desiredPreviousTitles"
                  defaultValue={p?.desiredPreviousTitles ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Gewenste werkgevers"
                htmlFor="desiredEmployers"
                required={false}
                visibility="INTERNAL"
                importance="SOURCING_HINT"
              >
                <Input
                  id="desiredEmployers"
                  name="desiredEmployers"
                  defaultValue={p?.desiredEmployers ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <Field
              label="Eerder behaalde relevante resultaten"
              htmlFor="achievedResults"
              required={false}
              visibility="INTERNAL"
              hint="Wordt gebruikt om interviewvragen te genereren."
            >
              <Textarea
                id="achievedResults"
                name="achievedResults"
                rows={2}
                defaultValue={p?.achievedResults ?? ""}
                disabled={!editable}
              />
            </Field>
            <Field
              label="Gewenste project-, team- of klantcomplexiteit"
              htmlFor="desiredComplexity"
              required={false}
              visibility="INTERNAL"
            >
              <Textarea
                id="desiredComplexity"
                name="desiredComplexity"
                rows={2}
                defaultValue={p?.desiredComplexity ?? ""}
                disabled={!editable}
              />
            </Field>
            <div className="flex items-center gap-2">
              <Checkbox
                id="experiencePublic"
                name="experiencePublic"
                defaultChecked={p?.experiencePublic ?? true}
                disabled={!editable}
              />
              <label htmlFor="experiencePublic" className="text-sm">
                Ervaringseisen publiek opnemen
              </label>
            </div>
          </CardContent>
        </Card>

        {editable && <Button type="submit">Kandidaatprofiel opslaan</Button>}
      </form>

      {/* B. Talen */}
      <form action={saveLanguages}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>B. Taal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RepeatableCards
              prefix="lang"
              cardLabel="Taal"
              addLabel="Taal toevoegen"
              disabled={!editable}
              items={(p?.languages ?? []).map((l) => ({
                id: l.id,
                language: l.language,
                importance: l.importance,
                speaking: l.speaking,
                writing: l.writing,
                reading: l.reading,
                businessReason: l.businessReason,
                isPublic: l.isPublic,
                useInSourcing: l.useInSourcing,
                howAssessed: l.howAssessed,
                neededFor: l.neededFor,
              }))}
              fields={[
                {
                  kind: "select",
                  name: "language",
                  label: "Taal",
                  required: true,
                  width: "half",
                  options: languages.map((l) => ({
                    value: l.value,
                    label: l.labelNl,
                  })),
                  placeholder: "Kies een taal",
                },
                {
                  kind: "select",
                  name: "importance",
                  label: "Must-have of voorkeur",
                  required: true,
                  width: "half",
                  options: Importance.options.filter(
                    (o) => o.value !== "SOURCING_HINT",
                  ),
                },
                {
                  kind: "select",
                  name: "speaking",
                  label: "Spreken",
                  width: "third",
                  options: CefrLevel.options,
                  placeholder: "—",
                },
                {
                  kind: "select",
                  name: "writing",
                  label: "Schrijven",
                  width: "third",
                  options: CefrLevel.options,
                  placeholder: "—",
                },
                {
                  kind: "select",
                  name: "reading",
                  label: "Lezen",
                  width: "third",
                  options: CefrLevel.options,
                  placeholder: "—",
                },
                {
                  kind: "textarea",
                  name: "businessReason",
                  label: "Zakelijke reden",
                  width: "half",
                  visibility: "PUBLIC",
                  hint: "Wordt in de vacaturetekst gebruikt om de eis uit te leggen, bijvoorbeeld: omdat de consultant zelfstandig klantgesprekken in het Nederlands verzorgt.",
                },
                {
                  kind: "textarea",
                  name: "neededFor",
                  label: "Voor welke werkzaamheden is de taal nodig?",
                  width: "half",
                  visibility: "PUBLIC",
                },
                {
                  kind: "textarea",
                  name: "howAssessed",
                  label: "Hoe bespreekt of toetst recruitment dit?",
                  width: "full",
                  visibility: "INTERNAL",
                },
                {
                  kind: "checkbox",
                  name: "isPublic",
                  label: "Publiek opnemen in de vacaturetekst",
                  width: "half",
                },
                {
                  kind: "checkbox",
                  name: "useInSourcing",
                  label: "Gebruiken in sourcing",
                  width: "half",
                },
              ]}
            />
            {editable && <Button type="submit">Talen opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* D. Certificaten */}
      <form action={saveCertificates}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>D. Certificaten</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RepeatableCards
              prefix="cert"
              cardLabel="Certificaat"
              addLabel="Certificaat toevoegen"
              disabled={!editable}
              items={(p?.certificates ?? []).map((c) => ({
                id: c.id,
                name: c.name,
                importance: c.importance,
                alternativeAllowed: c.alternativeAllowed,
                alternatives: c.alternatives,
                isPublic: c.isPublic,
                verification: c.verification,
              }))}
              fields={[
                {
                  kind: "text",
                  name: "name",
                  label: "Naam",
                  required: true,
                  width: "half",
                },
                {
                  kind: "select",
                  name: "importance",
                  label: "Verplicht of gewenst",
                  width: "half",
                  options: [
                    { value: "MUST_HAVE", label: "Verplicht" },
                    { value: "PREFERENCE", label: "Gewenst" },
                  ],
                },
                {
                  kind: "text",
                  name: "alternatives",
                  label: "Mogelijke alternatieven",
                  width: "half",
                },
                {
                  kind: "text",
                  name: "verification",
                  label: "Verificatiemethode",
                  width: "half",
                  visibility: "INTERNAL",
                },
                {
                  kind: "checkbox",
                  name: "alternativeAllowed",
                  label: "Alternatief toegestaan",
                  width: "half",
                },
                {
                  kind: "checkbox",
                  name: "isPublic",
                  label: "Publiek opnemen",
                  width: "half",
                },
              ]}
            />
            {editable && <Button type="submit">Certificaten opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* F. Must-haves */}
      <form action={saveMustHaves}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>F. Custom must-haves (maximaal 5)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Must-haves worden in de vacaturetekst als eis geformuleerd en
              vormen de basis voor de interviewvragen en de scorecard.
            </p>
            <RepeatableCards
              prefix="must"
              cardLabel="Must-have"
              addLabel="Must-have toevoegen"
              max={5}
              disabled={!editable}
              items={(p?.mustHaves ?? []).map((m) => ({
                id: m.id,
                description: m.description,
                whyNecessary: m.whyNecessary,
                howVerified: m.howVerified,
                isPublic: m.isPublic,
                alternativeEvidenceAllowed: m.alternativeEvidenceAllowed,
                exceptionApprover: m.exceptionApprover,
              }))}
              fields={[
                {
                  kind: "textarea",
                  name: "description",
                  label: "Omschrijving",
                  required: true,
                  importance: "MUST_HAVE",
                  visibility: "PUBLIC",
                },
                {
                  kind: "textarea",
                  name: "whyNecessary",
                  label: "Waarom noodzakelijk?",
                  width: "half",
                  visibility: "INTERNAL",
                },
                {
                  kind: "textarea",
                  name: "howVerified",
                  label: "Hoe controleert recruitment dit?",
                  width: "half",
                  visibility: "INTERNAL",
                },
                {
                  kind: "text",
                  name: "exceptionApprover",
                  label: "Wie mag een uitzondering goedkeuren?",
                  width: "half",
                  visibility: "INTERNAL",
                },
                {
                  kind: "checkbox",
                  name: "alternativeEvidenceAllowed",
                  label: "Alternatief bewijs toegestaan",
                  width: "third",
                },
                {
                  kind: "checkbox",
                  name: "isPublic",
                  label: "Publiek opnemen",
                  width: "third",
                },
              ]}
            />
            {editable && <Button type="submit">Must-haves opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* G. Voorkeuren */}
      <form action={savePreferences}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>G. Voorkeuren (maximaal 5)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Voorkeuren worden nooit als eis geformuleerd. Ze komen in het blok
              &ldquo;Daarnaast zien we graag&rdquo; en kunnen als sourcinghint
              worden gebruikt.
            </p>
            <RepeatableCards
              prefix="pref"
              cardLabel="Voorkeur"
              addLabel="Voorkeur toevoegen"
              max={5}
              disabled={!editable}
              items={(p?.preferences ?? []).map((x) => ({
                id: x.id,
                description: x.description,
                whyDesired: x.whyDesired,
                isPublic: x.isPublic,
                useAsSourcingHint: x.useAsSourcingHint,
              }))}
              fields={[
                {
                  kind: "textarea",
                  name: "description",
                  label: "Omschrijving",
                  required: true,
                  importance: "PREFERENCE",
                  visibility: "PUBLIC",
                },
                {
                  kind: "textarea",
                  name: "whyDesired",
                  label: "Waarom gewenst?",
                  width: "full",
                  visibility: "INTERNAL",
                },
                {
                  kind: "checkbox",
                  name: "isPublic",
                  label: "Publiek opnemen",
                  width: "half",
                },
                {
                  kind: "checkbox",
                  name: "useAsSourcingHint",
                  label: "Gebruiken als sourcinghint",
                  width: "half",
                },
              ]}
            />
            {editable && <Button type="submit">Voorkeuren opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* H. Blockers en reviewpunten */}
      <form action={saveBlockers}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>H. Blockers en reviewpunten</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border-l-4 border-l-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">Nooit automatisch toegepast</p>
              <p>
                Een harde blocker is een objectieve voorwaarde, een reviewpunt is
                een bespreekonderwerp. De applicatie past deze items nooit
                automatisch toe op kandidaten en wijst niemand af — de recruiter
                weegt dit zelf tijdens de screen.
              </p>
            </div>
            <RepeatableCards
              prefix="block"
              cardLabel="Item"
              addLabel="Blocker of reviewpunt toevoegen"
              disabled={!editable}
              items={(p?.blockers ?? []).map((b) => ({
                id: b.id,
                description: b.description,
                kind: b.kind,
                reason: b.reason,
                exceptionPossible: b.exceptionPossible,
                exceptionDecider: b.exceptionDecider,
                discussInStage: b.discussInStage,
                recruiterNote: b.recruiterNote,
              }))}
              fields={[
                {
                  kind: "textarea",
                  name: "description",
                  label: "Omschrijving",
                  required: true,
                  visibility: "INTERNAL",
                },
                {
                  kind: "select",
                  name: "kind",
                  label: "Hard blocker of reviewpunt",
                  width: "half",
                  options: BlockerKind.options,
                },
                {
                  kind: "select",
                  name: "discussInStage",
                  label: "In welke selectiefase bespreken?",
                  width: "half",
                  placeholder: "Kies een fase",
                  options: stages.map((s) => ({
                    value: s.value,
                    label: s.labelNl,
                  })),
                },
                {
                  kind: "textarea",
                  name: "reason",
                  label: "Reden",
                  width: "half",
                  visibility: "INTERNAL",
                },
                {
                  kind: "textarea",
                  name: "recruiterNote",
                  label: "Recruiternotitie",
                  width: "half",
                  visibility: "INTERNAL",
                  hint: "Hoe pak je dit gesprek aan? Bijvoorbeeld: bespreek dit vroeg en vriendelijk.",
                },
                {
                  kind: "text",
                  name: "exceptionDecider",
                  label: "Wie beslist over een uitzondering?",
                  width: "half",
                  visibility: "INTERNAL",
                },
                {
                  kind: "checkbox",
                  name: "exceptionPossible",
                  label: "Uitzondering mogelijk",
                  width: "half",
                },
              ]}
            />
            {editable && <Button type="submit">Blockers opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {!editable && (
        <FieldGroup>
          <p className="text-sm text-muted-foreground">
            Je huidige rol mag het kandidaatprofiel bekijken maar niet wijzigen.
            Het kandidaatprofiel wordt vastgesteld door de DCS of hiring manager.
          </p>
        </FieldGroup>
      )}
    </div>
  );
}
