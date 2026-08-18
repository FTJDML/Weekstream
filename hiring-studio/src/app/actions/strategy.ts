"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertCan } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import {
  bool,
  date,
  int,
  reqEnum,
  reqStr,
  rowBool,
  rowInt,
  rows,
  str,
} from "@/lib/forms";
import { ContentLanguage } from "@/lib/enums";
import { getVacancyFull } from "@/lib/vacancy";
import { getSettings } from "@/lib/settings";
import { backCalculateFunnel } from "@/lib/funnel";
import { generateRecruitmentStrategy } from "@/lib/ai/services/recruitmentStrategy";
import { generateLinkedInStrategy } from "@/lib/ai/services/linkedinStrategy";
import { generateRecruiterScript } from "@/lib/ai/services/recruiterScript";

function refresh(id: string) {
  revalidatePath(`/vacatures/${id}`);
  revalidatePath("/");
  revalidatePath("/maandagreview");
}

// ---------------------------------------------------------------------------
// Recruitmentstrategie genereren
// ---------------------------------------------------------------------------

export async function generateStrategy(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "NL");

  const vacancy = await getVacancyFull(vacancyId);
  if (!vacancy) throw new Error("Vacature niet gevonden.");

  const priorityDefault = await prisma.priorityDefault.findUnique({
    where: { level: vacancy.priority?.level ?? "P3_STANDARD" },
  });

  const res = await generateRecruitmentStrategy(vacancy, {
    language,
    priorityDefault,
  });
  const d = res.data;

  const strategy = await prisma.recruitmentStrategy.upsert({
    where: { vacancyId },
    create: {
      vacancyId,
      ...d.strategyCard,
      marketRisk: d.riskPlan.marketRisk,
      processRisk: d.riskPlan.processRisk,
      candidateRisk: d.riskPlan.candidateRisk,
      firstCriterionToRevisit: d.riskPlan.firstCriterionToRevisit,
      alternativeSector: d.riskPlan.alternativeSector,
      alternativeTitle: d.riskPlan.alternativeTitle,
      extraChannel: d.riskPlan.extraChannel,
      status: "GENERATED",
      warnings: JSON.stringify(d.warnings),
      generatedAt: new Date(),
    },
    update: {
      ...d.strategyCard,
      marketRisk: d.riskPlan.marketRisk,
      processRisk: d.riskPlan.processRisk,
      candidateRisk: d.riskPlan.candidateRisk,
      firstCriterionToRevisit: d.riskPlan.firstCriterionToRevisit,
      alternativeSector: d.riskPlan.alternativeSector,
      alternativeTitle: d.riskPlan.alternativeTitle,
      extraChannel: d.riskPlan.extraChannel,
      status: "GENERATED",
      warnings: JSON.stringify(d.warnings),
      generatedAt: new Date(),
      approvedById: null,
      approvedAt: null,
    },
  });

  // Persona's opnieuw opbouwen; ze zijn volledig AI-output en worden per
  // persona goedgekeurd door de recruiter.
  await prisma.talentPersona.deleteMany({ where: { strategyId: strategy.id } });
  await prisma.talentPersona.createMany({
    data: d.personas.map((p, i) => ({
      strategyId: strategy.id,
      kind: p.kind,
      name: p.name,
      titles: p.titles.join(", "),
      employers: p.employers.join(", "),
      experience: p.experience,
      coreSkills: p.coreSkills.join(", "),
      switchMotivation: p.switchMotivation,
      cgiProposition: p.cgiProposition,
      transferableSkills: p.transferableSkills,
      mayLack: p.mayLack,
      learnableFast: p.learnableFast,
      whySuccessful: p.whySuccessful,
      aiSuggested: true,
      approved: false,
      sortOrder: i,
    })),
  });

  // Kanaalstrategie terugschrijven naar de bestaande kanalen (geen dubbele
  // invoer): alleen lege velden worden gevuld.
  for (const plan of d.channelPlan) {
    const channel = vacancy.channels.find(
      (c) =>
        (c.customName ?? "").toLowerCase() === plan.channel.toLowerCase() ||
        c.channel.toLowerCase().includes(plan.channel.toLowerCase().slice(0, 6)),
    );
    if (!channel) continue;
    await prisma.recruitmentChannel.update({
      where: { id: channel.id },
      data: {
        targetPersona: channel.targetPersona ?? plan.targetPersona,
        purpose: channel.purpose ?? plan.purpose,
        weeklyActivity: channel.weeklyActivity ?? plan.weeklyActivity,
        owner: channel.owner ?? plan.owner,
        keyMessage: channel.keyMessage ?? plan.keyMessage,
        stopAdjustScaleRule:
          channel.stopAdjustScaleRule ?? plan.stopAdjustScaleRule,
      },
    });
  }

  // Wekelijkse activiteiten voorstellen wanneer die nog niet bestaan.
  const existingActivities = await prisma.weeklyActivityTarget.count({
    where: { vacancyId },
  });
  if (existingActivities === 0) {
    await prisma.weeklyActivityTarget.createMany({
      data: d.weeklyActivities.map((a, i) => ({
        vacancyId,
        activity: a.activity,
        targetPerWeek: a.targetPerWeek,
        owner: a.owner || vacancy.recruiter?.name || null,
        note: a.note,
        sortOrder: i,
      })),
    });
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "RecruitmentStrategy",
    action: "GENERATE",
    summary: `Recruitmentstrategie gegenereerd met ${d.personas.length} talentpersona's via ${
      res.meta.mocked ? "mock-AI" : `${res.meta.provider} (${res.meta.model})`
    }.`,
    details: { warnings: d.warnings, meta: res.meta },
  });

  refresh(vacancyId);
}

