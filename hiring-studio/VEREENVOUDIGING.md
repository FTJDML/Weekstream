# Snoeien en terugzetten

Twee rondes. Eerst is er te veel geschrapt; daarna is alles teruggezet wat niet expliciet
gevraagd was. Dit document is de administratie van wat er wel en niet in zit, en waarom.
De klikbare demo (`demo/`) volgt deze scope; de Next.js-app in `src/` draagt nog de oorspronkelijke,
bredere scope en moet dezelfde behandeling krijgen.

## Bewust geschrapt — op expliciet verzoek

| Onderdeel | Waarom |
| --- | --- |
| Dashboard met KPI-tegels | Geen functionaliteit rond dashboarden nodig |
| Maandagreview en agenda-generator | Idem |
| Weekly execution: wekelijkse update, funnelregistratie, afwijzingsredenen | Registratie is geen doel van de tool |
| Goedkeuringen en historie als tabblad | Overbodig; de gereedheidschecklist volstaat |
| Rapportages | Volgt uit registratie die er niet meer is |
| Health-berekening (at risk / off track) | Hoorde bij het dashboard |
| VP-goedkeuring op P1 | Goedkeuringsflow was overbodig; er is ook geen VP in het team |
| Datum voor herbeoordeling bij prioriteit | Niet nodig |
| Headcount- en budgetgoedkeuringsvinkjes | Niet nodig in dit proces |
| Kanaalkaart: naam bij custom kanaal, eigenaar, budget, doelpersona, kernboodschap, resultaat tot nu toe | Doelgroep en boodschap staan al in het profiel en de aantrekkelijkheid |
| Zoekinput: vereiste en gewenste skills als eisen, plus sectoren, targetbedrijven, regio's, talen en certificaten | Dubbelop; wordt nu afgeleid uit het kandidaatprofiel |
| Targetbedrijf: businessunit, alternatieve titels, alumni, apart accountconflict-vinkje | Teruggebracht tot naam, titels, prioriteit, of benaderen mag, en een toelichting |
| CEFR-codes (A1–C2) | Vervangen door Basis / Goed / Vloeiend / Native |

## Onterecht geschrapt — teruggezet

Dit was te ver gaan: hier is niet om gevraagd, en het dient juist de doelen van de tool.
Alles staat er weer, waar het detail betreft achter een uitklapbare sectie zodat het compact blijft.

- **Certificaten** met alternatieven en de vraag hoe recruitment ze verifieert.
- **Taal**: "hoe bespreekt of toetst recruitment dit?" — dit landt letterlijk in de gespreksleidraad.
- **Must-have**: "wie mag een uitzondering goedkeuren?"
- **Aandachtspunten**: reden, of een uitzondering mogelijk is, en wie daarover beslist.
- **Opleiding**: specifieke opleiding vereist, andere toegestane richtingen, must-have of voorkeur,
  vergelijkbare ervaring toegestaan, publiek opnemen.
- **Ervaring**: aantal jaren als harde eis, eerdere functietitels, gewenste project-, team- of
  klantcomplexiteit.
- **Beschikbaarheid**: specifiek gebied, beschikbaar vanaf, dagen op locatie, internationale
  reisbereidheid.
- **Prioriteit P1–P4** met reden, businessdeadline, omzet- of klantkritisch, en wie het niveau
  vaststelde. Het niveau bepaalt de standaard sourcinginzet per week, de feedbacktermijn en het
  evaluatiemoment. Alleen de herbeoordelingsdatum en de VP-goedkeuring blijven eruit.
- **Fasen**: elf statussen in plaats van vijf, inclusief interview- en offerfase.
- **Functietitels voor sourcing**, waar de AI-titelsuggesties uit de LinkedIn-strategie landen.
- **Externe referenties**: ATS-ID, ATS-link en LinkedIn-link, met snelkoppelingen in de kop.
- **Publicatie-instellingen**: taal van de vacaturetekst, portfolio verplicht, vaste CGI-teksten
  automatisch toevoegen.
- **Kanalen**: start- en einddatum en extra instructies.
- **Rolverdeling** tussen hiring manager en recruitment.

## Rolverdeling: zichtbaar, niet dwingend

