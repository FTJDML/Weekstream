import { prisma } from "./db";
import { SOURCE_FIELD_TO_BLOCKS } from "./enums";

/**
 * Wanneer een bronveld verandert, worden de gekoppelde tekstblokken op
 * "opnieuw controleren" (STALE) gezet.
 *
 * Twee statussen worden nooit overschreven:
 *  - LOCKED  : een vergrendeld blok blijft ongemoeid;
 *  - MISSING : een leeg blok is niet "stale", dat is gewoon nog niet gemaakt.
 */
export async function markBlocksStale(
  vacancyId: string,
  changedSourceFields: string[],
): Promise<string[]> {
  const affected = new Set<string>();
  for (const field of changedSourceFields) {
    for (const key of SOURCE_FIELD_TO_BLOCKS[field] ?? []) affected.add(key);
  }
  if (!affected.size) return [];

  const result = await prisma.vacancyTextBlock.updateMany({
    where: {
      vacancyId,
      blockKey: { in: [...affected] },
      locked: false,
      status: { in: ["GENERATED", "EDITED", "APPROVED"] },
    },
    data: { status: "STALE" },
  });

  return result.count ? [...affected] : [];
}

/** Alle bronvelden van een module, voor gebruik na een moduleopslag. */
export const MODULE_SOURCE_FIELDS = {
  need: [
    "need.publicTitle",
    "need.location",
    "need.workModel",
    "need.businessUnit",
    "need.seniority",
    "need.whyNeeded",
    "need.impactIfUnfilled",
  ],
  profile: [
    "profile.mustHaves",
    "profile.preferences",
    "profile.languages",
    "profile.education",
    "profile.experience",
    "profile.certificates",
    "profile.sponsorshipAvailable",
  ],
  expectations: ["expectations"],
  attractiveness: [
    "attractiveness",
    "attractiveness.differentiator",
    "attractiveness.clientEnvironment",
    "attractiveness.technologies",
  ],
  publication: ["publication.mentionRecruiter", "vacancy.recruiter"],
} as const;
