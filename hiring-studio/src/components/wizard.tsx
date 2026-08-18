"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export type WizardStep = {
  id: string;
  title: string;
  description?: string;
  content: React.ReactNode;
};

/**
 * Progressive disclosure: één stap per keer zichtbaar, maar alle stappen
 * blijven in hetzelfde formulier gemount. Zo blijven ingevulde waarden staan
 * bij het heen en terug lopen en wordt er één keer gepost.
 */
export function Wizard({
  steps,
  submitLabel,
  summary,
}: {
  steps: WizardStep[];
  submitLabel: string;
  summary?: React.ReactNode;
}) {
  const [current, setCurrent] = React.useState(0);
  const last = current === steps.length - 1;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <Card>
          <CardContent className="space-y-2 p-5 pt-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                Stap {current + 1} van {steps.length}: {steps[current].title}
              </span>
              <span className="text-muted-foreground">
                {Math.round(((current + 1) / steps.length) * 100)}%
              </span>
            </div>
            <Progress value={((current + 1) / steps.length) * 100} />
            <ol className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs">
              {steps.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setCurrent(i)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded px-1 py-0.5",
                      i === current
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {i < current && <Check className="h-3 w-3" />}
                    {i + 1}. {s.title}
                  </button>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {steps.map((step, i) => (
          <div key={step.id} className={i === current ? "block" : "hidden"}>
            <Card>
              <CardContent className="space-y-6 p-6 pt-6">
                <div className="space-y-1">
                  <h2>{step.title}</h2>
                  {step.description && (
                    <p className="text-sm text-muted-foreground">
                      {step.description}
                    </p>
                  )}
                </div>
                {step.content}
              </CardContent>
            </Card>
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={current === 0}
            onClick={() => setCurrent((c) => Math.max(c - 1, 0))}
          >
            Vorige
          </Button>
          {!last && (
            <Button
              type="button"
              onClick={() => setCurrent((c) => Math.min(c + 1, steps.length - 1))}
            >
              Volgende
            </Button>
          )}
          {last && <Button type="submit">{submitLabel}</Button>}
          <p className="text-xs text-muted-foreground">
            Je kunt alles later per module aanvullen; niets is definitief.
          </p>
        </div>
      </div>

      {summary && (
        <aside className="xl:sticky xl:top-6 xl:self-start">{summary}</aside>
      )}
    </div>
  );
}