De hiring manager legt rol en profiel vast, recruitment legt aanpak en planning vast, en de
vacaturetekst is gedeeld werk. Ben je niet de eigenaar van een blok, dan staat het op lezen met
een melding wie het beheert — en één knop **Toch aanpassen** om het alsnog te wijzigen. Zo blijft
de verantwoordelijkheid zichtbaar zonder dat een intake vastloopt omdat de verkeerde persoon
achter het scherm zit. De matrix staat onder Beheer → Team → "Wie mag wat wijzigen".

## Niets blokkeert de voortgang

- Om een vacature aan te maken zijn alleen titel, businessunit en hiring manager nodig.
- De vroegere Definition of Ready is een adviserende checklist "gereed voor recruitment" die
  statuswijzigingen niet tegenhoudt.
- De voortgangsberekening bleef eerder op 50% hangen en telt nu alleen velden die er werkelijk
  toe doen.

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
- **CGI-huisstijl**: rood woordmerk en primaire acties in CGI-rood, paars voor accenten en links,
  rechtere hoeken, Figtree en Source Sans 3. De merkkleuren staan in één tokenblok bovenaan
  `demo/src/n1-head.html`. Let op: cgi.com is vanaf de bouwomgeving niet bereikbaar, dus de
  hexwaarden zijn niet aan de bron gecontroleerd.
- **Team**: Mirjam, JK, Chris en Floris als hiring managers; Kimberley en Natrah als recruiters.

## Derde ronde: correcties op de inhoud en een echte bug

- **Businessunit staat vast** op Retail & Consumer Services. Het team binnen die unit is een apart,
  optioneel veld "Expertisegebied" (Data & AI, Commerce & Supply Chain, Managed Services, …).
- **Contractvorm** is nu Fulltime, Parttime, Stage of Traineeship.
- **"Wat kan iemand opbouwen" was verplicht en onduidelijk.** De kaart heet nu "Wat maakt déze
  functie interessant", niets erin is verplicht, en er staat expliciet bij dat het algemene
  CGI-verhaal — CGI Partner worden, aandelenparticipatieplan, winstdeling, pensioen,
  opleidingsbudget, CGI Academy — al in de vaste tekstblokken zit en hier niet herhaald hoeft te
  worden. Deze kaart gaat alleen over wat aan déze rol anders is.
- **Waar zoeken we wel en niet** is een eigen blok in het recruitmentplan: regio's en steden waar
  wel wordt gezocht, waar niet en waarom, plus de bedrijven die niet benaderd mogen worden. Het
  stuurt de regiofilters in de LinkedIn-searches en staat in het planningsdocument.
- **De zes stappen zijn genummerd** met per stap het doel eronder en een volgende/vorige-knop
  onderaan, zodat de route van intake naar overdracht compleet en zichtbaar is.
- **Bug: "vacature niet gevonden" na invullen.** De vacature-id staat in de URL terwijl de gegevens
  alleen in het geheugen stonden. Elke herlaadactie van de pagina (of van de ingesloten weergave)
  wiste je werk terwijl de URL bleef verwijzen naar een vacature die niet meer bestond. De state
  wordt nu in de browser opgeslagen, de melding is vervangen door een uitleg met de beschikbare
  vacatures, en er is een export/import als tekst voor het geval opslaan niet mag.
- **Bug: de pagina bouwde zichzelf opnieuw op tijdens het verlaten van een veld**, waardoor de
  DOM-vervanging kon klappen ("The node to be removed is no longer a child of this node"). Het
  opnieuw opbouwen gebeurt nu ná de gebeurtenis, en bij gewoon typen wordt er helemaal niet
  opnieuw opgebouwd — de cursor springt dus niet meer weg.
- **De vaste CGI-teksten zijn expliciet gelabeld als voorbeeldtekst** die HR moet vervangen. Ze
  waren door mij geschreven en zijn niet de officiële CGI-teksten; cgi.com en cgi.njoyn.com zijn
  vanaf de bouwomgeving niet bereikbaar, dus ik kan ze daar niet aan controleren.

## Vierde ronde: de tool denkt mee

