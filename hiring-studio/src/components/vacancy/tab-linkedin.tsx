import Link from "next/link";
import { Sparkles } from "lucide-react";
import { can, type SessionUser } from "@/lib/auth";
import { generateLinkedIn } from "@/app/actions/strategy";
import { requestApproval } from "@/app/actions/vacancy";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CopyButton } from "@/components/copy-button";
import { AiSuggestionBadge } from "@/components/badges";
import { EmptyState } from "@/components/ui/empty";
import type { VacancyFull } from "@/lib/vacancy";
import type { LinkedInStrategyResult } from "@/lib/ai/contracts";
import { PersonaKind } from "@/lib/enums";
import { formatDate, formatDateTime, parseJson } from "@/lib/utils";

const VARIANT_LABEL: Record<string, string> = {
  BROAD: "Breed",
  TARGETED: "Gericht",
  ALTERNATIVE: "Alternatief",
};

export function TabLinkedIn({
  vacancy,
  user,
}: {
  vacancy: VacancyFull;
  user: SessionUser | null;
}) {
  const editable = can(user, "vacancy.editStrategy");
  const row = vacancy.linkedInStrategy;
  const data = row ? parseJson<LinkedInStrategyResult | null>(row.payload, null) : null;
  const warnings = parseJson<string[]>(row?.warnings, []);
  const hidden = <input type="hidden" name="vacancyId" value={vacancy.id} />;
  const aiTitles = vacancy.jobTitles.filter((t) => t.aiSuggested && !t.approved);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4 pt-4">
          {editable && (
            <form action={generateLinkedIn}>
              {hidden}
              <input type="hidden" name="language" value="NL" />
              <Button type="submit" size="sm">
                <Sparkles />{" "}
                {data ? "Strategie opnieuw genereren" : "LinkedIn-strategie genereren"}
              </Button>
            </form>
          )}
          {row?.generatedAt && (
            <span className="text-xs text-muted-foreground">
              Gegenereerd: {formatDateTime(row.generatedAt)}
            </span>
          )}
          {row?.approvedAt ? (
            <Badge variant="success">Goedgekeurd {formatDate(row.approvedAt)}</Badge>
          ) : (
            data &&
            editable && (
              <form action={requestApproval}>
                {hidden}
                <input type="hidden" name="scope" value="LINKEDIN_STRATEGY" />
                <Button type="submit" size="sm" variant="outline">
                  Goedkeuring aanvragen
                </Button>
              </form>
            )
          )}
          {data && (
            <CopyButton text={renderLinkedInText(data)} label="Volledige strategie kopiëren" />
          )}
          <Button asChild size="sm" variant="ghost">
            <Link href={`/vacatures/${vacancy.id}?tab=recruitmentaanpak`}>
              Input aanpassen
            </Link>
          </Button>
        </CardContent>
      </Card>

      {warnings.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader>
            <CardTitle>Aandachtspunten en ontbrekende informatie</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-amber-900">
            {warnings.map((w) => (
              <p key={w}>· {w}</p>
            ))}
          </CardContent>
        </Card>
      )}

      {aiTitles.length > 0 && (
        <Card className="border-violet-200 bg-violet-50/50">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              Voorgestelde extra functietitels <AiSuggestionBadge />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="text-muted-foreground">
              Goedkeuren of verwerpen doe je op het tabblad Recruitmentaanpak.
            </p>
            <p>{aiTitles.map((t) => t.title).join(" · ")}</p>
          </CardContent>
        </Card>
      )}

      {!data ? (
        <EmptyState
          title="Nog geen LinkedIn Recruiter-strategie"
          description="Vul eerst de LinkedIn-input op het tabblad Recruitmentaanpak in en genereer daarna de strategie: drie zoekvarianten, Boolean strings, outreach en follow-ups."
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Samenvatting doelgroep</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p>{data.audienceSummary}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Chips label="Primaire functietitels" items={data.primaryTitles} />
                <Chips label="Alternatieve titels" items={data.alternativeTitles} />
                <Chips label="Skills" items={data.skills} />
                <Chips label="Sectoren" items={data.sectors} />
                <Chips label="Targetbedrijven" items={data.targetCompanies} />
                <Chips label="Regio's" items={data.regions} />
                <Chips label="Talen" items={data.languages} />
                <Chips label="Certificaten" items={data.certificates} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Talentpersona&rsquo;s</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 lg:grid-cols-3">
              {data.personas.map((p) => (
                <div key={p.kind} className="space-y-2 rounded-lg border p-4 text-sm">
                  <p className="font-semibold">{PersonaKind.label(p.kind)}</p>
                  <Line label="Titels" value={p.titles.join(", ")} />
                  <Line label="Werkgevers" value={p.employers.join(", ")} />
                  <Line label="Ervaring" value={p.experience} />
                  <Line label="Kernskills" value={p.coreSkills.join(", ")} />
                  <Line label="Overstapreden" value={p.switchMotivation} />
                  <Line label="CGI-propositie" value={p.cgiProposition} />
                  <Line label="Mag ontbreken" value={p.mayLack} />
                  <Line label="Snel leerbaar" value={p.learnableFast} />
                  <Line label="Waarom succesvol" value={p.whySuccessful} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Zoekvarianten en Boolean strings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-md border bg-muted/30 p-3 text-sm">
                <p className="font-medium">Zoekvolgorde</p>
                <ol className="mt-1 space-y-0.5 text-muted-foreground">
                  {data.searchOrder.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ol>
              </div>

              {data.searches.map((search) => (
                <div key={search.variant} className="space-y-3 rounded-lg border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3>{search.name}</h3>
                      <Badge variant="info">{VARIANT_LABEL[search.variant]}</Badge>
                    </div>
                    <CopyButton text={search.boolean} label="Boolean kopiëren" />
                  </div>
                  <p className="text-sm text-muted-foreground">{search.goal}</p>

                  <div className="rounded-md bg-muted p-3">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">
                      Boolean voor LinkedIn Recruiter
                    </p>
                    <code className="block whitespace-pre-wrap break-words text-xs">
                      {search.boolean || "—"}
                    </code>
                  </div>

                  <div className="grid gap-3 text-sm sm:grid-cols-2">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">
                        Filters
                      </p>
                      <Line label="Functietitels" value={search.filters.jobTitles.join(", ")} />
                      <Line label="Skills" value={search.filters.skills.join(", ")} />
                      <Line label="Sectoren" value={search.filters.industries.join(", ")} />
                      <Line label="Bedrijven" value={search.filters.companies.join(", ")} />
                      <Line label="Regio's" value={search.filters.locations.join(", ")} />
                      <Line label="Talen" value={search.filters.languages.join(", ")} />
                      <Line
                        label="Jaren in huidige rol"
                        value={search.filters.yearsInCurrentRole}
                      />
                      <Line
                        label="Uitsluitwoorden"
                        value={search.filters.excludeKeywords.join(", ")}
                      />
                      <Line label="Verwacht volume" value={search.expectedVolume} />
                    </div>
                    <div className="space-y-2">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Verwachte false positives
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {search.expectedFalsePositives.map((f) => (
                            <li key={f}>· {f}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Handmatige controlepunten
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {search.manualChecks.map((f) => (
                            <li key={f}>· {f}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Outreach</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                De applicatie verstuurt geen berichten en scrapet geen LinkedIn.
                Kopieer de tekst en verstuur die zelf via LinkedIn Recruiter.
              </p>

              <OutreachBlock
                title="Eerste bericht"
                subject={data.outreach.first.subject}
                body={data.outreach.first.body}
              />
              <OutreachBlock
                title="Follow-up 1"
                timing={data.outreach.followUp1.timing}
                body={data.outreach.followUp1.body}
              />
              <OutreachBlock
                title="Follow-up 2"
                timing={data.outreach.followUp2.timing}
                body={data.outreach.followUp2.body}
              />

              <Separator />

              <div>
                <p className="text-sm font-medium">
                  Argumenten waarom de rol aantrekkelijk is
                </p>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {data.whyAttractive.map((w) => (
                    <li key={w}>· {w}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>KPI&rsquo;s, evaluatie en bijstellen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.kpis.map((k) => (
                  <div key={k.metric} className="rounded-md border p-3">
                    <p className="text-xs text-muted-foreground">{k.metric}</p>
                    <p className="font-semibold">{k.target}</p>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Evaluatiemoment
                </p>
                <p>{data.evaluationMoment}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Aanbevolen aanpassingen bij onvoldoende resultaat
                </p>
                <ul className="mt-1 space-y-0.5">
                  {data.adjustmentsIfUnderperforming.map((a) => (
                    <li key={a}>· {a}</li>
                  ))}
                </ul>
              </div>
              {data.suggestedExtraCompanies.length > 0 && (
                <div>
                  <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    Voorgestelde vervolgacties op targetbedrijven <AiSuggestionBadge />
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {data.suggestedExtraCompanies.map((c) => (
                      <li key={c}>· {c}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function Chips({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {items.map((i) => (
          <Badge key={i} variant="secondary">
            {i}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <p>
      <span className="text-xs text-muted-foreground">{label}: </span>
      {value}
    </p>
  );
}

function OutreachBlock({
  title,
  subject,
  timing,
  body,
}: {
  title: string;
  subject?: string;
  timing?: string;
  body: string;
}) {
  return (
    <div className="rounded-lg border p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3>{title}</h3>
          {timing && <Badge variant="outline">{timing}</Badge>}
        </div>
        <CopyButton text={subject ? `${subject}\n\n${body}` : body} />
      </div>
      {subject && (
        <p className="mb-2 text-sm">
          <span className="text-xs text-muted-foreground">Onderwerp: </span>
          {subject}
        </p>
      )}
      <p className="prose-vacancy text-sm">{body}</p>
    </div>
  );
}

function renderLinkedInText(d: LinkedInStrategyResult): string {
  return [
    "LINKEDIN RECRUITER-STRATEGIE",
    "",
    `Doelgroep: ${d.audienceSummary}`,
    "",
    "PERSONA'S",
    ...d.personas.flatMap((p) => [
      `${PersonaKind.label(p.kind)}`,
      `  Titels: ${p.titles.join(", ")}`,
      `  Werkgevers: ${p.employers.join(", ")}`,
      `  Kernskills: ${p.coreSkills.join(", ")}`,
    ]),
    "",
    "FILTERS",
    `Primaire titels: ${d.primaryTitles.join(", ")}`,
    `Alternatieve titels: ${d.alternativeTitles.join(", ")}`,
    `Skills: ${d.skills.join(", ")}`,
    `Sectoren: ${d.sectors.join(", ")}`,
    `Targetbedrijven: ${d.targetCompanies.join(", ")}`,
    `Regio's: ${d.regions.join(", ")}`,
    `Talen: ${d.languages.join(", ")}`,
    `Certificaten: ${d.certificates.join(", ")}`,
    "",
    "SEARCHES",
    ...d.searches.flatMap((s) => [
      `${s.name} (${VARIANT_LABEL[s.variant]})`,
      `  Doel: ${s.goal}`,
      `  Boolean: ${s.boolean}`,
      `  Verwacht volume: ${s.expectedVolume}`,
      `  False positives: ${s.expectedFalsePositives.join("; ")}`,
      `  Handmatige controles: ${s.manualChecks.join("; ")}`,
    ]),
    "",
    "ZOEKVOLGORDE",
    ...d.searchOrder,
    "",
    "OUTREACH — EERSTE BERICHT",
    `Onderwerp: ${d.outreach.first.subject}`,
    d.outreach.first.body,
    "",
    `FOLLOW-UP 1 (${d.outreach.followUp1.timing})`,
    d.outreach.followUp1.body,
    "",
    `FOLLOW-UP 2 (${d.outreach.followUp2.timing})`,
    d.outreach.followUp2.body,
    "",
    "KPI'S",
    ...d.kpis.map((k) => `- ${k.metric}: ${k.target}`),
    "",
    `Evaluatiemoment: ${d.evaluationMoment}`,
    "",
    "BIJSTELLEN BIJ ONVOLDOENDE RESULTAAT",
    ...d.adjustmentsIfUnderperforming.map((a) => `- ${a}`),
  ].join("\n");
}
