import { Sparkles } from "lucide-react";
import { can, type SessionUser } from "@/lib/auth";
import {
  generateScript,
  generateStrategy,
  recalculateFunnelTargets,
  saveFunnelTargets,
  saveInterviewStages,
  savePersona,
  saveScorecard,
  saveStrategyCard,
  saveWeeklyActivities,
} from "@/app/actions/strategy";
import { requestApproval } from "@/app/actions/vacancy";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Field, FieldRow } from "@/components/ui/field";
import { RepeatableCards } from "@/components/repeatable-cards";
import { CopyButton } from "@/components/copy-button";
import { AiSuggestionBadge, TextStatusBadge } from "@/components/badges";
import { EmptyState } from "@/components/ui/empty";
import type { VacancyFull } from "@/lib/vacancy";
import { funnelTotals } from "@/lib/vacancy";
import { getSettings } from "@/lib/settings";
import { BACKWARD_CHAIN, FUNNEL_GROUPS } from "@/lib/funnel";
import {
  FunnelStage,
  PersonaKind,
  PriorityLevel,
  ScorecardAdvice,
  ScorecardVerdict,
} from "@/lib/enums";
import type { RecruiterScriptResult } from "@/lib/ai/contracts";
import { euro, formatDate, formatDateTime, parseJson, toInputDate } from "@/lib/utils";