- **"Ontbreekt" was onlogisch.** De tekstblokken werden pas gevuld als je op genereren klikte,
  terwijl je in stap 1 en 2 al alles had ingevuld. Stap 3 vult nu automatisch wat gevuld kan worden,
  één keer per vacature en taal. Blokken die nog niet kunnen, blijven leeg met de reden eronder in
  de blokkenlijst — "wordt gevuld uit: expectations, attractiveness" — in plaats van "Ontbreekt"
  zonder uitleg. Staat er een blok op "opnieuw controleren", dan werkt één knop precies die
  blokken bij.
- **Suggestiebibliotheek per rolfamilie** (`demo/src/n6b-suggest.html`). Uit de functietitel, het
  expertisegebied en de onderbouwing leidt de tool af om welke rolfamilie het gaat, hoeveel jaar
  ervaring de richtlijn is (ook uit "drie jaar", niet alleen "3 jaar") en of er retailcontext is.
  Daarop volgen voorstellen voor must-haves, taaleisen, certificaten, voorkeuren, aandachtspunten
  voor de screen, functieverwachtingen en zoektermen.
- **Kiezen, niet ondergaan.** Elke suggestie is een aanvinkbare regel; je neemt over wat past.
  Overgenomen items krijgen het label "Overgenomen suggestie", dat verdwijnt zodra je de tekst
  aanpast. De custom velden blijven onveranderd beschikbaar voor wat specifiek is aan deze rol.
- **Certificaten uit een dropdown**, met de certificaten van de herkende rolfamilie bovenaan en de
  rest daaronder, inclusief een alternatief per certificaat.
- **Zoektermen laten voorstellen** in stap 4: titels, verplichte en extra zoektermen,
  uitsluitwoorden en sectoren, samengevoegd met wat er al staat.

De suggesties zijn een beheerde bibliotheek in de code, geen verzonnen inhoud: alles is na te
lezen en aan te passen. Met een echte AI-provider vult het model dezelfde categorieën, onder
dezelfde regel dat de gebruiker kiest.

## Vijfde ronde: structuur, eigendom en opmaak

De stappen waren rommelig: belangrijke vragen kwamen laat, en de indeling volgde niet de manier
waarop je een case opbouwt. Herzien:

- **Zes stappen in de volgorde van het verhaal**: de aanvraag (waarom, voor welke klant, kaders) →
  de rol (wat gaat iemand doen, wat maakt het aantrekkelijk) → het profiel → de vacaturetekst → de
  opdracht aan recruitment → de overdracht. De LinkedIn-uitwerking is onderdeel van de opdracht
  geworden in plaats van een losse stap.
- **Wat eerder ontbrak, staat nu vooraan**: voor welke klant of welk programma, nieuw of vervanging,
  of het werk commercieel gegund is, en wat er gebeurt als de vacature niet tijdig gevuld wordt.
- **Eigendom omgedraaid.** De hiring manager bouwt de hele case, inclusief de opdracht aan
  recruitment. Recruitment ontvangt de overdracht. Eerder was het plan van recruitment; dat was
  verkeerd.
- **Afdeling is en blijft Retail & Consumer Services.** De onderverdeling in praktijken is eruit;
  wat overblijft is een optioneel klantsegment (food retail, non-food, e-commerce, …).
- **Rustiger UI.** Een stappenrail links met per stap het doel, secties met een reden eronder in
  plaats van kaartjes op kaartjes, en veel minder labels: alleen een rood sterretje bij wat echt
  nodig is en een klein "intern" bij wat nooit publiek wordt. De derde kolom is verdwenen.
- **Opmaak in de vacaturetekst.** Tussenkoppen, opsommingen en vette aanlopen in plaats van één
  blok platte tekst, op het scherm én in de documenten.
- **Enthousiastere toon** als standaard: je-vorm, een openingsvraag, concrete beloftes.
- **Taal- en werkrechteis niet meer bovenaan.** Die staat nu bij de eisen, in een blok "Goed om te
  weten" dat automatisch wegvalt wanneer er geen harde taaleis is en sponsoring beschikbaar is.
- **Contractvormen**: Fulltime, Parttime, Stage, Traineeship.

