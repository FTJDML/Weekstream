"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertCan } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { bool, date, int, reqEnum, reqStr, rowBool, rows, str } from "@/lib/forms";
import { MODULE_SOURCE_FIELDS, markBlocksStale } from "@/lib/stale";
import { BlockerKind, CefrLevel, Importance } from "@/lib/enums";

const MAX_MUST_HAVES = 5;
const MAX_PREFERENCES = 5;

function refresh(id: string) {
  revalidatePath(`/vacatures/${id}`);
  revalidatePath("/");
  revalidatePath("/vacatures");
}

async function profileIdFor(vacancyId: string): Promise<string> {
  const existing = await prisma.candidateProfile.findUnique({
    where: { vacancyId },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await prisma.candidateProfile.create({ data: { vacancyId } });
  return created.id;
}

// ---------------------------------------------------------------------------
// Hoofdvelden van het kandidaatprofiel
// ---------------------------------------------------------------------------

export async function saveCandidateProfile(fd: FormData) {
  const user = await assertCan("vacancy.editProfile");
  const vacancyId = reqStr(fd, "vacancyId");
  const profileId = await profileIdFor(vacancyId);

  await prisma.candidateProfile.update({
    where: { id: profileId },
    data: {
      // A. Praktische beschikbaarheid
      sponsorshipAvailable: bool(fd, "sponsorshipAvailable"),
      sponsorshipNotes: str(fd, "sponsorshipNotes"),
      workRightRequiredAtStart: bool(fd, "workRightRequiredAtStart"),
      mustBeBasedInNL: bool(fd, "mustBeBasedInNL"),
      desiredRegion: str(fd, "desiredRegion"),
      specificArea: str(fd, "specificArea"),
      availableFrom: date(fd, "availableFrom"),
      onsitePresenceRequired: str(fd, "onsitePresenceRequired"),
      onsiteDays: int(fd, "onsiteDays"),
      travelWillingness: str(fd, "travelWillingness"),
      internationalTravel: bool(fd, "internationalTravel"),
      availabilityPublic: bool(fd, "availabilityPublic"),
      // C. Opleiding
      educationRequired: bool(fd, "educationRequired"),
      educationLevel: str(fd, "educationLevel"),
      educationField: str(fd, "educationField"),
      educationAltFields: str(fd, "educationAltFields"),
      equivalentExperienceAllowed: bool(fd, "equivalentExperienceAllowed"),
      educationPublic: bool(fd, "educationPublic"),
      educationImportance: reqEnum(
        fd,
        "educationImportance",
        Importance.values,
        "PREFERENCE",
      ),
      // E. Werkervaring
      minYearsExperience: int(fd, "minYearsExperience"),
      yearsIsHardRequirement: bool(fd, "yearsIsHardRequirement"),
      desiredSectors: str(fd, "desiredSectors"),
      retailExperienceRequired: bool(fd, "retailExperienceRequired"),
      retailExperienceType: str(fd, "retailExperienceType"),
      consultancyExperienceRequired: bool(fd, "consultancyExperienceRequired"),
      desiredCurrentTitles: str(fd, "desiredCurrentTitles"),
      alternativeTitles: str(fd, "alternativeTitles"),
      desiredPreviousTitles: str(fd, "desiredPreviousTitles"),
      desiredEmployers: str(fd, "desiredEmployers"),
      alternativeSectors: str(fd, "alternativeSectors"),
      achievedResults: str(fd, "achievedResults"),
      desiredComplexity: str(fd, "desiredComplexity"),
      experiencePublic: bool(fd, "experiencePublic"),
    },
  });

  const stale = await markBlocksStale(vacancyId, [...MODULE_SOURCE_FIELDS.profile]);

  await logChange({
    actor: user,
    vacancyId,
    entity: "CandidateProfile",
    entityId: profileId,
    action: "UPDATE",
    summary: `Kandidaatprofiel bijgewerkt${stale.length ? `; ${stale.length} tekstblok(ken) op "opnieuw controleren"` : ""}.`,
  });

  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// B. Talen (herhaalbaar)
// ---------------------------------------------------------------------------

export async function saveLanguages(fd: FormData) {
  const user = await assertCan("vacancy.editProfile");
  const vacancyId = reqStr(fd, "vacancyId");
  const profileId = await profileIdFor(vacancyId);
  const items = rows(fd, "lang");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const language = row.get("language");
    if (!language) continue;
    const data = {
      profileId,
      language,
      importance: pickEnumReq(row.get("importance"), Importance.values, "MUST_HAVE"),
      speaking: pickEnum(row.get("speaking"), CefrLevel.values, null),
      writing: pickEnum(row.get("writing"), CefrLevel.values, null),
      reading: pickEnum(row.get("reading"), CefrLevel.values, null),
      businessReason: row.get("businessReason"),
      isPublic: rowBool(row, "isPublic"),
      useInSourcing: rowBool(row, "useInSourcing"),
      howAssessed: row.get("howAssessed"),
      neededFor: row.get("neededFor"),
      sortOrder: order++,
    };
    const existingId = row.get("id");
    if (existingId) {
      await prisma.languageRequirement.update({ where: { id: existingId }, data });
      keep.push(existingId);
    } else {
      const created = await prisma.languageRequirement.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.languageRequirement.deleteMany({
    where: { profileId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await markBlocksStale(vacancyId, ["profile.languages"]);
  await logChange({
    actor: user,
    vacancyId,
    entity: "LanguageRequirement",
    action: "UPDATE",
    summary: `Taalvereisten bijgewerkt (${keep.length} ${keep.length === 1 ? "taal" : "talen"}).`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// D. Certificaten (herhaalbaar)
// ---------------------------------------------------------------------------

export async function saveCertificates(fd: FormData) {
  const user = await assertCan("vacancy.editProfile");
  const vacancyId = reqStr(fd, "vacancyId");
  const profileId = await profileIdFor(vacancyId);
  const items = rows(fd, "cert");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const name = row.get("name");
    if (!name) continue;
    const data = {
      profileId,
      name,
      importance: pickEnumReq(
        row.get("importance"),
        ["MUST_HAVE", "PREFERENCE"] as const,
        "PREFERENCE",
      ),
      alternativeAllowed: rowBool(row, "alternativeAllowed"),
      alternatives: row.get("alternatives"),
      isPublic: rowBool(row, "isPublic"),
      verification: row.get("verification"),
      sortOrder: order++,
    };
    const existingId = row.get("id");
    if (existingId) {
      await prisma.certificateRequirement.update({ where: { id: existingId }, data });
      keep.push(existingId);
    } else {
      const created = await prisma.certificateRequirement.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.certificateRequirement.deleteMany({
    where: { profileId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await markBlocksStale(vacancyId, ["profile.certificates"]);
  await logChange({
    actor: user,
    vacancyId,
    entity: "CertificateRequirement",
    action: "UPDATE",
    summary: `Certificaten bijgewerkt (${keep.length}).`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// F. Must-haves (max 5) en G. Voorkeuren (max 5)
// ---------------------------------------------------------------------------

export async function saveMustHaves(fd: FormData) {
  const user = await assertCan("vacancy.editProfile");
  const vacancyId = reqStr(fd, "vacancyId");
  const profileId = await profileIdFor(vacancyId);
  const items = rows(fd, "must").filter(
    (r) => !rowBool(r, "__deleted") && r.get("description"),
  );

  if (items.length > MAX_MUST_HAVES) {
    throw new Error(
      `Maximaal ${MAX_MUST_HAVES} must-haves toegestaan; er zijn ${items.length} ingevuld. Zet de rest om naar een voorkeur.`,
    );
  }

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    const data = {
      profileId,
      description: row.get("description")!,
      whyNecessary: row.get("whyNecessary"),
      howVerified: row.get("howVerified"),
      isPublic: rowBool(row, "isPublic"),
      alternativeEvidenceAllowed: rowBool(row, "alternativeEvidenceAllowed"),
      exceptionApprover: row.get("exceptionApprover"),
      sortOrder: order++,
    };
    const existingId = row.get("id");
    if (existingId) {
      await prisma.mustHave.update({ where: { id: existingId }, data });
      keep.push(existingId);
    } else {
      const created = await prisma.mustHave.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.mustHave.deleteMany({
    where: { profileId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await markBlocksStale(vacancyId, ["profile.mustHaves"]);
  await logChange({
    actor: user,
    vacancyId,
    entity: "MustHave",
    action: "UPDATE",
    summary: `Must-haves bijgewerkt (${keep.length} van maximaal ${MAX_MUST_HAVES}).`,
  });
  refresh(vacancyId);
}

export async function savePreferences(fd: FormData) {
  const user = await assertCan("vacancy.editProfile");
  const vacancyId = reqStr(fd, "vacancyId");
  const profileId = await profileIdFor(vacancyId);
  const items = rows(fd, "pref").filter(
    (r) => !rowBool(r, "__deleted") && r.get("description"),
  );

  if (items.length > MAX_PREFERENCES) {
    throw new Error(
      `Maximaal ${MAX_PREFERENCES} voorkeuren toegestaan; er zijn ${items.length} ingevuld.`,
    );
  }

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    const data = {
      profileId,
      description: row.get("description")!,
      whyDesired: row.get("whyDesired"),
      isPublic: rowBool(row, "isPublic"),
      useAsSourcingHint: rowBool(row, "useAsSourcingHint"),
      sortOrder: order++,
    };
    const existingId = row.get("id");
    if (existingId) {
      await prisma.preference.update({ where: { id: existingId }, data });
      keep.push(existingId);
    } else {
      const created = await prisma.preference.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.preference.deleteMany({
    where: { profileId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await markBlocksStale(vacancyId, ["profile.preferences"]);
  await logChange({
    actor: user,
    vacancyId,
    entity: "Preference",
    action: "UPDATE",
    summary: `Voorkeuren bijgewerkt (${keep.length}).`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// H. Blockers en reviewpunten
// ---------------------------------------------------------------------------

export async function saveBlockers(fd: FormData) {
  const user = await assertCan("vacancy.editProfile");
  const vacancyId = reqStr(fd, "vacancyId");
  const profileId = await profileIdFor(vacancyId);
  const items = rows(fd, "block");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const description = row.get("description");
    if (!description) continue;
    const data = {
      profileId,
      description,
      kind: pickEnumReq(row.get("kind"), BlockerKind.values, "REVIEW_POINT"),
      reason: row.get("reason"),
      exceptionPossible: rowBool(row, "exceptionPossible"),
      exceptionDecider: row.get("exceptionDecider"),
      // Blockers zijn per definitie interne bespreekpunten.
      internalOnly: true,
      discussInStage: row.get("discussInStage"),
      recruiterNote: row.get("recruiterNote"),
      sortOrder: order++,
    };
    const existingId = row.get("id");
    if (existingId) {
      await prisma.blocker.update({ where: { id: existingId }, data });
      keep.push(existingId);
    } else {
      const created = await prisma.blocker.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.blocker.deleteMany({
    where: { profileId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "Blocker",
    action: "UPDATE",
    summary: `Blockers en reviewpunten bijgewerkt (${keep.length}). Deze worden nooit automatisch op kandidaten toegepast.`,
  });
  refresh(vacancyId);
}

/** Valideert een enumwaarde; ongeldige of lege invoer wordt null. */
function pickEnum<T extends readonly string[]>(
  value: string | null,
  allowed: T,
  fallback: T[number] | null,
): T[number] | null {
  if (value && (allowed as readonly string[]).includes(value))
    return value as T[number];
  return fallback;
}

/** Zelfde als pickEnum, maar met een garantie op een waarde. */
function pickEnumReq<T extends readonly string[]>(
  value: string | null,
  allowed: T,
  fallback: T[number],
): T[number] {
  return pickEnum(value, allowed, fallback) as T[number];
}
