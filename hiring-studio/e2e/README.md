# Acceptatietest

`acceptatiecriteria.mjs` loopt de 23 acceptatiecriteria uit de opdracht na door
de echte applicatie in een browser te bedienen: vacature aanmaken via de wizard,
prioriteit P1 met reden en herbeoordelingsdatum, kandidaatprofiel met vijf
must-haves, functieverwachtingen, per blok genereren, één blok regenereren
zonder de andere te raken, vergrendelen (ook bij bulkgeneratie),
standaardteksten invoegen, volledige websitevacature plus kanaalvarianten,
Nederlandse en Engelse generatie, recruitmentstrategie met drie persona's, drie
LinkedIn-searches met Boolean strings, gespreksleidraad, funneldoelen en
handmatige resultaten, maandagdashboard met agenda, acties met eigenaar en
deadline, prioriteits- en health-labels, plus twee controles op de harde
grenzen: interne informatie komt niet in de publieke output, en er vindt nergens
een automatische kandidaatbeslissing plaats.

## Uitvoeren

```bash
npm run build
npm start -- -p 3100        # in een tweede terminal
npm run test:acceptatie
```

De test verwacht de applicatie op `http://localhost:3100` en een geseede
database (`npm run db:reset` als je opnieuw wilt beginnen). Hij maakt zelf een
extra testvacature aan; die blijft na de run staan met status Concept.

Chromium wordt gezocht op `/opt/pw-browsers/chromium-1194/chrome-linux/chrome`.
Pas `executablePath` in het script aan, of verwijder die regel om Playwright
zijn eigen browser te laten gebruiken (`npx playwright install chromium`).
