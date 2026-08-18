"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertCan } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { bool, int, reqStr, rowBool, rowInt, rows, str } from "@/lib/forms";
import { Role } from "@/lib/enums";
import { DEFAULT_SETTINGS, getSettings, saveSettings } from "@/lib/settings";

function refresh() {
  revalidatePath("/instellingen");
  revalidatePath("/");
  revalidatePath("/maandagreview");
}

// ---------------------------------------------------------------------------
// Procesinstellingen
// ---------------------------------------------------------------------------

export async function saveProcessSettings(fd: FormData) {
  const user = await assertCan("settings.manage");
  const current = await getSettings();

  const day = str(fd, "weeklyUpdateDay");
  const next = {
    ...current,
    weeklyUpdateDay:
      day && ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].includes(day)
        ? (day as typeof current.weeklyUpdateDay)
        : current.weeklyUpdateDay,
    weeklyUpdateTime: str(fd, "weeklyUpdateTime") ?? current.weeklyUpdateTime,
    mondayReviewMinutes: int(fd, "mondayReviewMinutes") ?? current.mondayReviewMinutes,
    health: {
      staleUpdateDaysAtRisk:
        int(fd, "staleUpdateDaysAtRisk") ?? current.health.staleUpdateDaysAtRisk,
      staleUpdateDaysOffTrack:
        int(fd, "staleUpdateDaysOffTrack") ?? current.health.staleUpdateDaysOffTrack,
      qualifiedPerHireAtRisk:
        int(fd, "qualifiedPerHireAtRisk") ?? current.health.qualifiedPerHireAtRisk,
      startDateProximityDays:
        int(fd, "startDateProximityDays") ?? current.health.startDateProximityDays,
      overdueActionsAtRisk:
        int(fd, "overdueActionsAtRisk") ?? current.health.overdueActionsAtRisk,
      overdueActionsOffTrack:
        int(fd, "overdueActionsOffTrack") ?? current.health.overdueActionsOffTrack,
      funnelAttainmentAtRiskPct:
        int(fd, "funnelAttainmentAtRiskPct") ??
        current.health.funnelAttainmentAtRiskPct,
      funnelAttainmentOffTrackPct:
        int(fd, "funnelAttainmentOffTrackPct") ??
        current.health.funnelAttainmentOffTrackPct,
    },
    defaultConversions: { ...current.defaultConversions },
  };

  for (const key of Object.keys(current.defaultConversions)) {
    const v = int(fd, `conv.${key}`);
    if (v !== null) next.defaultConversions[key] = v;
  }

  await saveSettings(next);
  await logChange({
    actor: user,
    entity: "AppSetting",
    action: "UPDATE",
    summary: "Procesinstellingen bijgewerkt (deadlines, health-regels en conversies).",
  });
  refresh();
}

export async function resetProcessSettings() {
  const user = await assertCan("settings.manage");
  await saveSettings(DEFAULT_SETTINGS);
  await logChange({
    actor: user,
    entity: "AppSetting",
    action: "UPDATE",
    summary: "Procesinstellingen teruggezet naar de standaardwaarden.",
  });
  refresh();
}

// ---------------------------------------------------------------------------
// Prioriteitsstandaarden
// ---------------------------------------------------------------------------

export async function savePriorityDefaults(fd: FormData) {
  const user = await assertCan("settings.manage");
  const items = rows(fd, "pd");

  for (const row of items) {
    const level = row.get("level");
    if (!level) continue;
    const template = row.get("activityTemplate");

    // Het activiteitentemplate is JSON; ongeldige invoer weigeren we expliciet.
    if (template) {
      try {
        const parsed = JSON.parse(template);
        if (!Array.isArray(parsed))
          throw new Error("Template moet een JSON-array zijn.");
      } catch {
        throw new Error(
          `Het activiteitentemplate bij ${level} is geen geldige JSON-array. Voorbeeld: [{"activity":"Profielen beoordelen","targetPerWeek":40,"note":""}]`,
        );
      }
    }

    await prisma.priorityDefault.update({
      where: { level },
      data: {
        label: row.get("label") ?? level,
        description: row.get("description"),
        vpApprovalRequired: rowBool(row, "vpApprovalRequired"),
        activeSourcingFromDayOne: rowBool(row, "activeSourcingFromDayOne"),
        discussEveryMonday: rowBool(row, "discussEveryMonday"),
        midweekPulse: rowBool(row, "midweekPulse"),
        feedbackSlaHours: rowInt(row, "feedbackSlaHours") ?? 72,
        firstRecalibrationDays: rowInt(row, "firstRecalibrationDays") ?? 15,
        reviewCadence: row.get("reviewCadence") === "MONTHLY" ? "MONTHLY" : "WEEKLY",
        minPipelinePerHire: rowInt(row, "minPipelinePerHire") ?? 3,
        activityTemplate: template,
      },
    });
  }

  await logChange({
    actor: user,
    entity: "PriorityDefault",
    action: "UPDATE",
    summary: `Prioriteitsstandaarden bijgewerkt (${items.length} niveaus).`,
  });
  refresh();
}

