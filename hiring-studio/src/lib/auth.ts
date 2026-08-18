import { cookies } from "next/headers";
import { prisma } from "./db";
import { Role } from "./enums";

/**
 * Prototype-authenticatie.
 *
 * Er is bewust GEEN wachtwoord- of SSO-flow in de MVP: de sessie bestaat uit
 * één cookie met het user-id ("demo user switch"). De rechtencontrole zelf
 * (`can`, `assertCan`) is echter volwaardig en server-side, zodat de
 * autorisatielaag ongewijzigd kan blijven wanneer later echte auth (Entra ID /
 * Supabase Auth) wordt aangesloten — alleen `getCurrentUser()` verandert dan.
 */

export const SESSION_COOKIE = "hs_user";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: (typeof Role.values)[number];
  jobTitle: string | null;
};

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const id = store.get(SESSION_COOKIE)?.value;

  const user = id
    ? await prisma.user.findFirst({ where: { id, active: true } })
    : await prisma.user.findFirst({
        where: { active: true, role: "ADMIN" },
        orderBy: { createdAt: "asc" },
      });

  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as SessionUser["role"],
    jobTitle: user.jobTitle,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error(
      "Geen actieve gebruiker gevonden. Voer `npm run db:seed` uit om demo-gebruikers aan te maken.",
    );
  }
  return user;
}

// ---------------------------------------------------------------------------
// Rechten
// ---------------------------------------------------------------------------

export const PERMISSIONS = {
  "vacancy.create": ["ADMIN", "DCS", "RECRUITER", "VP"],
  "vacancy.editNeed": ["ADMIN", "DCS", "VP"],
  "vacancy.editProfile": ["ADMIN", "DCS"],
  "vacancy.editApproach": ["ADMIN", "RECRUITER"],
  "vacancy.editText": ["ADMIN", "RECRUITER", "DCS"],
  "vacancy.generateText": ["ADMIN", "RECRUITER", "DCS"],
  "vacancy.approveText": ["ADMIN", "RECRUITER"],
  "vacancy.lockText": ["ADMIN", "RECRUITER"],
  "vacancy.editStrategy": ["ADMIN", "RECRUITER"],
  "vacancy.approveStrategy": ["ADMIN", "RECRUITER"],
  "vacancy.approveContent": ["ADMIN", "DCS"],
  "vacancy.approvePriorityP1": ["VP", "ADMIN"],
  "vacancy.setStatus": ["ADMIN", "RECRUITER", "DCS", "VP"],
  "vacancy.weeklyUpdate": ["ADMIN", "RECRUITER"],
  "vacancy.funnelActuals": ["ADMIN", "RECRUITER"],
  "vacancy.decisions": ["ADMIN", "RECRUITER", "DCS", "VP"],
  "library.manage": ["ADMIN"],
  "settings.manage": ["ADMIN"],
  "users.manage": ["ADMIN"],
  "reports.view": ["ADMIN", "VP", "RECRUITER", "DCS"],
} as const;

export type Permission = keyof typeof PERMISSIONS;

export function can(
  user: Pick<SessionUser, "role"> | null,
  permission: Permission,
): boolean {
  if (!user) return false;
  return (PERMISSIONS[permission] as readonly string[]).includes(user.role);
}

export async function assertCan(permission: Permission): Promise<SessionUser> {
  const user = await requireUser();
  if (!can(user, permission)) {
    throw new Error(
      `Geen rechten: rol ${Role.label(user.role)} mag "${permission}" niet uitvoeren.`,
    );
  }
  return user;
}
