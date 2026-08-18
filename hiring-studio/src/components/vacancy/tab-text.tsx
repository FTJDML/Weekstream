import Link from "next/link";
import { Lock, LockOpen, RefreshCw, Sparkles } from "lucide-react";
import { can, type SessionUser } from "@/lib/auth";
import {
  addLanguageVersion,
  approveBlock,
  generateBlocks,
  generateVariants,
  insertAllStandardBlocks,
  resetStandardBlock,
  restoreBlock,
  saveAttractiveness,
  saveBlockContent,
  saveBlockSettings,
  saveExpectations,
  savePublicationConfig,
  setBlockLock,
} from "@/app/actions/text";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldRow } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { RepeatableCards } from "@/components/repeatable-cards";
import { CopyButton } from "@/components/copy-button";
import { TextSourceBadge, TextStatusBadge } from "@/components/badges";
import { EmptyState } from "@/components/ui/empty";
import type { VacancyFull } from "@/lib/vacancy";
import { buildMasterText } from "@/lib/text-assembly";
import { aiProviderInfo } from "@/lib/ai";
import {
  BLOCK_SPECS,
  ContentLanguage,
  Length,
  OutputChannel,
  OutputLanguage,
  TextBlockKey,
  TextSource,
  Tone,
} from "@/lib/enums";
import { formatDateTime, parseJson, toInputDate } from "@/lib/utils";
import { cn } from "@/lib/utils";

