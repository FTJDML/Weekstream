"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { assertCan, requireUser } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import {
  BLOCK_SPECS,
  ContractType,
  Health,
  NewOrReplace,
  PriorityLevel,
  Seniority,
  VacancyStatus,
  WorkModel,
} from "@/lib/enums";
import { bool, date, int, reqEnum, reqStr, str } from "@/lib/forms";
import { MODULE_SOURCE_FIELDS, markBlocksStale } from "@/lib/stale";
import { getVacancyFull } from "@/lib/vacancy";
import { isReadyToPublish } from "@/lib/readiness";

function refresh(id?: string) {
  revalidatePath("/");
  revalidatePath("/vacatures");
  revalidatePath("/maandagreview");
  if (id) revalidatePath(`/vacatures/${id}`);
}

/** Volgend intern vacature-ID: CGI-RCS-<jaar>-<nummer>. */
async function nextInternalId(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `CGI-RCS-${year}-`;
  const last = await prisma.vacancy.findFirst({
    where: { internalId: { startsWith: prefix } },
    orderBy: { internalId: "desc" },
    select: { internalId: true },
  });
  const seq = last ? Number(last.internalId.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(seq).padStart(3, "0")}`;
}

// ---------------------------------------------------------------------------
// Aanmaken
// ---------------------------------------------------------------------------

export async function createVacancy(fd: FormData) {
  const user = await assertCan("vacancy.create");

  const publicTitle = reqStr(fd, "publicTitle", "Publieke functietitel");
  const internalId = str(fd, "internalId") ?? (await nextInternalId());

  const vacancy = await prisma.vacancy.create({
    data: {
      internalId,
      publicTitle,
      internalRole: str(fd, "internalRole"),
      businessUnit: str(fd, "businessUnit"),
      dcsId: str(fd, "dcsId"),
      hiringManagerId: str(fd, "hiringManagerId"),
      recruiterId: str(fd, "recruiterId"),
      status: "CONCEPT",
      atsVacancyId: str(fd, "atsVacancyId"),
      atsVacancyUrl: str(fd, "atsVacancyUrl"),
      linkedInJobUrl: str(fd, "linkedInJobUrl"),
      need: {
        create: {
          hires: int(fd, "hires") ?? 1,
          seniority: reqEnum(fd, "seniority", Seniority.values, "SENIOR"),
          newOrReplace: reqEnum(fd, "newOrReplace", NewOrReplace.values, "NEW"),
          desiredStartDate: date(fd, "desiredStartDate"),
          latestStartDate: date(fd, "latestStartDate"),
          salaryMin: int(fd, "salaryMin"),
          salaryMax: int(fd, "salaryMax"),
          contractType: reqEnum(fd, "contractType", ContractType.values, "PERMANENT"),
          hoursPerWeek: int(fd, "hoursPerWeek") ?? 40,
          location: str(fd, "location"),
          workModel: reqEnum(fd, "workModel", WorkModel.values, "HYBRID"),
          onsiteDays: int(fd, "onsiteDays"),
          travelRequired: bool(fd, "travelRequired"),
          travelNotes: str(fd, "travelNotes"),
          whyNeeded: str(fd, "whyNeeded"),
          impactIfUnfilled: str(fd, "impactIfUnfilled"),
          headcountApproved: bool(fd, "headcountApproved"),
          budgetApproved: bool(fd, "budgetApproved"),
        },
      },
      priority: {
        create: {
          level: reqEnum(fd, "priorityLevel", PriorityLevel.values, "P3_STANDARD"),
          reason: str(fd, "priorityReason"),
          setById: user.id,
          setByName: user.name,
          reviewDate: date(fd, "priorityReviewDate"),
          businessDeadline: date(fd, "businessDeadline"),
          revenueCritical: bool(fd, "revenueCritical"),
        },
      },
      candidateProfile: { create: {} },
      publicationConfig: { create: {} },
      attractiveness: { create: {} },
      // Standaard kanaalset, zodat de recruiter alleen nog hoeft aan te vinken.
      channels: {
        create: [
          { channel: "CGI_WEBSITE", inUse: true, sortOrder: 0 },
          { channel: "LINKEDIN_JOB", inUse: true, sortOrder: 1 },
          { channel: "LINKEDIN_RECRUITER", inUse: true, sortOrder: 2 },
          { channel: "REFERRAL", inUse: false, sortOrder: 3 },
          { channel: "AGENCY", inUse: false, sortOrder: 4 },
        ],
      },
      linkedInInput: { create: {} },
      textBlocks: {
        create: BLOCK_SPECS.map((spec) => ({
          blockKey: spec.key,
          language: "NL",
          sortOrder: spec.order,
          include: !spec.optional,
          source: spec.defaultSource,
          status: "MISSING",
          sourceFieldIds: JSON.stringify(spec.sourceFields),
          warnings: JSON.stringify([]),
        })),
      },
    },
  });

  // Standaardtekstblokken direct koppelen en invullen.
  await linkStandardBlocks(vacancy.id);

  await logChange({
    actor: user,
    vacancyId: vacancy.id,
    entity: "Vacancy",
    entityId: vacancy.id,
    action: "CREATE",
    summary: `Vacature ${vacancy.internalId} aangemaakt: ${vacancy.publicTitle}.`,
  });

  refresh(vacancy.id);
  redirect(`/vacatures/${vacancy.id}?tab=kandidaatprofiel`);
}

/**
 * Koppelt de beheerde CGI-standaardteksten aan de blokken die ze gebruiken.
 * Bewust niet geëxporteerd: dit is interne logica en geen formulier-endpoint.
 */
async function linkStandardBlocks(vacancyId: string) {
  const specs = BLOCK_SPECS.filter((s) => s.standardBlockId);
  const standards = await prisma.standardTextBlock.findMany({
    where: {
      blockId: { in: specs.map((s) => s.standardBlockId!) },
      active: true,
    },
  });
  const byId = new Map(standards.map((s) => [s.blockId, s]));

  for (const spec of specs) {
    const std = byId.get(spec.standardBlockId!);
    if (!std) continue;
    const block = await prisma.vacancyTextBlock.findFirst({
      where: { vacancyId, blockKey: spec.key, language: "NL" },
    });
    if (!block || block.locked) continue;

    const isStandardOnly = spec.defaultSource === "STANDARD";
    await prisma.vacancyTextBlock.update({
      where: { id: block.id },
      data: {
        standardBlockId: std.id,
        // Standaardblokken worden nooit door AI herschreven: direct gevuld en
        // vergrendeld, met de beheerder als bron.
        ...(isStandardOnly
          ? {
              content: std.contentNl,
              status: "APPROVED",
              locked: true,
              generatedAt: new Date(),
            }
          : {}),
      },
    });
  }
}

// ---------------------------------------------------------------------------
// Vacaturebehoefte
// ---------------------------------------------------------------------------

export async function saveVacancyNeed(fd: FormData) {
  const user = await assertCan("vacancy.editNeed");
  const id = reqStr(fd, "vacancyId");

  await prisma.vacancy.update({
    where: { id },
    data: {
      publicTitle: reqStr(fd, "publicTitle", "Publieke functietitel"),
      internalRole: str(fd, "internalRole"),
      businessUnit: str(fd, "businessUnit"),
      dcsId: str(fd, "dcsId"),
      hiringManagerId: str(fd, "hiringManagerId"),
      recruiterId: str(fd, "recruiterId"),
      atsVacancyId: str(fd, "atsVacancyId"),
      atsVacancyUrl: str(fd, "atsVacancyUrl"),
      linkedInJobUrl: str(fd, "linkedInJobUrl"),
      need: {
        upsert: {
          create: {},
          update: {
            hires: int(fd, "hires") ?? 1,
            seniority: reqEnum(fd, "seniority", Seniority.values, "SENIOR"),
            newOrReplace: reqEnum(fd, "newOrReplace", NewOrReplace.values, "NEW"),
            desiredStartDate: date(fd, "desiredStartDate"),
            latestStartDate: date(fd, "latestStartDate"),
            salaryMin: int(fd, "salaryMin"),
            salaryMax: int(fd, "salaryMax"),
            contractType: reqEnum(fd, "contractType", ContractType.values, "PERMANENT"),
            hoursPerWeek: int(fd, "hoursPerWeek"),
            location: str(fd, "location"),
            workModel: reqEnum(fd, "workModel", WorkModel.values, "HYBRID"),
            onsiteDays: int(fd, "onsiteDays"),
            travelRequired: bool(fd, "travelRequired"),
            travelNotes: str(fd, "travelNotes"),
            whyNeeded: str(fd, "whyNeeded"),
            impactIfUnfilled: str(fd, "impactIfUnfilled"),
            headcountApproved: bool(fd, "headcountApproved"),
            budgetApproved: bool(fd, "budgetApproved"),
          },
        },
      },
    },
  });

  const stale = await markBlocksStale(id, [...MODULE_SOURCE_FIELDS.need]);

  await logChange({
    actor: user,
    vacancyId: id,
    entity: "VacancyNeed",
    action: "UPDATE",
    summary: `Vacaturebehoefte bijgewerkt${stale.length ? `; ${stale.length} tekstblok(ken) op "opnieuw controleren" gezet` : ""}.`,
  });

  refresh(id);
}

// ---------------------------------------------------------------------------
// Prioriteit
// ---------------------------------------------------------------------------

export async function savePriority(fd: FormData) {
  const user = await assertCan("vacancy.editNeed");
  const id = reqStr(fd, "vacancyId");
  const level = reqEnum(fd, "level", PriorityLevel.values, "P3_STANDARD");
  const reason = str(fd, "reason");

  // P1 mag niet onbeperkt: zakelijke reden, approver en herbeoordelingsdatum.
  if (level === "P1_CRITICAL") {
    if (!reason)
      throw new Error(
        "P1 vereist een zakelijke reden. Vul toe waarom deze vacature kritiek is.",
      );
    if (!date(fd, "reviewDate"))
      throw new Error("P1 vereist een datum waarop de prioriteit opnieuw wordt beoordeeld.");
  }

  const before = await prisma.priority.findUnique({ where: { vacancyId: id } });

  await prisma.priority.upsert({
    where: { vacancyId: id },
    create: {
      vacancyId: id,
      level,
      reason,
      setById: user.id,
      setByName: user.name,
      reviewDate: date(fd, "reviewDate"),
      businessDeadline: date(fd, "businessDeadline"),
      revenueCritical: bool(fd, "revenueCritical"),
    },
    update: {
      level,
      reason,
      setById: user.id,
      setByName: user.name,
      setAt: new Date(),
      reviewDate: date(fd, "reviewDate"),
      businessDeadline: date(fd, "businessDeadline"),
      revenueCritical: bool(fd, "revenueCritical"),
      // Bij een wijziging naar P1 vervalt een eerdere VP-goedkeuring.
      ...(before && before.level !== level && level === "P1_CRITICAL"
        ? { vpApproved: false, vpApprovedById: null, vpApprovedAt: null }
        : {}),
    },
  });

  if (level === "P1_CRITICAL") {
    await prisma.approval.upsert({
      where: { vacancyId_scope: { vacancyId: id, scope: "PRIORITY_P1" } },
      create: { vacancyId: id, scope: "PRIORITY_P1", status: "PENDING" },
      update: {
        ...(before?.level !== "P1_CRITICAL"
          ? { status: "PENDING", decidedAt: null, approverId: null }
          : {}),
      },
    });
  }

  await logChange({
    actor: user,
    vacancyId: id,
    entity: "Priority",
    action: "UPDATE",
    summary: `Prioriteit vastgesteld op ${PriorityLevel.label(level)}${
      before?.level && before.level !== level
        ? ` (was ${PriorityLevel.label(before.level)})`
        : ""
    }.`,
    details: { from: before?.level ?? null, to: level, reason },
  });

  refresh(id);
}

export async function approveP1(fd: FormData) {
  const user = await assertCan("vacancy.approvePriorityP1");
  const id = reqStr(fd, "vacancyId");
  const approve = str(fd, "decision") !== "reject";

  await prisma.priority.update({
    where: { vacancyId: id },
    data: {
      vpApproved: approve,
      vpApprovedById: approve ? user.id : null,
      vpApprovedAt: approve ? new Date() : null,
    },
  });
  await prisma.approval.upsert({
    where: { vacancyId_scope: { vacancyId: id, scope: "PRIORITY_P1" } },
    create: {
      vacancyId: id,
      scope: "PRIORITY_P1",
      status: approve ? "APPROVED" : "REJECTED",
      approverId: user.id,
      comment: str(fd, "comment"),
      decidedAt: new Date(),
    },
    update: {
      status: approve ? "APPROVED" : "REJECTED",
      approverId: user.id,
      comment: str(fd, "comment"),
      decidedAt: new Date(),
    },
  });

  await logChange({
    actor: user,
    vacancyId: id,
    entity: "Approval",
    action: "APPROVE",
    summary: approve
      ? "P1-prioriteit goedgekeurd door de VP."
      : "P1-prioriteit afgewezen door de VP.",
  });

  refresh(id);
}

// ---------------------------------------------------------------------------
// Status en health
// ---------------------------------------------------------------------------

export async function setVacancyStatus(fd: FormData) {
  const user = await assertCan("vacancy.setStatus");
  const id = reqStr(fd, "vacancyId");
  const status = reqEnum(fd, "status", VacancyStatus.values, "CONCEPT");

  if (status === "READY_TO_PUBLISH" || status === "ACTIVE") {
    const full = await getVacancyFull(id);
    if (!full) throw new Error("Vacature niet gevonden.");
    if (!isReadyToPublish(full)) {
      throw new Error(
        'Definition of Ready is nog niet volledig. Los eerst de openstaande punten op het tabblad "Goedkeuringen en historie" op.',
      );
    }
  }

  const before = await prisma.vacancy.findUnique({
    where: { id },
    select: { status: true },
  });
  await prisma.vacancy.update({ where: { id }, data: { status } });

  await logChange({
    actor: user,
    vacancyId: id,
    entity: "Vacancy",
    action: "STATUS",
    summary: `Status gewijzigd naar ${VacancyStatus.label(status)}${
      before ? ` (was ${VacancyStatus.label(before.status)})` : ""
    }.`,
  });

  refresh(id);
}

export async function setHealthOverride(fd: FormData) {
  const user = await requireUser();
  const id = reqStr(fd, "vacancyId");
  const value = str(fd, "healthOverride");
  const override =
    value && (Health.values as readonly string[]).includes(value) ? value : null;

  await prisma.vacancy.update({
    where: { id },
    data: {
      healthOverride: override,
      healthOverrideReason: override ? str(fd, "reason") : null,
    },
  });

  await logChange({
    actor: user,
    vacancyId: id,
    entity: "Vacancy",
    action: "UPDATE",
    summary: override
      ? `Health handmatig vastgezet op ${Health.label(override)}.`
      : "Handmatige health-override verwijderd; health wordt weer berekend.",
  });

  refresh(id);
}

// ---------------------------------------------------------------------------
// Goedkeuringen (algemeen)
// ---------------------------------------------------------------------------

export async function decideApproval(fd: FormData) {
  const id = reqStr(fd, "vacancyId");
  const scope = reqStr(fd, "scope");
  const approve = str(fd, "decision") !== "reject";

  const permission =
    scope === "CONTENT_AND_PROFILE"
      ? "vacancy.approveContent"
      : scope === "PRIORITY_P1"
        ? "vacancy.approvePriorityP1"
        : scope === "STANDARD_TEXTS"
          ? "library.manage"
          : "vacancy.approveStrategy";
  const user = await assertCan(permission);

  await prisma.approval.upsert({
    where: { vacancyId_scope: { vacancyId: id, scope } },
    create: {
      vacancyId: id,
      scope,
      status: approve ? "APPROVED" : "REJECTED",
      approverId: user.id,
      comment: str(fd, "comment"),
      decidedAt: new Date(),
    },
    update: {
      status: approve ? "APPROVED" : "REJECTED",
      approverId: user.id,
      comment: str(fd, "comment"),
      decidedAt: new Date(),
    },
  });

  if (scope === "RECRUITMENT_STRATEGY" && approve) {
    await prisma.recruitmentStrategy.updateMany({
      where: { vacancyId: id },
      data: { status: "APPROVED", approvedById: user.id, approvedAt: new Date() },
    });
  }
  if (scope === "LINKEDIN_STRATEGY" && approve) {
    await prisma.linkedInStrategy.updateMany({
      where: { vacancyId: id },
      data: { approvedById: user.id, approvedAt: new Date() },
    });
  }

  await logChange({
    actor: user,
    vacancyId: id,
    entity: "Approval",
    action: "APPROVE",
    summary: `${scope}: ${approve ? "goedgekeurd" : "afgewezen"}.`,
  });

  refresh(id);
}

export async function requestApproval(fd: FormData) {
  const user = await requireUser();
  const id = reqStr(fd, "vacancyId");
  const scope = reqStr(fd, "scope");

  await prisma.approval.upsert({
    where: { vacancyId_scope: { vacancyId: id, scope } },
    create: { vacancyId: id, scope, status: "PENDING" },
    update: { status: "PENDING", decidedAt: null, approverId: null, comment: null },
  });

  await logChange({
    actor: user,
    vacancyId: id,
    entity: "Approval",
    action: "UPDATE",
    summary: `Goedkeuring aangevraagd: ${scope}.`,
  });

  refresh(id);
}

export async function deleteVacancy(fd: FormData) {
  const user = await assertCan("settings.manage");
  const id = reqStr(fd, "vacancyId");
  const v = await prisma.vacancy.findUnique({ where: { id } });
  await prisma.vacancy.delete({ where: { id } });
  await logChange({
    actor: user,
    entity: "Vacancy",
    entityId: id,
    action: "DELETE",
    summary: `Vacature ${v?.internalId ?? id} verwijderd.`,
  });
  refresh();
  redirect("/vacatures");
}
