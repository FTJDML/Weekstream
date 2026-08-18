import { prisma } from "./db";
import type { SessionUser } from "./auth";

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "GENERATE"
  | "APPROVE"
  | "LOCK"
  | "UNLOCK"
  | "STATUS";

export async function logChange(opts: {
  actor: SessionUser | null;
  vacancyId?: string | null;
  entity: string;
  entityId?: string | null;
  action: AuditAction;
  summary: string;
  details?: unknown;
}) {
  await prisma.changeLog.create({
    data: {
      vacancyId: opts.vacancyId ?? null,
      actorId: opts.actor?.id ?? null,
      actorName: opts.actor?.name ?? "Systeem",
      entity: opts.entity,
      entityId: opts.entityId ?? null,
      action: opts.action,
      summary: opts.summary,
      details: opts.details ? JSON.stringify(opts.details) : null,
    },
  });
}
