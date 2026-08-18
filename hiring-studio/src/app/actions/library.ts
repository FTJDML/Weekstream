"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { assertCan } from "@/lib/auth";
import { logChange } from "@/lib/audit";
import { bool, date, reqStr, str } from "@/lib/forms";

/**
 * Standaardtekstblokken zijn beheerd content: alleen een beheerder mag ze
 * wijzigen, en de inhoudelijke tekst bevat nooit HTML. De exportlaag
 * (kanaalvariant of website-export) voegt opmaak toe.
 */

function refresh() {
  revalidatePath("/tekstbibliotheek");
  revalidatePath("/");
}

function assertNoHtml(value: string | null, label: string) {
  if (value && /<\/?[a-z][\s\S]*>/i.test(value)) {
    throw new Error(
      `${label} bevat HTML. Sla platte tekst op; opmaak wordt bij export toegevoegd.`,
    );
  }
}

export async function saveStandardBlock(fd: FormData) {
  const user = await assertCan("library.manage");
  const id = str(fd, "id");

  const contentNl = str(fd, "contentNl");
  const contentEn = str(fd, "contentEn");
  const shortContentNl = str(fd, "shortContentNl");
  const shortContentEn = str(fd, "shortContentEn");

  assertNoHtml(contentNl, "Nederlandse versie");
  assertNoHtml(contentEn, "Engelse versie");
  assertNoHtml(shortContentNl, "Korte Nederlandse versie");
  assertNoHtml(shortContentEn, "Korte Engelse versie");

  const allowedChannels = fd.getAll("allowedChannels").map(String);

  const data = {
    name: reqStr(fd, "name", "Naam"),
    category: reqStr(fd, "category", "Categorie"),
    contentNl,
    contentEn,
    shortContentNl,
    shortContentEn,
    validFrom: date(fd, "validFrom"),
    validTo: date(fd, "validTo"),
    owner: str(fd, "owner"),
    allowedChannels: JSON.stringify(allowedChannels),
    active: bool(fd, "active"),
    adminOnly: true,
  };

  if (id) {
    const before = await prisma.standardTextBlock.findUnique({ where: { id } });
    const contentChanged =
      before &&
      (before.contentNl !== contentNl ||
        before.contentEn !== contentEn ||
        before.shortContentNl !== shortContentNl ||
        before.shortContentEn !== shortContentEn);

    await prisma.standardTextBlock.update({
      where: { id },
      data: {
        ...data,
        // Versienummer loopt alleen op bij een inhoudelijke wijziging.
        version: contentChanged ? (before!.version ?? 1) + 1 : before?.version,
      },
    });

    await logChange({
      actor: user,
      entity: "StandardTextBlock",
      entityId: id,
      action: "UPDATE",
      summary: `Standaardtekst "${data.name}" bijgewerkt${contentChanged ? ` naar versie ${(before!.version ?? 1) + 1}` : ""}.`,
    });
  } else {
    const blockId = reqStr(fd, "blockId", "Blok-ID");
    const created = await prisma.standardTextBlock.create({
      data: { ...data, blockId, version: 1 },
    });
    await logChange({
      actor: user,
      entity: "StandardTextBlock",
      entityId: created.id,
      action: "CREATE",
      summary: `Standaardtekst "${data.name}" (${blockId}) aangemaakt.`,
    });
  }

  refresh();
}

export async function toggleStandardBlock(fd: FormData) {
  const user = await assertCan("library.manage");
  const id = reqStr(fd, "id");
  const block = await prisma.standardTextBlock.findUnique({ where: { id } });
  if (!block) throw new Error("Standaardtekst niet gevonden.");

  await prisma.standardTextBlock.update({
    where: { id },
    data: { active: !block.active },
  });

  await logChange({
    actor: user,
    entity: "StandardTextBlock",
    entityId: id,
    action: "UPDATE",
    summary: `Standaardtekst "${block.name}" op ${block.active ? "inactief" : "actief"} gezet.`,
  });
  refresh();
}

export async function deleteStandardBlock(fd: FormData) {
  const user = await assertCan("library.manage");
  const id = reqStr(fd, "id");

  const inUse = await prisma.vacancyTextBlock.count({
    where: { standardBlockId: id },
  });
  if (inUse > 0) {
    throw new Error(
      `Deze standaardtekst is in gebruik bij ${inUse} vacaturetekstblok(ken). Zet hem op inactief in plaats van verwijderen.`,
    );
  }

  const block = await prisma.standardTextBlock.findUnique({ where: { id } });
  await prisma.standardTextBlock.delete({ where: { id } });

  await logChange({
    actor: user,
    entity: "StandardTextBlock",
    entityId: id,
    action: "DELETE",
    summary: `Standaardtekst "${block?.name ?? id}" verwijderd.`,
  });
  refresh();
}