export async function saveStrategyCard(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");

  const data = {
    roleCore: str(fd, "roleCore"),
    idealCandidate: str(fd, "idealCandidate"),
    minimumAcceptable: str(fd, "minimumAcceptable"),
    keyLanguageRequirement: str(fd, "keyLanguageRequirement"),
    workRightPolicy: str(fd, "workRightPolicy"),
    locationExpectation: str(fd, "locationExpectation"),
    salaryRangeText: str(fd, "salaryRangeText"),
    biggestRisk: str(fd, "biggestRisk"),
    nextEvaluationDate: date(fd, "nextEvaluationDate"),
    marketRisk: str(fd, "marketRisk"),
    processRisk: str(fd, "processRisk"),
    candidateRisk: str(fd, "candidateRisk"),
    firstCriterionToRevisit: str(fd, "firstCriterionToRevisit"),
    alternativeSector: str(fd, "alternativeSector"),
    alternativeTitle: str(fd, "alternativeTitle"),
    locationFlexPossible: bool(fd, "locationFlexPossible"),
    salaryFlexPossible: bool(fd, "salaryFlexPossible"),
    startDateFlexPossible: bool(fd, "startDateFlexPossible"),
    extraChannel: str(fd, "extraChannel"),
    agencyOption: bool(fd, "agencyOption"),
    escalationDate: date(fd, "escalationDate"),
    escalationOwner: str(fd, "escalationOwner"),
  };

  await prisma.recruitmentStrategy.upsert({
    where: { vacancyId },
    create: { vacancyId, ...data, status: "EDITED" },
    update: { ...data, status: "EDITED" },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "RecruitmentStrategy",
    action: "UPDATE",
    summary: "Strategy Card en risico-/fallbackplan bijgewerkt.",
  });
  refresh(vacancyId);
}

