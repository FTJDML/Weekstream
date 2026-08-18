import { can, type SessionUser } from "@/lib/auth";
import {
  addRejectionReason,
  deleteRejectionReason,
  saveActionItems,
  saveDecisions,
  saveFunnelActuals,
  saveWeeklyUpdate,
} from "@/app/actions/weekly";
import { setHealthOverride } from "@/app/actions/vacancy";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Field, FieldRow } from "@/components/ui/field";
import { RepeatableCards } from "@/components/repeatable-cards";
import { HealthBadge } from "@/components/badges";
import type { VacancyFull } from "@/lib/vacancy";
import { funnelWeek, healthForSync } from "@/lib/vacancy";
import { getSettings } from "@/lib/settings";
import { FUNNEL_GROUPS } from "@/lib/funnel";
import {
  ActionStatus,
  DecisionStatus,
  FunnelStage,
  Health,
  RejectionReason,
} from "@/lib/enums";
import { formatDate, formatDateTime, isoWeekLabel, previousWeekLabel, toInputDate } from "@/lib/utils";

export async function TabWeekly({
  vacancy,
  user,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
}) {
  const editable = can(user, "vacancy.weeklyUpdate");
  const canDecide = can(user, "vacancy.decisions");
  const settings = await getSettings();
  const health = healthForSync(vacancy, settings);

  const week = isoWeekLabel();
  const prevWeek = previousWeekLabel(week);
  const update =
    vacancy.weeklyUpdates.find((u) => u.weekLabel === week) ?? null;
  const weekActuals = funnelWeek(vacancy, week);
  const prevActuals = funnelWeek(vacancy, prevWeek);
  const hidden = <input type="hidden" name="vacancyId" value={vacancy.id} />;

  const dayLabel: Record<string, string> = {
    MONDAY: "maandag",
    TUESDAY: "dinsdag",
    WEDNESDAY: "woensdag",
    THURSDAY: "donderdag",
    FRIDAY: "vrijdag",
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4 pt-4 text-sm">
          <Badge variant="outline">Week {week}</Badge>
          <HealthBadge health={health.health} />
          <span className="text-muted-foreground">
            Deadline wekelijkse update: {dayLabel[settings.weeklyUpdateDay]}{" "}
            {settings.weeklyUpdateTime}
          </span>
          {update && (
            <span className="text-muted-foreground">
              Laatst ingevuld: {formatDateTime(update.submittedAt)} door{" "}
              {update.author?.name ?? "onbekend"}
            </span>
          )}
        </CardContent>
      </Card>

      {/* Vrijdagupdate */}
      <form action={saveWeeklyUpdate}>
        {hidden}
        <input type="hidden" name="weekLabel" value={week} />
        <Card>
          <CardHeader>
            <CardTitle>Wekelijkse update — week {week}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <FieldRow>
              <Field
                label="Resultaten afgelopen week"
                htmlFor="resultsLastWeek"
                required
                visibility="INTERNAL"
              >
                <Textarea
                  id="resultsLastWeek"
                  name="resultsLastWeek"
                  rows={3}
                  defaultValue={update?.resultsLastWeek ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Huidige pipeline"
                htmlFor="currentPipeline"
                required
                visibility="INTERNAL"
              >
                <Textarea
                  id="currentPipeline"
                  name="currentPipeline"
                  rows={3}
                  defaultValue={update?.currentPipeline ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field
                label="Uitgevoerde sourcingactiviteiten"
                htmlFor="sourcingActivities"
                required
                visibility="INTERNAL"
              >
                <Textarea
                  id="sourcingActivities"
                  name="sourcingActivities"
                  rows={3}
                  defaultValue={update?.sourcingActivities ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Belangrijke afwijzingsredenen"
                htmlFor="keyRejectionReasons"
                required={false}
                visibility="INTERNAL"
                hint="Alleen voor funnelanalyse en strategieverbetering."
              >
                <Textarea
                  id="keyRejectionReasons"
                  name="keyRejectionReasons"
                  rows={3}
                  defaultValue={update?.keyRejectionReasons ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field
                label="Grootste bottleneck"
                htmlFor="biggestBottleneck"
                required
                visibility="INTERNAL"
                hint="Is het probleem bereik, respons, profielkwaliteit of interne snelheid?"
              >
                <Textarea
                  id="biggestBottleneck"
                  name="biggestBottleneck"
                  rows={2}
                  defaultValue={update?.biggestBottleneck ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Beslissing nodig"
                htmlFor="decisionNeeded"
                required={false}
                visibility="INTERNAL"
                hint="Wordt automatisch geagendeerd voor de maandagreview."
              >
                <Textarea
                  id="decisionNeeded"
                  name="decisionNeeded"
                  rows={2}
                  defaultValue={update?.decisionNeeded ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <Field
              label="Acties komende week"
              htmlFor="nextWeekActions"
              required
              visibility="INTERNAL"
            >
              <Textarea
                id="nextWeekActions"
                name="nextWeekActions"
                rows={2}
                defaultValue={update?.nextWeekActions ?? ""}
                disabled={!editable}
              />
            </Field>
            <FieldRow cols={3}>
              <Field label="Eigenaar" htmlFor="owner" required={false}>
                <Input
                  id="owner"
                  name="owner"
                  defaultValue={update?.owner ?? vacancy.recruiter?.name ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field label="Deadline" htmlFor="deadline" required={false}>
                <Input
                  id="deadline"
                  name="deadline"
                  type="date"
                  defaultValue={toInputDate(update?.deadline)}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Oudste kandidaat zonder actie (dagen)"
                htmlFor="oldestCandidateNoActionDays"
                required={false}
              >
                <Input
                  id="oldestCandidateNoActionDays"
                  name="oldestCandidateNoActionDays"
                  type="number"
                  min={0}
                  defaultValue={update?.oldestCandidateNoActionDays ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            {editable && <Button type="submit">Wekelijkse update opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Funnelresultaten */}
      <form action={saveFunnelActuals}>
        {hidden}
        <input type="hidden" name="weekLabel" value={week} />
        <Card>
          <CardHeader>
            <CardTitle>Funnelresultaten week {week} (handmatige registratie)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <p className="text-sm text-muted-foreground">
              In deze versie voer je de funnelcijfers handmatig in. Er is geen
              ATS-koppeling; de kolom rechts laat zien wat je vorige week
              invulde.
            </p>
            {FUNNEL_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {group.stages.map((stage) => {
                    const target = vacancy.funnelTargets.find(
                      (t) => t.stage === stage,
                    )?.target;
                    return (
                      <div key={stage} className="rounded-md border p-3">
                        <p className="text-xs text-muted-foreground">
                          {FunnelStage.label(stage)}
                        </p>
                        <Input
                          name={`stage.${stage}`}
                          type="number"
                          min={0}
                          defaultValue={weekActuals[stage] ?? ""}
                          placeholder="0"
                          className="mt-1"
                          disabled={!editable}
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                          Vorige week: {prevActuals[stage] ?? 0}
                          {target !== undefined ? ` · doel totaal ${target}` : ""}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {editable && <Button type="submit">Funnelresultaten opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Afwijzingsredenen */}
      <Card>
        <CardHeader>
          <CardTitle>Afwijzingsredenen (na eigen beoordeling)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border-l-4 border-l-sky-500 bg-sky-50 p-3 text-sm text-sky-900">
            De applicatie wijst niemand automatisch af en beoordeelt geen
            kandidaten. Je registreert hier alleen achteraf waarom kandidaten
            zijn afgevallen, zodat de funnelanalyse en de strategie kunnen worden
            verbeterd.
          </div>

          {editable && (
            <form action={addRejectionReason} className="grid gap-3 sm:grid-cols-5">
              {hidden}
              <input type="hidden" name="weekLabel" value={week} />
              <div className="sm:col-span-2">
                <Select
                  name="reason"
                  placeholder="Kies een reden"
                  options={RejectionReason.options}
                  aria-label="Afwijzingsreden"
                />
              </div>
              <Input name="stage" placeholder="Fase" />
              <Input name="count" type="number" min={1} defaultValue={1} placeholder="Aantal" />
              <Button type="submit" size="sm">
                Toevoegen
              </Button>
              <div className="sm:col-span-5">
                <Input name="otherReason" placeholder="Toelichting bij 'Anders'" />
              </div>
            </form>
          )}

          <div className="space-y-1 text-sm">
            {vacancy.rejections.length === 0 ? (
              <p className="text-muted-foreground">Nog niets geregistreerd.</p>
            ) : (
              vacancy.rejections.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2"
                >
                  <span>
                    <strong>{r.count}×</strong> {RejectionReason.label(r.reason)}
                    {r.otherReason ? ` — ${r.otherReason}` : ""}
                    {r.stage ? ` · ${r.stage}` : ""}
                    {r.weekLabel ? ` · week ${r.weekLabel}` : ""}
                  </span>
                  {editable && (
                    <form action={deleteRejectionReason}>
                      {hidden}
                      <input type="hidden" name="id" value={r.id} />
                      <Button type="submit" size="sm" variant="ghost">
                        Verwijderen
                      </Button>
                    </form>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Beslissingen */}
      <form action={saveDecisions}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>Beslissingen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RepeatableCards
              prefix="dec"
              cardLabel="Beslissing"
              addLabel="Beslissing toevoegen"
              disabled={!canDecide}
              items={vacancy.decisions.map((d) => ({
                id: d.id,
                topic: d.topic,
                context: d.context,
                decision: d.decision,
                decidedBy: d.decidedBy,
                status: d.status,
                weekLabel: d.weekLabel,
              }))}
              fields={[
                {
                  kind: "text",
                  name: "topic",
                  label: "Onderwerp",
                  required: true,
                  width: "half",
                },
                {
                  kind: "select",
                  name: "status",
                  label: "Status",
                  width: "third",
                  options: DecisionStatus.options,
                },
                { kind: "text", name: "weekLabel", label: "Week", width: "third" },
                {
                  kind: "textarea",
                  name: "context",
                  label: "Context",
                  width: "half",
                },
                {
                  kind: "textarea",
                  name: "decision",
                  label: "Besluit",
                  width: "half",
                  hint: "Zodra je hier iets invult, wordt de status automatisch 'Besloten'.",
                },
                {
                  kind: "text",
                  name: "decidedBy",
                  label: "Besloten door",
                  width: "half",
                },
              ]}
            />
            {canDecide && <Button type="submit">Beslissingen opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Acties */}
      <form action={saveActionItems}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>Acties komende week</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RepeatableCards
              prefix="act"
              cardLabel="Actie"
              addLabel="Actie toevoegen"
              disabled={!canDecide}
              items={vacancy.actionItems.map((a) => ({
                id: a.id,
                action: a.action,
                owner: a.owner,
                deadline: toInputDate(a.deadline),
                expectedResult: a.expectedResult,
                status: a.status,
                weekLabel: a.weekLabel,
              }))}
              fields={[
                {
                  kind: "textarea",
                  name: "action",
                  label: "Actie",
                  required: true,
                  width: "half",
                },
                {
                  kind: "textarea",
                  name: "expectedResult",
                  label: "Verwacht resultaat",
                  width: "half",
                },
                { kind: "text", name: "owner", label: "Eigenaar", width: "third" },
                { kind: "date", name: "deadline", label: "Deadline", width: "third" },
                {
                  kind: "select",
                  name: "status",
                  label: "Status",
                  width: "third",
                  options: ActionStatus.options,
                },
              ]}
            />
            {canDecide && <Button type="submit">Acties opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Health */}
      <Card>
        <CardHeader>
          <CardTitle>Health — {health.label}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="text-muted-foreground">
            Health zegt of de uitvoering op koers ligt en staat los van
            prioriteit. De berekening gebruikt configureerbare regels
            (pipelinevolume, voortgang t.o.v. startdatum, overdue acties,
            ontbrekende feedback, sourcingactiviteit en funneldoelen).
          </p>
          <ul className="space-y-0.5">
            {health.reasons.map((r) => (
              <li key={r}>· {r}</li>
            ))}
          </ul>

          {editable && (
            <form action={setHealthOverride} className="flex flex-wrap items-end gap-2">
              {hidden}
              <div className="space-y-1">
                <label htmlFor="healthOverride" className="block text-xs text-muted-foreground">
                  Handmatig vastzetten (bijvoorbeeld op On hold)
                </label>
                <Select
                  id="healthOverride"
                  name="healthOverride"
                  defaultValue={vacancy.healthOverride ?? ""}
                  placeholder="Automatisch berekenen"
                  options={Health.options}
                  className="w-56"
                />
              </div>
              <Input
                name="reason"
                placeholder="Reden"
                defaultValue={vacancy.healthOverrideReason ?? ""}
                className="w-64"
              />
              <Button type="submit" size="sm" variant="secondary">
                Opslaan
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Historie van updates */}
      <Card>
        <CardHeader>
          <CardTitle>Eerdere wekelijkse updates</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {vacancy.weeklyUpdates.length === 0 ? (
            <p className="text-muted-foreground">Nog geen updates.</p>
          ) : (
            vacancy.weeklyUpdates.map((u) => (
              <details key={u.id} className="rounded-md border p-3">
                <summary className="cursor-pointer font-medium">
                  Week {u.weekLabel} · {u.author?.name ?? "onbekend"} ·{" "}
                  {formatDate(u.submittedAt)}
                </summary>
                <dl className="mt-2 space-y-2">
                  <Item label="Resultaten" value={u.resultsLastWeek} />
                  <Item label="Pipeline" value={u.currentPipeline} />
                  <Item label="Sourcingactiviteiten" value={u.sourcingActivities} />
                  <Item label="Afwijzingsredenen" value={u.keyRejectionReasons} />
                  <Item label="Bottleneck" value={u.biggestBottleneck} />
                  <Item label="Beslissing nodig" value={u.decisionNeeded} />
                  <Item label="Acties komende week" value={u.nextWeekActions} />
                </dl>
              </details>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
