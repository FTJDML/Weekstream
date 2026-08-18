# Aannames en afwijkingen

De opdracht vraagt om redelijke aannames waar details ontbreken, en om die te
documenteren. Dit bestand is de volledige lijst, met per aanname wat er is
gekozen, waarom, en wat het alternatief zou zijn.

Zie ook [`ARCHITECTUUR.md`](./ARCHITECTUUR.md) §5 voor de korte versie en
[`README.md`](./README.md) §8 voor de gebruikersgerichte beperkingen.

---

## Bewuste afwijkingen van de opdracht

### 1. SQLite in plaats van PostgreSQL of Supabase

**Opdracht:** PostgreSQL of Supabase.
**Gekozen:** Prisma met SQLite.
**Waarom:** het prototype moet zonder database-infrastructuur te draaien zijn —
`npm install && npm run setup && npm run dev` en je kunt demo geven. Dat is voor
een eerste oplevering meer waard dan een productiedatabase.
**Migratiepad:** één regel in `prisma/schema.prisma` (`provider = "postgresql"`)
plus een nieuwe `DATABASE_URL`. Het schema is daarop voorbereid: geen native
enums, geen scalar lists, geen JSON-kolomtype. Zie README §3.

### 2. Authenticatie is een rolwissel, geen SSO

**Opdracht:** een eenvoudige role-based access-laag.
**Gekozen:** de autorisatielaag is volwaardig en server-side (`src/lib/auth.ts`,
rechtenmatrix zichtbaar in Instellingen). De *authenticatie* is een cookie met
een user-id plus een rolwisselaar in de navigatie.
**Waarom:** de rechten zijn functioneel relevant voor de demo, een loginflow
niet. Een halve loginflow zou schijnveiligheid geven.
**Migratiepad:** alleen `getCurrentUser()` vervangen door de echte
sessieresolutie (Entra ID, Supabase Auth). `can()` en `assertCan()` blijven
ongewijzigd.

### 3. Standaardteksten zijn representatief, niet definitief

**Opdracht:** gebruik de structuur van het aangeleverde CGI-vacaturetemplate.
**Situatie:** het template zelf zat niet bij de opdracht.
**Gekozen:** de blokstructuur is exact overgenomen zoals beschreven — 13 blokken
in de vaste volgorde, inclusief "Dit breng je mee" in plaats van "Dit ben jij",
en met Trigger/pitch, Jouw rol in ons team, Hoe jij ons team versterkt, Waar kom
je terecht, AI & Futureproof en Waarom CGI Retail & Consumer Services. De
*inhoud* van de standaardblokken (arbeidsvoorwaarden, diversiteit, contact,
acquisitietekst, LinkedIn-code) is representatief geschreven.
**Actie voor de klant:** HR of de recruitmentlead vervangt deze teksten in
Tekstbibliotheek. Het versienummer loopt dan automatisch op en de blokken zijn
alleen voor de beheerdersrol te wijzigen.

---

## Interpretaties waar de opdracht ruimte liet

### 4. Funnelterugrekening met twee instroomtakken

De opdracht vraagt om terugrekenen vanaf het gewenste aantal hires met
aanpasbare conversiepercentages, maar de funnel heeft twee instroomkanten
(inbound en outbound) die samen de recruiterscreens voeden.
**Gekozen:** de keten loopt terug van hires naar recruiterscreens; daar splitst
hij op basis van een instelbaar percentage (standaard 30% inbound). Elke stap
heeft een eigen conversiepercentage met een instelbare standaardwaarde
(Instellingen) en een per-vacature override (tabblad Recruitmentstrategie).
Implementatie: `src/lib/funnel.ts`.

### 5. Health-regels

De opdracht vraagt om "eenvoudige, configureerbare regels" op zes signalen.
**Gekozen:** zes regels met elk een at-risk- en een off-track-drempel:
ontbrekende weekly update, pipelinevolume per hire, voortgang t.o.v. de
startdatum, overdue acties, ontbrekende hiring-managerfeedback en
funnelrealisatie. De uitkomst is de zwaarste geraakte regel. Elke uitkomst gaat
altijd samen met leesbare redenen, zodat kleur nooit de enige informatiedrager
is. Een handmatige override (bijvoorbeeld On hold) is mogelijk en wordt als
zodanig gelabeld. Implementatie: `src/lib/health.ts`, drempels in Instellingen.

### 6. "Ontbrekende hiring-managerfeedback"

Er is geen kandidaatniveau in het datamodel, dus de tool kan niet zien of
feedback op een specifieke kandidaat achterblijft.
**Gekozen:** het signaal komt uit het bottleneckveld van de laatste wekelijkse
update (bevat het woord "feedback"). Grof maar transparant.
**Alternatief later:** een expliciet veld "feedback openstaand sinds" in de
wekelijkse update, of een ATS-koppeling.

### 7. "Oudste kandidaat zonder actie"

Kolom in het maandagdashboard, maar er is geen kandidaatdatabank.
**Gekozen:** handmatig veld in de wekelijkse update, met als fallback de leeftijd
van de oudste openstaande actie.

### 8. Publiek versus intern

De opdracht eist dat interne informatie nooit in publieke output komt.
**Gekozen:** dit is geen filter maar een scheiding aan de bron. De contextbouwer
(`src/lib/ai/context.ts`) levert twee objecten. Voor publieke output krijgt de AI
uitsluitend `buildPublicContext()`; interne velden zitten daar niet in en kunnen
dus niet uitlekken — ook niet bij een prompt-injectiepoging via een intakeveld.
Salaris komt alleen in de publieke context als de publicatie-instelling
`includeSalary` aan staat.