Over standaardisatie van online: cgi.com en cgi.njoyn.com zijn vanaf de bouwomgeving geblokkeerd
door de netwerkproxy, dus de officiële CGI-teksten en merkkleuren kunnen hier niet worden
opgehaald of gecontroleerd. De vaste tekstblokken zijn daarom voorbeeldteksten, overal als zodanig
gelabeld, en in Beheer in één keer te vervangen door de echte versie.

## Ronde 5: de vijf stappen veld voor veld herbouwd

Per stap is precies gedaan wat er gevraagd is: alles wat niet nodig is eruit, en wat overblijft in
een logische volgorde met de voorstellen bij het veld waar ze horen.

**Stap 1 — de aanvraag.** Weg: klantsegment, "waarom bestaat deze vacature", nieuw of vervanging,
commerciële status, klant of programma, wat gebeurt er bij niet tijdig vullen, reden voor de
prioriteit, klant- of businessdeadline, omzetkritisch, aantal hires, standplaats, werkmodel, dagen
op locatie en de externe referenties. Gebleven: publieke titel, interne CGI-rolnaam, afdeling
(vast), functieniveau, prioriteit, contractvorm, uren per week, beide startdata, salarisrange,
hiring manager en recruiter.

"Waarom is deze vacature nodig" is vervangen door één groot veld: **"Omschrijf zo uitgebreid
mogelijk wat je zoekt in het profiel dat deze vacature moet vervullen."** Dat is nu de hoofdbron
van de tool. Eronder staat live wat de tool eruit opmaakt — rolfamilie, jaren ervaring,
retailcontext — en hoeveel voorstellen dat oplevert bij de volgende stappen. De rolfamilie wordt
gescoord in plaats van simpel gematcht, zodat een uitgebreide tekst niet alle vier de families
tegelijk raakt.

**Stap 2 — de rol.** De acht aantrekkelijkheidsvelden zijn helemaal weg en gestandaardiseerd: er
is een vast CGI-blok "Wat bieden wij jou in deze rol?" en een vast blok "AI & futureproof". Op de
stap staat nu welke vaste teksten er zijn en waar je ze aanpast. De opbouw is omgedraaid: je begint
met één knop "Zet de voorstellen erin", die uit je eigen omschrijving verwachtingen maakt; pas
daarna staan de resterende voorstellen ingeklapt onder de lijst.

**Stap 3 — het profiel.** Het grote suggestieblok bovenaan is weg; elk voorstel staat nu bij zijn
eigen veld. De volgorde is taal → certificaten → ervaring en opleiding → waar vinden we dit profiel
→ praktische voorwaarden → must-haves (als laatste). Taal: Nederlands en Engels staan er altijd in,
met een echt niveau (A1 t/m C2 of moedertaal) en het gebruik waarvoor het nodig is; de tekst
onderbouwt de eis daarmee in "Goed om te weten". Certificaten: alleen nog de lijstkeuze plus zelf
invullen. Ervaring: minimum jaren en de drie vinkjes blijven; type retailervaring en behaalde
resultaten zijn weg. Opleiding staat standaard uitgeklapt met alle opties. Functietitels krijgen
aanvinkbare AI-voorstellen. Weg: sectoren en alternatieve sectoren (nu vast: Retail, Consumer
services, Consultancy, met een vinkje "buiten deze sectoren mag ook"), extra functietitels,
interessante werkgevers, gewenste regio (nu vast Randstad, met een vinkje), vereiste aanwezigheid,
reisbereidheid, specifiek gebied, beschikbaar vanaf, dagen op locatie, internationale
reisbereidheid, inzetbaarheid publiek opnemen, voorkeuren, aandachtspunten voor de screen en de
verdieping voor de gespreksleidraad.

**Stap 4 — de vacaturetekst.** De driekolomseditor is weg. Er staat nu één kolom: de vacature zoals
kandidaten hem lezen, en per alinea een knop "Aanpassen" die precies die tekst opent. Wat nog niet
gevuld is staat onderaan met de reden erbij. Alles wat je zelden nodig hebt — welke blokken erin
staan, de publicatie-instellingen en de kanaalversies — zit achter één opening.