export async function TabStrategy({
  vacancy,
  user,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
}) {
  const editable = can(user, "vacancy.editStrategy");
  const s = vacancy.strategy;
  const settings = await getSettings();
  const hidden = <input type="hidden" name="vacancyId" value={vacancy.id} />;
  const warnings = parseJson<string[]>(s?.warnings, []);
  const script = vacancy.recruiterScript
    ? parseJson<RecruiterScriptResult | null>(vacancy.recruiterScript.payload, null)
    : null;
  const scriptWarnings = parseJson<string[]>(vacancy.recruiterScript?.warnings, []);
  const totals = funnelTotals(vacancy);
  const need = vacancy.need;

  const strategyPackText = buildStrategyPackText(vacancy, script);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4 pt-4">
          {editable && (
            <form action={generateStrategy}>
              {hidden}
              <input type="hidden" name="language" value="NL" />
              <Button type="submit" size="sm">
                <Sparkles />{" "}
                {s ? "Strategie opnieuw genereren" : "Recruitmentstrategie genereren"}
              </Button>
            </form>
          )}
          {s && <TextStatusBadge status={s.status} />}
          {s?.generatedAt && (
            <span className="text-xs text-muted-foreground">
              Gegenereerd: {formatDateTime(s.generatedAt)}
            </span>
          )}
          {s?.approvedAt && (
            <Badge variant="success">Goedgekeurd {formatDate(s.approvedAt)}</Badge>
          )}
          {s && !s.approvedAt && editable && (
            <form action={requestApproval}>
              {hidden}
              <input type="hidden" name="scope" value="RECRUITMENT_STRATEGY" />
              <Button type="submit" size="sm" variant="outline">
                Goedkeuring aanvragen
              </Button>
            </form>
          )}
          <CopyButton text={strategyPackText} label="Strategy Pack kopiëren" />
        </CardContent>
      </Card>

      {warnings.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader>
            <CardTitle>Ontbrekende informatie</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-amber-900">
            {warnings.map((w) => (
              <p key={w}>· {w}</p>
            ))}
          </CardContent>
        </Card>
      )}

      {!s ? (
        <EmptyState
          title="Nog geen recruitmentstrategie"
          description="De strategie wordt opgebouwd uit de vacaturebehoefte, het kandidaatprofiel en de recruitmentaanpak. Vul die modules eerst in en genereer daarna de strategie."
        />
      ) : (
        <>
          {/* Deel 1 — Strategy Card */}
          <form action={saveStrategyCard}>
            {hidden}
            <Card>
              <CardHeader>
                <CardTitle>Deel 1 — Strategy Card</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-3 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <Fact label="Vacature" value={vacancy.publicTitle} />
                  <Fact
                    label="Prioriteit"
                    value={
                      vacancy.priority?.level
                        ? PriorityLevel.label(vacancy.priority.level)
                        : "—"
                    }
                  />
                  <Fact label="Aantal hires" value={String(need?.hires ?? 1)} />
                  <Fact
                    label="Gewenste startdatum"
                    value={formatDate(need?.desiredStartDate)}
                  />
                  <Fact
                    label="Laatst acceptabele startdatum"
                    value={formatDate(need?.latestStartDate)}
                  />
                  <Fact
                    label="Recruiter"
                    value={vacancy.recruiter?.name ?? "Niet toegewezen"}
                  />
                  <Fact
                    label="Hiring manager"
                    value={vacancy.hiringManager?.name ?? "—"}
                  />
                  <Fact
                    label="Salarisrange"
                    value={
                      need?.salaryMin && need?.salaryMax
                        ? `${euro(need.salaryMin)} – ${euro(need.salaryMax)}`
                        : "—"
                    }
                  />
                  <Fact
                    label="Must-haves"
                    value={`${vacancy.candidateProfile?.mustHaves.length ?? 0} van maximaal 5`}
                  />
                </div>

                <FieldRow>
                  <Field label="Kern van de functie" htmlFor="roleCore" required>
                    <Textarea
                      id="roleCore"
                      name="roleCore"
                      rows={2}
                      defaultValue={s.roleCore ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Grootste recruitmentrisico" htmlFor="biggestRisk" required>
                    <Textarea
                      id="biggestRisk"
                      name="biggestRisk"
                      rows={2}
                      defaultValue={s.biggestRisk ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                </FieldRow>
                <FieldRow>
                  <Field label="Ideale kandidaat" htmlFor="idealCandidate" required>
                    <Textarea
                      id="idealCandidate"
                      name="idealCandidate"
                      rows={3}
                      defaultValue={s.idealCandidate ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field
                    label="Minimaal acceptabel profiel"
                    htmlFor="minimumAcceptable"
                    required
                    hint="Waar houdt het op? Dit voorkomt dat de lat per kandidaat verschuift."
                  >
                    <Textarea
                      id="minimumAcceptable"
                      name="minimumAcceptable"
                      rows={3}
                      defaultValue={s.minimumAcceptable ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                </FieldRow>
                <FieldRow cols={2}>
                  <Field label="Taalvereiste" htmlFor="keyLanguageRequirement" required={false}>
                    <Textarea
                      id="keyLanguageRequirement"
                      name="keyLanguageRequirement"
                      rows={2}
                      defaultValue={s.keyLanguageRequirement ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field
                    label="Werkrecht en sponsorshipbeleid"
                    htmlFor="workRightPolicy"
                    required={false}
                  >
                    <Textarea
                      id="workRightPolicy"
                      name="workRightPolicy"
                      rows={2}
                      defaultValue={s.workRightPolicy ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                </FieldRow>
                <FieldRow cols={3}>
                  <Field
                    label="Locatie en reisverwachting"
                    htmlFor="locationExpectation"
                    required={false}
                  >
                    <Textarea
                      id="locationExpectation"
                      name="locationExpectation"
                      rows={2}
                      defaultValue={s.locationExpectation ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Salarisrange (tekst)" htmlFor="salaryRangeText" required={false}>
                    <Textarea
                      id="salaryRangeText"
                      name="salaryRangeText"
                      rows={2}
                      defaultValue={s.salaryRangeText ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field
                    label="Eerstvolgende evaluatiedatum"
                    htmlFor="nextEvaluationDate"
                    required={false}
                  >
                    <Input
                      id="nextEvaluationDate"
                      name="nextEvaluationDate"
                      type="date"
                      defaultValue={toInputDate(s.nextEvaluationDate)}
                      disabled={!editable}
                    />
                  </Field>
                </FieldRow>

                <Separator />

                <h3>Risico- en fallbackplan</h3>
                <FieldRow cols={3}>
                  <Field label="Grootste marktrisico" htmlFor="marketRisk" required={false}>
                    <Textarea
                      id="marketRisk"
                      name="marketRisk"
                      rows={2}
                      defaultValue={s.marketRisk ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Grootste procesrisico" htmlFor="processRisk" required={false}>
                    <Textarea
                      id="processRisk"
                      name="processRisk"
                      rows={2}
                      defaultValue={s.processRisk ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Grootste kandidaatrisico" htmlFor="candidateRisk" required={false}>
                    <Textarea
                      id="candidateRisk"
                      name="candidateRisk"
                      rows={2}
                      defaultValue={s.candidateRisk ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                </FieldRow>
                <FieldRow cols={3}>
                  <Field
                    label="Eerste criterium dat opnieuw besproken kan worden"
                    htmlFor="firstCriterionToRevisit"
                    required={false}
                  >
                    <Textarea
                      id="firstCriterionToRevisit"
                      name="firstCriterionToRevisit"
                      rows={2}
                      defaultValue={s.firstCriterionToRevisit ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Alternatieve sector" htmlFor="alternativeSector" required={false}>
                    <Input
                      id="alternativeSector"
                      name="alternativeSector"
                      defaultValue={s.alternativeSector ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Alternatieve functietitel" htmlFor="alternativeTitle" required={false}>
                    <Input
                      id="alternativeTitle"
                      name="alternativeTitle"
                      defaultValue={s.alternativeTitle ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                </FieldRow>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      name: "locationFlexPossible",
                      label: "Locatie of hybride beleid aanpasbaar",
                      checked: s.locationFlexPossible,
                    },
                    {
                      name: "salaryFlexPossible",
                      label: "Salarisaanpassing mogelijk",
                      checked: s.salaryFlexPossible,
                    },
                    {
                      name: "startDateFlexPossible",
                      label: "Startdatum aanpasbaar",
                      checked: s.startDateFlexPossible,
                    },
                    {
                      name: "agencyOption",
                      label: "Bureau inschakelen als optie",
                      checked: s.agencyOption,
                    },
                  ].map((c) => (
                    <div key={c.name} className="flex items-center gap-2">
                      <Checkbox
                        id={c.name}
                        name={c.name}
                        defaultChecked={c.checked}
                        disabled={!editable}
                      />
                      <label htmlFor={c.name} className="text-sm">
                        {c.label}
                      </label>
                    </div>
                  ))}
                </div>
                <FieldRow cols={3}>
                  <Field label="Extra kanaal" htmlFor="extraChannel" required={false}>
                    <Input
                      id="extraChannel"
                      name="extraChannel"
                      defaultValue={s.extraChannel ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Escalatiedatum" htmlFor="escalationDate" required={false}>
                    <Input
                      id="escalationDate"
                      name="escalationDate"
                      type="date"
                      defaultValue={toInputDate(s.escalationDate)}
                      disabled={!editable}
                    />
                  </Field>
                  <Field label="Escalatie-eigenaar" htmlFor="escalationOwner" required={false}>
                    <Input
                      id="escalationOwner"
                      name="escalationOwner"
                      defaultValue={s.escalationOwner ?? ""}
                      disabled={!editable}
                    />
                  </Field>
                </FieldRow>
                {editable && <Button type="submit">Strategy Card opslaan</Button>}
              </CardContent>
            </Card>
          </form>

          {/* Deel 2 — Talentpersona's */}
          <Card>
            <CardHeader>
              <CardTitle>Deel 2 — Talentpersona&rsquo;s</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {s.personas.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Nog geen persona&rsquo;s. Genereer de strategie om er drie te
                  laten voorstellen.
                </p>
              )}
              {s.personas.map((persona) => (
                <form
                  key={persona.id}
                  action={savePersona}
                  className="space-y-4 rounded-lg border p-4"
                >
                  {hidden}
                  <input type="hidden" name="personaId" value={persona.id} />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3>{PersonaKind.label(persona.kind)}</h3>
                      {!persona.approved && <AiSuggestionBadge />}
                      {persona.approved && <Badge variant="success">Goedgekeurd</Badge>}
                    </div>
                  </div>
                  <FieldRow cols={2}>
                    <Field label="Naam" htmlFor={`name-${persona.id}`} required={false}>
                      <Input
                        id={`name-${persona.id}`}
                        name="name"
                        defaultValue={persona.name}
                        disabled={!editable}
                      />
                    </Field>
                    <Field
                      label="Waarschijnlijke functietitels"
                      htmlFor={`titles-${persona.id}`}
                      required={false}
                      importance="SOURCING_HINT"
                    >
                      <Input
                        id={`titles-${persona.id}`}
                        name="titles"
                        defaultValue={persona.titles ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                  </FieldRow>
                  <FieldRow cols={2}>
                    <Field
                      label="Relevante werkgevers"
                      htmlFor={`employers-${persona.id}`}
                      required={false}
                    >
                      <Input
                        id={`employers-${persona.id}`}
                        name="employers"
                        defaultValue={persona.employers ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                    <Field
                      label="Kernskills"
                      htmlFor={`skills-${persona.id}`}
                      required={false}
                    >
                      <Input
                        id={`skills-${persona.id}`}
                        name="coreSkills"
                        defaultValue={persona.coreSkills ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                  </FieldRow>
                  <FieldRow cols={2}>
                    <Field
                      label="Passende ervaring"
                      htmlFor={`exp-${persona.id}`}
                      required={false}
                    >
                      <Textarea
                        id={`exp-${persona.id}`}
                        name="experience"
                        rows={2}
                        defaultValue={persona.experience ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                    <Field
                      label="Verwachte overstapreden"
                      htmlFor={`switch-${persona.id}`}
                      required={false}
                    >
                      <Textarea
                        id={`switch-${persona.id}`}
                        name="switchMotivation"
                        rows={2}
                        defaultValue={persona.switchMotivation ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                  </FieldRow>
                  <FieldRow cols={2}>
                    <Field
                      label="Relevante CGI-propositie"
                      htmlFor={`prop-${persona.id}`}
                      required={false}
                    >
                      <Textarea
                        id={`prop-${persona.id}`}
                        name="cgiProposition"
                        rows={2}
                        defaultValue={persona.cgiProposition ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                    <Field
                      label="Overdraagbare vaardigheden"
                      htmlFor={`trans-${persona.id}`}
                      required={false}
                    >
                      <Textarea
                        id={`trans-${persona.id}`}
                        name="transferableSkills"
                        rows={2}
                        defaultValue={persona.transferableSkills ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                  </FieldRow>
                  <FieldRow cols={3}>
                    <Field
                      label="Welke ervaring mag ontbreken?"
                      htmlFor={`lack-${persona.id}`}
                      required={false}
                    >
                      <Textarea
                        id={`lack-${persona.id}`}
                        name="mayLack"
                        rows={2}
                        defaultValue={persona.mayLack ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                    <Field
                      label="Wat moet snel leerbaar zijn?"
                      htmlFor={`learn-${persona.id}`}
                      required={false}
                    >
                      <Textarea
                        id={`learn-${persona.id}`}
                        name="learnableFast"
                        rows={2}
                        defaultValue={persona.learnableFast ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                    <Field
                      label="Waarom kan dit profiel succesvol zijn?"
                      htmlFor={`why-${persona.id}`}
                      required={false}
                    >
                      <Textarea
                        id={`why-${persona.id}`}
                        name="whySuccessful"
                        rows={2}
                        defaultValue={persona.whySuccessful ?? ""}
                        disabled={!editable}
                      />
                    </Field>
                  </FieldRow>
                  {editable && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" size="sm" variant="secondary">
                        Persona opslaan
                      </Button>
                      {!persona.approved && (
                        <Button
                          type="submit"
                          name="approve"
                          value="true"
                          size="sm"
                        >
                          Opslaan en goedkeuren
                        </Button>
                      )}
                    </div>
                  )}
                </form>
              ))}
            </CardContent>
          </Card>
        </>
      )}

      {/* Deel 2b — Kanaalstrategie (afgeleid van de aanpak) */}
      <Card>
        <CardHeader>
          <CardTitle>Kanaalstrategie</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {vacancy.channels.filter((c) => c.inUse).length === 0 ? (
            <p className="text-muted-foreground">
              Nog geen kanalen in gebruik. Stel die in op het tabblad
              Recruitmentaanpak.
            </p>
          ) : (
            vacancy.channels
              .filter((c) => c.inUse)
              .map((c) => (
                <div key={c.id} className="rounded-md border p-3">
                  <p className="font-medium">{c.customName || c.channel}</p>
                  <dl className="mt-1 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                    <Fact label="Doelpersona" value={c.targetPersona ?? "—"} />
                    <Fact label="Doel" value={c.purpose ?? "—"} />
                    <Fact label="Wekelijkse activiteit" value={c.weeklyActivity ?? "—"} />
                    <Fact label="Eigenaar" value={c.owner ?? "—"} />
                    <Fact label="Kernboodschap" value={c.keyMessage ?? "—"} />
                    <Fact
                      label="Evaluatiemoment"
                      value={formatDate(c.evaluationDate)}
                    />
                    <Fact
                      label="Stoppen, aanpassen of opschalen bij"
                      value={c.stopAdjustScaleRule ?? "—"}
                    />
                    <Fact label="Resultaat" value={c.result ?? "—"} />
                  </dl>
                </div>
              ))
          )}
        </CardContent>
      </Card>

      {/* Deel 2c — Wekelijkse activiteiten */}
      <form action={saveWeeklyActivities}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>Wekelijkse activiteiten</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Aantallen zijn suggesties op basis van het prioriteitsniveau en
              volledig aanpasbaar. Standaardtemplates per prioriteitsniveau
              beheer je in Instellingen.
            </p>
            <RepeatableCards
              prefix="act"
              cardLabel="Activiteit"
              addLabel="Activiteit toevoegen"
              disabled={!editable}
              items={vacancy.weeklyActivities.map((a) => ({
                id: a.id,
                activity: a.activity,
                targetPerWeek: a.targetPerWeek,
                owner: a.owner,
                note: a.note,
              }))}
              fields={[
                {
                  kind: "text",
                  name: "activity",
                  label: "Activiteit",
                  required: true,
                  width: "half",
                },
                {
                  kind: "number",
                  name: "targetPerWeek",
                  label: "Aantal per week",
                  width: "third",
                },
                { kind: "text", name: "owner", label: "Eigenaar", width: "third" },
                { kind: "text", name: "note", label: "Toelichting", width: "full" },
              ]}
            />
            {editable && <Button type="submit">Activiteiten opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Deel 4 — Funneldoelen */}
      <Card>
        <CardHeader>
          <CardTitle>Funneldoelen — teruggerekend vanaf het aantal hires</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <form action={recalculateFunnelTargets} className="space-y-4">
            {hidden}
            <FieldRow cols={3}>
              <Field label="Aantal hires" htmlFor="ftHires" required>
                <Input
                  id="ftHires"
                  name="hires"
                  type="number"
                  min={1}
                  defaultValue={need?.hires ?? 1}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Aandeel instroom via inbound (%)"
                htmlFor="inboundSharePct"
                required={false}
                hint="De rest van de benodigde recruiterscreens komt uit outbound."
              >
                <Input
                  id="inboundSharePct"
                  name="inboundSharePct"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={30}
                  disabled={!editable}
                />
              </Field>
              <div className="flex items-end pb-1">
                {editable && (
                  <Button type="submit" size="sm">
                    Funnel terugrekenen
                  </Button>
                )}
              </div>
            </FieldRow>

            <details className="rounded-lg border bg-muted/20 p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Conversiepercentages aanpassen
              </summary>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {BACKWARD_CHAIN.filter((c) => c.feeds).map((c) => (
                  <Field
                    key={c.conversionKey}
                    label={c.label}
                    htmlFor={`conv-${c.conversionKey}`}
                    required={false}
                  >
                    <Input
                      id={`conv-${c.conversionKey}`}
                      name={`conv.${c.conversionKey}`}
                      type="number"
                      min={1}
                      max={100}
                      defaultValue={settings.defaultConversions[c.conversionKey] ?? 50}
                      disabled={!editable}
                    />
                  </Field>
                ))}
                <Field
                  label="Inbound → recruiter-qualified"
                  htmlFor="conv-INBOUND_TO_QUALIFIED"
                  required={false}
                >
                  <Input
                    id="conv-INBOUND_TO_QUALIFIED"
                    name="conv.INBOUND_TO_QUALIFIED"
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={settings.defaultConversions.INBOUND_TO_QUALIFIED}
                    disabled={!editable}
                  />
                </Field>
              </div>
            </details>
          </form>

          <Separator />

          <form action={saveFunnelTargets} className="space-y-4">
            {hidden}
            {FUNNEL_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {group.stages.map((stage) => {
                    const target = vacancy.funnelTargets.find(
                      (t) => t.stage === stage,
                    );
                    const actual = totals[stage] ?? 0;
                    return (
                      <div key={stage} className="rounded-md border p-3">
                        <p className="text-xs text-muted-foreground">
                          {FunnelStage.label(stage)}
                        </p>
                        <input
                          type="hidden"
                          name={`ft[${stage}].stage`}
                          value={stage}
                        />
                        <Input
                          name={`ft[${stage}].target`}
                          type="number"
                          min={0}
                          defaultValue={target?.target ?? 0}
                          className="mt-1"
                          disabled={!editable}
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                          Gerealiseerd: {actual}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {editable && (
              <Button type="submit" variant="secondary">
                Funneldoelen handmatig opslaan
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Deel 3 — Selectie- en gespreksopbouw */}
      <form action={saveInterviewStages}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>Deel 3 — Interviewproces</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RepeatableCards
              prefix="stage"
              cardLabel="Fase"
              addLabel="Fase toevoegen"
              disabled={!editable}
              items={vacancy.interviewStages.map((st) => ({
                id: st.id,
                name: st.name,
                owner: st.owner,
                durationMinutes: st.durationMinutes,
                goal: st.goal,
              }))}
              fields={[
                {
                  kind: "text",
                  name: "name",
                  label: "Naam",
                  required: true,
                  width: "half",
                },
                { kind: "text", name: "owner", label: "Eigenaar", width: "third" },
                {
                  kind: "number",
                  name: "durationMinutes",
                  label: "Duur (minuten)",
                  width: "third",
                },
                { kind: "textarea", name: "goal", label: "Doel", width: "full" },
              ]}
            />
            {editable && <Button type="submit">Interviewproces opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Recruiter-gespreksleidraad */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>Recruiter-gespreksleidraad</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {editable && (
              <form action={generateScript} className="flex items-center gap-2">
                {hidden}
                <input type="hidden" name="language" value="NL" />
                <input type="hidden" name="minutes" value="30" />
                <Button type="submit" size="sm">
                  <Sparkles /> {script ? "Opnieuw genereren" : "Gespreksleidraad genereren"}
                </Button>
              </form>
            )}
            {script && (
              <CopyButton text={renderScriptText(script)} label="Leidraad kopiëren" />
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {scriptWarnings.length > 0 && (
            <div className="space-y-1 rounded-md border-l-4 border-l-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
              {scriptWarnings.map((w) => (
                <p key={w}>· {w}</p>
              ))}
            </div>
          )}
          {!script ? (
            <EmptyState
              title="Nog geen gespreksleidraad"
              description="De leidraad van circa 30 minuten wordt opgebouwd uit de functieverwachtingen, must-haves, taalvereisten en blockers."
            />
          ) : (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">
                Totale duur: circa {script.totalMinutes} minuten.
              </p>
              {script.sections.map((section) => (
                <div key={section.title} className="rounded-lg border p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3>{section.title}</h3>
                    <Badge variant="outline">{section.minutes} min</Badge>
                  </div>
                  {section.intro && (
                    <p className="mb-2 text-sm text-muted-foreground">
                      {section.intro}
                    </p>
                  )}
                  {section.manualCheckpoints.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        Bespreekpunten (recruiter beslist zelf)
                      </p>
                      <ul className="mt-1 space-y-0.5 text-sm">
                        {section.manualCheckpoints.map((c) => (
                          <li key={c}>· {c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {section.questions.length > 0 && (
                    <ol className="space-y-2 text-sm">
                      {section.questions.map((q, i) => (
                        <li key={`${section.title}-${i}`}>
                          <p>
                            {i + 1}. {q.question}
                          </p>
                          {q.rationale && (
                            <p className="text-xs text-muted-foreground">
                              {q.rationale}
                              {q.derivedFrom ? ` · bron: ${q.derivedFrom}` : ""}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Handmatige scorecard */}
      <form action={saveScorecard}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>Handmatige scorecard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border-l-4 border-l-sky-500 bg-sky-50 p-3 text-sm text-sky-900">
              <p className="font-medium">Geen automatische score of beslissing</p>
              <p>
                De recruiter legt per criterium zelf vast of er voldoende bewijs
                is. De applicatie berekent geen totaalscore, rangschikt geen
                kandidaten en geeft geen afwijzingsadvies. Mogelijke waarden:{" "}
                {ScorecardVerdict.options.map((o) => o.label).join(", ")}. Advies:{" "}
                {ScorecardAdvice.options.map((o) => o.label).join(", ")}.
              </p>
            </div>
            <RepeatableCards
              prefix="sc"
              cardLabel="Criterium"
              addLabel="Criterium toevoegen"
              disabled={!editable}
              items={vacancy.scorecard.map((c) => ({
                id: c.id,
                criterion: c.criterion,
                origin: c.origin,
              }))}
              fields={[
                {
                  kind: "textarea",
                  name: "criterion",
                  label: "Criterium",
                  required: true,
                  width: "half",
                },
                {
                  kind: "select",
                  name: "origin",
                  label: "Herkomst",
                  width: "half",
                  placeholder: "—",
                  options: [
                    { value: "MUST_HAVE", label: "Must-have" },
                    { value: "PREFERENCE", label: "Voorkeur" },
                    { value: "EXPECTATION", label: "Functieverwachting" },
                    { value: "LANGUAGE", label: "Taal" },
                    { value: "PRACTICAL", label: "Praktische aansluiting" },
                  ],
                },
              ]}
            />
            {editable && <Button type="submit">Scorecard opslaan</Button>}
          </CardContent>
        </Card>
      </form>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function renderScriptText(script: RecruiterScriptResult): string {
  return [
    `Recruiter-gespreksleidraad (circa ${script.totalMinutes} minuten)`,
    "",
    ...script.sections.flatMap((s) => [
      `${s.title} (${s.minutes} min)`,
      s.intro,
      ...s.manualCheckpoints.map((c) => `- ${c}`),
      ...s.questions.map((q, i) => `${i + 1}. ${q.question}${q.rationale ? ` [${q.rationale}]` : ""}`),
      "",
    ]),
    "Scorecardcriteria (handmatig, geen totaalscore):",
    ...script.scorecardCriteria.map((c) => `- ${c.criterion}${c.origin ? ` (${c.origin})` : ""}`),
  ]
    .filter((l) => l !== undefined)
    .join("\n");
}

function buildStrategyPackText(
  vacancy: VacancyFull,
  script: RecruiterScriptResult | null,
): string {
  const s = vacancy.strategy;
  const totals = funnelTotals(vacancy);
  return [
    `RECRUITMENT STRATEGY PACK — ${vacancy.publicTitle} (${vacancy.internalId})`,
    "",
    "DEEL 1 — STRATEGY CARD",
    `Prioriteit: ${vacancy.priority?.level ? PriorityLevel.label(vacancy.priority.level) : "—"}`,
    `Aantal hires: ${vacancy.need?.hires ?? 1}`,
    `Gewenste startdatum: ${formatDate(vacancy.need?.desiredStartDate)}`,
    `Recruiter: ${vacancy.recruiter?.name ?? "—"} | Hiring manager: ${vacancy.hiringManager?.name ?? "—"}`,
    `Kern van de functie: ${s?.roleCore ?? "—"}`,
    `Ideale kandidaat: ${s?.idealCandidate ?? "—"}`,
    `Minimaal acceptabel: ${s?.minimumAcceptable ?? "—"}`,
    `Taalvereiste: ${s?.keyLanguageRequirement ?? "—"}`,
    `Werkrecht en sponsorship: ${s?.workRightPolicy ?? "—"}`,
    `Locatie en reizen: ${s?.locationExpectation ?? "—"}`,
    `Salarisrange: ${s?.salaryRangeText ?? "—"}`,
    `Grootste risico: ${s?.biggestRisk ?? "—"}`,
    "",
    "Must-haves:",
    ...(vacancy.candidateProfile?.mustHaves ?? []).map((m) => `- ${m.description}`),
    "",
    "DEEL 2 — SOURCINGPLAN",
    ...(s?.personas ?? []).flatMap((p) => [
      `${PersonaKind.label(p.kind)} — ${p.name}${p.approved ? "" : " [AI-suggestie, nog goedkeuren]"}`,
      `  Titels: ${p.titles ?? "—"}`,
      `  Werkgevers: ${p.employers ?? "—"}`,
      `  Kernskills: ${p.coreSkills ?? "—"}`,
      `  Overstapreden: ${p.switchMotivation ?? "—"}`,
    ]),
    "",
    "Kanalen:",
    ...vacancy.channels
      .filter((c) => c.inUse)
      .map(
        (c) =>
          `- ${c.customName || c.channel}: ${c.weeklyActivity ?? "—"} (eigenaar ${c.owner ?? "—"})`,
      ),
    "",
    "Targetbedrijven:",
    ...vacancy.targetCompanies
      .filter((t) => t.approved)
      .map(
        (t) =>
          `- ${t.companyName}${t.outreachAllowed && !t.accountConflict ? "" : " [NIET BENADEREN]"}`,
      ),
    "",
    "Wekelijkse activiteiten:",
    ...vacancy.weeklyActivities.map(
      (a) => `- ${a.activity}: ${a.targetPerWeek} per week (${a.owner ?? "—"})`,
    ),
    "",
    "DEEL 3 — SELECTIEPLAN",
    ...vacancy.interviewStages.map(
      (st) => `- ${st.name} (${st.durationMinutes ?? "?"} min, ${st.owner ?? "—"}): ${st.goal ?? ""}`,
    ),
    "",
    script ? renderScriptText(script) : "Gespreksleidraad nog niet gegenereerd.",
    "",
    "DEEL 4 — WEEKLY EXECUTION PLAN",
    "Funneldoelen (doel / gerealiseerd):",
    ...vacancy.funnelTargets.map(
      (t) => `- ${FunnelStage.label(t.stage)}: ${t.target} / ${totals[t.stage] ?? 0}`,
    ),
    "",
    "Risico- en fallbackplan:",
    `- Marktrisico: ${s?.marketRisk ?? "—"}`,
    `- Procesrisico: ${s?.processRisk ?? "—"}`,
    `- Kandidaatrisico: ${s?.candidateRisk ?? "—"}`,
    `- Eerste criterium om te herzien: ${s?.firstCriterionToRevisit ?? "—"}`,
    `- Extra kanaal: ${s?.extraChannel ?? "—"}`,
    `- Escalatie: ${formatDate(s?.escalationDate)} · ${s?.escalationOwner ?? "—"}`,
  ].join("\n");
}
