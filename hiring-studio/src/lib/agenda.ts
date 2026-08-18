import type { VacancyRow } from "./queries";
import { PriorityShort } from "./enums";
import { daysUntil, formatDate } from "./utils";

export type AgendaItem = {
  title: string;
  minutes: number;
  purpose: string;
  points: string[];
};

/**
 * Genereert de agenda voor het maandagoverleg (standaard ongeveer 45 minuten)
 * uit de actuele stand van zaken. Het overleg is geen statusmeeting: de nadruk
 * ligt op resultaten, blokkades, beslissingen en concrete vervolgacties.
 */
export function buildMondayAgenda(
  rows: VacancyRow[],
  totalMinutes = 45,
): { items: AgendaItem[]; totalMinutes: number } {
  const open = rows.filter(
    (r) => !["CLOSED", "CONCEPT", "INTAKE_INCOMPLETE"].includes(r.status),
  );
  const offTrack = open.filter((r) => r.health === "OFF_TRACK");
  const atRisk = open.filter((r) => r.health === "AT_RISK");
  const p1p2 = open.filter(
    (r) => r.priority === "P1_CRITICAL" || r.priority === "P2_HIGH",
  );
  const decisions = open.filter((r) => r.decisionNeeded);
  const overdue = open.filter((r) => r.overdueActions > 0);
  const withoutRecruiter = open.filter((r) => !r.recruiterId);

  const newQualified = open.reduce(
    (sum, r) =>
      sum +
      (r.funnelLastWeek.RECRUITER_QUALIFIED ?? 0) +
      (r.funnelLastWeek.POSITIVE_RESPONSES ?? 0),
    0,
  );
  const inboundLastWeek = open.reduce(
    (s, r) => s + (r.funnelLastWeek.INBOUND_APPLICATIONS ?? 0),
    0,
  );
  const outboundLastWeek = open.reduce(
    (s, r) => s + (r.funnelLastWeek.OUTBOUND_APPROACHED ?? 0),
    0,
  );
  const screensLastWeek = open.reduce(
    (s, r) => s + (r.funnelLastWeek.RECRUITER_SCREENS ?? 0),
    0,
  );

  const label = (r: VacancyRow) =>
    `${PriorityShort[r.priority ?? ""] ?? "P?"} ${r.publicTitle}`;

  const items: AgendaItem[] = [
    {
      title: "1. Portfolio-overzicht",
      minutes: Math.round(totalMinutes * 0.18),
      purpose:
        "Vaststellen waar de aandacht deze week naartoe gaat. Geen rondje langs alle vacatures.",
      points: [
        `${open.length} openstaande vacatures · ${offTrack.length} off track · ${atRisk.length} at risk`,
        offTrack.length
          ? `Off track: ${offTrack.map(label).join(", ")}`
          : "Geen vacatures off track.",
        p1p2.length
          ? `P1 en P2 die aandacht vragen: ${p1p2
              .filter((r) => r.health !== "ON_TRACK")
              .map(label)
              .join(", ") || "geen — alle P1/P2 liggen op koers"}`
          : "Geen P1- of P2-vacatures open.",
        withoutRecruiter.length
          ? `Nog geen recruiter toegewezen: ${withoutRecruiter.map((r) => r.publicTitle).join(", ")}`
          : "Alle openstaande vacatures hebben een recruiter.",
      ],
    },
    {
      title: "2. Nieuwe gekwalificeerde pipeline",
      minutes: Math.round(totalMinutes * 0.16),
      purpose: "Hoeveel relevante kandidaten zijn er vorige week bijgekomen, en waaruit?",
      points: [
        `${newQualified} nieuwe gekwalificeerde kandidaten vorige week (recruiter-qualified plus positieve outbound-reacties).`,
        `Bronnen vorige week: ${inboundLastWeek} inbound sollicitaties · ${outboundLastWeek} outbound benaderd · ${screensLastWeek} recruiterscreens.`,
        ...open
          .filter(
            (r) =>
              (r.funnelLastWeek.RECRUITER_QUALIFIED ?? 0) +
                (r.funnelLastWeek.POSITIVE_RESPONSES ?? 0) >
              0,
          )
          .map(
            (r) =>
              `${label(r)}: +${
                (r.funnelLastWeek.RECRUITER_QUALIFIED ?? 0) +
                (r.funnelLastWeek.POSITIVE_RESPONSES ?? 0)
              } gekwalificeerd`,
          ),
      ],
    },
    {
      title: "3. Rode en oranje vacatures",
      minutes: Math.round(totalMinutes * 0.27),
      purpose:
        "Per vacature bepalen of het probleem bereik, respons, profielkwaliteit of interne snelheid is.",
      points: [...offTrack, ...atRisk].length
        ? [...offTrack, ...atRisk].map((r) => {
            const dtd = daysUntil(r.desiredStartDate);
            return [
              `${label(r)} (${r.health === "OFF_TRACK" ? "off track" : "at risk"})`,
              r.bottleneck ? `bottleneck: ${r.bottleneck}` : null,
              `signalen: ${r.healthReasons.join("; ")}`,
              dtd !== null
                ? dtd >= 0
                  ? `${dtd} dagen tot startdatum`
                  : `startdatum ${Math.abs(dtd)} dagen verstreken`
                : null,
            ]
              .filter(Boolean)
              .join(" — ");
          })
        : ["Geen rode of oranje vacatures deze week."],
    },
    {
      title: "4. Beslissingen",
      minutes: Math.round(totalMinutes * 0.22),
      purpose:
        "Alleen beslissingen die management of de hiring manager moet nemen. Criterium herzien, extra kanaal, salaris, planning of locatie.",
      points: decisions.length
        ? decisions.map((r) => `${label(r)}: ${r.decisionNeeded}`)
        : ["Geen openstaande beslissingen aangemeld in de wekelijkse updates."],
    },
    {
      title: "5. Commitments komende week",
      minutes: Math.round(totalMinutes * 0.17),
      purpose: "Actie, eigenaar, deadline en verwacht resultaat — voor elke vacature.",
      points: [
        ...open
          .filter((r) => r.nextAction)
          .map(
            (r) =>
              `${label(r)}: ${r.nextAction}${r.nextActionOwner ? ` — ${r.nextActionOwner}` : ""}${
                r.nextActionDeadline ? ` — ${formatDate(r.nextActionDeadline)}` : ""
              }`,
          ),
        overdue.length
          ? `Let op — acties over deadline: ${overdue
              .map((r) => `${r.publicTitle} (${r.overdueActions})`)
              .join(", ")}`
          : "Geen acties over deadline.",
      ],
    },
  ];

  return {
    items,
    totalMinutes: items.reduce((s, i) => s + i.minutes, 0),
  };
}

export function renderAgendaText(
  agenda: ReturnType<typeof buildMondayAgenda>,
  weekLabel: string,
): string {
  return [
    `MAANDAGREVIEW — week ${weekLabel} (circa ${agenda.totalMinutes} minuten)`,
    "",
    "Dit overleg is geen statusmeeting. De nadruk ligt op resultaten, blokkades,",
    "beslissingen en concrete vervolgacties.",
    "",
    ...agenda.items.flatMap((item) => [
      `${item.title} — ${item.minutes} min`,
      `  Doel: ${item.purpose}`,
      ...item.points.map((p) => `  - ${p}`),
      "",
    ]),
  ].join("\n");
}
