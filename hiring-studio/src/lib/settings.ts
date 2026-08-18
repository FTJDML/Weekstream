import { prisma } from "./db";
import { parseJson } from "./utils";

/**
 * Procesinstellingen. Alle drempels en termijnen die het proces bepalen zijn
 * bewust configureerbaar (beheerder), niet hard-coded.
 */
export type ProcessSettings = {
  /** Deadline voor de wekelijkse recruiterupdate. */
  weeklyUpdateDay:
    | "MONDAY"
    | "TUESDAY"
    | "WEDNESDAY"
    | "THURSDAY"
    | "FRIDAY";
  weeklyUpdateTime: string;
  mondayReviewMinutes: number;
  /** Health-regels. */
  health: {
    /** Aantal dagen zonder weekly update waarna een vacature at risk is. */
    staleUpdateDaysAtRisk: number;
    staleUpdateDaysOffTrack: number;
    /** Minimaal aantal recruiter-qualified kandidaten per hire. */
    qualifiedPerHireAtRisk: number;
    /** Dagen tot startdatum waarbinnen een lege pipeline off track is. */
    startDateProximityDays: number;
    /** Aantal overdue acties dat at risk / off track triggert. */
    overdueActionsAtRisk: number;
    overdueActionsOffTrack: number;
    /** Percentage van funneldoel dat minimaal gehaald moet zijn. */
    funnelAttainmentAtRiskPct: number;
    funnelAttainmentOffTrackPct: number;
  };
  /** Standaard conversiepercentages voor de funnelterugrekening. */
  defaultConversions: Record<string, number>;
};

export const DEFAULT_SETTINGS: ProcessSettings = {
  weeklyUpdateDay: "FRIDAY",
  weeklyUpdateTime: "16:00",
  mondayReviewMinutes: 45,
  health: {
    staleUpdateDaysAtRisk: 8,
    staleUpdateDaysOffTrack: 15,
    qualifiedPerHireAtRisk: 3,
    startDateProximityDays: 30,
    overdueActionsAtRisk: 1,
    overdueActionsOffTrack: 3,
    funnelAttainmentAtRiskPct: 70,
    funnelAttainmentOffTrackPct: 40,
  },
  defaultConversions: {
    // stage -> % dat doorstroomt naar de volgende relevante stap
    OFFERS_ACCEPTED_TO_HIRES: 100,
    OFFERS_TO_ACCEPTED: 70,
    FINAL_TO_OFFERS: 60,
    DEEP_DIVE_TO_FINAL: 60,
    HM_TO_DEEP_DIVE: 55,
    SCREEN_TO_HM: 50,
    POSITIVE_TO_SCREEN: 65,
    RESPONSE_TO_POSITIVE: 45,
    APPROACHED_TO_RESPONSE: 35,
    REVIEWED_TO_APPROACHED: 40,
    INBOUND_TO_REVIEWED: 100,
    INBOUND_TO_QUALIFIED: 20,
  },
};

export const SETTINGS_KEY = "process.settings";

export async function getSettings(): Promise<ProcessSettings> {
  const row = await prisma.appSetting.findUnique({
    where: { key: SETTINGS_KEY },
  });
  const stored = parseJson<Partial<ProcessSettings>>(row?.value, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    health: { ...DEFAULT_SETTINGS.health, ...(stored.health ?? {}) },
    defaultConversions: {
      ...DEFAULT_SETTINGS.defaultConversions,
      ...(stored.defaultConversions ?? {}),
    },
  };
}

export async function saveSettings(settings: ProcessSettings) {
  await prisma.appSetting.upsert({
    where: { key: SETTINGS_KEY },
    create: {
      key: SETTINGS_KEY,
      category: "PROCESS",
      label: "Procesinstellingen",
      value: JSON.stringify(settings),
    },
    update: { value: JSON.stringify(settings) },
  });
}
