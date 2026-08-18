import { FunnelStage } from "./enums";

export type FunnelStageKey = (typeof FunnelStage.values)[number];

/**
 * De funnel wordt terugberekend vanaf het gewenste aantal hires. Elke stap
 * kent een conversiepercentage dat handmatig aanpasbaar is; de tool rekent
 * dan opnieuw naar boven af.
 *
 * De keten loopt van hires terug naar de twee instroomkanten (outbound en
 * inbound), die parallel lopen en samen de screens voeden.
 */
export const BACKWARD_CHAIN: {
  stage: FunnelStageKey;
  /** stap die deze stage voedt (dus verder terug in de trechter) */
  feeds: FunnelStageKey | null;
  conversionKey: string;
  label: string;
}[] = [
  {
    stage: "HIRES",
    feeds: null,
    conversionKey: "OFFERS_ACCEPTED_TO_HIRES",
    label: "Hires",
  },
  {
    stage: "OFFERS_ACCEPTED",
    feeds: "HIRES",
    conversionKey: "OFFERS_ACCEPTED_TO_HIRES",
    label: "Geaccepteerde aanbiedingen → hires",
  },
  {
    stage: "OFFERS",
    feeds: "OFFERS_ACCEPTED",
    conversionKey: "OFFERS_TO_ACCEPTED",
    label: "Aanbiedingen → geaccepteerd",
  },
  {
    stage: "FINAL_CANDIDATES",
    feeds: "OFFERS",
    conversionKey: "FINAL_TO_OFFERS",
    label: "Finale kandidaten → aanbieding",
  },
  {
    stage: "DEEP_DIVE_OR_CASE",
    feeds: "FINAL_CANDIDATES",
    conversionKey: "DEEP_DIVE_TO_FINAL",
    label: "Verdiepend gesprek → finale",
  },
  {
    stage: "HM_INTERVIEWS",
    feeds: "DEEP_DIVE_OR_CASE",
    conversionKey: "HM_TO_DEEP_DIVE",
    label: "HM-interview → verdiepend gesprek",
  },
  {
    stage: "RECRUITER_SCREENS",
    feeds: "HM_INTERVIEWS",
    conversionKey: "SCREEN_TO_HM",
    label: "Recruiterscreen → HM-interview",
  },
  {
    stage: "POSITIVE_RESPONSES",
    feeds: "RECRUITER_SCREENS",
    conversionKey: "POSITIVE_TO_SCREEN",
    label: "Positieve reactie → screen",
  },
  {
    stage: "RESPONSES",
    feeds: "POSITIVE_RESPONSES",
    conversionKey: "RESPONSE_TO_POSITIVE",
    label: "Reactie → positieve reactie",
  },
  {
    stage: "OUTBOUND_APPROACHED",
    feeds: "RESPONSES",
    conversionKey: "APPROACHED_TO_RESPONSE",
    label: "Benaderd → reactie",
  },
  {
    stage: "OUTBOUND_PROFILES_REVIEWED",
    feeds: "OUTBOUND_APPROACHED",
    conversionKey: "REVIEWED_TO_APPROACHED",
    label: "Profiel beoordeeld → benaderd",
  },
];

/** Inbound-tak: apart, want inbound voedt óók de screens. */
export const INBOUND_CHAIN: {
  stage: FunnelStageKey;
  conversionKey: string;
  label: string;
}[] = [
  {
    stage: "RECRUITER_QUALIFIED",
    conversionKey: "INBOUND_TO_QUALIFIED",
    label: "Inbound → recruiter-qualified",
  },
  {
    stage: "RECRUITER_REVIEWED",
    conversionKey: "INBOUND_TO_REVIEWED",
    label: "Inbound → beoordeeld",
  },
  {
    stage: "INBOUND_APPLICATIONS",
    conversionKey: "INBOUND_TO_QUALIFIED",
    label: "Inbound sollicitaties",
  },
];

export type ConversionMap = Record<string, number>;

/**
 * Rekent terug vanaf `hires`. `inboundSharePct` bepaalt welk deel van de
 * benodigde recruiterscreens uit inbound komt; de rest komt uit outbound.
 */
export function backCalculateFunnel(
  hires: number,
  conversions: ConversionMap,
  inboundSharePct = 30,
): Record<FunnelStageKey, number> {
  const out: Partial<Record<FunnelStageKey, number>> = {};
  const pct = (key: string) => {
    const v = conversions[key];
    return !v || v <= 0 ? 1 : Math.min(v, 100) / 100;
  };
  const up = (needed: number, key: string) => Math.ceil(needed / pct(key));

  out.HIRES = Math.max(hires, 0);
  out.OFFERS_ACCEPTED = out.HIRES;
  out.OFFERS = up(out.OFFERS_ACCEPTED, "OFFERS_TO_ACCEPTED");
  out.FINAL_CANDIDATES = up(out.OFFERS, "FINAL_TO_OFFERS");
  out.DEEP_DIVE_OR_CASE = up(out.FINAL_CANDIDATES, "DEEP_DIVE_TO_FINAL");
  out.HM_INTERVIEWS = up(out.DEEP_DIVE_OR_CASE, "HM_TO_DEEP_DIVE");
  out.RECRUITER_SCREENS = up(out.HM_INTERVIEWS, "SCREEN_TO_HM");

  const share = Math.min(Math.max(inboundSharePct, 0), 100) / 100;
  const inboundScreens = Math.ceil(out.RECRUITER_SCREENS * share);
  const outboundScreens = out.RECRUITER_SCREENS - inboundScreens;

  // Outbound-tak
  out.POSITIVE_RESPONSES = up(outboundScreens, "POSITIVE_TO_SCREEN");
  out.RESPONSES = up(out.POSITIVE_RESPONSES, "RESPONSE_TO_POSITIVE");
  out.OUTBOUND_APPROACHED = up(out.RESPONSES, "APPROACHED_TO_RESPONSE");
  out.OUTBOUND_PROFILES_REVIEWED = up(
    out.OUTBOUND_APPROACHED,
    "REVIEWED_TO_APPROACHED",
  );

  // Inbound-tak
  out.RECRUITER_QUALIFIED = inboundScreens;
  out.INBOUND_APPLICATIONS = up(
    out.RECRUITER_QUALIFIED,
    "INBOUND_TO_QUALIFIED",
  );
  out.RECRUITER_REVIEWED = out.INBOUND_APPLICATIONS;

  return FunnelStage.values.reduce(
    (acc, stage) => {
      acc[stage] = out[stage] ?? 0;
      return acc;
    },
    {} as Record<FunnelStageKey, number>,
  );
}

/** Weergavegroepen voor de UI. */
export const FUNNEL_GROUPS: {
  label: string;
  stages: FunnelStageKey[];
}[] = [
  {
    label: "Inbound",
    stages: [
      "INBOUND_APPLICATIONS",
      "RECRUITER_REVIEWED",
      "RECRUITER_QUALIFIED",
    ],
  },
  {
    label: "Outbound",
    stages: [
      "OUTBOUND_PROFILES_REVIEWED",
      "OUTBOUND_APPROACHED",
      "RESPONSES",
      "POSITIVE_RESPONSES",
    ],
  },
  {
    label: "Selectie",
    stages: [
      "RECRUITER_SCREENS",
      "HM_INTERVIEWS",
      "DEEP_DIVE_OR_CASE",
      "FINAL_CANDIDATES",
    ],
  },
  {
    label: "Uitkomst",
    stages: ["OFFERS", "OFFERS_ACCEPTED", "HIRES"],
  },
];
