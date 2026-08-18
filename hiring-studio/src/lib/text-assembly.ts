import type { VacancyFull } from "./vacancy";
import { TextBlockKey } from "./enums";
import { parseJson } from "./utils";

/**
 * Stelt de mastervacature samen uit de tekstblokken, in de vaste
 * vacaturevolgorde. Blokken die niet meedoen of leeg zijn worden overgeslagen.
 * Markers maken het mogelijk om per blok terug te vinden waar tekst uit komt
 * (gebruikt door de kanaalvarianten).
 */
export function buildMasterText(
  vacancy: VacancyFull,
  language: "NL" | "EN" = "NL",
  opts: { withMarkers?: boolean; withHeadings?: boolean } = {},
): {
  master: string;
  blocks: {
    key: string;
    label: string;
    content: string;
    status: string;
    warnings: string[];
  }[];
  unapproved: string[];
  missing: string[];
} {
  const blocks = vacancy.textBlocks
    .filter((b) => b.language === language && b.include)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const rendered: {
    key: string;
    label: string;
    content: string;
    status: string;
    warnings: string[];
  }[] = [];
  const unapproved: string[] = [];
  const missing: string[] = [];

  for (const b of blocks) {
    const label = TextBlockKey.label(b.blockKey);
    const content = (b.content ?? "").trim();
    if (!content) {
      missing.push(label);
      continue;
    }
    if (b.status !== "APPROVED" && b.status !== "LOCKED") unapproved.push(label);
    rendered.push({
      key: b.blockKey,
      label,
      content,
      status: b.status,
      warnings: parseJson<string[]>(b.warnings, []),
    });
  }

  const master = rendered
    .map((r) => {
      const marker = opts.withMarkers ? `<!--block:${r.key}-->\n` : "";
      const heading = opts.withHeadings ? `${r.label}\n\n` : "";
      return `${marker}${heading}${r.content}`;
    })
    .join("\n\n");

  return { master, blocks: rendered, unapproved, missing };
}

/**
 * Publieke vacaturetekst met kopjes, zoals die op de website verschijnt.
 * De contentlaag bevat nooit HTML; opmaak wordt hier (of in een exportlaag)
 * toegevoegd.
 */
export function renderWebsiteText(
  vacancy: VacancyFull,
  language: "NL" | "EN" = "NL",
): string {
  const { blocks } = buildMasterText(vacancy, language);
  return [
    vacancy.publicTitle,
    ...blocks.map((b) => `${b.label}\n${b.content}`),
  ].join("\n\n");
}
