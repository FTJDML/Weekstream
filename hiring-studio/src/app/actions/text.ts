"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertCan } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { bool, date, int, reqEnum, reqStr, rowBool, rows, str } from "@/lib/forms";
import {
  BLOCK_SPECS,
  ContentLanguage,
  Length,
  OutputChannel,
  OutputLanguage,
  TextBlockKey,
  TextSource,
  Tone,
} from "@/lib/enums";
import { MODULE_SOURCE_FIELDS, markBlocksStale } from "@/lib/stale";
import { getVacancyFull } from "@/lib/vacancy";
import {
  generateChannelVariant,
  generateVacancyTextBlocks,
} from "@/lib/ai/services/vacancyText";
import { buildMasterText } from "@/lib/text-assembly";

function refresh(id: string) {
  revalidatePath(`/vacatures/${id}`);
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// Functieverwachtingen en aantrekkelijkheid
// ---------------------------------------------------------------------------

export async function saveExpectations(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "exp").filter(
    (r) => !rowBool(r, "__deleted") && r.get("title"),
  );

  if (items.length > 5) {
    throw new Error(
      `Maximaal 5 functieverwachtingen toegestaan; er zijn ${items.length} ingevuld.`,
    );
  }

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    const data = {
      vacancyId,
      title: row.get("title")!,
      outcome: row.get("outcome"),
      activities: row.get("activities"),
      stakeholder: row.get("stakeholder"),
      timeframe: row.get("timeframe"),
      responsibilityLevel: row.get("responsibilityLevel"),
      successCriteria: row.get("successCriteria"),
      isPublic: rowBool(row, "isPublic"),
      sortOrder: order++,
    };
    const id = row.get("id");
    if (id) {
      await prisma.functionExpectation.update({ where: { id }, data });
      keep.push(id);
    } else {
      const created = await prisma.functionExpectation.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.functionExpectation.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  const stale = await markBlocksStale(vacancyId, [
    ...MODULE_SOURCE_FIELDS.expectations,
  ]);
  await logChange({
    actor: user,
    vacancyId,
    entity: "FunctionExpectation",
    action: "UPDATE",
    summary: `Functieverwachtingen bijgewerkt (${keep.length} van maximaal 5)${
      stale.length ? `; ${stale.length} tekstblok(ken) op "opnieuw controleren"` : ""
    }.`,
  });
  refresh(vacancyId);
}

export async function saveAttractiveness(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");

  const data = {
    whatToBuild: str(fd, "whatToBuild"),
    autonomy: str(fd, "autonomy"),
    professionalGrowth: str(fd, "professionalGrowth"),
    technologies: str(fd, "technologies"),
    clientEnvironment: str(fd, "clientEnvironment"),
    careerPath: str(fd, "careerPath"),
    differentiator: str(fd, "differentiator"),
    publicNotes: str(fd, "publicNotes"),
  };

  await prisma.roleAttractiveness.upsert({
    where: { vacancyId },
    create: { vacancyId, ...data },
    update: data,
  });

  const stale = await markBlocksStale(vacancyId, [
    ...MODULE_SOURCE_FIELDS.attractiveness,
  ]);
  await logChange({
    actor: user,
    vacancyId,
    entity: "RoleAttractiveness",
    action: "UPDATE",
    summary: `Functiespecifieke aantrekkelijkheid bijgewerkt${
      stale.length ? `; ${stale.length} tekstblok(ken) op "opnieuw controleren"` : ""
    }.`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Publicatie-instellingen
// ---------------------------------------------------------------------------

export async function savePublicationConfig(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");

  const channels = fd.getAll("channels").map(String);
  const data = {
    language: reqEnum(fd, "language", OutputLanguage.values, "NL"),
    mentionHiringManager: bool(fd, "mentionHiringManager"),
    mentionRecruiter: bool(fd, "mentionRecruiter"),
    includeSalary: bool(fd, "includeSalary"),
    coverLetterRequired: bool(fd, "coverLetterRequired"),
    cvRequired: bool(fd, "cvRequired"),
    portfolioRequired: bool(fd, "portfolioRequired"),
    includeClosingDate: bool(fd, "includeClosingDate"),
    closingDate: date(fd, "closingDate"),
    tone: reqEnum(fd, "tone", Tone.values, "BUSINESS"),
    length: reqEnum(fd, "length", Length.values, "NORMAL"),
    channels: JSON.stringify(channels),
    autoAppendStandardBlocks: bool(fd, "autoAppendStandardBlocks"),
  };

  await prisma.publicationConfig.upsert({
    where: { vacancyId },
    create: { vacancyId, ...data },
    update: data,
  });

  const stale = await markBlocksStale(vacancyId, [
    ...MODULE_SOURCE_FIELDS.publication,
  ]);
  await logChange({
    actor: user,
    vacancyId,
    entity: "PublicationConfig",
    action: "UPDATE",
    summary: `Publicatie-instellingen bijgewerkt${
      stale.length ? `; ${stale.length} tekstblok(ken) op "opnieuw controleren"` : ""
    }.`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Besturing per tekstblok
// ---------------------------------------------------------------------------

export async function saveBlockSettings(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const blockId = reqStr(fd, "blockId");

  const block = await prisma.vacancyTextBlock.findUnique({ where: { id: blockId } });
  if (!block) throw new Error("Tekstblok niet gevonden.");
  if (block.locked) {
    throw new Error(
      `Blok "${TextBlockKey.label(block.blockKey)}" is vergrendeld. Ontgrendel het eerst om de instellingen te wijzigen.`,
    );
  }

  await prisma.vacancyTextBlock.update({
    where: { id: blockId },
    data: {
      include: bool(fd, "include"),
      source: reqEnum(fd, "source", TextSource.values, "AI"),
      aiInstruction: str(fd, "aiInstruction"),
      exactText: str(fd, "exactText"),
      length: reqEnum(fd, "length", Length.values, "NORMAL"),
      tone: reqEnum(fd, "tone", Tone.values, "BUSINESS"),
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    entityId: blockId,
    action: "UPDATE",
    summary: `Instellingen van blok "${TextBlockKey.label(block.blockKey)}" bijgewerkt.`,
  });
  refresh(vacancyId);
}

/** Handmatig bewerken van de blokinhoud. */
export async function saveBlockContent(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const blockId = reqStr(fd, "blockId");
  const content = str(fd, "content");

  const block = await prisma.vacancyTextBlock.findUnique({ where: { id: blockId } });
  if (!block) throw new Error("Tekstblok niet gevonden.");
  if (block.locked) {
    throw new Error(
      `Blok "${TextBlockKey.label(block.blockKey)}" is vergrendeld en wordt niet overschreven.`,
    );
  }

  await snapshot(block.id, block.content, block.source, block.status, user.name, "Vóór handmatige bewerking");

  await prisma.vacancyTextBlock.update({
    where: { id: blockId },
    data: {
      content,
      status: "EDITED",
      // Handmatige bewerking betekent dat de bron niet meer puur AI is.
      source: block.source === "AI" ? "CUSTOM" : block.source,
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    entityId: blockId,
    action: "UPDATE",
    summary: `Blok "${TextBlockKey.label(block.blockKey)}" handmatig aangepast.`,
  });
  refresh(vacancyId);
}

/**
 * Genereert één of meer blokken. Vergrendelde en (bij een selectieve
 * generatie) niet-gevraagde blokken blijven ongemoeid — regeneratie van één
 * blok overschrijft dus nooit andere goedgekeurde blokken.
 */
export async function generateBlocks(fd: FormData) {
  const user = await assertCan("vacancy.generateText");
  const vacancyId = reqStr(fd, "vacancyId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "NL");
  const single = str(fd, "blockKey");
  const requested = single ? [single] : fd.getAll("blockKeys").map(String);

  const vacancy = await getVacancyFull(vacancyId);
  if (!vacancy) throw new Error("Vacature niet gevonden.");

  // Alleen blokken die AI mag vullen, die meedoen en niet vergrendeld zijn.
  const candidates = vacancy.textBlocks.filter(
    (b) =>
      b.language === language &&
      b.include &&
      !b.locked &&
      (b.source === "AI" || b.source === "STANDARD_PLUS_CUSTOM") &&
      (requested.length === 0 || requested.includes(b.blockKey)),
  );

  const skippedLocked = vacancy.textBlocks.filter(
    (b) => b.locked && requested.includes(b.blockKey),
  );

  if (!candidates.length) {
    await logChange({
      actor: user,
      vacancyId,
      entity: "VacancyTextBlock",
      action: "GENERATE",
      summary: skippedLocked.length
        ? `Generatie overgeslagen: ${skippedLocked.length} gevraagd blok(ken) is vergrendeld.`
        : "Generatie overgeslagen: geen blokken die door AI gevuld mogen worden.",
    });
    refresh(vacancyId);
    return;
  }

  const perBlock = Object.fromEntries(
    candidates.map((b) => [
      b.blockKey,
      {
        instruction: b.aiInstruction,
        length: b.length,
        tone: b.tone,
        exactText: b.exactText,
      },
    ]),
  );

  const result = await generateVacancyTextBlocks(vacancy, {
    blockKeys: candidates.map((b) => b.blockKey),
    language,
    perBlock,
  });

  const standardById = new Map(
    vacancy.textBlocks
      .filter((b) => b.standardBlock)
      .map((b) => [b.blockKey, b.standardBlock!]),
  );

  for (const generated of result.data.blocks) {
    const block = candidates.find((b) => b.blockKey === generated.blockKey);
    if (!block) continue;

    await snapshot(
      block.id,
      block.content,
      block.source,
      block.status,
      user.name,
      "Vóór generatie",
    );

    // Bij "standaard + custom" gaat de beheerde standaardtekst eerst, gevolgd
    // door de gegenereerde aanvulling. De standaardtekst wordt letterlijk
    // overgenomen en nooit door AI herschreven.
    const std = standardById.get(block.blockKey);
    const stdText = std
      ? language === "EN"
        ? (std.contentEn ?? std.contentNl ?? "")
        : (std.contentNl ?? "")
      : "";
    const content =
      block.source === "STANDARD_PLUS_CUSTOM" && stdText
        ? [stdText, generated.content].filter(Boolean).join("\n\n")
        : generated.content;

    const exact = block.exactText?.trim();
    const finalContent =
      exact && !content.includes(exact) ? `${content}\n\n${exact}` : content;

    await prisma.vacancyTextBlock.update({
      where: { id: block.id },
      data: {
        content: finalContent,
        status: "GENERATED",
        sourceFieldIds: JSON.stringify(generated.sourceFieldIds),
        warnings: JSON.stringify(generated.warnings),
        generatedAt: new Date(),
        approvedById: null,
        approvedAt: null,
      },
    });
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    action: "GENERATE",
    summary: `${result.data.blocks.length} tekstblok(ken) gegenereerd in het ${
      language === "NL" ? "Nederlands" : "Engels"
    } via ${result.meta.mocked ? "mock-AI" : `${result.meta.provider} (${result.meta.model})`}${
      skippedLocked.length
        ? `; ${skippedLocked.length} vergrendeld blok overgeslagen`
        : ""
    }.`,
    details: {
      blocks: result.data.blocks.map((b) => b.blockKey),
      meta: result.meta,
    },
  });

  refresh(vacancyId);
}

export async function setBlockLock(fd: FormData) {
  const user = await assertCan("vacancy.lockText");
  const vacancyId = reqStr(fd, "vacancyId");
  const blockId = reqStr(fd, "blockId");
  const lock = str(fd, "lock") !== "false";

  const block = await prisma.vacancyTextBlock.findUnique({ where: { id: blockId } });
  if (!block) throw new Error("Tekstblok niet gevonden.");

  await prisma.vacancyTextBlock.update({
    where: { id: blockId },
    data: {
      locked: lock,
      status: lock ? "LOCKED" : block.approvedAt ? "APPROVED" : "EDITED",
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    entityId: blockId,
    action: lock ? "LOCK" : "UNLOCK",
    summary: `Blok "${TextBlockKey.label(block.blockKey)}" ${lock ? "vergrendeld" : "ontgrendeld"}.`,
  });
  refresh(vacancyId);
}

export async function approveBlock(fd: FormData) {
  const user = await assertCan("vacancy.approveText");
  const vacancyId = reqStr(fd, "vacancyId");
  const blockId = reqStr(fd, "blockId");

  const block = await prisma.vacancyTextBlock.findUnique({ where: { id: blockId } });
  if (!block) throw new Error("Tekstblok niet gevonden.");
  if (!block.content?.trim())
    throw new Error("Een leeg blok kan niet worden goedgekeurd.");

  await prisma.vacancyTextBlock.update({
    where: { id: blockId },
    data: { status: "APPROVED", approvedById: user.id, approvedAt: new Date() },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    entityId: blockId,
    action: "APPROVE",
    summary: `Blok "${TextBlockKey.label(block.blockKey)}" goedgekeurd.`,
  });
  refresh(vacancyId);
}

/** Zet een blok terug naar de vorige versie. */
export async function restoreBlock(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const blockId = reqStr(fd, "blockId");
  const versionId = str(fd, "versionId");

  const block = await prisma.vacancyTextBlock.findUnique({
    where: { id: blockId },
    include: { history: { orderBy: { version: "desc" } } },
  });
  if (!block) throw new Error("Tekstblok niet gevonden.");
  if (block.locked)
    throw new Error("Een vergrendeld blok kan niet worden hersteld.");

  const target = versionId
    ? block.history.find((h) => h.id === versionId)
    : block.history[0];
  if (!target) throw new Error("Er is geen eerdere versie om naar terug te zetten.");

  await snapshot(
    block.id,
    block.content,
    block.source,
    block.status,
    user.name,
    "Vóór herstellen",
  );

  await prisma.vacancyTextBlock.update({
    where: { id: blockId },
    data: {
      content: target.content,
      source: target.source,
      status: "EDITED",
      approvedById: null,
      approvedAt: null,
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    entityId: blockId,
    action: "UPDATE",
    summary: `Blok "${TextBlockKey.label(block.blockKey)}" hersteld naar versie ${target.version}.`,
  });
  refresh(vacancyId);
}

/** Herstelt de beheerde standaardtekst in een standaardblok. */
export async function resetStandardBlock(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const blockId = reqStr(fd, "blockId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "NL");

  const block = await prisma.vacancyTextBlock.findUnique({
    where: { id: blockId },
    include: { standardBlock: true },
  });
  if (!block?.standardBlock)
    throw new Error("Dit blok is niet gekoppeld aan een standaardtekst.");

  const std = block.standardBlock;
  const text =
    language === "EN" ? (std.contentEn ?? std.contentNl ?? "") : (std.contentNl ?? "");

  await snapshot(block.id, block.content, block.source, block.status, user.name, "Vóór herstel standaardtekst");
  await prisma.vacancyTextBlock.update({
    where: { id: blockId },
    data: { content: text, status: "APPROVED", locked: true },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    entityId: blockId,
    action: "UPDATE",
    summary: `Standaardtekst "${std.name}" opnieuw ingevoegd in blok "${TextBlockKey.label(block.blockKey)}".`,
  });
  refresh(vacancyId);
}

/** Voegt alle beheerde standaardteksten (opnieuw) in. */
export async function insertAllStandardBlocks(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "NL");

  const specs = BLOCK_SPECS.filter((s) => s.standardBlockId);
  const standards = await prisma.standardTextBlock.findMany({
    where: { blockId: { in: specs.map((s) => s.standardBlockId!) }, active: true },
  });
  const byFunctionalId = new Map(standards.map((s) => [s.blockId, s]));
  let inserted = 0;

  for (const spec of specs) {
    const std = byFunctionalId.get(spec.standardBlockId!);
    if (!std) continue;
    const block = await prisma.vacancyTextBlock.findFirst({
      where: { vacancyId, blockKey: spec.key, language },
    });
    if (!block) continue;

    const text =
      language === "EN" ? (std.contentEn ?? std.contentNl ?? "") : (std.contentNl ?? "");
    if (spec.defaultSource === "STANDARD") {
      await prisma.vacancyTextBlock.update({
        where: { id: block.id },
        data: {
          standardBlockId: std.id,
          content: text,
          status: "APPROVED",
          locked: true,
          generatedAt: new Date(),
        },
      });
      inserted++;
    } else {
      // Bij standaard + custom alleen koppelen; de aanvulling komt van AI.
      await prisma.vacancyTextBlock.update({
        where: { id: block.id },
        data: { standardBlockId: std.id },
      });
    }
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "StandardTextBlock",
    action: "UPDATE",
    summary: `Standaard CGI-teksten ingevoegd: ${inserted} vergrendelde standaardblok(ken) gevuld.`,
  });
  refresh(vacancyId);
}

/** Maakt de blokkenset voor een tweede taal aan. */
export async function addLanguageVersion(fd: FormData) {
  const user = await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "EN");

  const existing = await prisma.vacancyTextBlock.count({
    where: { vacancyId, language },
  });
  if (existing > 0) {
    refresh(vacancyId);
    return;
  }

  const standards = await prisma.standardTextBlock.findMany({ where: { active: true } });
  const byFunctionalId = new Map(standards.map((s) => [s.blockId, s]));

  for (const spec of BLOCK_SPECS) {
    const std = spec.standardBlockId ? byFunctionalId.get(spec.standardBlockId) : undefined;
    const isStandardOnly = spec.defaultSource === "STANDARD";
    const text = std ? (language === "EN" ? std.contentEn : std.contentNl) : null;
    await prisma.vacancyTextBlock.create({
      data: {
        vacancyId,
        blockKey: spec.key,
        language,
        sortOrder: spec.order,
        include: !spec.optional,
        source: spec.defaultSource,
        standardBlockId: std?.id ?? null,
        status: isStandardOnly && text ? "APPROVED" : "MISSING",
        content: isStandardOnly ? text : null,
        locked: isStandardOnly && !!text,
        sourceFieldIds: JSON.stringify(spec.sourceFields),
        warnings: JSON.stringify([]),
      },
    });
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "VacancyTextBlock",
    action: "CREATE",
    summary: `Tekstblokken aangemaakt voor taal ${language}.`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Kanaalvarianten
// ---------------------------------------------------------------------------

export async function generateVariants(fd: FormData) {
  const user = await assertCan("vacancy.generateText");
  const vacancyId = reqStr(fd, "vacancyId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "NL");
  const requested = fd.getAll("channels").map(String);
  const channels = requested.length
    ? requested.filter((c) => (OutputChannel.values as readonly string[]).includes(c))
    : ["WEBSITE", "LINKEDIN_JOB", "LINKEDIN_POST", "REFERRAL"];

  const vacancy = await getVacancyFull(vacancyId);
  if (!vacancy) throw new Error("Vacature niet gevonden.");

  const { master, unapproved } = buildMasterText(vacancy, language, {
    withMarkers: true,
  });
  if (!master.trim())
    throw new Error(
      "Er is nog geen mastervacature. Genereer eerst de tekstblokken.",
    );

  const results: string[] = [];
  for (const channel of channels) {
    const res = await generateChannelVariant(vacancy, {
      channel,
      language,
      masterText: master,
    });
    const warnings = [...res.data.warnings];
    if (unapproved.length) {
      warnings.unshift(
        `Let op: ${unapproved.length} blok(ken) in de mastervacature zijn nog niet goedgekeurd (${unapproved.join(", ")}).`,
      );
    }
    await prisma.channelVariant.upsert({
      where: { vacancyId_channel_language: { vacancyId, channel, language } },
      create: {
        vacancyId,
        channel,
        language,
        content: res.data.content,
        warnings: JSON.stringify(warnings),
      },
      update: {
        content: res.data.content,
        warnings: JSON.stringify(warnings),
        generatedAt: new Date(),
      },
    });
    results.push(channel);
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "ChannelVariant",
    action: "GENERATE",
    summary: `Kanaalvarianten gegenereerd: ${results.join(", ")} (${language}).`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Versiehistorie
// ---------------------------------------------------------------------------

async function snapshot(
  textBlockId: string,
  content: string | null,
  source: string,
  status: string,
  createdBy: string,
  note: string,
) {
  if (content === null) return;
  const last = await prisma.textBlockVersion.findFirst({
    where: { textBlockId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  await prisma.textBlockVersion.create({
    data: {
      textBlockId,
      version: (last?.version ?? 0) + 1,
      content,
      source,
      status,
      createdBy,
      note,
    },
  });
}

export async function reorderBlocks(fd: FormData) {
  await assertCan("vacancy.editText");
  const vacancyId = reqStr(fd, "vacancyId");
  const order = int(fd, "sortOrder");
  const blockId = reqStr(fd, "blockId");
  if (order === null) return;
  await prisma.vacancyTextBlock.update({
    where: { id: blockId },
    data: { sortOrder: order },
  });
  refresh(vacancyId);
}
