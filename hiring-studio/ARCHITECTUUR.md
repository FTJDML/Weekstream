# Architectuurvoorstel — CGI Retail Hiring Studio

Dit is stap 1 van de oplevering: de gekozen stack, het datamodel, de
schermstructuur, de AI-integratie en de belangrijkste aannames. De overige
stappen (werkend prototype, AI-services, seeddata, documentatie) zijn in dit
repository uitgewerkt.

## 1. Gekozen stack

| Onderdeel | Keuze | Waarom |
| --- | --- | --- |
| Framework | Next.js 15 (App Router) | Server components houden data-ophalen en autorisatie server-side; server actions vervangen een aparte API-laag. |
| Taal | TypeScript (strict) | Vereist door de opdracht; voorkomt fouten in een datamodel met ~35 entiteiten. |
| UI | React 19, Tailwind CSS 3, shadcn/ui-conventies op Radix-primitives | Vereist door de opdracht. De primitives staan als eigen bestanden in `src/components/ui/` (dat is precies wat de shadcn-CLI ook genereert), zodat er geen externe registry nodig is bij installatie. |
| Database | Prisma ORM, SQLite in het prototype | Zie §2. De overstap naar PostgreSQL of Supabase is één regel. |
| Validatie | Zod | Voor de AI-responscontracten en voor enumvalidatie in formulieren. |
| Autorisatie | Eigen role-based laag (`src/lib/auth.ts`) | Server-side rechtencontrole per actie; de authenticatie zelf is in het prototype een rolwissel (zie §5). |
| AI | Eigen provider-abstractie met mock- en Anthropic-implementatie | Zie §4. |
| Audit logging | `ChangeLog`-entiteit, gevuld via `src/lib/audit.ts` | Elke mutatie en generatie is herleidbaar. |

### Waarom SQLite in het prototype

De opdracht noemt PostgreSQL of Supabase. Het prototype draait op SQLite zodat
het zonder database-infrastructuur werkt: `npm run setup` en je kunt demo geven.
De schema-keuzes zijn expliciet gemaakt om de migratie triviaal te houden:

- **provider omzetten** — `prisma/schema.prisma`: `provider = "postgresql"`.
- **geen native enums** — alle enums zijn `String`-kolommen. De waarden staan
  met Nederlandse labels én Zod-schema's in `src/lib/enums.ts`; validatie zit
  dus in de applicatielaag en werkt op elke provider.
- **geen scalar lists** — lijsten zijn child-tabellen, of JSON in een
  `String`-kolom (gelezen met `parseJson` uit `src/lib/utils.ts`).

## 2. Datamodel

Volledige definitie: `prisma/schema.prisma`. De aggregate root is `Vacancy`;
alles hangt daaraan met `onDelete: Cascade`.

```
User ─┬─ Vacancy(dcs) ─┐
      ├─ Vacancy(hiringManager)
      └─ Vacancy(recruiter)

Vacancy
├── VacancyNeed (1:1)          waarom, wanneer, voorwaarden
├── Priority (1:1)             P1–P4, reden, approver, herbeoordelingsdatum
├── PublicationConfig (1:1)    taal, tone, lengte, wat mag publiek
├── CandidateProfile (1:1)
│   ├── LanguageRequirement[]      taal, niveau, reden, publiek/intern
│   ├── CertificateRequirement[]
│   ├── MustHave[]                 max 5, afgedwongen in de actie
│   ├── Preference[]               max 5
│   └── Blocker[]                  harde blocker of reviewpunt, altijd intern
├── FunctionExpectation[]      max 5, bron voor pitch, rol, vragen, strategie
├── RoleAttractiveness (1:1)
├── RecruitmentChannel[]       kanaal, doel, eigenaar, evaluatiemoment, regel
├── TargetCompany[]            incl. accountconflict en AI-suggestievlag
├── JobTitle[]                 primair / alternatief / eerder
├── LinkedInInput (1:1)
├── VacancyTextBlock[]         per blok + taal; status, bron, lock, warnings
│   └── TextBlockVersion[]      versiehistorie per blok
├── ChannelVariant[]           website, LinkedIn-vacature, post, referral
├── RecruitmentStrategy (1:1)
│   └── TalentPersona[]         DIRECT / ADJACENT / POTENTIAL
├── LinkedInStrategy (1:1)     JSON-payload van de AI-output
├── RecruiterScript (1:1)      JSON-payload van de gespreksleidraad
├── InterviewStage[] → InterviewQuestion[]
├── ScorecardCriterion[]       handmatige registratie, geen totaalscore
├── WeeklyActivityTarget[]     activiteit + aantal per week
├── FunnelTarget[]             doel per stage (teruggerekend vanaf hires)
├── FunnelActual[]             handmatige registratie per stage per week
├── WeeklyUpdate[]             de vrijdagupdate
├── Decision[] / ActionItem[]  beslissingen en commitments
├── RejectionReasonEntry[]     alleen voor funnelanalyse
├── Approval[]                 per scope: inhoud, tekst, strategie, P1
└── ChangeLog[]                audit trail

Beheer (los van Vacancy)
├── StandardTextBlock[]        de CGI-tekstbibliotheek, met versienummer
├── PriorityDefault[]          standaardmotion per P-niveau
├── PicklistOption[]           keuzelijsten
└── AppSetting[]               procesinstellingen als JSON
```

