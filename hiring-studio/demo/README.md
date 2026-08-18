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
    src/n5-engine.html src/n6-gen.html src/n7-gen2.html src/n8-ui.html \
    src/n9-detail.html src/n10-profile.html src/n11-text.html src/n12-strategy.html \
    src/n13-docs.html src/n14-pages.html src/n15-actions.html src/n16-boot.html \
    > hiring-studio-demo.html
```

De delen zijn functioneel gescheiden:

| Deel | Inhoud |
| --- | --- |
| `n1-head` | CGI-huisstijl: tokens, componenten, print-CSS |
| `n2-data` | labels, enums, vaste CGI-teksten, urgentiestandaarden, team |
| `n3-seed`, `n4-seed2` | helpers, vacature-fabriek en drie voorbeeldvacatures |
| `n5-engine` | gereedheidschecklist, voortgang, planning, publiek/intern-scheiding |
| `n6-gen`, `n7-gen2` | generatoren: vacaturetekst, strategie, LinkedIn, gespreksleidraad |
| `n8-ui` … `n14-pages` | weergavelaag per pagina en tabblad |
| `n15-actions`, `n16-boot` | bindingen, acties, intakewizard, routing |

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

43 browsergestuurde controles: alle pagina's en tabbladen, generatie van alle blokken,
vergrendeling die bulkgeneratie overleeft, stale-markering, de drie documenten, de wizard,
de rolverdeling met "Toch aanpassen", CGI-huisstijl, darkmode en het ontbreken van horizontale
paginascroll.
De test controleert ook expliciet dat interne informatie (salarisrange, interne motivatie)
niet in publieke output terechtkomt.