export async function savePersona(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const personaId = reqStr(fd, "personaId");
  const approve = str(fd, "approve") === "true";

  await prisma.talentPersona.update({
    where: { id: personaId },
    data: {
      name: str(fd, "name") ?? undefined,
      titles: str(fd, "titles"),
      employers: str(fd, "employers"),
      experience: str(fd, "experience"),
      coreSkills: str(fd, "coreSkills"),
      switchMotivation: str(fd, "switchMotivation"),
      cgiProposition: str(fd, "cgiProposition"),
      transferableSkills: str(fd, "transferableSkills"),
      mayLack: str(fd, "mayLack"),
      learnableFast: str(fd, "learnableFast"),
      whySuccessful: str(fd, "whySuccessful"),
      ...(approve ? { approved: true, aiSuggested: false } : {}),
    },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "TalentPersona",
    entityId: personaId,
    action: approve ? "APPROVE" : "UPDATE",
    summary: approve
      ? "Talentpersona goedgekeurd."
      : "Talentpersona aangepast.",
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Wekelijkse activiteiten en funneldoelen
// ---------------------------------------------------------------------------

export async function saveWeeklyActivities(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "act");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const activity = row.get("activity");
    if (!activity) continue;
    const data = {
      vacancyId,
      activity,
      targetPerWeek: rowInt(row, "targetPerWeek") ?? 0,
      owner: row.get("owner"),
      note: row.get("note"),
      sortOrder: order++,
    };
    const id = row.get("id");
    if (id) {
      await prisma.weeklyActivityTarget.update({ where: { id }, data });
      keep.push(id);
    } else {
      const created = await prisma.weeklyActivityTarget.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.weeklyActivityTarget.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "WeeklyActivityTarget",
    action: "UPDATE",
    summary: `Wekelijkse activiteiten bijgewerkt (${keep.length}).`,
  });
  refresh(vacancyId);
}

/** Rekent de funneldoelen terug vanaf het gewenste aantal hires. */
export async function recalculateFunnelTargets(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const settings = await getSettings();

  const vacancy = await prisma.vacancy.findUnique({
    where: { id: vacancyId },
    include: { need: true, funnelTargets: true },
  });
  if (!vacancy) throw new Error("Vacature niet gevonden.");

  const hires = int(fd, "hires") ?? vacancy.need?.hires ?? 1;
  const inboundShare = int(fd, "inboundSharePct") ?? 30;

  // Conversiepercentages uit het formulier overschrijven de standaardwaarden.
  const conversions = { ...settings.defaultConversions };
  for (const [key] of Object.entries(settings.defaultConversions)) {
    const v = int(fd, `conv.${key}`);
    if (v !== null) conversions[key] = v;
  }

  const targets = backCalculateFunnel(hires, conversions, inboundShare);
  let order = 0;
  for (const [stage, target] of Object.entries(targets)) {
    const sortOrder = order++;
    await prisma.funnelTarget.upsert({
      where: { vacancyId_stage: { vacancyId, stage } },
      create: { vacancyId, stage, target, sortOrder },
      update: { target, sortOrder },
    });
  }

  await prisma.appSetting.upsert({
    where: { key: `funnel.conversions.${vacancyId}` },
    create: {
      key: `funnel.conversions.${vacancyId}`,
      category: "FUNNEL",
      label: "Conversiepercentages per vacature",
      value: JSON.stringify({ conversions, inboundShare, hires }),
    },
    update: { value: JSON.stringify({ conversions, inboundShare, hires }) },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "FunnelTarget",
    action: "UPDATE",
    summary: `Funneldoelen teruggerekend vanaf ${hires} hire(s), ${inboundShare}% instroom via inbound.`,
    details: { conversions },
  });
  refresh(vacancyId);
}

export async function saveFunnelTargets(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "ft");

  for (const row of items) {
    const stage = row.get("stage");
    const target = rowInt(row, "target");
    if (!stage || target === null) continue;
    await prisma.funnelTarget.upsert({
      where: { vacancyId_stage: { vacancyId, stage } },
      create: { vacancyId, stage, target },
      update: { target },
    });
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "FunnelTarget",
    action: "UPDATE",
    summary: "Funneldoelen handmatig aangepast.",
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// Interviewproces, gespreksleidraad en scorecard
// ---------------------------------------------------------------------------

export async function generateScript(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "NL");
  const minutes = int(fd, "minutes") ?? 30;

  const vacancy = await getVacancyFull(vacancyId);
  if (!vacancy) throw new Error("Vacature niet gevonden.");

  const res = await generateRecruiterScript(vacancy, { language, minutes });
  const d = res.data;

  await prisma.recruiterScript.upsert({
    where: { vacancyId },
    create: {
      vacancyId,
      payload: JSON.stringify(d),
      status: "GENERATED",
      warnings: JSON.stringify(d.warnings),
      generatedAt: new Date(),
    },
    update: {
      payload: JSON.stringify(d),
      status: "GENERATED",
      warnings: JSON.stringify(d.warnings),
      generatedAt: new Date(),
    },
  });

  // Scorecardcriteria zijn handmatige registratievelden voor de recruiter:
  // geen gewichten, geen automatische totaalscore.
  await prisma.scorecardCriterion.deleteMany({ where: { vacancyId } });
  await prisma.scorecardCriterion.createMany({
    data: d.scorecardCriteria.map((c, i) => ({
      vacancyId,
      criterion: c.criterion,
      origin: c.origin,
      sortOrder: i,
    })),
  });

  // Interviewvragen koppelen aan de recruiterscreen-fase.
  const screen =
    vacancy.interviewStages.find((s) => /screen/i.test(s.name)) ??
    (await prisma.interviewStage.create({
      data: {
        vacancyId,
        name: "Recruiterscreen",
        durationMinutes: minutes,
        owner: vacancy.recruiter?.name ?? null,
        goal: "Praktische aansluiting, relevante ervaring en motivatie.",
        sortOrder: 0,
      },
    }));

  await prisma.interviewQuestion.deleteMany({ where: { stageId: screen.id } });
  let qOrder = 0;
  for (const section of d.sections) {
    for (const q of section.questions) {
      await prisma.interviewQuestion.create({
        data: {
          stageId: screen.id,
          question: q.question,
          rationale: q.rationale,
          language: q.language,
          derivedFrom: q.derivedFrom,
          aiSuggested: true,
          sortOrder: qOrder++,
        },
      });
    }
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "RecruiterScript",
    action: "GENERATE",
    summary: `Recruiter-gespreksleidraad van circa ${d.totalMinutes} minuten gegenereerd (${qOrder} vragen, ${d.scorecardCriteria.length} scorecardcriteria) via ${
      res.meta.mocked ? "mock-AI" : `${res.meta.provider} (${res.meta.model})`
    }.`,
    details: { warnings: d.warnings, meta: res.meta },
  });
  refresh(vacancyId);
}