De enums uit §19 van de opdracht (Visibility, Importance, Priority, Health,
Text source, Text status) staan één-op-één in `src/lib/enums.ts`.

## 3. Schermstructuur

Linkernavigatie met zes items; het vacaturedetail heeft negen tabs die elk een
server component zijn (de tab staat in de URL als `?tab=`, dus deelbaar).

```
/                       Dashboard    KPI's, filters, vacaturetabel
/vacatures              Vacatures    zelfde tabel, los overzicht
/vacatures/nieuw        Intakewizard 4 stappen, progressive disclosure
/vacatures/[id]?tab=…   Vacaturedetail
    overzicht               voortgang per module, pipeline, acties, blokstatus
    vacaturebehoefte        module 1 + prioriteitsmodel
    kandidaatprofiel        module 2 (A–H) met herhaalbare kaarten
    recruitmentaanpak       module 3 (kanalen, targetbedrijven, LinkedIn-input)
    vacaturetekst           module 4: driekolomseditor + varianten
    recruitmentstrategie    module 5: Strategy Pack deel 1–4
    linkedin-strategie      module 6
    weekly-execution        module 7: update, funnel, beslissingen, acties
    goedkeuringen           Definition of Ready, goedkeuringen, historie
/maandagreview          Maandagdashboard + automatisch gegenereerde agenda
/tekstbibliotheek       CGI-standaardteksten (alleen beheerder wijzigt)
/rapportages            Portfolio, funnel, afwijzingsredenen, AI-gebruik
/instellingen           Procesinstellingen, prioriteitsstandaarden, keuzelijsten,
                        gebruikers en rechtenmatrix
```

Rechts staat op elk vacaturetabblad dezelfde vaste samenvatting: prioriteit,
health met redenen, kerngegevens en de openstaande Definition of Ready-punten.

### Eén bron van waarheid

Informatie wordt één keer ingevoerd. Een functieverwachting voedt bijvoorbeeld
de pitch, "Jouw rol in ons team", "Hoe jij ons team versterkt", de
interviewvragen, de scorecard en de Strategy Card. De koppeling staat expliciet
in `BLOCK_SPECS` (`src/lib/enums.ts`): per tekstblok welke bronvelden het voedt.
Die index wordt omgekeerd gebruikt door `src/lib/stale.ts`: verandert een
bronveld, dan gaan de gekoppelde blokken naar status "opnieuw controleren" —
behalve vergrendelde blokken.

## 4. AI-integratie

```
UI (server component)
  └─ server action  (src/app/actions/*.ts)   rechtencontrole + audit log
       └─ service   (src/lib/ai/services/*)  prompt + deterministische mock
            └─ provider (src/lib/ai/providers/*)  mock | anthropic
```

- **Provider-abstractie** — `AiProvider` in `src/lib/ai/provider.ts`. Een nieuwe
  provider is één bestand plus een regel in `src/lib/ai/index.ts`. Alle
  AI-bestanden importeren `server-only`, dus een key kan nooit in de
  browserbundle terechtkomen.
- **Gestructureerde JSON per module** — nooit één grote vrije tekst. De
  contracten staan in `src/lib/ai/contracts.ts` als Zod-schema's; elk onderdeel
  heeft `content`, `sourceFieldIds` (herleidbaarheid) en `warnings` (ontbrekende
  informatie). Validatie gebeurt in de providerlaag, zodat een afwijkend
  antwoord niet in de database komt.
- **Guardrails** — `src/lib/ai/guardrails.ts` gaat mee met élke call: gebruik
  alleen meegeleverde informatie, verzin geen feiten, voeg geen eisen toe,
  publiceer geen interne informatie, gebruik geen leeftijd/gender/nationaliteit,
  houd must-haves en voorkeuren gescheiden, herschrijf geen standaardteksten,
  beoordeel geen kandidaten.
- **Publiek/intern gescheiden in de context** — `src/lib/ai/context.ts` bouwt
  twee contexten. Voor publieke output (vacaturetekst, kanaalvarianten) krijgt
  de AI alléén `buildPublicContext()`. Interne velden bestaan daar niet, dus ze
  kunnen ook niet uitlekken. Salaris zit alleen in de publieke context als de
  publicatie-instelling dat expliciet toestaat.
