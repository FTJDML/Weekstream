import * as React from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2 rounded-lg border border-dashed bg-muted/30 p-6",
        className,
      )}
    >
      <p className="font-medium">{title}</p>
      {description && (
        <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
      )}
      {action}
    </div>
  );
}