**Stap 5 — de opdracht aan recruitment.** Van een pagina met acht kaarten en veel invulvelden naar
één knop **"Maak het hele plan"**, die de opdracht, de planning, de zoektermen, de funneldoelen, de
reviewcriteria en de LinkedIn-search in één keer voorstelt. Daarna lees je vijf overzichtelijke
blokken na; bijstellen zit per blok achter "Bijstellen".

**Vast in plaats van gevraagd.** Standplaats (Amsterdam), werkmodel (hybride, gemiddeld drie dagen),
zoekgebied (Randstad) en sectoren staan in één `FIXED`-blok in de code. Ze worden niet meer
uitgevraagd maar staan wel duidelijk in de vacaturetekst en in de opdracht aan recruitment.

**Verder in deze ronde**
- De enige volledige herlaadactie is eruit; "Demo terugzetten" herstelt nu uit een momentopname in
  het geheugen. Daarmee is de "forbidden"-pagina bij navigeren verdwenen.
- Het vacaturedocument had de titel dubbel (brieffhoofding én advertentie); dat is opgelost.
- Een eis die twee keer werd gesteld (bijvoorbeeld de ervaringsjaren uit het veld én uit een
  must-have) wordt nu samengevoegd: de meest specifieke formulering blijft staan. Een harde taaleis
  staat alleen nog in "Goed om te weten".
- Onder Beheer kun je een bestaande CGI-vacature plakken; de tool knipt hem op zijn koppen en stelt
  per stuk voor in welk vast blok het hoort. Wat je overneemt is letterlijk wat je hebt geplakt.

## Ronde 6: de omschrijving wordt echt gelezen

Stap 2 nam de omschrijving uit stap 1 niet goed over. De eerste versie splitste de tekst op
alinea's, nam de eerste zin, kapte die af op negen woorden met een `…` en zette dezelfde tekst nog
een keer in het veld "werkzaamheden". Daardoor werd "Ik zoek een senior data scientist met zes jaar
ervaring" een functieverwachting — dat is een kandidaatprofiel, geen taak — en viel de laatste zin
van een alinea ("twee juniors begeleiden") helemaal weg.

Nu leest de tool per **zin en bijzin** en bepaalt hij of het gaat over wat iemand gaat **doen** of
over wat iemand moet **meebrengen**:

- taken worden een voorgestelde functieverwachting op stap 2;
- eisen worden een voorgestelde must-have op stap 3, in jouw eigen formulering.

Een zin wordt geknipt op een dubbele punt, op "en dat", en op "die" wanneer daar het werk in zit.
"Een analist met drie jaar ervaring die een forecastvraagstuk kan oppakken" valt daarmee uiteen in
de eis links en de taak rechts. Voegwoorden blijven staan zoals je ze typte: "Azure of Databricks"
wordt geen "Azure en Databricks".

Van een taak maakt de tool een korte titel met het werkwoord achteraan, zoals het Nederlands dat
doet: "twee retail-dataprogramma's inhoudelijk kan leiden" wordt "Twee retail-dataprogramma's
inhoudelijk leiden". Modale hulpwerkwoorden (kan, moet, wil, helpt) gaan eruit en een vervoegd
werkwoord gaat terug naar de infinitief — uitsluitend via een vaste werkwoordenlijst, zodat er nooit
een vervoeging wordt bedacht.

Bij een eis blijft jouw zin staan. Waar het veilig kan wordt die netjes gemaakt: "Ik zoek een X met
Y" levert Y op, en een regel met precies één bekend vervoegd werkwoord gaat naar de je-vorm
("iemand het retaildomein al kent" wordt "Je kent het retaildomein al"). Staat er een tweede
persoonsvorm in, dan is de zin te samengesteld en houdt de tool jouw formulering aan met "Iemand
die …" ervoor. Bij twijfel wordt iets een must-have en geen functieverwachting: een must-have die je
niet aanvinkt is onschadelijk, een verzonnen functieverwachting komt in de vacaturetekst terecht.

Verder in deze ronde:
- Bij elke voorgestelde verwachting en must-have staat nu de zin uit je omschrijving waar hij uit
  komt, zodat je kunt zien of de interpretatie klopt.
