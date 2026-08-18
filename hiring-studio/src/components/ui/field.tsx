import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "./label";
import { Badge } from "./badge";
import { InfoHint } from "./tooltip";

/**
 * Elk relevant veld draagt zijn drie eigenschappen zichtbaar: verplicht of
 * optioneel, publiek of intern, en (waar van toepassing) must-have, voorkeur
 * of sourcinghint.
 */
export type FieldMeta = {
  required?: boolean;
  visibility?: "PUBLIC" | "INTERNAL";
  importance?: "MUST_HAVE" | "PREFERENCE" | "SOURCING_HINT";
  hint?: string;
};

export function Field({
  label,
  htmlFor,
  children,
  className,
  description,
  required,
  visibility,
  importance,
  hint,
}: FieldMeta & {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
  description?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={htmlFor}>
          {label}
          {required && (
            <span className="ml-1 text-destructive" aria-hidden>
              *
            </span>
          )}
        </Label>
        {required === false && (
          <span className="text-xs text-muted-foreground">optioneel</span>
        )}
        {visibility && (
          <Badge variant={visibility === "PUBLIC" ? "info" : "neutral"}>
            {visibility === "PUBLIC" ? "Publiek" : "Intern"}
          </Badge>
        )}
        {importance && (
          <Badge
            variant={
              importance === "MUST_HAVE"
                ? "danger"
                : importance === "PREFERENCE"
                  ? "warning"
                  : "violet"
            }
          >
            {importance === "MUST_HAVE"
              ? "Must-have"
              : importance === "PREFERENCE"
                ? "Voorkeur"
                : "Sourcinghint"}
          </Badge>
        )}
        {hint && <InfoHint>{hint}</InfoHint>}
      </div>
      {children}
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

export function FieldGroup({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-4", className)}>
      {title && (
        <div className="space-y-1">
          <h3>{title}</h3>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

export function FieldRow({
  children,
  cols = 2,
  className,
}: {
  children: React.ReactNode;
  cols?: 1 | 2 | 3 | 4;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-4",
        cols === 1 && "grid-cols-1",
        cols === 2 && "sm:grid-cols-2",
        cols === 3 && "sm:grid-cols-2 lg:grid-cols-3",
        cols === 4 && "sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
