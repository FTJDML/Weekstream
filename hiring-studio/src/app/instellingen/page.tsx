import { prisma } from "@/lib/db";
import { getCurrentUser, can, PERMISSIONS } from "@/lib/auth";
import {
  addPicklistOption,
  savePriorityDefaults,
  saveProcessSettings,
  saveUser,
  togglePicklistOption,
} from "@/app/actions/settings";
import { getSettings } from "@/lib/settings";
import { aiProviderInfo } from "@/lib/ai";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Field, FieldRow } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/empty";
import { Role } from "@/lib/enums";
import { BACKWARD_CHAIN } from "@/lib/funnel";

const PICKLISTS = [
  { key: "businessUnit", label: "Businessunits" },
  { key: "location", label: "Standplaatsen" },
  { key: "language", label: "Talen" },
  { key: "educationLevel", label: "Opleidingsniveaus" },
  { key: "sector", label: "Sectoren" },
  { key: "interviewStage", label: "Selectiefasen" },
];

const DAYS = [
  { value: "MONDAY", label: "Maandag" },
  { value: "TUESDAY", label: "Dinsdag" },
  { value: "WEDNESDAY", label: "Woensdag" },
  { value: "THURSDAY", label: "Donderdag" },
  { value: "FRIDAY", label: "Vrijdag" },
];

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!can(user, "settings.manage")) {
    return (
      <EmptyState
        title="Alleen voor de recruitmentlead of beheerder"
        description="Instellingen, prioriteitsstandaarden, keuzelijsten en gebruikersbeheer zijn voorbehouden aan de beheerdersrol. Wissel links van rol om dit te bekijken."
      />
    );
  }

  const [settings, priorityDefaults, picklistOptions, users] = await Promise.all([
    getSettings(),
    prisma.priorityDefault.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.picklistOption.findMany({
      orderBy: [{ listKey: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }] }),
  ]);
  const ai = aiProviderInfo();

  return (
    <div className="space-y-6">
      <div>
        <h1>Instellingen</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Alle standaardtermijnen, health-regels en keuzelijsten zijn hier
          aanpasbaar. Er zijn geen vaste waarden in de code.
        </p>
      </div>

      {/* Procesinstellingen */}
      <form action={saveProcessSettings}>
        <Card>
          <CardHeader>
            <CardTitle>Procesinstellingen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <FieldRow cols={3}>
              <Field label="Deadline wekelijkse update" htmlFor="weeklyUpdateDay" required>
                <Select
                  id="weeklyUpdateDay"
                  name="weeklyUpdateDay"
                  defaultValue={settings.weeklyUpdateDay}
                  options={DAYS}
                />
              </Field>
              <Field label="Tijdstip" htmlFor="weeklyUpdateTime" required>
                <Input
                  id="weeklyUpdateTime"
                  name="weeklyUpdateTime"
                  type="time"
                  defaultValue={settings.weeklyUpdateTime}
                />
              </Field>
              <Field
                label="Duur maandagoverleg (minuten)"
                htmlFor="mondayReviewMinutes"
                required
              >
                <Input
                  id="mondayReviewMinutes"
                  name="mondayReviewMinutes"
                  type="number"
                  min={15}
                  max={120}
                  defaultValue={settings.mondayReviewMinutes}
                />
              </Field>
            </FieldRow>

            <div>
              <h3>Health-regels</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Health zegt of de uitvoering op koers ligt en staat los van
                prioriteit. Deze drempels bepalen wanneer een vacature at risk of
                off track wordt.
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Field
                  label="Update ouder dan (dagen) → at risk"
                  htmlFor="staleUpdateDaysAtRisk"
                  required
                >
                  <Input
                    id="staleUpdateDaysAtRisk"
                    name="staleUpdateDaysAtRisk"
                    type="number"
                    defaultValue={settings.health.staleUpdateDaysAtRisk}
                  />
                </Field>
                <Field
                  label="Update ouder dan (dagen) → off track"
                  htmlFor="staleUpdateDaysOffTrack"
                  required
                >
                  <Input
                    id="staleUpdateDaysOffTrack"
                    name="staleUpdateDaysOffTrack"
                    type="number"
                    defaultValue={settings.health.staleUpdateDaysOffTrack}
                  />
                </Field>
                <Field
                  label="Gekwalificeerde kandidaten per hire"
                  htmlFor="qualifiedPerHireAtRisk"
                  required
                >
                  <Input
                    id="qualifiedPerHireAtRisk"
                    name="qualifiedPerHireAtRisk"
                    type="number"
                    defaultValue={settings.health.qualifiedPerHireAtRisk}
                  />
                </Field>
                <Field
                  label="Startdatum binnen (dagen) weegt zwaarder"
                  htmlFor="startDateProximityDays"
                  required
                >
                  <Input
                    id="startDateProximityDays"
                    name="startDateProximityDays"
                    type="number"
                    defaultValue={settings.health.startDateProximityDays}
                  />
                </Field>
                <Field
                  label="Overdue acties → at risk"
                  htmlFor="overdueActionsAtRisk"
                  required
                >
                  <Input
                    id="overdueActionsAtRisk"
                    name="overdueActionsAtRisk"
                    type="number"
                    defaultValue={settings.health.overdueActionsAtRisk}
                  />
                </Field>
                <Field
                  label="Overdue acties → off track"
                  htmlFor="overdueActionsOffTrack"
                  required
                >
                  <Input
                    id="overdueActionsOffTrack"
                    name="overdueActionsOffTrack"
                    type="number"
                    defaultValue={settings.health.overdueActionsOffTrack}
                  />
                </Field>
                <Field
                  label="Funnelrealisatie onder (%) → at risk"
                  htmlFor="funnelAttainmentAtRiskPct"
                  required
                >
                  <Input
                    id="funnelAttainmentAtRiskPct"
                    name="funnelAttainmentAtRiskPct"
                    type="number"
                    defaultValue={settings.health.funnelAttainmentAtRiskPct}
                  />
                </Field>
                <Field
                  label="Funnelrealisatie onder (%) → off track"
                  htmlFor="funnelAttainmentOffTrackPct"
                  required
                >
                  <Input
                    id="funnelAttainmentOffTrackPct"
                    name="funnelAttainmentOffTrackPct"
                    type="number"
                    defaultValue={settings.health.funnelAttainmentOffTrackPct}
                  />
                </Field>
              </div>
            </div>

            <div>
              <h3>Standaard conversiepercentages</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Gebruikt bij het terugrekenen van de funnel vanaf het gewenste
                aantal hires. Per vacature blijven ze aanpasbaar.
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {BACKWARD_CHAIN.filter((c) => c.feeds).map((c) => (
                  <Field
                    key={c.conversionKey}
                    label={c.label}
                    htmlFor={`set-conv-${c.conversionKey}`}
                    required
                  >
                    <Input
                      id={`set-conv-${c.conversionKey}`}
                      name={`conv.${c.conversionKey}`}
                      type="number"
                      min={1}
                      max={100}
                      defaultValue={settings.defaultConversions[c.conversionKey]}
                    />
                  </Field>
                ))}
                <Field
                  label="Inbound → recruiter-qualified"
                  htmlFor="set-conv-inbound"
                  required
                >
                  <Input
                    id="set-conv-inbound"
                    name="conv.INBOUND_TO_QUALIFIED"
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={settings.defaultConversions.INBOUND_TO_QUALIFIED}
                  />
                </Field>
              </div>
            </div>

            <Button type="submit">Procesinstellingen opslaan</Button>
          </CardContent>
        </Card>
      </form>

      {/* Prioriteitsstandaarden */}
      <form action={savePriorityDefaults}>
        <Card>
          <CardHeader>
            <CardTitle>Prioriteitsstandaarden</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Per niveau de standaardmotion. P1 mag niet onbeperkt worden
              gebruikt: de applicatie eist bij P1 altijd een zakelijke reden, een
              approver en een herbeoordelingsdatum.
            </p>
            {priorityDefaults.map((pd) => (
              <div key={pd.id} className="space-y-4 rounded-lg border p-4">
                <input type="hidden" name={`pd[${pd.level}].level`} value={pd.level} />
                <div className="flex flex-wrap items-center gap-2">
                  <h3>{pd.label}</h3>
                  <Badge variant="outline">{pd.level}</Badge>
                </div>
                <FieldRow cols={2}>
                  <Field label="Label" htmlFor={`pd-label-${pd.level}`} required>
                    <Input
                      id={`pd-label-${pd.level}`}
                      name={`pd[${pd.level}].label`}
                      defaultValue={pd.label}
                    />
                  </Field>
                  <Field
                    label="Omschrijving"
                    htmlFor={`pd-desc-${pd.level}`}
                    required={false}
                  >
                    <Textarea
                      id={`pd-desc-${pd.level}`}
                      name={`pd[${pd.level}].description`}
                      rows={2}
                      defaultValue={pd.description ?? ""}
                    />
                  </Field>
                </FieldRow>
                <FieldRow cols={4}>
                  <Field
                    label="Feedback-SLA (uren)"
                    htmlFor={`pd-sla-${pd.level}`}
                    required
                  >
                    <Input
                      id={`pd-sla-${pd.level}`}
                      name={`pd[${pd.level}].feedbackSlaHours`}
                      type="number"
                      defaultValue={pd.feedbackSlaHours}
                    />
                  </Field>
                  <Field
                    label="Eerste herkalibratie (werkdagen)"
                    htmlFor={`pd-recal-${pd.level}`}
                    required
                  >
                    <Input
                      id={`pd-recal-${pd.level}`}
                      name={`pd[${pd.level}].firstRecalibrationDays`}
                      type="number"
                      defaultValue={pd.firstRecalibrationDays}
                    />
                  </Field>
                  <Field label="Reviewcadans" htmlFor={`pd-cad-${pd.level}`} required>
                    <Select
                      id={`pd-cad-${pd.level}`}
                      name={`pd[${pd.level}].reviewCadence`}
                      defaultValue={pd.reviewCadence}
                      options={[
                        { value: "WEEKLY", label: "Wekelijks" },
                        { value: "MONTHLY", label: "Maandelijks" },
                      ]}
                    />
                  </Field>
                  <Field
                    label="Minimale pipeline per hire"
                    htmlFor={`pd-pipe-${pd.level}`}
                    required
                  >
                    <Input
                      id={`pd-pipe-${pd.level}`}
                      name={`pd[${pd.level}].minPipelinePerHire`}
                      type="number"
                      defaultValue={pd.minPipelinePerHire}
                    />
                  </Field>
                </FieldRow>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      name: "vpApprovalRequired",
                      label: "VP-goedkeuring verplicht",
                      checked: pd.vpApprovalRequired,
                    },
                    {
                      name: "activeSourcingFromDayOne",
                      label: "Actieve sourcing vanaf dag één",
                      checked: pd.activeSourcingFromDayOne,
                    },
                    {
                      name: "discussEveryMonday",
                      label: "Iedere maandag bespreken",
                      checked: pd.discussEveryMonday,
                    },
                    {
                      name: "midweekPulse",
                      label: "Midweekse pulse",
                      checked: pd.midweekPulse,
                    },
                  ].map((c) => (
                    <div key={c.name} className="flex items-center gap-2">
                      <Checkbox
                        id={`pd-${c.name}-${pd.level}`}
                        name={`pd[${pd.level}].${c.name}`}
                        defaultChecked={c.checked}
                      />
                      <label htmlFor={`pd-${c.name}-${pd.level}`} className="text-sm">
                        {c.label}
                      </label>
                    </div>
                  ))}
                </div>
                <Field
                  label="Standaard activiteitentemplate (JSON)"
                  htmlFor={`pd-tpl-${pd.level}`}
                  required={false}
                  hint='Array van {"activity","targetPerWeek","note"}. Leeg laten gebruikt de ingebouwde suggesties.'
                >
                  <Textarea
                    id={`pd-tpl-${pd.level}`}
                    name={`pd[${pd.level}].activityTemplate`}
                    rows={3}
                    className="font-mono text-xs"
                    defaultValue={pd.activityTemplate ?? ""}
                    placeholder='[{"activity":"Profielen beoordelen","targetPerWeek":40,"note":""}]'
                  />
                </Field>
              </div>
            ))}
            <Button type="submit">Prioriteitsstandaarden opslaan</Button>
          </CardContent>
        </Card>
      </form>

      {/* Keuzelijsten */}
      <Card>
        <CardHeader>
          <CardTitle>Keuzelijsten</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {PICKLISTS.map((list) => {
            const options = picklistOptions.filter((o) => o.listKey === list.key);
            return (
              <div key={list.key} className="rounded-lg border p-4">
                <h3>{list.label}</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {options.map((o) => (
                    <form key={o.id} action={togglePicklistOption}>
                      <input type="hidden" name="id" value={o.id} />
                      <button
                        type="submit"
                        className={
                          o.active
                            ? "rounded-md border bg-secondary px-2 py-1 text-xs hover:bg-accent"
                            : "rounded-md border px-2 py-1 text-xs text-muted-foreground line-through hover:bg-accent"
                        }
                        title={
                          o.active
                            ? "Klik om op inactief te zetten"
                            : "Klik om te activeren"
                        }
                      >
                        {o.labelNl}
                      </button>
                    </form>
                  ))}
                  {options.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Nog geen opties.
                    </p>
                  )}
                </div>
                <form
                  action={addPicklistOption}
                  className="mt-3 flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="listKey" value={list.key} />
                  <Input name="value" placeholder="Nieuwe optie" className="w-64" />
                  <Button type="submit" size="sm" variant="outline">
                    Toevoegen
                  </Button>
                </form>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Gebruikers en rechten */}
      <Card>
        <CardHeader>
          <CardTitle>Gebruikers en rechten</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={saveUser} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-5">
            <Input name="name" placeholder="Naam" />
            <Input name="email" type="email" placeholder="E-mailadres" />
            <Select name="role" options={Role.options} defaultValue="RECRUITER" />
            <Input name="jobTitle" placeholder="Functietitel" />
            <div className="flex items-center gap-2">
              <Checkbox id="newUserActive" name="active" defaultChecked />
              <label htmlFor="newUserActive" className="text-sm">
                Actief
              </label>
              <Button type="submit" size="sm">
                Toevoegen
              </Button>
            </div>
          </form>

          {users.map((u) => (
            <form
              key={u.id}
              action={saveUser}
              className="grid gap-3 rounded-lg border p-4 sm:grid-cols-5"
            >
              <input type="hidden" name="id" value={u.id} />
              <Input name="name" defaultValue={u.name} />
              <Input name="email" type="email" defaultValue={u.email} />
              <Select name="role" defaultValue={u.role} options={Role.options} />
              <Input name="jobTitle" defaultValue={u.jobTitle ?? ""} />
              <div className="flex flex-wrap items-center gap-2">
                <Checkbox
                  id={`active-${u.id}`}
                  name="active"
                  defaultChecked={u.active}
                />
                <label htmlFor={`active-${u.id}`} className="text-sm">
                  Actief
                </label>
                <Button type="submit" size="sm" variant="secondary">
                  Opslaan
                </Button>
              </div>
            </form>
          ))}

          <div className="rounded-lg border bg-muted/20 p-4">
            <h3>Rechtenmatrix</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Deze matrix wordt server-side afgedwongen bij elke actie.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-1 pr-3 font-semibold">Recht</th>
                    {Role.values.map((r) => (
                      <th key={r} className="px-2 py-1 font-semibold">
                        {r}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(PERMISSIONS).map(([permission, roles]) => (
                    <tr key={permission} className="border-b last:border-b-0">
                      <td className="py-1 pr-3 font-mono">{permission}</td>
                      {Role.values.map((r) => (
                        <td key={r} className="px-2 py-1">
                          {(roles as readonly string[]).includes(r) ? "✓" : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI-provider */}
      <Card>
        <CardHeader>
          <CardTitle>AI-provider</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Actieve provider:{" "}
            <Badge variant={ai.name === "mock" ? "warning" : "success"}>
              {ai.name}
              {ai.model ? ` · ${ai.model}` : ""}
            </Badge>
          </p>
          <p className="text-muted-foreground">
            De provider wordt via omgevingsvariabelen ingesteld en niet in de
            applicatie:{" "}
            <code className="rounded bg-muted px-1">AI_PROVIDER</code> (mock of
            anthropic),{" "}
            <code className="rounded bg-muted px-1">ANTHROPIC_API_KEY</code> en{" "}
            <code className="rounded bg-muted px-1">ANTHROPIC_MODEL</code>.
            AI-calls gebeuren altijd server-side; er staat nooit een key in de
            browser.
          </p>
          <p className="text-muted-foreground">
            Zonder key valt de applicatie terug op de mock-provider met
            representatieve demo-output, afgeleid uit dezelfde intakegegevens. In
            de UI staat dan het label &ldquo;Mock-AI&rdquo;.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