- Wat er aan het eind moet staan en wanneer het gelukt is, vult de tool niet in — dat weet de hiring
  manager. Dat staat er ook zo bij.
- "Zet deze taken erin" zet alleen jouw eigen taken erin; de voorstellen uit de rolbibliotheek
  blijven aanvinkbaar staan in plaats van dat ze ertussen worden gemengd.
- Hoogstens één voorgestelde eis over ervaringsjaren, en een bibliotheeksuggestie die hetzelfde zegt
  als jouw eigen regel valt weg (was: dertien voorstellen met drie dubbelingen, nu acht).
- Een fout in de eis-herkenning is opgelost: de regex was bij het samenstellen van het bestand
  verkeerd ge-escaped en matchte daardoor nooit, waardoor elke eis met een werkwoord erin als taak
  werd gelezen.

## Ronde 7: de omschrijving als document lezen

Op een echte omschrijving — een volledige conceptvacature van ruim duizend woorden met kopjes en
tweeënveertig opsommingsregels — deed de vorige lezer het nog steeds slecht. Hij las per zin en
kwam met "De rol nadrukkelijk verder dan het uitvoeren van analyses" en "Je bent inhoudelijk
nieuwsgierig, stelt de juiste vragen en kunt technische keuzes begrijpelijk uitleggen aan zowel
technische als" — afgekapt, ongrammaticaal, en het zijn eigenschappen en geen taken. De veertien
verantwoordelijkheden die er letterlijk als opsomming stonden, werden grotendeels genegeerd.

De oorzaak: een hiring manager schrijft geen losse zinnen maar een document. Kopjes en opsommingen
zijn een veel betrouwbaarder signaal dan het werkwoord in een zin. Dat is nu de basis.

**Structuur eerst.** De tekst wordt in secties geknipt op de kopregels, en per kop wordt bepaald
waar de sectie over gaat: verantwoordelijkheden en "de functie" leveren taken, "wat we verwachten"
en "de kandidaat beschikt over" leveren eisen, "Certificeringen" levert certificaten, en
"afbakening" wordt overgeslagen. Een lange regel die op een dubbele punt eindigt levert zijn laatste
zin als subkop op, zodat de opsomming onder "Daarbij werk je aan zowel:" bij het juiste kopje hoort.
Opsommingsregels zijn afzonderlijke items en staan al in de infinitief, dus die krijgen alleen een
hoofdletter. Heeft de kop een werkwoord, dan lenen regels zonder werkwoord dat: "technische en
semantische datamodellen" wordt "Werken aan technische en semantische datamodellen".

Resultaat op diezelfde tekst: twintig taken, allemaal letterlijk de verantwoordelijkheden die er
stonden, plus vierentwintig eisen, zes certificeringen en twee talen met hun niveau.

**Negatieve afbakeningen gaan eruit.** "We zoeken géén senior data architect", "de rol gaat verder
dan analyses maken", "een Jira-certificering is geen vereiste" — nuttige context voor de hiring
manager, maar geen taak en geen eis.

**Een fout in de Nederlandse stamvorming opgelost.** De stam van "vertalen" is "vertaal", niet
"vertal": in een open lettergreep verdubbelt de klinker. Daardoor werd "je vertaalt" niet als
werkwoord herkend en belandde die regel bij de eisen. `verbStem()` heeft nu vier regels — "-eren"
wordt "-eer", "-en" eraf, dubbele consonant inkorten, klinker verdubbelen — met de uitzonderingen
voor "houden" en "verzamelen". Er is een aparte test die die zes vormen controleert.

**Woordorde.** Bij een taakzin die met de je-vorm begint gaat het werkwoord naar de infinitief, en
in het Nederlands staat die achter het object: "Je vertaalt een businessvraagstuk naar X" wordt "Een
businessvraagstuk vertalen naar X", niet "Vertalen een businessvraagstuk naar X". Scheidbare
werkwoorden worden samengevoegd: "je werkt samen met …" wordt "Samenwerken met …".

**Kiezen in plaats van vullen.** Twintig taken passen niet in vijf verwachtingen. Stap 2 en stap 3
tonen nu een keuzelijst met een teller ("nog drie plekken vrij") in plaats van een knop die alles
erin zet.

