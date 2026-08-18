import { Badge } from "@/components/ui/badge";
import {
  ApprovalStatus,
  Health,
  PriorityLevel,
  PriorityShort,
  TextSource,
  TextStatus,
  VacancyStatus,
} from "@/lib/enums";

/**
 * Kleur is altijd ondersteunend: elke badge draagt ook een tekstlabel.
 */

const PRIORITY_VARIANT: Record<
  string,
  "danger" | "warning" | "info" | "neutral"
> = {
  P1_CRITICAL: "danger",
  P2_HIGH: "warning",
  P3_STANDARD: "info",
  P4_PIPELINE: "neutral",
};

export function PriorityBadge({
  level,
  short = false,
}: {
  level: string | null | undefined;
  short?: boolean;
}) {
  if (!level) return <Badge variant="outline">Prioriteit onbekend</Badge>;
  return (
    <Badge variant={PRIORITY_VARIANT[level] ?? "neutral"}>
      {short ? (PriorityShort[level] ?? level) : PriorityLevel.label(level)}
    </Badge>
  );
}

const HEALTH_VARIANT: Record<
  string,
  "success" | "warning" | "danger" | "neutral"
> = {
  ON_TRACK: "success",
  AT_RISK: "warning",
  OFF_TRACK: "danger",
  ON_HOLD: "neutral",
};

export function HealthBadge({ health }: { health: string }) {
  return (
    <Badge variant={HEALTH_VARIANT[health] ?? "neutral"}>
      {Health.label(health)}
    </Badge>
  );
}

const STATUS_VARIANT: Record<string, "success" | "info" | "neutral" | "warning"> =
  {
    ACTIVE: "success",
    INTERVIEWING: "info",
    OFFER: "info",
    READY_TO_PUBLISH: "info",
    ON_HOLD: "warning",
    CLOSED: "neutral",
  };

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "neutral"}>
      {VacancyStatus.label(status)}
    </Badge>
  );
}

const TEXT_STATUS_VARIANT: Record<
  string,
  "neutral" | "info" | "warning" | "success" | "violet"
> = {
  MISSING: "neutral",
  GENERATED: "info",
  EDITED: "info",
  STALE: "warning",
  APPROVED: "success",
  LOCKED: "violet",
};

export function TextStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={TEXT_STATUS_VARIANT[status] ?? "neutral"}>
      {TextStatus.label(status)}
    </Badge>
  );
}

export function TextSourceBadge({ source }: { source: string }) {
  return <Badge variant="outline">{TextSource.label(source)}</Badge>;
}

export function ApprovalBadge({ status }: { status: string }) {
  return (
    <Badge
      variant={
        status === "APPROVED"
          ? "success"
          : status === "REJECTED"
            ? "danger"
            : "warning"
      }
    >
      {ApprovalStatus.label(status)}
    </Badge>
  );
}

/** Label voor AI-suggesties die nog goedgekeurd moeten worden. */
export function AiSuggestionBadge() {
  return <Badge variant="violet">AI-suggestie — nog goedkeuren</Badge>;
}

export function MockAiBadge({ reason }: { reason?: string | null }) {
  return (
    <Badge variant="warning" title={reason ?? undefined}>
      Mock-AI
    </Badge>
  );
}
