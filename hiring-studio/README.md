# CGI Retail Hiring Studio

Webapplicatie voor het management- en recruitmentteam van CGI Retail &
Consumer Services Nederland. Vanuit één gestructureerde vacature-intake
genereert de applicatie drie hoofdoutputs en ondersteunt ze de vaste wekelijkse
recruitmentmotion.

**Drie hoofdoutputs**

1. **Publieke vacaturetekst** — per blok gegenereerd, in de vaste CGI-volgorde,
   met website-, LinkedIn-vacature-, LinkedIn-post- en referralvariant, in het
   Nederlands en/of Engels.
2. **Recruitment Strategy Pack** — Strategy Card, sourcingplan met drie
   talentpersona's, selectieplan met recruiter-gespreksleidraad en handmatige
   scorecard, en een weekly execution plan met funneldoelen.
3. **LinkedIn Recruiter-strategie** — drie zoekvarianten met kopieerbare Boolean
   strings, verwachte false positives, handmatige controlepunten, een eerste
   outreachbericht en twee follow-ups.

**Wekelijkse motion** — vrijdagupdate per vacature, maandagdashboard met één rij
per vacature, automatisch gegenereerde overlegagenda van circa 45 minuten, plus
beslissingen en acties met eigenaar en deadline.

De interface is Nederlandstalig. Zie [`ARCHITECTUUR.md`](./ARCHITECTUUR.md) voor
het architectuurvoorstel, het datamodel en alle gedocumenteerde aannames.

---

## 1. Installatie

Vereist: Node.js 20 of hoger (getest op 22) en npm.

```bash
cd hiring-studio
npm install
npm run setup     # prisma generate + db push + seed
npm run dev       # http://localhost:3000
```

`npm run setup` maakt de SQLite-database aan en vult die met demo-gebruikers, de
CGI-tekstbibliotheek, prioriteitsstandaarden, keuzelijsten en drie vacatures —
waaronder de volledig ingevulde voorbeeldvacature.

Overige scripts:

| Script | Doet |
| --- | --- |
| `npm run dev` | Ontwikkelserver |
| `npm run build` | Productiebuild (draait `prisma generate` mee) |
| `npm start` | Productieserver, na `npm run build` |
| `npm run typecheck` | TypeScript zonder emit |
| `npm run lint` | ESLint (next/core-web-vitals) |
| `npm run db:seed` | Seed opnieuw uitvoeren (leegt eerst de tabellen) |
| `npm run db:reset` | Database weggooien en opnieuw opbouwen |
| `npm run db:studio` | Prisma Studio om de data te inspecteren |

## 2. Configuratie

Kopieer `.env.example` naar `.env` (bij installatie staat er al een werkende
`.env`).

```dotenv
DATABASE_URL="file:./dev.db"
AI_PROVIDER="mock"          # mock | anthropic
ANTHROPIC_API_KEY=""
ANTHROPIC_MODEL="claude-sonnet-5"
```

| Variabele | Betekenis |
| --- | --- |
| `DATABASE_URL` | SQLite-bestand, of een PostgreSQL-connectiestring na de providerwissel (zie §3). |
| `AI_PROVIDER` | `mock` (standaard) of `anthropic`. |
| `ANTHROPIC_API_KEY` | Leeg laten om de mock te gebruiken. |
| `ANTHROPIC_MODEL` | Model-ID voor de Anthropic-provider. |

Alle procesinstellingen die het recruitmentproces bepalen — deadline van de
wekelijkse update, duur van het maandagoverleg, health-drempels,
conversiepercentages, prioriteitsstandaarden per P-niveau, keuzelijsten — staan
níet in de code maar in **Instellingen** in de applicatie.

## 3. Database

Het prototype gebruikt **Prisma met SQLite** zodat het zonder
database-infrastructuur werkt. Overstappen naar PostgreSQL of Supabase:

1. In `prisma/schema.prisma`:

   ```prisma
   datasource db {
     provider = "postgresql"   // was: sqlite
     url      = env("DATABASE_URL")
   }
   ```

2. `DATABASE_URL` in `.env` naar de PostgreSQL-connectiestring.
3. `npx prisma migrate dev --name init && npm run db:seed`.

Er is verder niets aan te passen. Het schema gebruikt bewust geen native enums,
geen scalar lists en geen JSON-kolomtype: enums zijn `String` met validatie in
`src/lib/enums.ts`, en JSON staat als tekst in de kolom. Zie ARCHITECTUUR §1.

## 4. AI-key aansluiten

Zonder key werkt alles: de applicatie gebruikt dan een **mock-provider** die
deterministische output produceert uit exact dezelfde intakegegevens als de
echte prompt. De demo-output is dus representatief en bevat geen verzonnen
feiten. In de linkernavigatie en boven de teksteditor staat het label
**Mock-AI**.

Echte provider aansluiten:

```dotenv
AI_PROVIDER="anthropic"
ANTHROPIC_API_KEY="sk-ant-..."
ANTHROPIC_MODEL="claude-sonnet-5"
```

