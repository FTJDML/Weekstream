import { notFound } from "next/navigation";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { getVacancyFull, healthFor } from "@/lib/vacancy";
import { getCurrentUser, can } from "@/lib/auth";
import { moduleProgress } from "@/lib/readiness";
import { setVacancyStatus } from "@/app/actions/vacancy";
import {
  VacancyTabNav,
  isVacancyTab,
  type VacancyTabId,
} from "@/components/vacancy/tab-nav";
import { SummaryPanel } from "@/components/vacancy/summary-panel";
import { TabOverview } from "@/components/vacancy/tab-overview";
import { TabNeed } from "@/components/vacancy/tab-need";
import { TabProfile } from "@/components/vacancy/tab-profile";
import { TabApproach } from "@/components/vacancy/tab-approach";
import { TabVacancyText } from "@/components/vacancy/tab-text";
import { TabStrategy } from "@/components/vacancy/tab-strategy";
import { TabLinkedIn } from "@/components/vacancy/tab-linkedin";
import { TabWeekly } from "@/components/vacancy/tab-weekly";
import { TabApprovals } from "@/components/vacancy/tab-approvals";
import { PriorityBadge, HealthBadge, StatusBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { VacancyStatus } from "@/lib/enums";

/** Eerste waarde van een searchParam. */
function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function VacancyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const rawTab = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab: VacancyTabId = isVacancyTab(rawTab) ? rawTab : "overzicht";

  const [vacancy, user] = await Promise.all([getVacancyFull(id), getCurrentUser()]);
  if (!vacancy) notFound();

  const health = await healthFor(vacancy);
  const mp = moduleProgress(vacancy);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge level={vacancy.priority?.level} />
              <HealthBadge health={health.health} />
              <StatusBadge status={vacancy.status} />
              <span className="text-xs text-muted-foreground">
                {vacancy.internalId}
              </span>
            </div>
            <h1 className="mt-2">{vacancy.publicTitle}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {[
                vacancy.businessUnit,
                vacancy.need?.location,
                vacancy.hiringManager?.name
                  ? `HM: ${vacancy.hiringManager.name}`
                  : null,
                vacancy.recruiter?.name
                  ? `Recruiter: ${vacancy.recruiter.name}`
                  : "Geen recruiter toegewezen",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            {vacancy.atsVacancyUrl && (
              <Button asChild variant="ghost" size="sm">
                <a href={vacancy.atsVacancyUrl} target="_blank" rel="noreferrer">
                  ATS <ExternalLink />
                </a>
              </Button>
            )}
            {vacancy.linkedInJobUrl && (
              <Button asChild variant="ghost" size="sm">
                <a href={vacancy.linkedInJobUrl} target="_blank" rel="noreferrer">
                  LinkedIn <ExternalLink />
                </a>
              </Button>
            )}
            {can(user, "vacancy.setStatus") && (
              <form action={setVacancyStatus} className="flex items-end gap-2">
                <input type="hidden" name="vacancyId" value={vacancy.id} />
                <div className="space-y-1">
                  <label
                    htmlFor="status"
                    className="block text-xs text-muted-foreground"
                  >
                    Status
                  </label>
                  <Select
                    id="status"
                    name="status"
                    defaultValue={vacancy.status}
                    options={VacancyStatus.options}
                    className="w-56"
                  />
                </div>
                <Button type="submit" variant="secondary" size="sm">
                  Bijwerken
                </Button>
              </form>
            )}
          </div>
        </div>

        <VacancyTabNav
          vacancyId={vacancy.id}
          active={tab}
          progress={{
            vacaturebehoefte: mp.need,
            kandidaatprofiel: mp.profile,
            recruitmentaanpak: mp.approach,
            vacaturetekst: mp.text,
            recruitmentstrategie: mp.strategy,
            "linkedin-strategie": mp.linkedin,
            "weekly-execution": mp.weekly,
          }}
        />
      </div>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          {tab === "overzicht" && <TabOverview vacancy={vacancy} />}
          {tab === "vacaturebehoefte" && <TabNeed vacancy={vacancy} user={user} />}
          {tab === "kandidaatprofiel" && (
            <TabProfile vacancy={vacancy} user={user} />
          )}
          {tab === "recruitmentaanpak" && (
            <TabApproach vacancy={vacancy} user={user} />
          )}
          {tab === "vacaturetekst" && (
            <TabVacancyText
              vacancy={vacancy}
              user={user}
              language={one(sp.lang) === "EN" ? "EN" : "NL"}
              selectedBlockKey={one(sp.block)}
            />
          )}
          {tab === "recruitmentstrategie" && (
            <TabStrategy vacancy={vacancy} user={user} />
          )}
          {tab === "linkedin-strategie" && (
            <TabLinkedIn vacancy={vacancy} user={user} />
          )}
          {tab === "weekly-execution" && <TabWeekly vacancy={vacancy} user={user} />}
          {tab === "goedkeuringen" && (
            <TabApprovals vacancy={vacancy} user={user} />
          )}
        </div>

        <aside className="2xl:sticky 2xl:top-6 2xl:self-start">
          <SummaryPanel vacancy={vacancy} health={health} />
          <p className="mt-3 text-xs text-muted-foreground">
            <Link href="/maandagreview" className="hover:underline">
              Naar maandagreview
            </Link>
          </p>
        </aside>
      </div>
    </div>
  );
}
