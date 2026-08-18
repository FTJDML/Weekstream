import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/lib/auth";
import {
  deleteStandardBlock,
  saveStandardBlock,
  toggleStandardBlock,
} from "@/app/actions/library";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Field, FieldRow } from "@/components/ui/field";
import { CopyButton } from "@/components/copy-button";
import { OutputChannel } from "@/lib/enums";
import { formatDate, parseJson, toInputDate } from "@/lib/utils";

const CATEGORIES = [
  { value: "NOTICE", label: "Notice" },
  { value: "TEAM", label: "Teamtekst" },
  { value: "EMPLOYER_BRANDING", label: "Employer branding" },
  { value: "BENEFITS", label: "Arbeidsvoorwaarden" },
  { value: "COMPLIANCE", label: "Compliance" },
  { value: "PROCESS", label: "Proces en contact" },
  { value: "TECHNICAL", label: "Technisch" },
];

export default async function TextLibraryPage() {
  const [blocks, user] = await Promise.all([
    prisma.standardTextBlock.findMany({
      orderBy: [{ category: "asc" }, { name: "asc" }],
      include: { _count: { select: { usedBy: true } } },
    }),
    getCurrentUser(),
  ]);
  const editable = can(user, "library.manage");

  return (
    <div className="space-y-6">
      <div>
        <h1>Tekstbibliotheek</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Beheerde CGI-standaardteksten. Deze blokken worden letterlijk in
          vacatureteksten ingevoegd en nooit door AI herschreven. Sla platte
          tekst op — opmaak wordt bij export toegevoegd.
        </p>
        {!editable && (
          <p className="mt-2 text-sm text-amber-800">
            Alleen een recruitmentlead of beheerder mag standaardteksten
            wijzigen. Je kunt ze hier bekijken en kopiëren.
          </p>
        )}
      </div>

      {editable && (
        <Card>
          <CardHeader>
            <CardTitle>Nieuw standaardtekstblok</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={saveStandardBlock} className="space-y-4">
              <FieldRow cols={3}>
                <Field
                  label="Blok-ID"
                  htmlFor="new-blockId"
                  required
                  hint="Functioneel ID, bijvoorbeeld CGI-STD-BENEFITS-SHORT. Blijft stabiel bij naamswijzigingen."
                >
                  <Input
                    id="new-blockId"
                    name="blockId"
                    placeholder="CGI-STD-..."
                  />
                </Field>
                <Field label="Naam" htmlFor="new-name" required>
                  <Input id="new-name" name="name" />
                </Field>
                <Field label="Categorie" htmlFor="new-category" required>
                  <Select
                    id="new-category"
                    name="category"
                    options={CATEGORIES}
                    defaultValue="NOTICE"
                  />
                </Field>
              </FieldRow>
              <FieldRow>
                <Field label="Nederlandse versie" htmlFor="new-contentNl" required>
                  <Textarea id="new-contentNl" name="contentNl" rows={4} />
                </Field>
                <Field label="Engelse versie" htmlFor="new-contentEn" required={false}>
                  <Textarea id="new-contentEn" name="contentEn" rows={4} />
                </Field>
              </FieldRow>
              <div className="flex items-center gap-2">
                <Checkbox id="new-active" name="active" defaultChecked />
                <label htmlFor="new-active" className="text-sm">
                  Actief
                </label>
              </div>
              <Button type="submit">Standaardtekst aanmaken</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {blocks.map((b) => {
          const channels = parseJson<string[]>(b.allowedChannels, []);
          return (
            <Card key={b.id}>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    {b.name}
                    <Badge variant={b.active ? "success" : "neutral"}>
                      {b.active ? "Actief" : "Inactief"}
                    </Badge>
                    <Badge variant="outline">v{b.version}</Badge>
                    {b.adminOnly && <Badge variant="violet">Alleen beheerder</Badge>}
                  </CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {b.blockId} · {CATEGORIES.find((c) => c.value === b.category)?.label ?? b.category}
                    {b.owner ? ` · eigenaar ${b.owner}` : ""} · gebruikt in{" "}
                    {b._count.usedBy} vacaturetekstblok(ken)
                    {b.validFrom ? ` · geldig vanaf ${formatDate(b.validFrom)}` : ""}
                    {b.validTo ? ` t/m ${formatDate(b.validTo)}` : ""}
                  </p>
                  {channels.length > 0 && (
                    <p className="mt-1 flex flex-wrap gap-1">
                      {channels.map((c) => (
                        <Badge key={c} variant="secondary">
                          {OutputChannel.label(c)}
                        </Badge>
                      ))}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={b.contentNl ?? ""} label="NL kopiëren" />
                  {b.contentEn && (
                    <CopyButton text={b.contentEn} label="EN kopiëren" />
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {editable ? (
                  <form action={saveStandardBlock} className="space-y-4">
                    <input type="hidden" name="id" value={b.id} />
                    <FieldRow cols={3}>
                      <Field label="Naam" htmlFor={`name-${b.id}`} required>
                        <Input id={`name-${b.id}`} name="name" defaultValue={b.name} />
                      </Field>
                      <Field label="Categorie" htmlFor={`cat-${b.id}`} required>
                        <Select
                          id={`cat-${b.id}`}
                          name="category"
                          defaultValue={b.category}
                          options={CATEGORIES}
                        />
                      </Field>
                      <Field label="Eigenaar" htmlFor={`owner-${b.id}`} required={false}>
                        <Input
                          id={`owner-${b.id}`}
                          name="owner"
                          defaultValue={b.owner ?? ""}
                        />
                      </Field>
                    </FieldRow>
                    <FieldRow>
                      <Field
                        label="Nederlandse versie"
                        htmlFor={`nl-${b.id}`}
                        required
                      >
                        <Textarea
                          id={`nl-${b.id}`}
                          name="contentNl"
                          rows={6}
                          defaultValue={b.contentNl ?? ""}
                        />
                      </Field>
                      <Field
                        label="Engelse versie"
                        htmlFor={`en-${b.id}`}
                        required={false}
                      >
                        <Textarea
                          id={`en-${b.id}`}
                          name="contentEn"
                          rows={6}
                          defaultValue={b.contentEn ?? ""}
                        />
                      </Field>
                    </FieldRow>
                    <FieldRow>
                      <Field
                        label="Korte Nederlandse versie"
                        htmlFor={`snl-${b.id}`}
                        required={false}
                        hint="Gebruikt in verkorte kanaalvarianten, bijvoorbeeld de LinkedIn-vacature."
                      >
                        <Textarea
                          id={`snl-${b.id}`}
                          name="shortContentNl"
                          rows={3}
                          defaultValue={b.shortContentNl ?? ""}
                        />
                      </Field>
                      <Field
                        label="Korte Engelse versie"
                        htmlFor={`sen-${b.id}`}
                        required={false}
                      >
                        <Textarea
                          id={`sen-${b.id}`}
                          name="shortContentEn"
                          rows={3}
                          defaultValue={b.shortContentEn ?? ""}
                        />
                      </Field>
                    </FieldRow>
                    <FieldRow cols={3}>
                      <Field label="Geldig vanaf" htmlFor={`vf-${b.id}`} required={false}>
                        <Input
                          id={`vf-${b.id}`}
                          name="validFrom"
                          type="date"
                          defaultValue={toInputDate(b.validFrom)}
                        />
                      </Field>
                      <Field label="Geldig tot" htmlFor={`vt-${b.id}`} required={false}>
                        <Input
                          id={`vt-${b.id}`}
                          name="validTo"
                          type="date"
                          defaultValue={toInputDate(b.validTo)}
                        />
                      </Field>
                      <Field
                        label="Toegestane kanalen"
                        htmlFor={`ch-${b.id}`}
                        required={false}
                      >
                        <div className="flex flex-wrap gap-3 pt-1">
                          {OutputChannel.options.map((o) => (
                            <label
                              key={o.value}
                              className="flex items-center gap-1.5 text-sm"
                            >
                              <Checkbox
                                name="allowedChannels"
                                value={o.value}
                                defaultChecked={channels.includes(o.value)}
                              />
                              {o.label}
                            </label>
                          ))}
                        </div>
                      </Field>
                    </FieldRow>
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id={`active-${b.id}`}
                          name="active"
                          defaultChecked={b.active}
                        />
                        <label htmlFor={`active-${b.id}`} className="text-sm">
                          Actief
                        </label>
                      </div>
                      <Button type="submit" size="sm">
                        Opslaan
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        Het versienummer loopt automatisch op bij een
                        inhoudelijke wijziging.
                      </p>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Nederlands
                      </p>
                      <p className="prose-vacancy">{b.contentNl}</p>
                    </div>
                    {b.contentEn && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">
                          Engels
                        </p>
                        <p className="prose-vacancy">{b.contentEn}</p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
              {editable && (
                <CardContent className="flex flex-wrap gap-2 pt-0">
                  <form action={toggleStandardBlock}>
                    <input type="hidden" name="id" value={b.id} />
                    <Button type="submit" size="sm" variant="outline">
                      {b.active ? "Op inactief zetten" : "Activeren"}
                    </Button>
                  </form>
                  <form action={deleteStandardBlock}>
                    <input type="hidden" name="id" value={b.id} />
                    <Button type="submit" size="sm" variant="ghost">
                      Verwijderen
                    </Button>
                  </form>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
