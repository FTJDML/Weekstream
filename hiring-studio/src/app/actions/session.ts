"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { SESSION_COOKIE } from "@/lib/auth";
import { prisma } from "@/lib/db";

/**
 * Demo-rolwissel. In een productieopzet wordt dit vervangen door echte
 * authenticatie (bv. Entra ID); de rechtencontrole in `lib/auth.ts` blijft dan
 * ongewijzigd.
 */
export async function switchUser(formData: FormData) {
  const userId = String(formData.get("userId") ?? "");
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  const store = await cookies();
  store.set(SESSION_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath("/", "layout");
}