### 9. Stale-markering per blok

De opdracht: "wanneer een bronveld verandert, markeer gekoppelde tekstblokken
als opnieuw controleren".
**Gekozen:** de koppeling staat expliciet per blok in `BLOCK_SPECS`
(`src/lib/enums.ts`). `markBlocksStale()` werkt op moduleniveau: het opslaan van
de vacaturebehoefte markeert de blokken die van de behoefte afhangen, het
opslaan van het profiel die van het profiel, enzovoort. Vergrendelde blokken en
lege blokken worden nooit gemarkeerd.
**Waarom moduleniveau:** een diff per veld zou nauwkeuriger zijn, maar de
gebruikswinst is klein en de complexiteit groot; "opnieuw controleren" is een
signaal, geen alarm.

### 10. Kanaalvarianten uit een mastertekst met markers

De opdracht: eerst een masterversie, dan kanaalvarianten.
**Gekozen:** de mastertekst wordt samengesteld uit de blokken met
`<!--block:KEY-->`-markers (`src/lib/text-assembly.ts`). De variantgenerator kan
daardoor per blok teruggrijpen zonder de tekst opnieuw te hoeven interpreteren.
De markers staan alleen in de tussenrepresentatie, niet in de opgeslagen output.

### 11. Mock-AI vertaalt niet

De mock mag geen feiten verzinnen. Vertalen van Nederlandse intake-inhoud naar
Engels zou nieuwe tekst produceren die niet in de intake staat.
**Gekozen:** de vaste zinnen in de Engelse variant zijn Engels, de inhoud uit de
intake blijft Nederlands, en elk Engels blok krijgt een expliciete waarschuwing
dat een echte AI-provider nodig is voor een volledige vertaling. Dat is eerlijker
dan een half-vertaalde tekst zonder waarschuwing.

### 12. Validatie via de error-boundary

**Gekozen:** server actions gooien Nederlandstalige fouten ("Maximaal 5
must-haves toegestaan; er zijn 6 ingevuld"), die door de error-boundary van de
route worden opgevangen met een herstelknop.
**Nadeel:** je verliest de pagina-context.
**Vervolgstap:** `useActionState` per formulier voor inline meldingen.

### 13. Autosave per module

De opdracht noemt autosave.
**Gekozen:** één opslaan-knop per module. Herhaalbare kaarten worden als geheel
opgeslagen (wat niet wordt meegestuurd, vervalt), wat voorspelbaar is en
gelijktijdige bewerkingen niet half doorvoert.
**Vervolgstap:** debounced autosave per veld met optimistische UI.

### 14. Interne vacature-ID wordt gegenereerd

Formaat `CGI-RCS-<jaar>-<nummer>`, oplopend per jaar. Het veld blijft
handmatig overschrijfbaar bij het aanmaken, voor het geval de organisatie een
eigen nummering gebruikt.

### 15. Prioriteitsniveau en VP-goedkeuring

De opdracht: P1 mag niet onbeperkt worden gebruikt en vereist een zakelijke
reden, een approver en een herbeoordelingsdatum.
**Gekozen:** de actie weigert een P1 zonder reden of zonder herbeoordelingsdatum.
Bij een wijziging *naar* P1 vervalt een eerdere VP-goedkeuring automatisch en
wordt een nieuwe goedkeuringsaanvraag aangemaakt. Zonder VP-goedkeuring haalt
een P1-vacature de Definition of Ready niet.

### 16. Definition of Ready is een harde poort

De statuswijziging naar "Klaar voor publicatie" of "Actief" wordt geweigerd
zolang niet alle twaalf punten groen zijn. De melding noemt waar het aan schort;
elk punt linkt naar het tabblad waar je het oplost.

### 17. Talentpersona's en AI-suggesties moeten worden goedgekeurd

Persona's, voorgestelde functietitels en voorgestelde targetbedrijven komen
binnen met `aiSuggested = true, approved = false` en krijgen in de UI het label
"AI-suggestie — nog goedkeuren". Ze doen niet mee in de sourcing tot iemand ze
goedkeurt. Verwerpen verwijdert ze.

### 18. Scorecard zonder totaalscore

De vier waarden (voldoende, gedeeltelijk, onvoldoende bewijs, nog te
onderzoeken) en het advies (door, bespreken, niet door) staan als enum in
`src/lib/enums.ts` en worden in de UI toegelicht, maar er is geen
`ScorecardEntry`-tabel per kandidaat: er is geen kandidaatdatabank. De criteria
zijn de gestandaardiseerde vragenlijst die de recruiter buiten de tool of in
zijn ATS invult.
**Waarom:** kandidaatgegevens vastleggen zou de MVP-afbakening ("geen
kandidaatdatabank met volledige cv's en documenten") oprekken.

### 19. Regeneratie raakt nooit een ander blok

Bij het genereren van één blok wordt alleen dat blok in de request meegenomen en
alleen dat blok bijgewerkt. Vergrendelde blokken worden altijd uit de selectie
gefilterd, ook bij "alle AI-blokken genereren", en dat wordt in het audit log
vermeld. Voor elke overschrijving wordt eerst een versie-snapshot gemaakt
(`TextBlockVersion`), zodat "Herstellen" altijd werkt.

### 20. Geen kandidaatentiteit in het datamodel

Bewust: de MVP-afbakening verbiedt een kandidaatdatabank, cv-screening,
AI-ranking en automatische afwijzing. Door geen `Candidate`-tabel te modelleren
kan die data er ook niet per ongeluk in komen. Afwijzingsredenen worden geteld,
niet per persoon vastgelegd.