- **Mock-provider** — zonder key valt elke call terug op een deterministische
  mock die dezelfde intakecontext gebruikt als de echte prompt. De demo-output
  is daardoor representatief én bevat geen verzonnen feiten. De UI toont het
  label "Mock-AI". Bij een fout van de echte provider (geen key, netwerkfout,
  ongeldige JSON, schemafout) valt de call terug op de mock en wordt de reden
  vastgelegd.

Vier services, conform stap 3 van de opdracht:
`vacancyText.ts` (blokken + kanaalvarianten), `recruitmentStrategy.ts`,
`linkedinStrategy.ts`, `recruiterScript.ts`.

## 5. Belangrijkste aannames

Deze aannames zijn gemaakt waar de opdracht details openliet. Ze zijn bewust
zo eenvoudig gehouden dat ze later uitbreidbaar zijn.

1. **Authenticatie is een prototype-rolwissel.** Er is geen wachtwoord of SSO.
   De sessie is één cookie met een user-id; links onderin schakel je van rol om
   de rechten te demonstreren. De autorisatielaag eromheen is wél volwaardig en
   server-side. Alleen `getCurrentUser()` verandert bij het aansluiten van echte
   auth (Entra ID of Supabase Auth).
2. **SQLite in plaats van PostgreSQL** — zie §1. Bewuste afwijking, met een
   one-line migratiepad.
3. **De inhoud van de standaardtekstblokken is representatief, niet definitief.**
   Het aangeleverde CGI-vacaturetemplate zat niet bij de opdracht. De structuur
   is wel exact overgenomen (13 blokken in de gevraagde volgorde, met "Dit breng
   je mee" in plaats van "Dit ben jij"). HR of de recruitmentlead vervangt de
   teksten in Tekstbibliotheek; het versienummer loopt dan automatisch op.
4. **Funnelterugrekening loopt via twee instroomtakken.** Inbound en outbound
   voeden samen de recruiterscreens; het aandeel inbound is een instelbaar
   percentage (standaard 30%). Alle conversiepercentages zijn per vacature
   aanpasbaar en hebben een instelbare standaardwaarde.
5. **Health wordt regelgebaseerd berekend, niet met een model.** Zes eenvoudige,
   configureerbare regels (`src/lib/health.ts`). Elke uitkomst gaat gepaard met
   leesbare redenen; kleur is nooit de enige informatiedrager. Een handmatige
   override (bijvoorbeeld On hold) is mogelijk en wordt als zodanig gelabeld.
6. **"Oudste kandidaat zonder actie" is een handmatig veld,** met de oudste
   openstaande actie als fallback. Er is geen kandidaatdatabank, dus de tool kan
   dit niet zelf berekenen.
7. **Formulieren posten server-side en valideren server-side.** Fouten
   (bijvoorbeeld een zesde must-have, of P1 zonder reden) komen als
   Nederlandstalige melding terug via de error-boundary van de route. Er is
   geen inline veldvalidatie in de browser; dat is een logische vervolgstap.
8. **Autosave is per module, niet per veld.** Elke module heeft een
   opslaan-knop. Echte autosave per veld vraagt om optimistische updates en is
   voor een prototype meer risico dan winst.
9. **Kanaalvarianten worden opgeslagen als platte tekst.** De contentlaag bevat
   nooit HTML; opmaak wordt toegevoegd in de exportlaag
   (`src/lib/text-assembly.ts`) of bij het kopiëren naar het doelkanaal.
10. **Geen ATS-integratie.** Er zijn drie optionele referentievelden
    (ATS-vacature-ID, ATS-link, LinkedIn-vacaturelink). Funnelcijfers zijn
    handmatig, conform de MVP-scope.

## 6. Wat de applicatie expliciet níet doet

Deze grenzen zitten in het ontwerp, niet alleen in de documentatie:

- geen pre-screeningformulier, knock-outvragen of automatische afwijzing;
- geen cv-screening, AI-ranking of geschiktheidsscore — de scorecard is
  handmatig en berekent geen totaal;
- geen nationaliteitsfilter en geen velden voor leeftijd, gender of herkomst;
  de guardrails verbieden de AI ook expliciet om die te gebruiken;
- geen kandidaatdatabank met cv's of documenten — er is geen `Candidate`-entiteit
  in het datamodel, dus die data kán er niet in;
- geen automatische LinkedIn-berichten en geen scraping — outreachteksten worden
  gegenereerd om te kopiëren;
- blockers en reviewpunten worden nooit automatisch op kandidaten toegepast; ze
  verschijnen als bespreekpunt in de recruiter-gespreksleidraad.