// ---------------------------------------------------------------------------
// Keuzelijsten
// ---------------------------------------------------------------------------

export async function addPicklistOption(fd: FormData) {
  const user = await assertCan("settings.manage");
  const listKey = reqStr(fd, "listKey");
  const value = reqStr(fd, "value", "Waarde");

  const count = await prisma.picklistOption.count({ where: { listKey } });
  await prisma.picklistOption.upsert({
    where: { listKey_value: { listKey, value } },
    create: {
      listKey,
      value,
      labelNl: str(fd, "labelNl") ?? value,
      labelEn: str(fd, "labelEn"),
      sortOrder: count,
    },
    update: { active: true, labelNl: str(fd, "labelNl") ?? value },
  });

  await logChange({
    actor: user,
    entity: "PicklistOption",
    action: "CREATE",
    summary: `Keuzelijstoptie toegevoegd aan ${listKey}: ${value}.`,
  });
  refresh();
}

export async function togglePicklistOption(fd: FormData) {
  const user = await assertCan("settings.manage");
  const id = reqStr(fd, "id");
  const option = await prisma.picklistOption.findUnique({ where: { id } });
  if (!option) return;

  await prisma.picklistOption.update({
    where: { id },
    data: { active: !option.active },
  });
  await logChange({
    actor: user,
    entity: "PicklistOption",
    entityId: id,
    action: "UPDATE",
    summary: `Keuzelijstoptie "${option.value}" (${option.listKey}) op ${option.active ? "inactief" : "actief"} gezet.`,
  });
  refresh();
}

// ---------------------------------------------------------------------------
// Gebruikers en rechten
// ---------------------------------------------------------------------------

export async function saveUser(fd: FormData) {
  const admin = await assertCan("users.manage");
  const id = str(fd, "id");
  const role = str(fd, "role");
  if (!role || !(Role.values as readonly string[]).includes(role)) {
    throw new Error("Kies een geldige rol.");
  }

  const data = {
    name: reqStr(fd, "name", "Naam"),
    email: reqStr(fd, "email", "E-mailadres"),
    role,
    jobTitle: str(fd, "jobTitle"),
    active: bool(fd, "active"),
  };

  if (id) {
    const before = await prisma.user.findUnique({ where: { id } });
    // Er moet altijd minimaal één actieve beheerder overblijven, anders is de
    // applicatie niet meer beheerbaar.
    const losesAdmin =
      before?.role === "ADMIN" &&
      before.active &&
      (role !== "ADMIN" || !data.active);
    if (losesAdmin) {
      const activeAdmins = await prisma.user.count({
        where: { role: "ADMIN", active: true },
      });
      if (activeAdmins <= 1) {
        throw new Error(
          "Er moet minimaal één actieve beheerder blijven bestaan. Wijs eerst een andere beheerder aan.",
        );
      }
    }
    await prisma.user.update({ where: { id }, data });
    await logChange({
      actor: admin,
      entity: "User",
      entityId: id,
      action: "UPDATE",
      summary: `Gebruiker ${data.name} bijgewerkt (rol ${Role.label(role)}).`,
    });
  } else {
    const created = await prisma.user.create({ data });
    await logChange({
      actor: admin,
      entity: "User",
      entityId: created.id,
      action: "CREATE",
      summary: `Gebruiker ${data.name} aangemaakt met rol ${Role.label(role)}.`,
    });
  }
  refresh();
}

export async function toggleUser(fd: FormData) {
  const admin = await assertCan("users.manage");
  const id = reqStr(fd, "id");
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) return;

  if (target.active && target.role === "ADMIN") {
    const activeAdmins = await prisma.user.count({
      where: { role: "ADMIN", active: true },
    });
    if (activeAdmins <= 1) {
      throw new Error(
        "Er moet minimaal één actieve beheerder blijven bestaan.",
      );
    }
  }

  await prisma.user.update({ where: { id }, data: { active: !target.active } });
  await logChange({
    actor: admin,
    entity: "User",
    entityId: id,
    action: "UPDATE",
    summary: `Gebruiker ${target.name} op ${target.active ? "inactief" : "actief"} gezet.`,
  });
  refresh();
}
