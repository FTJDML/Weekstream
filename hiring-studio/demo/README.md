# Klikbare demo — CGI Retail Hiring Studio

`hiring-studio-demo.html` is één zelfstandige pagina met dezelfde interface en dezelfde
deterministische generatielogica als de Next.js-applicatie, maar met de state in de browser in
plaats van in een database. Geen server, geen netwerkverkeer, geen AI-key. Bedoeld om de flow te
kunnen doorlopen en te beoordelen.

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

| Deel | Inhoud |
| --- | --- |
| `n1-head` | CGI-huisstijl: tokens, componenten, print-CSS |
| `n2-data` | labels, enums, de vaste waarden (`FIXED`), vaste CGI-teksten, urgentiestandaarden, team |
| `n3-seed`, `n4-seed2` | helpers, vacature-fabriek en drie voorbeeldvacatures |
| `n5-engine` | opslag, gereedheidschecklist, voortgang, planning, publiek/intern-scheiding |
| `n6-gen`, `n7-gen2` | generatoren: vacaturetekst, strategie, LinkedIn, gespreksleidraad |
| `n6b-suggest` | suggestiebibliotheek per rolfamilie: must-haves, certificaten, titels, rolvoorstellen |
| `n8-ui` … `n14-pages` | weergavelaag per stap |
| `n15-actions`, `n16-boot` | bindingen, acties, intakewizard, routing |

## Eén omschrijving is de bron

De hiring manager is eigenaar van de hele case. Recruitment ontvangt aan het eind een overdracht en
hoeft niets opnieuw uit te vragen. Wie niet de eigenaar is, ziet elk blok op lezen met één knop om
het alsnog aan te passen.

De belangrijkste invoer staat op stap 1: **“Omschrijf zo uitgebreid mogelijk wat je zoekt in het
profiel dat deze vacature moet vervullen.”** Uit die tekst leidt de tool de rolfamilie, het aantal
jaren ervaring en de retailcontext af, en daaruit komen de voorstellen voor de rol, de must-haves,
de certificaten en de zoektermen. Onder het veld staat live wat de tool eruit opmaakt, zodat je
ziet wat een uitgebreidere omschrijving oplevert.

1. **De aanvraag** — titel, interne rolnaam, functieniveau, prioriteit, de omschrijving hierboven,
   contractvorm, uren, startdata, salarisrange, hiring manager en recruiter. Verder niets.
2. **De rol** — maximaal vijf verwachtingen. Je begint met een voorstel dat uit je eigen
   omschrijving is opgemaakt en scherpt dat aan. Wat CGI in élke rol biedt is vaste tekst en wordt
   hier niet meer uitgevraagd.
3. **Het profiel** — taal met niveau, certificaten, ervaring, opleiding, waar het profiel te vinden
   is, praktische voorwaarden, en pas als laatste de must-haves. Voorstellen staan bij het veld
   waar ze horen, niet in één blok bovenaan.
4. **De vacaturetekst** — de vacature zoals kandidaten hem lezen, met per alinea een knop om
   precies die tekst aan te passen. Vult zich uit de eerste drie stappen.
5. **De opdracht aan recruitment** — één knop maakt de opdracht, de planning, de zoektermen, de
   funneldoelen, de reviewcriteria en de LinkedIn-search. Daarna lees je na en stel je bij.
6. **De overdracht** — drie printbare documenten.

## Wat vast staat en dus niet gevraagd wordt

In `n2-data.html` staat één blok `FIXED`:

```js
const FIXED = { location: "Amsterdam", workModel: "HYBRID", onsiteDays: 3,
                region: "Randstad", sectors: ["Retail", "Consumer services", "Consultancy"], … };
```

Standplaats, werkmodel, dagen op locatie, zoekgebied en sectoren worden daarom niet per vacature
uitgevraagd. Ze staan wél duidelijk in de vacaturetekst (“Je standplaats is Amsterdam en je werkt
hybride … de retailmerken waarvoor je werkt zitten in en rond de Randstad”) en in de opdracht aan
recruitment. Bij het profiel kun je met één vinkje aangeven dat buiten de Randstad of buiten deze
sectoren ook mag.

Ook vast: de afdeling is altijd Retail & Consumer Services, en er wordt per vacature van één hire
uitgegaan.

## Taalniveau

