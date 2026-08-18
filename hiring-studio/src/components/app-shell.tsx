import Link from "next/link";
import {
  BookText,
  CalendarCheck,
  LayoutDashboard,
  Briefcase,
  BarChart3,
  Settings,
} from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { Role } from "@/lib/enums";
import { switchUser } from "@/app/actions/session";
import { aiProviderInfo } from "@/lib/ai";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/vacatures", label: "Vacatures", icon: Briefcase },
  { href: "/maandagreview", label: "Maandagreview", icon: CalendarCheck },
  { href: "/tekstbibliotheek", label: "Tekstbibliotheek", icon: BookText },
  { href: "/rapportages", label: "Rapportages", icon: BarChart3 },
  { href: "/instellingen", label: "Instellingen", icon: Settings },
];

export async function AppShell({ children }: { children: React.ReactNode }) {
  const [user, users] = await Promise.all([
    getCurrentUser(),
    prisma.user.findMany({ where: { active: true }, orderBy: { role: "asc" } }),
  ]);
  const ai = aiProviderInfo();

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-screen bg-muted/20">
        <aside className="hidden w-64 shrink-0 flex-col border-r bg-background lg:flex">
          <div className="border-b p-5">
            <Link href="/" className="block">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                CGI Retail
              </p>
              <p className="text-lg font-semibold leading-tight">
                Hiring Studio
              </p>
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">
              Retail &amp; Consumer Services Nederland
            </p>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-accent hover:text-foreground"
              >
                <item.icon className="h-4 w-4 text-muted-foreground" />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="space-y-3 border-t p-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Ingelogd als (demo)
              </p>
              <form action={switchUser} className="flex flex-col gap-2">
                <Select
                  name="userId"
                  defaultValue={user?.id ?? ""}
                  aria-label="Wissel van gebruiker"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {Role.label(u.role)}
                    </option>
                  ))}
                </Select>
                <Button type="submit" size="sm" variant="secondary">
                  Wissel rol
                </Button>
              </form>
              {user && (
                <p className="pt-1 text-xs text-muted-foreground">
                  {user.jobTitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 border-t pt-3">
              <span className="text-xs text-muted-foreground">AI-provider</span>
              <Badge variant={ai.available && ai.name !== "mock" ? "success" : "warning"}>
                {ai.name === "mock" ? "Mock" : (ai.model ?? ai.name)}
              </Badge>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center gap-3 border-b bg-background px-6 py-3 lg:hidden">
            <Link href="/" className="font-semibold">
              CGI Retail Hiring Studio
            </Link>
            <nav className="flex flex-wrap gap-1">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-md px-2 py-1 text-xs font-medium hover:bg-accent"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </header>
          <main className="min-w-0 flex-1 p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </TooltipProvider>
  );
}
