"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertCan } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { bool, int, reqEnum, reqStr, rowBool, rows, str } from "@/lib/forms";
import { ChannelType, OutputLanguage, RankPriority, SearchBreadth } from "@/lib/enums";

function refresh(id: string) {
  revalidatePath(`/vacatures/${id}`);
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// A. Kanalen
// ---------------------------------------------------------------------------

export async function saveChannels(fd: FormData) {
  const user = await assertCan("vacancy.editApproach");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "chan");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const channel = row.get("channel");
    if (!channel) continue;
    const data = {
      vacancyId,
      channel,
      customName: row.get("customName"),
      inUse: rowBool(row, "inUse"),
      targetPersona: row.get("targetPersona"),
      purpose: row.get("purpose"),
      startDate: toDate(row.get("startDate")),
      endDate: toDate(row.get("endDate")),
      evaluationDate: toDate(row.get("evaluationDate")),
      owner: row.get("owner"),
      budget: row.get("budget"),
      keyMessage: row.get("keyMessage"),
      extraInstructions: row.get("extraInstructions"),
      weeklyActivity: row.get("weeklyActivity"),
      stopAdjustScaleRule: row.get("stopAdjustScaleRule"),
      result: row.get("result"),
      sortOrder: order++,
    };
    const existingId = row.get("id");
    if (existingId) {
      await prisma.recruitmentChannel.update({ where: { id: existingId }, data });
      keep.push(existingId);
    } else {
      const created = await prisma.recruitmentChannel.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.recruitmentChannel.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "RecruitmentChannel",
    action: "UPDATE",
    summary: `Kanalen bijgewerkt (${keep.length} kanalen, ${items.filter((r) => rowBool(r, "inUse")).length} in gebruik).`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// B. Targetbedrijven en functietitels
// ---------------------------------------------------------------------------

export async function saveTargetCompanies(fd: FormData) {
  const user = await assertCan("vacancy.editApproach");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "target");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const companyName = row.get("companyName");
    if (!companyName) continue;
    const data = {
      vacancyId,
      companyName,
      businessUnit: row.get("businessUnit"),
      desiredTitles: row.get("desiredTitles"),
      alternativeTitles: row.get("alternativeTitles"),
      includeAlumni: rowBool(row, "includeAlumni"),
      priority: pick(row.get("priority"), RankPriority.values, "MEDIUM"),
      outreachAllowed: rowBool(row, "outreachAllowed"),
      accountConflict: rowBool(row, "accountConflict"),
      conflictNote: row.get("conflictNote"),
      extraInstruction: row.get("extraInstruction"),
      // Handmatig ingevoerde bedrijven zijn per definitie goedgekeurd.
      aiSuggested: false,
      approved: true,
      sortOrder: order++,
    };
    const existingId = row.get("id");
    if (existingId) {
      const existing = await prisma.targetCompany.findUnique({
        where: { id: existingId },
      });
      await prisma.targetCompany.update({
        where: { id: existingId },
        data: {
          ...data,
          aiSuggested: existing?.aiSuggested ?? false,
          approved: existing?.approved ?? true,
        },
      });
      keep.push(existingId);
    } else {
      const created = await prisma.targetCompany.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.targetCompany.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "TargetCompany",
    action: "UPDATE",
    summary: `Targetbedrijven bijgewerkt (${keep.length}).`,
  });
  refresh(vacancyId);
}

export async function saveJobTitles(fd: FormData) {
  const user = await assertCan("vacancy.editApproach");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "title");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const title = row.get("title");
    if (!title) continue;
    const kind = pick(
      row.get("kind"),
      ["PRIMARY", "ALTERNATIVE", "PREVIOUS"] as const,
      "PRIMARY",
    );
    const existingId = row.get("id");
    if (existingId) {
      const existing = await prisma.jobTitle.findUnique({ where: { id: existingId } });
      await prisma.jobTitle.update({
        where: { id: existingId },
        data: {
          title,
          kind,
          sortOrder: order++,
          aiSuggested: existing?.aiSuggested ?? false,
          approved: existing?.approved ?? true,
        },
      });
      keep.push(existingId);
    } else {
      const created = await prisma.jobTitle.create({
        data: { vacancyId, title, kind, sortOrder: order++ },
      });
      keep.push(created.id);
    }
  }
  await prisma.jobTitle.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "JobTitle",
    action: "UPDATE",
    summary: `Functietitels bijgewerkt (${keep.length}).`,
  });
  refresh(vacancyId);
}

