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

## De route: de hiring manager bouwt de case

De hiring manager is eigenaar van de hele case. Recruitment ontvangt aan het eind een overdracht en
hoeft niets opnieuw uit te vragen. Wie niet de eigenaar is ziet elk blok op lezen, met één knop om
het alsnog aan te passen.

1. **De aanvraag** — waarom bestaat deze vacature, voor welke klant of welk programma, nieuw of
   vervanging, commercieel gegund of niet, prioriteit, omvang, timing, salarisrange, standplaats en
   betrokkenen. Alles wat de rest bepaalt staat vooraan.
2. **De rol** — wat gaat iemand doen (maximaal vijf verwachtingen met succescriteria) en wat maakt
   juist deze rol aantrekkelijk. Het algemene CGI-verhaal zit al in de vaste tekstblokken en hoeft
   hier niet herhaald te worden.
3. **Het profiel** — must-haves, taal, certificaten, ervaring, waar het profiel te vinden is,
   praktische voorwaarden, voorkeuren en aandachtspunten voor de screen.
4. **De vacaturetekst** — vult zich uit de eerste drie stappen, in de vaste CGI-blokopbouw, met
   echte opmaak: tussenkoppen, opsommingen en vette aanlopen.
5. **De opdracht aan recruitment** — kanalen, targetbedrijven, zoektermen, waar wel en niet wordt
   gezocht, planning met deadlines, funneldoelen, interviewproces, gespreksleidraad, reviewcriteria
   en de LinkedIn Recruiter-uitwerking.
6. **De overdracht** — drie printbare documenten.

De stappenrail links laat zien waar je bent, wat elke stap oplevert en welke punten nog open staan.

## Opmaak in de vacaturetekst

De generatoren leveren platte tekst met een kleine opmaaktaal: een regel die met `- ` begint is een
opsommingsregel, `**vet**` is vet, en een losse korte regel boven een opsomming is een tussenkop.
`renderRich()` in `n8-ui.html` maakt daar echte koppen en lijstjes van, op het scherm en in de
documenten. Bij kopiëren gaat dezelfde platte tekst mee, zodat die in een mail of het
vacaturesysteem bruikbaar blijft.

De toon is standaard enthousiast: je-vorm, actief, een openingsvraag, en concrete beloftes in plaats
van functie-eisenproza. De taal- en werkrechteis staat niet meer bovenaan de vacature maar bij de
eisen, in een blok "Goed om te weten" dat automatisch wegvalt zodra er niets te melden is.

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
