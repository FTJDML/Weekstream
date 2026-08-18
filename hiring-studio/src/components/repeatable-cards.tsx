"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/**
 * Herhaalbare kaarten in plaats van grote tabellen. De veldopbouw is
 * data-driven (serialiseerbaar), zodat dit component vanuit server components
 * kan worden gebruikt voor talen, certificaten, must-haves, voorkeuren,
 * blockers, functieverwachtingen en targetbedrijven.
 *
 * Veldnamen worden `<prefix>[<key>].<name>`; de server leest ze met
 * `rows()` uit `lib/forms`. Een verwijderde kaart verdwijnt uit het formulier
 * en wordt server-side opgeruimd (alles wat niet meegestuurd is, vervalt).
 */
export type CardFieldSpec =
  | {
      kind: "text" | "number" | "date";
      name: string;
      label: string;
      placeholder?: string;
      hint?: string;
      required?: boolean;
      visibility?: "PUBLIC" | "INTERNAL";
      importance?: "MUST_HAVE" | "PREFERENCE" | "SOURCING_HINT";
      width?: "full" | "half" | "third";
    }
  | {
      kind: "textarea";
      name: string;
      label: string;
      placeholder?: string;
      hint?: string;
      required?: boolean;
      rows?: number;
      visibility?: "PUBLIC" | "INTERNAL";
      importance?: "MUST_HAVE" | "PREFERENCE" | "SOURCING_HINT";
      width?: "full" | "half" | "third";
    }
  | {
      kind: "select";
      name: string;
      label: string;
      options: { value: string; label: string }[];
      placeholder?: string;
      hint?: string;
      required?: boolean;
      visibility?: "PUBLIC" | "INTERNAL";
      width?: "full" | "half" | "third";
    }
  | {
      kind: "checkbox";
      name: string;
      label: string;
      hint?: string;
      width?: "full" | "half" | "third";
    };

export type CardValues = Record<string, string | number | boolean | null>;

const WIDTH: Record<string, string> = {
  full: "sm:col-span-6",
  half: "sm:col-span-3",
  third: "sm:col-span-2",
};

export function RepeatableCards({
  prefix,
  items,
  fields,
  addLabel,
  cardLabel,
  max,
  disabled,
  note,
}: {
  prefix: string;
  items: CardValues[];
  fields: CardFieldSpec[];
  addLabel: string;
  cardLabel: string;
  max?: number;
  disabled?: boolean;
  note?: string;
}) {
  const [rows, setRows] = React.useState<{ key: string; values: CardValues }[]>(
    () => items.map((v, i) => ({ key: `existing-${i}`, values: v })),
  );
  const nextKey = React.useRef(0);

  const atMax = max !== undefined && rows.length >= max;

  return (
    <div className="space-y-4">
      {rows.length === 0 && (
        <p className="rounded-md border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
          Nog geen {cardLabel.toLowerCase()} toegevoegd.
        </p>
      )}

      {rows.map((row, index) => (
        <div key={row.key} className="rounded-lg border bg-background p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold">
              {cardLabel} {index + 1}
            </p>
            {!disabled && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setRows((r) => r.filter((x) => x.key !== row.key))
                }
              >
                <Trash2 /> Verwijderen
              </Button>
            )}
          </div>

          {row.values.id ? (
            <input
              type="hidden"
              name={`${prefix}[${row.key}].id`}
              value={String(row.values.id)}
            />
          ) : null}

          <div className="grid gap-4 sm:grid-cols-6">
            {fields.map((f) => {
              const name = `${prefix}[${row.key}].${f.name}`;
              const raw = row.values[f.name];
              const cls = WIDTH[f.width ?? "full"];

              if (f.kind === "checkbox") {
                return (
                  <div key={f.name} className={cn(cls, "flex items-center gap-2")}>
                    <Checkbox
                      id={name}
                      name={name}
                      defaultChecked={raw === true}
                      disabled={disabled}
                    />
                    <label htmlFor={name} className="text-sm">
                      {f.label}
                    </label>
                  </div>
                );
              }

              const value = raw === null || raw === undefined ? "" : String(raw);

              return (
                <Field
                  key={f.name}
                  className={cls}
                  label={f.label}
                  htmlFor={name}
                  required={f.required}
                  visibility={f.visibility}
                  importance={"importance" in f ? f.importance : undefined}
                  hint={f.hint}
                >
                  {f.kind === "textarea" ? (
                    <Textarea
                      id={name}
                      name={name}
                      rows={f.rows ?? 2}
                      defaultValue={value}
                      placeholder={f.placeholder}
                      disabled={disabled}
                    />
                  ) : f.kind === "select" ? (
                    <Select
                      id={name}
                      name={name}
                      defaultValue={value}
                      placeholder={f.placeholder}
                      options={f.options}
                      disabled={disabled}
                    />
                  ) : (
                    <Input
                      id={name}
                      name={name}
                      type={f.kind === "number" ? "number" : f.kind === "date" ? "date" : "text"}
                      defaultValue={value}
                      placeholder={f.placeholder}
                      disabled={disabled}
                    />
                  )}
                </Field>
              );
            })}
          </div>
        </div>
      ))}

      {!disabled && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={atMax}
            onClick={() => {
              nextKey.current += 1;
              setRows((r) => [
                ...r,
                { key: `new-${nextKey.current}`, values: {} },
              ]);
            }}
          >
            <Plus /> {addLabel}
          </Button>
          {max !== undefined && (
            <span
              className={cn(
                "text-xs",
                atMax ? "font-medium text-amber-800" : "text-muted-foreground",
              )}
            >
              {rows.length} van maximaal {max}
              {atMax ? " — maximum bereikt" : ""}
            </span>
          )}
          {note && <span className="text-xs text-muted-foreground">{note}</span>}
        </div>
      )}
    </div>
  );
}
