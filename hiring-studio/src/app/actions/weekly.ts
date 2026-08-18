"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertCan } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { date, int, reqStr, rowBool, rows, str } from "@/lib/forms";
import { FunnelStage, RejectionReason } from "@/lib/enums";
import { isoWeekLabel } from "@/lib/utils";

function refresh(id?: string) {
  revalidatePath("/");
  revalidatePath("/vacatures");
  revalidatePath("/maandagreview");
  revalidatePath("/rapportages");
  if (id) revalidatePath(`/vacatures/${id}`);
}

// ---------------------------------------------------------------------------
// Wekelijkse update (vrijdagupdate)
// ---------------------------------------------------------------------------

export async function saveWeeklyUpdate(fd: FormData) {
  const user = await assertCan("vacancy.weeklyUpdate");
  const vacancyId = reqStr(fd, "vacancyId");
  const weekLabel = str(fd, "weekLabel") ?? isoWeekLabel();

  const data = {
    authorId: user.id,
    resultsLastWeek: str(fd, "resultsLastWeek"),
    currentPipeline: str(fd, "currentPipeline"),
    sourcingActivities: str(fd, "sourcingActivities"),
    keyRejectionReasons: str(fd, "keyRejectionReasons"),
    biggestBottleneck: str(fd, "biggestBottleneck"),
    decisionNeeded: str(fd, "decisionNeeded"),
    nextWeekActions: str(fd, "nextWeekActions"),
    owner: str(fd, "owner"),
    deadline: date(fd, "deadline"),
    oldestCandidateNoActionDays: int(fd, "oldestCandidateNoActionDays"),
    submittedAt: new Date(),
  };

  await prisma.weeklyUpdate.upsert({
    where: { vacancyId_weekLabel: { vacancyId, weekLabel } },
    create: { vacancyId, weekLabel, ...data },
    update: data,
  });

  // Een beslissing die nodig is, wordt automatisch geagendeerd voor de
  // maandagreview (nog geen besluit, alleen agendering).
  if (data.decisionNeeded) {
    const existing = await prisma.decision.findFirst({
      where: { vacancyId, weekLabel, topic: data.decisionNeeded },
    });
    if (!existing) {
      await prisma.decision.create({
        data: {
          vacancyId,
          topic: data.decisionNeeded,
          context: data.biggestBottleneck,
          status: "OPEN",
          weekLabel,
        },
      });
    }
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "WeeklyUpdate",
    action: "UPDATE",
    summary: `Wekelijkse update voor week ${weekLabel} vastgelegd.`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Funnelresultaten (handmatige registratie)
// ---------------------------------------------------------------------------

export async function saveFunnelActuals(fd: FormData) {
  const user = await assertCan("vacancy.funnelActuals");
  const vacancyId = reqStr(fd, "vacancyId");
  const weekLabel = str(fd, "weekLabel") ?? isoWeekLabel();

  let touched = 0;
  for (const stage of FunnelStage.values) {
    const value = int(fd, `stage.${stage}`);
    if (value === null) continue;
    await prisma.funnelActual.upsert({
      where: { vacancyId_stage_weekLabel: { vacancyId, stage, weekLabel } },
      create: { vacancyId, stage, weekLabel, count: value },
      update: { count: value },
    });
    touched++;
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "FunnelActual",
    action: "UPDATE",
    summary: `Funnelresultaten voor week ${weekLabel} handmatig bijgewerkt (${touched} stappen).`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Afwijzingsredenen (alleen voor funnelanalyse)
// ---------------------------------------------------------------------------

export async function addRejectionReason(fd: FormData) {
  const user = await assertCan("vacancy.funnelActuals");
  const vacancyId = reqStr(fd, "vacancyId");
  const reason = str(fd, "reason");
  if (!reason || !(RejectionReason.values as readonly string[]).includes(reason)) {
    throw new Error("Kies een geldige reden.");
  }

  await prisma.rejectionReasonEntry.create({
    data: {
      vacancyId,
      reason,
      otherReason: reason === "OTHER" ? str(fd, "otherReason") : null,
      stage: str(fd, "stage"),
      count: int(fd, "count") ?? 1,
      weekLabel: str(fd, "weekLabel") ?? isoWeekLabel(),
      note: str(fd, "note"),
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "RejectionReasonEntry",
    action: "CREATE",
    summary: `Afwijzingsreden geregistreerd: ${RejectionReason.label(reason)}. Dit is registratie na de eigen beoordeling van de recruiter; de applicatie wijst niemand af.`,
  });
  refresh(vacancyId);
}

export async function deleteRejectionReason(fd: FormData) {
  const user = await assertCan("vacancy.funnelActuals");
  const vacancyId = reqStr(fd, "vacancyId");
  const id = reqStr(fd, "id");
  await prisma.rejectionReasonEntry.delete({ where: { id } });
  await logChange({
    actor: user,
    vacancyId,
    entity: "RejectionReasonEntry",
    entityId: id,
    action: "DELETE",
    summary: "Afwijzingsregistratie verwijderd.",
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Beslissingen en acties
// ---------------------------------------------------------------------------

export async function saveDecisions(fd: FormData) {
  const user = await assertCan("vacancy.decisions");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "dec");

  const keep: string[] = [];
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const topic = row.get("topic");
    if (!topic) continue;
    const decision = row.get("decision");
    const status = decision ? "DECIDED" : (row.get("status") ?? "OPEN");
    const data = {
      vacancyId,
      topic,
      context: row.get("context"),
      decision,
      decidedBy: decision ? (row.get("decidedBy") ?? user.name) : null,
      decidedAt: decision ? new Date() : null,
      status,
      weekLabel: row.get("weekLabel") ?? isoWeekLabel(),
    };
    const id = row.get("id");
    if (id) {
      const existing = await prisma.decision.findUnique({ where: { id } });
      await prisma.decision.update({
        where: { id },
        data: {
          ...data,
          decidedAt: decision ? (existing?.decidedAt ?? new Date()) : null,
        },
      });
      keep.push(id);
    } else {
      const created = await prisma.decision.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.decision.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "Decision",
    action: "UPDATE",
    summary: `Beslissingen bijgewerkt (${keep.length}).`,
  });
  refresh(vacancyId);
}

export async function saveActionItems(fd: FormData) {
  const user = await assertCan("vacancy.decisions");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "act");

  const keep: string[] = [];
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const action = row.get("action");
    if (!action) continue;
    const status = row.get("status") ?? "OPEN";
    const data = {
      vacancyId,
      action,
      owner: row.get("owner"),
      deadline: toDate(row.get("deadline")),
      expectedResult: row.get("expectedResult"),
      status,
      weekLabel: row.get("weekLabel") ?? isoWeekLabel(),
      completedAt: status === "DONE" ? new Date() : null,
    };
    const id = row.get("id");
    if (id) {
      const existing = await prisma.actionItem.findUnique({ where: { id } });
      await prisma.actionItem.update({
        where: { id },
        data: {
          ...data,
          completedAt:
            status === "DONE" ? (existing?.completedAt ?? new Date()) : null,
        },
      });
      keep.push(id);
    } else {
      const created = await prisma.actionItem.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.actionItem.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "ActionItem",
    action: "UPDATE",
    summary: `Acties bijgewerkt (${keep.length}).`,
  });
  refresh(vacancyId);
}

/** Snel één actie afronden vanuit het maandagdashboard. */
export async function completeAction(fd: FormData) {
  const user = await assertCan("vacancy.decisions");
  const id = reqStr(fd, "id");
  const item = await prisma.actionItem.update({
    where: { id },
    data: { status: "DONE", completedAt: new Date() },
  });
  await logChange({
    actor: user,
    vacancyId: item.vacancyId,
    entity: "ActionItem",
    entityId: id,
    action: "UPDATE",
    summary: `Actie afgerond: ${item.action}`,
  });
  refresh(item.vacancyId);
}

/** Legt een besluit vast vanuit het maandagdashboard. */
export async function recordDecision(fd: FormData) {
  const user = await assertCan("vacancy.decisions");
  const id = reqStr(fd, "id");
  const decision = reqStr(fd, "decision", "Besluit");

  const item = await prisma.decision.update({
    where: { id },
    data: {
      decision,
      decidedBy: user.name,
      decidedAt: new Date(),
      status: "DECIDED",
    },
  });

  await logChange({
    actor: user,
    vacancyId: item.vacancyId,
    entity: "Decision",
    entityId: id,
    action: "UPDATE",
    summary: `Besluit vastgelegd bij "${item.topic}": ${decision}`,
  });
  refresh(item.vacancyId);
}

/** Voegt een actie toe vanuit de maandagreview (commitments komende week). */
export async function addActionFromReview(fd: FormData) {
  const user = await assertCan("vacancy.decisions");
  const vacancyId = reqStr(fd, "vacancyId");

  await prisma.actionItem.create({
    data: {
      vacancyId,
      action: reqStr(fd, "action", "Actie"),
      owner: str(fd, "owner"),
      deadline: date(fd, "deadline"),
      expectedResult: str(fd, "expectedResult"),
      status: "OPEN",
      weekLabel: isoWeekLabel(),
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "ActionItem",
    action: "CREATE",
    summary: "Commitment vastgelegd in de maandagreview.",
  });
  refresh(vacancyId);
}

function toDate(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
