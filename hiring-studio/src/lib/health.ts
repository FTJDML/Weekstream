import { daysUntil } from "./utils";
import type { ProcessSettings } from "./settings";

export type HealthKey = "ON_TRACK" | "AT_RISK" | "OFF_TRACK" | "ON_HOLD";

export type HealthInput = {
  status: string;
  healthOverride?: string | null;
  hires: number;
  desiredStartDate?: Date | string | null;
  lastUpdateAt?: Date | string | null;
  overdueActions: number;
  qualifiedCandidates: number;
  sourcingActivityLastWeek: number;
  funnelAttainmentPct: number | null;
  missingHiringManagerFeedback: boolean;
};

export type HealthResult = {
  health: HealthKey;
  label: string;
  /** Leesbare redenen — kleur is nooit de enige informatiedrager. */
  reasons: string[];
  overridden: boolean;
};

const LABELS: Record<HealthKey, string> = {
  ON_TRACK: "On track",
  AT_RISK: "At risk",
  OFF_TRACK: "Off track",
  ON_HOLD: "On hold",
};

/**
 * Health = "ligt de uitvoering op koers". Dit staat expliciet los van
 * prioriteit ("hoe belangrijk is deze vacature"). De regels zijn eenvoudig en
 * volledig configureerbaar via Instellingen.
 */
export function computeHealth(
  input: HealthInput,
  settings: ProcessSettings,
): HealthResult {
  if (input.healthOverride) {
    return {
      health: input.healthOverride as HealthKey,
      label: LABELS[input.healthOverride as HealthKey] ?? input.healthOverride,
      reasons: ["Handmatig vastgezet door gebruiker"],
      overridden: true,
    };
  }
  if (input.status === "ON_HOLD") {
    return {
      health: "ON_HOLD",
      label: LABELS.ON_HOLD,
      reasons: ["Vacature staat on hold"],
      overridden: false,
    };
  }
  if (input.status === "CLOSED") {
    return {
      health: "ON_TRACK",
      label: LABELS.ON_TRACK,
      reasons: ["Vacature is gesloten"],
      overridden: false,
    };
  }

  const h = settings.health;
  const reasons: string[] = [];
  let score = 0; // 0 = on track, 1 = at risk, 2 = off track

  const bump = (level: 1 | 2, reason: string) => {
    score = Math.max(score, level);
    reasons.push(reason);
  };

  // 1. Ontbrekende weekly update
  const daysSinceUpdate = input.lastUpdateAt
    ? Math.abs(daysUntil(input.lastUpdateAt) ?? 0)
    : null;
  if (daysSinceUpdate === null) {
    bump(1, "Nog geen wekelijkse update vastgelegd");
  } else if (daysSinceUpdate >= h.staleUpdateDaysOffTrack) {
    bump(2, `Laatste update ${daysSinceUpdate} dagen oud`);
  } else if (daysSinceUpdate >= h.staleUpdateDaysAtRisk) {
    bump(1, `Laatste update ${daysSinceUpdate} dagen oud`);
  }

  // 2. Pipelinevolume t.o.v. aantal hires
  const needed = Math.max(input.hires, 1) * h.qualifiedPerHireAtRisk;
  if (input.qualifiedCandidates < needed) {
    const close = (daysUntil(input.desiredStartDate) ?? 999) <=
      h.startDateProximityDays;
    bump(
      close ? 2 : 1,
      `${input.qualifiedCandidates} gekwalificeerde kandidaten, richtlijn is ${needed}`,
    );
  }

  // 3. Voortgang t.o.v. startdatum
  const dtd = daysUntil(input.desiredStartDate);
  if (dtd !== null && dtd < 0) {
    bump(2, `Gewenste startdatum ${Math.abs(dtd)} dagen verstreken`);
  } else if (dtd !== null && dtd <= h.startDateProximityDays) {
    reasons.push(`${dtd} dagen tot gewenste startdatum`);
  }

  // 4. Overdue acties
  if (input.overdueActions >= h.overdueActionsOffTrack) {
    bump(2, `${input.overdueActions} acties over deadline`);
  } else if (input.overdueActions >= h.overdueActionsAtRisk) {
    bump(1, `${input.overdueActions} actie(s) over deadline`);
  }

  // 5. Ontbrekende hiring-managerfeedback
  if (input.missingHiringManagerFeedback) {
    bump(1, "Hiring-managerfeedback achterstallig");
  }

  // 6. Sourcingactiviteit
  if (input.sourcingActivityLastWeek === 0 && input.status === "ACTIVE") {
    bump(1, "Geen sourcingactiviteit geregistreerd afgelopen week");
  }

  // 7. Funneldoelen
  if (input.funnelAttainmentPct !== null) {
    if (input.funnelAttainmentPct < h.funnelAttainmentOffTrackPct) {
      bump(
        2,
        `Funnelrealisatie ${input.funnelAttainmentPct}% van doel`,
      );
    } else if (input.funnelAttainmentPct < h.funnelAttainmentAtRiskPct) {
      bump(1, `Funnelrealisatie ${input.funnelAttainmentPct}% van doel`);
    }
  }

  const health: HealthKey =
    score === 2 ? "OFF_TRACK" : score === 1 ? "AT_RISK" : "ON_TRACK";

  return {
    health,
    label: LABELS[health],
    reasons: reasons.length ? reasons : ["Geen afwijkingen gedetecteerd"],
    overridden: false,
  };
}