Herstart de server. Vanaf dan gaan de vier services naar de echte provider; bij
een fout (geen key, netwerkfout, ongeldige JSON, antwoord dat niet aan het
Zod-schema voldoet) valt de call automatisch terug op de mock en wordt de reden
in het audit log vastgelegd.

**Waar koppel je een andere provider?** Eén bestand plus één regel:

1. Maak `src/lib/ai/providers/<naam>.ts` die `AiProvider` implementeert
   (`src/lib/ai/provider.ts`, drie leden: `name`, `model`, `generate`).
2. Registreer hem in de `switch` in `src/lib/ai/index.ts`.

De services (`src/lib/ai/services/`) hoeven niet te veranderen: die leveren
prompt, Zod-schema en een mock-fallback en zijn providerneutraal. AI-calls
gebeuren altijd server-side — alle AI-bestanden importeren `server-only`, dus
een key kan niet in de browserbundle belanden.

## 5. Demo-accounts

Er is geen wachtwoordflow. Links onderin schakel je van gebruiker; dat bepaalt
je rol en dus je rechten. De rechtenmatrix staat onderaan **Instellingen** en
wordt server-side afgedwongen.

| Gebruiker | Rol | Mag onder andere |
| --- | --- | --- |
| Marieke de Groot | VP | Alles bekijken, P1-prioriteit goedkeuren, escalaties |
| Sanne Vermeer | DCS / hiring manager (Data & AI) | Vacaturebehoefte, kandidaatprofiel, functieverwachtingen, inhoud goedkeuren |
| Joost Bakker | DCS (Commerce & Supply Chain) | Idem, eigen vacatures |
| Fatima El Amrani | DCS (Managed Services) | Idem |
| Tom Hendriks | Recruiter | Aanpak, strategie, LinkedIn, tekst goedkeuren en vergrendelen, weekly updates |
| Laura Peters | Recruiter | Idem |
| Ramon Visser | Recruitmentlead / beheerder | Alles, plus tekstbibliotheek, instellingen en gebruikersbeheer |

De applicatie start met Ramon Visser (beheerder) zodat je alles kunt bekijken.

## 6. Demoscenario

1. **Dashboard** — KPI's bovenaan, daaronder de vacaturetabel. P1 staat altijd
   bovenaan, daarna sorteert de lijst op health. Filters staan in de URL.
2. Open **Senior Data & AI Consultant Retail** (de volledig ingevulde
   voorbeeldvacature, P2, twee hires).
3. **Vacaturetekst** — de standaard CGI-blokken staan al gevuld en vergrendeld;
   de AI-blokken zijn nog leeg. Klik *Alle AI-blokken genereren*. Bekijk in de
   rechterkolom welke bronvelden zijn gebruikt en welke waarschuwingen er zijn.
4. Genereer één blok opnieuw: de andere blokken blijven ongewijzigd. Vergrendel
   een blok en genereer opnieuw: het vergrendelde blok wordt overgeslagen.
5. Klik *Varianten genereren* voor de website-, LinkedIn-vacature-, LinkedIn-post-
   en referralversie, en kopieer ze.