/** Keurt een AI-voorgesteld bedrijf of titel goed, of verwijdert het. */
export async function decideAiSuggestion(fd: FormData) {
  const user = await assertCan("vacancy.editApproach");
  const vacancyId = reqStr(fd, "vacancyId");
  const kind = reqStr(fd, "kind"); // company | title
  const id = reqStr(fd, "id");
  const approve = str(fd, "decision") !== "reject";

  if (kind === "company") {
    if (approve) {
      await prisma.targetCompany.update({
        where: { id },
        data: { approved: true, aiSuggested: false },
      });
    } else {
      await prisma.targetCompany.delete({ where: { id } });
    }
  } else {
    if (approve) {
      await prisma.jobTitle.update({
        where: { id },
        data: { approved: true, aiSuggested: false },
      });
    } else {
      await prisma.jobTitle.delete({ where: { id } });
    }
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: kind === "company" ? "TargetCompany" : "JobTitle",
    entityId: id,
    action: approve ? "APPROVE" : "DELETE",
    summary: approve
      ? "AI-suggestie goedgekeurd en opgenomen in de aanpak."
      : "AI-suggestie verworpen.",
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// C. LinkedIn Recruiter-input
// ---------------------------------------------------------------------------

export async function saveLinkedInInput(fd: FormData) {
  const user = await assertCan("vacancy.editApproach");
  const vacancyId = reqStr(fd, "vacancyId");

  const data = {
    primaryTitles: str(fd, "primaryTitles"),
    alternativeTitles: str(fd, "alternativeTitles"),
    requiredSkills: str(fd, "requiredSkills"),
    desiredSkills: str(fd, "desiredSkills"),
    sectors: str(fd, "sectors"),
    targetCompanies: str(fd, "targetCompanies"),
    regions: str(fd, "regions"),
    languages: str(fd, "languages"),
    certificates: str(fd, "certificates"),
    excludeKeywords: str(fd, "excludeKeywords"),
    searchBreadth: reqEnum(fd, "searchBreadth", SearchBreadth.values, "BALANCED"),
    desiredCandidateCount: int(fd, "desiredCandidateCount"),
    outreachLanguage: reqEnum(fd, "outreachLanguage", OutputLanguage.values, "NL"),
    sender: str(fd, "sender"),
    mentionSalaryInFirstMessage: bool(fd, "mentionSalaryInFirstMessage"),
  };

  await prisma.linkedInInput.upsert({
    where: { vacancyId },
    create: { vacancyId, ...data },
    update: data,
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "LinkedInInput",
    action: "UPDATE",
    summary: "LinkedIn Recruiter-input bijgewerkt.",
  });
  refresh(vacancyId);
}

/** Neemt de titels, skills en bedrijven over uit kandidaatprofiel en aanpak. */
export async function prefillLinkedInInput(fd: FormData) {
  const user = await assertCan("vacancy.editApproach");
  const vacancyId = reqStr(fd, "vacancyId");

  const [profile, companies, titles, vacancy] = await Promise.all([
    prisma.candidateProfile.findUnique({
      where: { vacancyId },
      include: { languages: true, certificates: true },
    }),
    prisma.targetCompany.findMany({ where: { vacancyId } }),
    prisma.jobTitle.findMany({ where: { vacancyId }, orderBy: { sortOrder: "asc" } }),
    prisma.vacancy.findUnique({ where: { id: vacancyId }, include: { need: true } }),
  ]);

  const primary = titles.filter((t) => t.kind === "PRIMARY").map((t) => t.title);
  const alt = titles.filter((t) => t.kind !== "PRIMARY").map((t) => t.title);

  await prisma.linkedInInput.upsert({
    where: { vacancyId },
    create: { vacancyId },
    update: {},
  });
  await prisma.linkedInInput.update({
    where: { vacancyId },
    data: {
      primaryTitles:
        (primary.length ? primary.join(", ") : profile?.desiredCurrentTitles) ?? null,
      alternativeTitles:
        (alt.length ? alt.join(", ") : profile?.alternativeTitles) ?? null,
      sectors: profile?.desiredSectors ?? null,
      targetCompanies: companies
        .filter((c) => c.outreachAllowed && !c.accountConflict)
        .map((c) => c.companyName)
        .join(", "),
      regions: [vacancy?.need?.location, profile?.desiredRegion]
        .filter(Boolean)
        .join(", "),
      languages: (profile?.languages ?? [])
        .map((l) => `${l.language} ${l.speaking ?? ""}`.trim())
        .join(", "),
      certificates: (profile?.certificates ?? []).map((c) => c.name).join(", "),
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "LinkedInInput",
    action: "UPDATE",
    summary:
      "LinkedIn-input overgenomen uit kandidaatprofiel en recruitmentaanpak (één bron van waarheid).",
  });
  refresh(vacancyId);
}

/** Voegt een niet-gebruikt standaardkanaal toe aan de lijst. */
export async function addChannel(fd: FormData) {
  const user = await assertCan("vacancy.editApproach");
  const vacancyId = reqStr(fd, "vacancyId");
  const channel = reqEnum(fd, "channel", ChannelType.values, "CUSTOM");
  const count = await prisma.recruitmentChannel.count({ where: { vacancyId } });

  await prisma.recruitmentChannel.create({
    data: {
      vacancyId,
      channel,
      customName: channel === "CUSTOM" ? str(fd, "customName") : null,
      inUse: true,
      sortOrder: count,
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "RecruitmentChannel",
    action: "CREATE",
    summary: `Kanaal toegevoegd: ${ChannelType.label(channel)}.`,
  });
  refresh(vacancyId);
}

function toDate(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function pick<T extends readonly string[]>(
  value: string | null,
  allowed: T,
  fallback: T[number],
): T[number] {
  return value && (allowed as readonly string[]).includes(value)
    ? (value as T[number])
    : fallback;
}
