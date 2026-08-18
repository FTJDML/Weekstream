# Vereenvoudiging na de eerste review

De eerste versie was op onderdelen overkill. Dit is wat op verzoek is geschrapt, gewijzigd en
toegevoegd. De klikbare demo (`demo/`) is volledig volgens deze scope herbouwd; de Next.js-app
in `src/` draagt nog de oude, bredere scope en moet dezelfde behandeling krijgen.

## Geschrapt

| Onderdeel | Reden |
| --- | --- |
| Dashboard met KPI-tegels | Geen functionaliteit rond dashboarden nodig |
| Maandagreview en agenda-generator | Idem |
| Weekly execution: wekelijkse update, funnelregistratie, afwijzingsredenen | Registratie is geen doel van de tool |
| Goedkeuringen en historie (tabblad) | Overbodig; de gereedheidschecklist volstaat |
| Rapportages | Volgt uit registratie die er niet meer is |
| Health-berekening (zes regels, at risk / off track) | Hoorde bij het dashboard |
| P1–P4-prioriteit met VP-goedkeuring en herbeoordelingsdatum | Vervangen door één urgentieveld |
| Headcount- en budgetgoedkeuringsvinkjes | Niet nodig in dit proces |
| Datum voor herbeoordeling | Niet nodig |
| Kanaalkaart: naam bij custom kanaal, eigenaar, budget, doelpersona, kernboodschap, resultaat tot nu toe, start- en einddatum, extra instructies | Doelgroep en boodschap staan al in het profiel en de aantrekkelijkheid |
| LinkedIn-input: vereiste skills, gewenste skills als eisen, sectoren, targetbedrijven, regio's, talen, certificaten | Dubbelop; wordt nu afgeleid uit het kandidaatprofiel |
| Targetbedrijf: businessunit, alternatieve titels, alumni, accountconflict, extra instructie | Teruggebracht tot naam, titels, prioriteit en of benaderen mag |
| Aparte kaart "functietitels voor sourcing" | Ging op in de zoektermen |
| Rechtenmatrix die velden uitschakelde | Blokkeerde het invullen; rol bepaalt nu alleen verantwoordelijkheid |
| CEFR-codes (A1–C2) | Vervangen door Basis / Goed / Vloeiend / Native |

## Gewijzigd

- **Negen tabbladen → zes**: Rol & context, Kandidaatprofiel, Vacaturetekst, Recruitmentplan,
  LinkedIn-strategie, Documenten.
- **Twee pagina's**: Vacatures en Beheer. Tekstbibliotheek en Instellingen zijn samengevoegd.
- **Functieverwachtingen en functiespecifieke aantrekkelijkheid** staan nu bij Rol & context,
  vóór de tekstgeneratie, in plaats van eronder. De generator gebruikt precies wat daar publiek
  is ingevuld.
- **Taal per taalregel**: spreken en schrijven met een Native-optie; "voor welke werkzaamheden
  is de taal nodig?" en "zakelijke reden" zijn beide optioneel.
- **Niets blokkeert meer.** Alleen titel, businessunit en hiring manager zijn nodig om een
  vacature aan te maken; de rest vul je aan wanneer je het weet. De vroegere Definition of
  Ready is een adviserende checklist "gereed voor recruitment" geworden die statuswijzigingen
  niet tegenhoudt. De voortgangsberekening bleef eerder op 50% hangen en telt nu alleen velden
  die er werkelijk toe doen.
- **Kanaalinput, targetbedrijven en zoektermen** staan ingeklapt onder één sectie bij het
  recruitmentplan, zodat je er niet langs hoeft om een plan te genereren.
- **Team**: Mirjam, JK, Chris en Floris als hiring managers; Kimberley en Natrah als recruiters.
- **CGI-huisstijl**: rood woordmerk en primaire acties in CGI-rood, paars voor accenten en
  links, rechtere hoeken, Figtree en Source Sans 3. De merkkleuren staan in één tokenblok
  bovenaan `demo/src/n1-head.html`, zodat brand of HR ze in één keer kan vervangen door de
  exacte waarden uit de CGI-brandguide (cgi.com is vanaf de bouwomgeving niet bereikbaar, dus
  de hexwaarden zijn niet aan de bron gecontroleerd).

## Toegevoegd

- **Planning en deadlines** per vacature: intake, publicatie, eerste shortlist,
  hiring-managerinterviews, besluit en aanbod. "Planning voorstellen" rekent terug vanaf de
  gewenste startdatum met ongeveer acht weken tussen aanbod en start voor de opzegtermijn, en
  waarschuwt wanneer de publicatiedatum al in het verleden ligt.
- **Drie printbare documenten**:
  1. de publieke vacaturetekst;
  2. het profielprofiel voor recruitment — kern van de rol, ideale en minimaal acceptabele
     kandidaat, must-haves met waar je op let, randvoorwaarden, drie talentpersona's,
     targetbedrijven, reviewcriteria en de vragen voor de screen;
  3. het recruitmentplan met planning, kanalen, sourcinginzet, funneldoelen, selectieproces en
     risico's.
  Elk document is te printen (schone PDF via het printvenster) en als platte tekst te kopiëren.

## Ongewijzigd

De harde grenzen uit de bouwbriefing staan er nog steeds:

- interne informatie komt niet in publieke output — de scheiding zit in de contextbouwer, niet
  in een filter achteraf;
- geen cv-screening, geen ranking, geen geschiktheidsscore, geen automatische afwijzing;
- de reviewcriteria zijn een handmatige checklist zonder totaalscore;
- geen leeftijd, gender, nationaliteit of herkomst als selectieveld;
- geen berichten versturen en niet scrapen op LinkedIn;
- vergrendelde standaardteksten worden nooit herschreven en regeneratie raakt geen ander blok.