export async function TabVacancyText({
  vacancy,
  user,
  language = "NL",
  selectedBlockKey,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
  language?: "NL" | "EN";
  selectedBlockKey?: string;
}) {
  const editable = can(user, "vacancy.editText");
  const canApprove = can(user, "vacancy.approveText");
  const canLock = can(user, "vacancy.lockText");
  const ai = aiProviderInfo();

  const blocks = vacancy.textBlocks
    .filter((b) => b.language === language)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const languages = [...new Set(vacancy.textBlocks.map((b) => b.language))];
  const selected =
    blocks.find((b) => b.blockKey === selectedBlockKey) ??
    blocks.find((b) => b.include && b.status !== "LOCKED") ??
    blocks[0];

  const { master, blocks: rendered, unapproved, missing } = buildMasterText(
    vacancy,
    language,
    { withHeadings: true },
  );
  const cfg = vacancy.publicationConfig;
  const hidden = <input type="hidden" name="vacancyId" value={vacancy.id} />;
  const spec = selected
    ? BLOCK_SPECS.find((s) => s.key === selected.blockKey)
    : undefined;
  const selectedWarnings = selected
    ? parseJson<string[]>(selected.warnings, [])
    : [];
  const selectedSourceFields = selected
    ? parseJson<string[]>(selected.sourceFieldIds, [])
    : [];
  const base = `/vacatures/${vacancy.id}?tab=vacaturetekst&lang=${language}`;

  return (
    <div className="space-y-6">
      {/* Taal- en generatiebalk */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4 pt-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Taal:</span>
            {ContentLanguage.values.map((lang) => {
              const exists = languages.includes(lang);
              return exists ? (
                <Link
                  key={lang}
                  href={`/vacatures/${vacancy.id}?tab=vacaturetekst&lang=${lang}`}
                  className={cn(
                    "rounded-md px-2 py-1 text-sm",
                    lang === language
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary hover:bg-accent",
                  )}
                >
                  {ContentLanguage.label(lang)}
                </Link>
              ) : editable ? (
                <form key={lang} action={addLanguageVersion}>
                  {hidden}
                  <input type="hidden" name="language" value={lang} />
                  <Button type="submit" size="sm" variant="outline">
                    {ContentLanguage.label(lang)} toevoegen
                  </Button>
                </form>
              ) : null;
            })}
          </div>

          <Separator orientation="vertical" className="hidden h-6 sm:block" />

          {editable && (
            <form action={generateBlocks} className="flex items-center gap-2">
              {hidden}
              <input type="hidden" name="language" value={language} />
              <Button type="submit" size="sm">
                <Sparkles /> Alle AI-blokken genereren
              </Button>
            </form>
          )}
          {editable && (
            <form action={insertAllStandardBlocks}>
              {hidden}
              <input type="hidden" name="language" value={language} />
              <Button type="submit" size="sm" variant="outline">
                Standaard CGI-teksten invoegen
              </Button>
            </form>
          )}
          <Badge variant={ai.name === "mock" ? "warning" : "success"}>
            {ai.name === "mock"
              ? "Mock-AI (geen key geconfigureerd)"
              : `${ai.name} · ${ai.model}`}
          </Badge>
        </CardContent>
      </Card>

      {/* Driekolomseditor */}
      <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
        {/* Linkerkolom: blokoverzicht met status */}
        <Card className="xl:sticky xl:top-6 xl:self-start">
          <CardHeader>
            <CardTitle>Vacatureblokken</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 p-3 pt-0">
            {blocks.map((b) => (
              <Link
                key={b.id}
                href={`${base}&block=${b.blockKey}`}
                className={cn(
                  "block rounded-md px-2 py-1.5 text-sm transition-colors",
                  selected?.id === b.id ? "bg-accent" : "hover:bg-accent/60",
                  !b.include && "opacity-50",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="leading-tight">
                    {b.sortOrder}. {TextBlockKey.label(b.blockKey)}
                  </span>
                  {b.locked && <Lock className="mt-0.5 h-3 w-3 shrink-0" />}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <TextStatusBadge status={b.status} />
                  {!b.include && <Badge variant="neutral">Niet opnemen</Badge>}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        {/* Middenkolom: live preview */}
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle>Live preview — volledige vacaturetekst</CardTitle>
              <CopyButton text={master} label="Vacature kopiëren" />
            </CardHeader>
            <CardContent className="space-y-4">
              {(unapproved.length > 0 || missing.length > 0) && (
                <div className="space-y-1 rounded-md border-l-4 border-l-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
                  {missing.length > 0 && (
                    <p>
                      Nog leeg: {missing.join(", ")}. Deze blokken staan niet in de
                      preview.
                    </p>
                  )}
                  {unapproved.length > 0 && (
                    <p>Nog niet goedgekeurd: {unapproved.join(", ")}.</p>
                  )}
                </div>
              )}
              {rendered.length === 0 ? (
                <EmptyState
                  title="Nog geen tekst"
                  description="Genereer de AI-blokken of voeg de standaard CGI-teksten in om te beginnen."
                />
              ) : (
                <article className="space-y-5">
                  <h2>{vacancy.publicTitle}</h2>
                  {rendered.map((r) => (
                    <section key={r.key} className="space-y-1">
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                        {r.label}
                      </h3>
                      <p className="prose-vacancy text-sm">{r.content}</p>
                    </section>
                  ))}
                </article>
              )}
            </CardContent>
          </Card>

          {/* Blokbewerking */}
          {selected && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle>
                  {TextBlockKey.label(selected.blockKey)}
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <TextStatusBadge status={selected.status} />
                  <TextSourceBadge source={selected.source} />
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {selected.locked && (
                  <div className="rounded-md border-l-4 border-l-violet-500 bg-violet-50 p-3 text-sm text-violet-900">
                    Dit blok is vergrendeld. Regenereren en bewerken zijn
                    uitgeschakeld; het wordt nooit overschreven.
                  </div>
                )}

                <form action={saveBlockContent} className="space-y-3">
                  {hidden}
                  <input type="hidden" name="blockId" value={selected.id} />
                  <Field
                    label="Tekst van dit blok"
                    htmlFor="content"
                    required={false}
                    visibility="PUBLIC"
                  >
                    <Textarea
                      id="content"
                      name="content"
                      rows={10}
                      defaultValue={selected.content ?? ""}
                      disabled={!editable || selected.locked}
                    />
                  </Field>
                  <div className="flex flex-wrap items-center gap-2">
                    {editable && !selected.locked && (
                      <Button type="submit" size="sm">
                        Handmatige bewerking opslaan
                      </Button>
                    )}
                    <CopyButton text={selected.content ?? ""} label="Blok kopiëren" />
                  </div>
                </form>

                <Separator />

                <div className="flex flex-wrap items-center gap-2">
                  {editable && !selected.locked && (
                    <form action={generateBlocks}>
                      {hidden}
                      <input type="hidden" name="language" value={language} />
                      <input
                        type="hidden"
                        name="blockKey"
                        value={selected.blockKey}
                      />
                      <Button type="submit" size="sm">
                        <Sparkles /> Genereer dit blok
                      </Button>
                    </form>
                  )}
                  {canApprove && !selected.locked && (
                    <form action={approveBlock}>
                      {hidden}
                      <input type="hidden" name="blockId" value={selected.id} />
                      <Button type="submit" size="sm" variant="secondary">
                        Goedkeuren
                      </Button>
                    </form>
                  )}
                  {canLock && (
                    <form action={setBlockLock}>
                      {hidden}
                      <input type="hidden" name="blockId" value={selected.id} />
                      <input
                        type="hidden"
                        name="lock"
                        value={selected.locked ? "false" : "true"}
                      />
                      <Button type="submit" size="sm" variant="outline">
                        {selected.locked ? <LockOpen /> : <Lock />}
                        {selected.locked ? "Ontgrendelen" : "Vergrendelen"}
                      </Button>
                    </form>
                  )}
                  {editable && !selected.locked && selected.history.length > 0 && (
                    <form action={restoreBlock}>
                      {hidden}
                      <input type="hidden" name="blockId" value={selected.id} />
                      <Button type="submit" size="sm" variant="outline">
                        <RefreshCw /> Herstellen naar vorige versie
                      </Button>
                    </form>
                  )}
                  {editable && selected.standardBlockId && (
                    <form action={resetStandardBlock}>
                      {hidden}
                      <input type="hidden" name="blockId" value={selected.id} />
                      <input type="hidden" name="language" value={language} />
                      <Button type="submit" size="sm" variant="ghost">
                        Standaardtekst opnieuw invoegen
                      </Button>
                    </form>
                  )}
                </div>

                <Separator />

                <form action={saveBlockSettings} className="space-y-4">
                  {hidden}
                  <input type="hidden" name="blockId" value={selected.id} />
                  <FieldRow cols={3}>
                    <Field label="Tekstbron" htmlFor="source" required>
                      <Select
                        id="source"
                        name="source"
                        defaultValue={selected.source}
                        options={TextSource.options}
                        disabled={!editable || selected.locked}
                      />
                    </Field>
                    <Field label="Lengte" htmlFor="length" required>
                      <Select
                        id="length"
                        name="length"
                        defaultValue={selected.length}
                        options={Length.options}
                        disabled={!editable || selected.locked}
                      />
                    </Field>
                    <Field label="Tone of voice" htmlFor="tone" required>
                      <Select
                        id="tone"
                        name="tone"
                        defaultValue={selected.tone}
                        options={Tone.options}
                        disabled={!editable || selected.locked}
                      />
                    </Field>
                  </FieldRow>
                  <Field
                    label="Extra instructie voor AI"
                    htmlFor="aiInstruction"
                    required={false}
                    visibility="INTERNAL"
                  >
                    <Textarea
                      id="aiInstruction"
                      name="aiInstruction"
                      rows={2}
                      defaultValue={selected.aiInstruction ?? ""}
                      disabled={!editable || selected.locked}
                    />
                  </Field>
                  <Field
                    label="Exacte tekst opnemen"
                    htmlFor="exactText"
                    required={false}
                    visibility="PUBLIC"
                    hint="Deze tekst wordt letterlijk opgenomen en niet door AI herschreven."
                  >
                    <Textarea
                      id="exactText"
                      name="exactText"
                      rows={2}
                      defaultValue={selected.exactText ?? ""}
                      disabled={!editable || selected.locked}
                    />
                  </Field>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="include"
                      name="include"
                      defaultChecked={selected.include}
                      disabled={!editable || selected.locked}
                    />
                    <label htmlFor="include" className="text-sm">
                      Blok opnemen in de vacaturetekst
                    </label>
                  </div>
                  {editable && !selected.locked && (
                    <Button type="submit" size="sm" variant="secondary">
                      Blokinstellingen opslaan
                    </Button>
                  )}
                </form>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Rechterkolom: bronvelden, instructies, historie */}
        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Herkomst van dit blok</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {!selected ? (
                <p className="text-muted-foreground">Geen blok geselecteerd.</p>
              ) : (
                <>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Gebruikte bronvelden
                    </p>
                    {selectedSourceFields.length ? (
                      <ul className="mt-1 space-y-0.5">
                        {selectedSourceFields.map((f) => (
                          <li key={f} className="font-mono text-xs">
                            {f}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted-foreground">
                        {spec?.sourceFields.length
                          ? `Verwacht: ${spec.sourceFields.join(", ")}`
                          : "Geen bronvelden — dit is een beheerd standaardblok."}
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Tekstbron
                    </p>
                    <p>{TextSource.label(selected.source)}</p>
                    {selected.standardBlock && (
                      <p className="text-xs text-muted-foreground">
                        Standaardblok: {selected.standardBlock.name} (
                        {selected.standardBlock.blockId}, v
                        {selected.standardBlock.version})
                      </p>
                    )}
                  </div>

                  {selected.aiInstruction && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        AI-instructie
                      </p>
                      <p className="text-xs">{selected.aiInstruction}</p>
                    </div>
                  )}

                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Ontbrekende informatie en waarschuwingen
                    </p>
                    {selectedWarnings.length ? (
                      <ul className="mt-1 space-y-1">
                        {selectedWarnings.map((w) => (
                          <li key={w} className="text-xs text-amber-900">
                            · {w}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Geen waarschuwingen.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Generatiehistorie
                    </p>
                    {selected.generatedAt && (
                      <p className="text-xs">
                        Laatst gegenereerd: {formatDateTime(selected.generatedAt)}
                      </p>
                    )}
                    {selected.approvedAt && (
                      <p className="text-xs">
                        Goedgekeurd: {formatDateTime(selected.approvedAt)}
                      </p>
                    )}
                    {selected.history.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Nog geen eerdere versies.
                      </p>
                    ) : (
                      <ul className="mt-1 space-y-2">
                        {selected.history.map((h) => (
                          <li key={h.id} className="rounded border p-2">
                            <p className="text-xs font-medium">
                              v{h.version} · {formatDateTime(h.createdAt)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {h.note ?? ""} {h.createdBy ? `· ${h.createdBy}` : ""}
                            </p>
                            {editable && !selected.locked && (
                              <form action={restoreBlock} className="mt-1">
                                {hidden}
                                <input
                                  type="hidden"
                                  name="blockId"
                                  value={selected.id}
                                />
                                <input type="hidden" name="versionId" value={h.id} />
                                <Button type="submit" size="sm" variant="ghost">
                                  Deze versie terugzetten
                                </Button>
                              </form>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* A. Functieverwachtingen */}
      <form action={saveExpectations}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>A. Functieverwachtingen (maximaal 5)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Deze kaarten worden hergebruikt in de pitch, &ldquo;Jouw rol in ons
              team&rdquo;, de verantwoordelijkheden, de recruiterbriefing, de
              interviewvragen en het interne recruitmentplan. Je voert ze dus één
              keer in.
            </p>
            <RepeatableCards
              prefix="exp"
              cardLabel="Verwachting"
              addLabel="Verwachting toevoegen"
              max={5}
              disabled={!editable}
              items={vacancy.expectations.map((e) => ({
                id: e.id,
                title: e.title,
                outcome: e.outcome,
                activities: e.activities,
                stakeholder: e.stakeholder,
                timeframe: e.timeframe,
                responsibilityLevel: e.responsibilityLevel,
                successCriteria: e.successCriteria,
                isPublic: e.isPublic,
              }))}
              fields={[
                {
                  kind: "text",
                  name: "title",
                  label: "Titel",
                  required: true,
                  width: "full",
                  visibility: "PUBLIC",
                },
                {
                  kind: "textarea",
                  name: "outcome",
                  label: "Wat moet de persoon bereiken?",
                  width: "half",
                  visibility: "PUBLIC",
                },
                {
                  kind: "textarea",
                  name: "activities",
                  label: "Welke werkzaamheden horen hierbij?",
                  width: "half",
                  visibility: "PUBLIC",
                },
                {
                  kind: "text",
                  name: "stakeholder",
                  label: "Voor welke klant of stakeholder?",
                  width: "half",
                  visibility: "PUBLIC",
                },
                {
                  kind: "text",
                  name: "timeframe",
                  label: "Binnen welke periode?",
                  width: "half",
                  visibility: "PUBLIC",
                },
                {
                  kind: "text",
                  name: "responsibilityLevel",
                  label: "Verantwoordelijkheidsniveau",
                  width: "half",
                  visibility: "PUBLIC",
                },
                {
                  kind: "textarea",
                  name: "successCriteria",
                  label: "Wanneer is het succesvol?",
                  width: "half",
                  visibility: "PUBLIC",
                  hint: "Voedt het blok 'Hoe jij ons team versterkt' en de interviewvragen.",
                },
                {
                  kind: "checkbox",
                  name: "isPublic",
                  label: "Publiek opnemen",
                  width: "half",
                },
              ]}
            />
            {editable && <Button type="submit">Functieverwachtingen opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* B. Functiespecifieke aantrekkelijkheid */}
      <form action={saveAttractiveness}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>B. Functiespecifieke aantrekkelijkheid</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FieldRow>
              <Field
                label="Wat kan iemand opbouwen?"
                htmlFor="whatToBuild"
                required
                visibility="PUBLIC"
              >
                <Textarea
                  id="whatToBuild"
                  name="whatToBuild"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.whatToBuild ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Welke autonomie krijgt iemand?"
                htmlFor="autonomy"
                required={false}
                visibility="PUBLIC"
              >
                <Textarea
                  id="autonomy"
                  name="autonomy"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.autonomy ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field
                label="Welke inhoudelijke ontwikkeling is mogelijk?"
                htmlFor="professionalGrowth"
                required={false}
                visibility="PUBLIC"
              >
                <Textarea
                  id="professionalGrowth"
                  name="professionalGrowth"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.professionalGrowth ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Met welke technologieën of methoden werkt iemand?"
                htmlFor="technologies"
                required={false}
                visibility="PUBLIC"
              >
                <Textarea
                  id="technologies"
                  name="technologies"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.technologies ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field
                label="Welke bijzondere klantomgeving is relevant?"
                htmlFor="clientEnvironment"
                required={false}
                visibility="PUBLIC"
              >
                <Textarea
                  id="clientEnvironment"
                  name="clientEnvironment"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.clientEnvironment ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Welke doorgroeimogelijkheden bestaan?"
                htmlFor="careerPath"
                required={false}
                visibility="PUBLIC"
              >
                <Textarea
                  id="careerPath"
                  name="careerPath"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.careerPath ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            <FieldRow>
              <Field
                label="Wat onderscheidt deze functie?"
                htmlFor="differentiator"
                required
                visibility="PUBLIC"
              >
                <Textarea
                  id="differentiator"
                  name="differentiator"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.differentiator ?? ""}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Welke informatie mag publiek? (toelichting)"
                htmlFor="publicNotes"
                required={false}
                visibility="INTERNAL"
                hint="Bijvoorbeeld: klantnamen niet noemen in de vacature."
              >
                <Textarea
                  id="publicNotes"
                  name="publicNotes"
                  rows={2}
                  defaultValue={vacancy.attractiveness?.publicNotes ?? ""}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>
            {editable && <Button type="submit">Aantrekkelijkheid opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Publicatie-instellingen */}
      <form action={savePublicationConfig}>
        {hidden}
        <Card>
          <CardHeader>
            <CardTitle>Publicatie- en outputinstellingen</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <FieldRow cols={3}>
              <Field label="Taal vacaturetekst" htmlFor="pubLanguage" required>
                <Select
                  id="pubLanguage"
                  name="language"
                  defaultValue={cfg?.language ?? "NL"}
                  options={OutputLanguage.options}
                  disabled={!editable}
                />
              </Field>
              <Field label="Tone of voice" htmlFor="pubTone" required>
                <Select
                  id="pubTone"
                  name="tone"
                  defaultValue={cfg?.tone ?? "BUSINESS"}
                  options={Tone.options}
                  disabled={!editable}
                />
              </Field>
              <Field label="Lengte" htmlFor="pubLength" required>
                <Select
                  id="pubLength"
                  name="length"
                  defaultValue={cfg?.length ?? "NORMAL"}
                  options={Length.options}
                  disabled={!editable}
                />
              </Field>
            </FieldRow>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { name: "mentionHiringManager", label: "Hiring manager noemen", checked: cfg?.mentionHiringManager },
                { name: "mentionRecruiter", label: "Recruiter noemen", checked: cfg?.mentionRecruiter ?? true },
                { name: "includeSalary", label: "Salaris opnemen", checked: cfg?.includeSalary },
                { name: "cvRequired", label: "CV verplicht", checked: cfg?.cvRequired ?? true },
                { name: "coverLetterRequired", label: "Motivatiebrief verplicht", checked: cfg?.coverLetterRequired },
                { name: "portfolioRequired", label: "Portfolio verplicht", checked: cfg?.portfolioRequired },
                { name: "includeClosingDate", label: "Sluitingsdatum opnemen", checked: cfg?.includeClosingDate },
                {
                  name: "autoAppendStandardBlocks",
                  label: "Standaard CGI-teksten automatisch toevoegen",
                  checked: cfg?.autoAppendStandardBlocks ?? true,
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

            <FieldRow>
              <Field label="Sluitingsdatum" htmlFor="closingDate" required={false}>
                <Input
                  id="closingDate"
                  name="closingDate"
                  type="date"
                  defaultValue={toInputDate(cfg?.closingDate)}
                  disabled={!editable}
                />
              </Field>
              <Field
                label="Kanalen"
                htmlFor="channels"
                required={false}
                hint="Bepaalt welke kanaalvarianten je standaard genereert."
              >
                <div className="flex flex-wrap gap-3 pt-1">
                  {OutputChannel.options.map((o) => {
                    const current = parseJson<string[]>(cfg?.channels, []);
                    return (
                      <label
                        key={o.value}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Checkbox
                          name="channels"
                          value={o.value}
                          defaultChecked={current.includes(o.value)}
                          disabled={!editable}
                        />
                        {o.label}
                      </label>
                    );
                  })}
                </div>
              </Field>
            </FieldRow>

            {editable && <Button type="submit">Instellingen opslaan</Button>}
          </CardContent>
        </Card>
      </form>

      {/* Kanaalvarianten */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle>Kanaalvarianten vanuit de mastervacature</CardTitle>
          {editable && (
            <form action={generateVariants} className="flex items-center gap-2">
              {hidden}
              <input type="hidden" name="language" value={language} />
              <Button type="submit" size="sm">
                <Sparkles /> Varianten genereren
              </Button>
            </form>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {vacancy.channelVariants.filter((v) => v.language === language).length ===
          0 ? (
            <EmptyState
              title="Nog geen kanaalvarianten"
              description="Genereer eerst de mastervacature en maak daarna de website-, LinkedIn-, post- en referralversie."
            />
          ) : (
            vacancy.channelVariants
              .filter((v) => v.language === language)
              .map((v) => {
                const warnings = parseJson<string[]>(v.warnings, []);
                return (
                  <div key={v.id} className="rounded-lg border p-4">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h3>{OutputChannel.label(v.channel)}</h3>
                        <Badge variant="outline">
                          {ContentLanguage.label(v.language)}
                        </Badge>
                      </div>
                      <CopyButton text={v.content} />
                    </div>
                    {warnings.length > 0 && (
                      <ul className="mb-2 space-y-0.5">
                        {warnings.map((w) => (
                          <li key={w} className="text-xs text-amber-900">
                            · {w}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="prose-vacancy text-sm">{v.content}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Gegenereerd: {formatDateTime(v.generatedAt)}
                    </p>
                  </div>
                );
              })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
