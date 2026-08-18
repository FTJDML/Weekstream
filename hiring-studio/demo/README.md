# Klikbare demo — CGI Retail Hiring Studio

`hiring-studio-demo.html` is één zelfstandige pagina met dezelfde interface en dezelfde
deterministische generatielogica als de Next.js-applicatie, maar met de state in het
browsergeheugen in plaats van in een database. Geen server, geen netwerkverkeer, geen AI-key.
Bedoeld om de flows te kunnen doorlopen en te beoordelen.

## Openen

Dubbelklik het bestand, of open het via een lokale server. Er is geen build nodig.

## Bouwen

Het bestand wordt samengesteld uit de losse delen in `src/`, in numerieke volgorde:

```
cat src/n1-head.html src/n2-data.html src/n3-seed.html src/n4-seed2.html \
    src/n5-engine.html src/n6-gen.html src/n6b-suggest.html src/n7-gen2.html \
    src/n8-ui.html src/n9-detail.html src/n10-profile.html src/n11-text.html \
    src/n12-strategy.html src/n13-docs.html src/n14-pages.html src/n15-actions.html \
    src/n16-boot.html > hiring-studio-demo.html
```

De delen zijn functioneel gescheiden:

| Deel | Inhoud |
| --- | --- |
| `n1-head` | CGI-huisstijl: tokens, componenten, print-CSS |
| `n2-data` | labels, enums, vaste CGI-teksten, urgentiestandaarden, team |
| `n3-seed`, `n4-seed2` | helpers, vacature-fabriek en drie voorbeeldvacatures |
| `n5-engine` | opslag, gereedheidschecklist, voortgang, planning, publiek/intern-scheiding |
| `n6-gen`, `n7-gen2` | generatoren: vacaturetekst, strategie, LinkedIn, gespreksleidraad |
| `n6b-suggest` | suggestiebibliotheek per rolfamilie: must-haves, talen, certificaten, titels, zoektermen |
| `n8-ui` … `n14-pages` | weergavelaag per pagina en tabblad |
| `n15-actions`, `n16-boot` | bindingen, acties, intakewizard, routing |

## Vaste route door de tool

1. **Rol & kaders** — titel, expertisegebied, omvang, timing, standplaats, salarisrange, prioriteit,
   onderbouwing, functieverwachtingen en wat déze rol interessant maakt.
2. **Kandidaatprofiel** — must-haves, taal, certificaten, ervaring, waar het profiel te vinden is,
   praktische voorwaarden, voorkeuren en aandachtspunten voor de screen.
3. **Vacaturetekst** — driekolomseditor per blok, met herkomst van bronvelden en kanaalvarianten.
4. **Recruitmentplan** — kanalen, targetbedrijven, zoektermen, **waar we wel en niet zoeken**,
   planning met deadlines, funneldoelen, gespreksleidraad en reviewcriteria.
5. **LinkedIn-sourcing** — drie zoekvarianten met Boolean strings, outreach en follow-ups.
6. **Documenten** — de drie printbare uitvoerdocumenten.

Onder elke stap staat waar je heen gaat, zodat de route van intake naar overdracht compleet is.

## Meedenken

`n6b-suggest.html` bevat een beheerde suggestiebibliotheek per rolfamilie (data & analytics,
architectuur & platform, managed services, consulting) plus suggesties die altijd gelden binnen
Retail & Consumer Services. Uit de functietitel, het expertisegebied en de onderbouwing leidt de
tool de rolfamilie af, plus het aantal jaren ervaring (ook uit uitgeschreven getallen: "drie jaar")
en of er retailcontext is. Daarop volgen voorstellen voor must-haves, taaleisen, certificaten,
voorkeuren, aandachtspunten voor de screen, functieverwachtingen en zoektermen.