6. **Recruitmentstrategie** — genereer de strategie (Strategy Card, drie
   persona's, kanaalstrategie, weekactiviteiten, risico- en fallbackplan), reken
   de funnel terug vanaf het aantal hires, en genereer de gespreksleidraad.
7. **LinkedIn-strategie** — genereer drie searches met kopieerbare Boolean
   strings, het eerste bericht en twee follow-ups.
8. **Weekly execution** — vul de wekelijkse update en de funnelcijfers in.
9. **Maandagreview** — één rij per vacature plus de automatisch gegenereerde
   agenda; leg besluiten en commitments vast.
10. Wissel van rol naar **Sanne Vermeer** en zie dat de recruitmentaanpak
    read-only wordt, en naar **Marieke de Groot** om een P1 goed te keuren.

## 7. Wat de applicatie bewust níet doet

Deze grenzen zitten in het ontwerp, niet alleen in de documentatie:

- **geen pre-screeningformulier, knock-outvragen of automatische afwijzing;**
- **geen cv-screening, AI-ranking of geschiktheidsscore.** De scorecard is
  handmatig: per criterium legt de recruiter vast of er voldoende, gedeeltelijk
  of onvoldoende bewijs is. Er is geen totaalscore en geen advies;
- **geen nationaliteitsfilter en geen velden voor leeftijd, gender of herkomst.**
  De AI-guardrails verbieden ook expliciet het gebruik daarvan;
- **geen kandidaatdatabank.** Er is geen `Candidate`-entiteit in het datamodel,
  dus cv's en persoonsgegevens kunnen er niet in;
- **geen automatische LinkedIn-berichten en geen scraping.** Outreachteksten
  worden gegenereerd om zelf te kopiëren;
- **geen ATS-vervanging.** Drie optionele referentievelden, verder handmatige
  funnelregistratie;
- **blockers en reviewpunten worden nooit automatisch toegepast.** Ze verschijnen
  als bespreekpunt in de recruiter-gespreksleidraad; de recruiter weegt zelf.

Praktische klantvereisten (Nederlands taalniveau, werkrecht, sponsorship,
standplaats, inzetbaarheid op klantlocaties, reisbereidheid, retailervaring)
worden wél vastgelegd, en verschijnen als checkpoints in de gespreksleidraad.

## 8. Bekende beperkingen

1. **Authenticatie is een prototype-rolwissel.** Geen wachtwoord of SSO; de
   sessie is één cookie met een user-id. De autorisatielaag eromheen is
   volwaardig en server-side; alleen `getCurrentUser()` in `src/lib/auth.ts`
   verandert bij het aansluiten van echte auth.
2. **SQLite in plaats van PostgreSQL.** Bewuste keuze voor een prototype dat
   zonder infrastructuur draait; migratiepad in §3.
3. **De standaardteksten zijn representatief, niet definitief.** Het
   aangeleverde CGI-vacaturetemplate zat niet bij de opdracht. De blokstructuur
   is exact overgenomen (13 blokken, "Dit breng je mee" in plaats van "Dit ben
   jij"), maar HR of de recruitmentlead moet de teksten in Tekstbibliotheek
   vervangen door de goedgekeurde versies.
4. **Validatiefouten komen via de error-boundary van de route,** niet inline bij
   het veld. De melding is Nederlandstalig en specifiek (bijvoorbeeld "Maximaal
   5 must-haves toegestaan"), maar je verliest de pagina-context.
5. **Autosave is per module.** Elke module heeft een opslaan-knop; er is nog
   geen autosave per veld.
6. **Mock-AI vertaalt niet.** De vaste zinnen in de Engelse variant zijn Engels,
   maar inhoud uit de intake blijft Nederlands — de mock mag geen tekst
   verzinnen die niet in de intake staat. Bij elk Engels blok staat daarover een
   waarschuwing. Met een echte provider wordt wel volledig vertaald.
7. **Geen unit- of integratietests.** De functionele verificatie is gedaan door
   de acceptatiecriteria in de browser na te lopen (zie §9).
8. **Geen export naar PDF, Word of e-mail.** Output wordt gekopieerd naar het
   klembord.
9. **"Oudste kandidaat zonder actie" is een handmatig veld,** met de oudste
   openstaande actie als fallback — er is geen kandidaatdatabank om dit uit te
   rekenen.
10. **Health-regels zijn eenvoudig en regelgebaseerd.** Zes configureerbare
    regels; geen voorspellend model. Elke uitkomst wordt onderbouwd met
    leesbare redenen.

## 9. Acceptatiecriteria

De 23 acceptatiecriteria uit de opdracht zijn nagelopen door de echte UI te
bedienen in een browser: vacature aanmaken via de wizard, P1 met reden en
herbeoordelingsdatum, kandidaatprofiel met vijf must-haves (de zesde wordt
geblokkeerd), functieverwachtingen, per blok genereren, één blok regenereren
zonder de andere te raken, vergrendelen (ook bij bulkgeneratie),
standaardteksten invoegen, volledige websitevacature plus LinkedIn- en
referralvariant, strategie met drie persona's, drie LinkedIn-searches met Boolean
strings, gespreksleidraad, funneldoelen en handmatige resultaten,
maandagdashboard, acties met eigenaar en deadline, prioriteits- en
health-labels, controle dat interne informatie (salarisrange, interne motivatie,
interne rolnaam) niet in de publieke output voorkomt, en controle dat er nergens
een automatische kandidaatbeslissing plaatsvindt.

## 10. Vervolgstappen

**Direct waardevol**

1. Echte authenticatie via Entra ID, met behoud van de bestaande
   rechtenmatrix.
2. PostgreSQL of Supabase (§3), inclusief `prisma migrate` in de deploypijplijn.
3. De definitieve CGI-standaardteksten in Tekstbibliotheek zetten en laten
   goedkeuren door HR.
4. Inline veldvalidatie en autosave per veld.
5. AI-key aansluiten en de promptkwaliteit per blok bijstellen op basis van
   echte output.

**Daarna**

6. Export naar PDF en Word voor de Strategy Pack en de gespreksleidraad.
7. Read-only ATS-koppeling om de funnelcijfers automatisch te vullen; het
   datamodel (`FunnelActual`) is er al op voorbereid.
8. Notificaties (e-mail of Teams) bij een ontbrekende vrijdagupdate, een
   overschreden feedback-SLA of een naderende herkalibratiedatum.
9. Trendrapportage over meerdere weken: doorlooptijd per fase,
   conversiepercentages per kanaal, effectiviteit per targetbedrijf.
10. Meertaligheid van de interface zelf (nu Nederlands); de outputtaal is al
    instelbaar.