Nederlands en Engels staan in elke vacature klaar; de vraag is welk niveau het werk vraagt.
Het niveau is A1 tot C2 of moedertaal, en je legt per taal vast waarvoor die nodig is. Dat komt
samen in het blok “Goed om te weten”, zodat de vacature de eis uitlegt in plaats van hem alleen te
stellen. De eis staat daarmee bij de eisen en niet bovenaan de vacature.

## Opmaak in de vacaturetekst

De generatoren leveren platte tekst met een kleine opmaaktaal: een regel die met `- ` begint is een
opsommingsregel, `**vet**` is vet, en een losse korte regel boven een opsomming is een tussenkop.
`renderRich()` in `n8-ui.html` maakt daar echte koppen en lijstjes van, op het scherm en in de
documenten. Bij kopiëren gaat dezelfde platte tekst mee, zodat die in een mail of het
vacaturesysteem bruikbaar blijft.

De tekst wordt ook op dubbele eisen gecontroleerd: zegt een must-have hetzelfde als een ingevuld
ervarings- of opleidingsveld, dan blijft de meest specifieke van de twee staan. Een harde taaleis
staat alleen in “Goed om te weten” en niet óók bij “Dit breng je mee”.

## Belangrijk: de vaste CGI-teksten zijn voorbeeldteksten

De blokken in de tekstbibliotheek (waarom CGI, wat wij in deze rol bieden, AI & futureproof,
arbeidsvoorwaarden, contact, acquisitie) zijn geschreven om de tool te kunnen demonstreren.
Ze moeten door HR of employer branding vervangen worden door de vastgestelde CGI-teksten.

Daarvoor zit er onder **Beheer → Teksten overnemen uit een bestaande CGI-vacature** een importeur:
plak een gepubliceerde CGI-vacature, de tool knipt hem op zijn koppen en stelt per stuk voor in
welk vast blok het hoort. Wat je overneemt is exact de tekst die je hebt geplakt — er wordt niets
herschreven en niets verzonnen. De overgenomen tekst loopt automatisch mee in alle vacatures die
dat blok gebruiken.

## Opslag

De vacature-id staat in de URL, dus de gegevens moeten een herlaadactie overleven. De state wordt
in de browser opgeslagen (`localStorage`). Mag een ingesloten weergave niet opslaan, dan blijft
alles werken maar waarschuwt de pagina dat wijzigingen bij herladen verdwijnen; onder
Beheer → Demo-opslag kun je dan alle gegevens als tekst kopiëren en later terugzetten.
Een link naar een vacature die hier niet bestaat geeft een uitleg met de beschikbare vacatures,
geen doodlopende melding. De demo doet nergens een volledige herlaadactie — ook “Demo terugzetten”
herstelt uit een momentopname in het geheugen, zodat een ingesloten weergave nooit op een
foutpagina van de host uitkomt.

## Bewust niet aanwezig

Dashboard, maandagreview, wekelijkse registratie, goedkeuringsflow, health-berekening en historie.
Verder geen pre-screeningformulier, geen knock-outvragen, geen automatische afwijzing, geen
cv-screening, geen AI-ranking of geschiktheidsscore, geen nationaliteits-, leeftijds- of
gendervelden, geen ATS-vervanging, geen automatische LinkedIn-berichten, geen scraping en geen
kandidaatdatabank.

## Acceptatietest

```
npm install playwright   # eenmalig, of gebruik een bestaande installatie
node acceptatie.mjs
```

41 browsergestuurde controles die de route van een hiring manager aflopen: een vacature aanmaken
via de wizard, elk veld op stap 1 achter elkaar invullen zonder dat de pagina breekt, typen zonder
dat de cursor wegspringt, de rol laten voorstellen, taalniveaus kiezen, voorstellen overnemen, de
tekst per blok aanpassen, een blok vastzetten dat bulkgeneratie overleeft, de stale-markering, de
Engelse blokkenset, het hele plan in één klik, de drie documenten, de tekstimporteur, de
rolverdeling met “Toch aanpassen”, herladen zonder gegevensverlies, CGI-huisstijl, darkmode en het
ontbreken van horizontale paginascroll.

Ook expliciet getest: dat interne informatie (salarisbedragen, de interne profielomschrijving) niet
in publieke output terechtkomt, dat verwijderde velden echt weg zijn, en dat een eis niet twee keer
in de vacaturetekst staat.