Niets wordt automatisch toegepast: je vinkt aan wat je wil overnemen. Een overgenomen suggestie
krijgt het label "Overgenomen suggestie", dat verdwijnt zodra je de tekst zelf aanpast.
Certificaten kunnen ook los uit een dropdown worden gekozen, met de certificaten van de herkende
rolfamilie bovenaan. Elke suggestie staat letterlijk in de bibliotheek en is dus na te lezen en
aan te passen; met een echte AI-provider vult het model dezelfde categorieën.

Stap 3 vult zichzelf één keer per vacature en taal uit de voorgaande stappen. Blokken die nog niet
gevuld kunnen worden blijven leeg, met de reden eronder in de blokkenlijst ("wordt gevuld uit …"),
in plaats van een tekst die zegt dat er nog niets is.

## Opslag

De vacature-id staat in de URL, dus de gegevens moeten een herlaadactie overleven. De state wordt
in de browser opgeslagen (`localStorage`). Mag een ingesloten weergave niet opslaan, dan blijft
alles werken maar waarschuwt de pagina dat wijzigingen bij herladen verdwijnen; onder
Beheer → Demo-opslag kun je dan alle gegevens als tekst kopiëren en later terugzetten.
Een link naar een vacature die hier niet bestaat geeft een uitleg met de beschikbare vacatures,
geen doodlopende melding.

## Belangrijk: de vaste CGI-teksten zijn voorbeeldteksten

De blokken in de tekstbibliotheek (waarom CGI, arbeidsvoorwaarden, contact, acquisitie) zijn
geschreven om de tool te kunnen demonstreren. Ze moeten door HR of employer branding vervangen
worden door de vastgestelde CGI-teksten uit cgi.com en het vacaturesysteem. De structuur en de
werking blijven daarbij hetzelfde.

## Scope

De demo bevat wat de tool sterk maakt en niets daarbuiten:

- **Rol & context** — basisgegevens, timing, onderbouwing, functieverwachtingen en
  functiespecifieke aantrekkelijkheid (de publieke inhoud die de tekstgenerator gebruikt).
- **Kandidaatprofiel** — must-haves (max. 5), taal, ervaring, sourcinghints, praktische
  voorwaarden, voorkeuren en aandachtspunten voor de screen.
- **Vacaturetekst** — driekolomseditor met blokken, vergrendeling, herkomst van bronvelden en
  kanaalvarianten.
- **Recruitmentplan** — strategie, talentpersona's, planning en deadlines, funneldoelen,
  gespreksleidraad en reviewcriteria.
- **LinkedIn-strategie** — drie zoekvarianten met Boolean strings, outreach en follow-ups.
- **Documenten** — drie printbare uitvoerdocumenten.

Bewust **niet** aanwezig: dashboard, maandagreview, wekelijkse registratie, goedkeuringsflow,
health-berekening, historie. Die zaten in een eerdere versie en zijn eruit gehaald.
Wat er in de eerste snoeironde te veel uit ging en weer terug is — certificaten, de
verificatie- en uitzonderingsvelden, de opleidings- en ervaringsdetails, prioriteit P1–P4 en de
rolverdeling — staat in `../VEREENVOUDIGING.md`.

## Acceptatietest

```
npm install playwright   # eenmalig, of gebruik een bestaande installatie
node acceptatie.mjs
```

56 browsergestuurde controles: alle pagina's en tabbladen, generatie van alle blokken,
vergrendeling die bulkgeneratie overleeft, stale-markering, de drie documenten, de wizard,
de rolverdeling met "Toch aanpassen", CGI-huisstijl, darkmode en het ontbreken van horizontale
paginascroll. Ook getest: elk veld op stap 1 achter elkaar invullen zonder dat de pagina breekt,
typen zonder dat de cursor wegspringt, en of ingevulde gegevens een herlaadactie overleven
(daarvoor bedient de test het bestand over http in plaats van via setContent).
De test controleert ook expliciet dat interne informatie (salarisrange, interne motivatie)
niet in publieke output terechtkomt.