**Meer uit de tekst gehaald.** De genoemde certificeringen komen bovenaan bij de
certificaatvoorstellen. Bij Taal staat een regel "Uit jouw omschrijving: Nederlands → C1, Engels →
C1" met een knop om die niveaus over te nemen, met de zin uit je tekst als onderbouwing. Een
genoemd opleidingsniveau werkt hetzelfde.

## Ronde 7b: taal, opleiding, werkrecht en visum weer vindbaar

Die vier waren niet verdwenen maar wel onvindbaar geworden: "Opleiding" was in ronde 5 een subkopje
binnen "Ervaring" geworden, en werkrecht, visum en woonplaats zaten onder de vage kop "Praktische
voorwaarden". Nu:

- Opleiding is weer een eigen kaart, met alle opties en een voorstel uit je omschrijving.
- "Praktische voorwaarden" heet nu **"Werkrecht, visum en woonplaats"** en zegt in de toelichting dat
  die drie punten in het blok "Goed om te weten" van de vacature terechtkomen.
- Bovenaan stap 3 staat een inhoudsopgave met alle zeven onderdelen, met een anker per onderdeel.
- De stappenrail noemt ze ook: "Taal en niveau, certificaten, ervaring, opleiding, werkrecht en
  visum, must-haves."

De acceptatietest controleert nu expliciet dat die zeven onderdelen er staan, dat werkrecht, visum,
woonplaats en opleiding echte velden zijn, en dat de rail ze noemt — zodat ze niet nog een keer
stilletjes kunnen verdwijnen.

## Ronde 8: de planning kan niet terug in de tijd, en de documenten zijn te downloaden

**Planning.** De planning werd teruggerekend vanaf de gewenste startdatum en kwam bij een korte
doorlooptijd achter vandaag uit: een vacature die vorige maand live had moeten gaan. De datum is
bekend, dus dat hoort niet te kunnen. `proposePlan()` houdt de startdatum leidend maar plant nooit
voor vandaag: is er dertien weken of meer, dan wordt gewoon teruggerekend; is er minder, dan worden
de fasen proportioneel samengeperst tussen vandaag en de startdatum; is de startdatum al geweest,
dan staat alles op vandaag met de melding dat die datum niet meer haalbaar is. De datumvelden van de
toekomstige mijlpalen hebben een ondergrens van vandaag, dus ook met de hand kan het niet.
`planWarnings()` benoemt wat er niet klopt zonder te blokkeren — behalve bij een vacature die al
loopt, want dan is een publicatiedatum in het verleden een feit en geen fout.

**Downloaden als pdf.** De drie documenten konden alleen worden geprint of als tekst gekopieerd. Nu
is er per document een echte pdf. Die wordt in de pagina zelf gemaakt (`n7c-pdf.html`, een eigen
pdf-schrijver met de echte Helvetica-tekenbreedtes): een externe bibliotheek kan niet, want de
beveiliging van een ingesloten weergave blokkeert scripts van andere domeinen. De pdf wordt opgebouwd
uit de HTML van hetzelfde document dat op het scherm staat, dus er is geen tweede versie van de
inhoud die uit elkaar kan lopen. Het bestand wordt aan de weergave aangeboden en jij bevestigt de
naam; mag pdf niet, dan gaat hetzelfde document als tekstbestand mee en staat dat er ook bij; mag
downloaden helemaal niet, dan verdwijnt de knop en blijven Printen en Kopiëren over.

## Ongewijzigd: de harde grenzen uit de bouwbriefing

- Interne informatie komt niet in publieke output — de scheiding zit in de contextbouwer, niet in
  een filter achteraf.
- Geen cv-screening, geen ranking, geen geschiktheidsscore, geen automatische afwijzing.
- De reviewcriteria zijn een handmatige checklist zonder totaalscore.
- Geen leeftijd, gender, nationaliteit of herkomst als selectieveld.
- Geen berichten versturen en niet scrapen op LinkedIn.
- Vergrendelde standaardteksten worden nooit herschreven en regeneratie raakt geen ander blok.
