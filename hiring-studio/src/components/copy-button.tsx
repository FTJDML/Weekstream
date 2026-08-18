"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Kopieert een tekstblok of volledige output naar het klembord. */
export function CopyButton({
  text,
  label = "Kopiëren",
  size = "sm",
  variant = "outline",
}: {
  text: string;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "secondary" | "ghost" | "default";
}) {
  const [copied, setCopied] = React.useState(false);

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Fallback voor browsers zonder clipboard-permissie.
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Gekopieerd" : label}
    </Button>
  );
}