export async function saveInterviewStages(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "stage");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const name = row.get("name");
    if (!name) continue;
    const data = {
      vacancyId,
      name,
      owner: row.get("owner"),
      durationMinutes: rowInt(row, "durationMinutes"),
      goal: row.get("goal"),
      sortOrder: order++,
    };
    const id = row.get("id");
    if (id) {
      await prisma.interviewStage.update({ where: { id }, data });
      keep.push(id);
    } else {
      const created = await prisma.interviewStage.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.interviewStage.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "InterviewStage",
    action: "UPDATE",
    summary: `Interviewproces vastgelegd (${keep.length} fasen).`,
  });
  refresh(vacancyId);
}

export async function saveScorecard(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const items = rows(fd, "sc");

  const keep: string[] = [];
  let order = 0;
  for (const row of items) {
    if (rowBool(row, "__deleted")) continue;
    const criterion = row.get("criterion");
    if (!criterion) continue;
    const data = {
      vacancyId,
      criterion,
      origin: row.get("origin"),
      sortOrder: order++,
    };
    const id = row.get("id");
    if (id) {
      await prisma.scorecardCriterion.update({ where: { id }, data });
      keep.push(id);
    } else {
      const created = await prisma.scorecardCriterion.create({ data });
      keep.push(created.id);
    }
  }
  await prisma.scorecardCriterion.deleteMany({
    where: { vacancyId, id: { notIn: keep.length ? keep : ["__none__"] } },
  });

  await logChange({
    actor: user,
    vacancyId,
    entity: "ScorecardCriterion",
    action: "UPDATE",
    summary: `Scorecardcriteria bijgewerkt (${keep.length}). De applicatie berekent geen totaalscore en geeft geen advies.`,
  });
  refresh(vacancyId);
}

// ---------------------------------------------------------------------------
// LinkedIn-strategie
// ---------------------------------------------------------------------------

export async function generateLinkedIn(fd: FormData) {
  const user = await assertCan("vacancy.editStrategy");
  const vacancyId = reqStr(fd, "vacancyId");
  const language = reqEnum(fd, "language", ContentLanguage.values, "NL");

  const vacancy = await getVacancyFull(vacancyId);
  if (!vacancy) throw new Error("Vacature niet gevonden.");

  const res = await generateLinkedInStrategy(vacancy, { language });
  const d = res.data;

  await prisma.linkedInStrategy.upsert({
    where: { vacancyId },
    create: {
      vacancyId,
      payload: JSON.stringify(d),
      status: "GENERATED",
      warnings: JSON.stringify(d.warnings),
      generatedAt: new Date(),
    },
    update: {
      payload: JSON.stringify(d),
      status: "GENERATED",
      warnings: JSON.stringify(d.warnings),
      generatedAt: new Date(),
      approvedById: null,
      approvedAt: null,
    },
  });

  // AI-voorgestelde titels komen als losse suggesties in de aanpak terecht en
  // moeten daar expliciet worden goedgekeurd.
  const existingTitles = new Set(
    vacancy.jobTitles.map((t) => t.title.toLowerCase()),
  );
  let order = vacancy.jobTitles.length;
  for (const title of d.suggestedExtraTitles) {
    if (existingTitles.has(title.toLowerCase())) continue;
    await prisma.jobTitle.create({
      data: {
        vacancyId,
        title,
        kind: "ALTERNATIVE",
        aiSuggested: true,
        approved: false,
        sortOrder: order++,
      },
    });
  }

  await logChange({
    actor: user,
    vacancyId,
    entity: "LinkedInStrategy",
    action: "GENERATE",
    summary: `LinkedIn Recruiter-strategie gegenereerd met ${d.searches.length} zoekvarianten via ${
      res.meta.mocked ? "mock-AI" : `${res.meta.provider} (${res.meta.model})`
    }. ${d.suggestedExtraTitles.length} titelsuggestie(s) toegevoegd als AI-suggestie.`,
    details: { warnings: d.warnings, meta: res.meta },
  });
  refresh(vacancyId);
}
