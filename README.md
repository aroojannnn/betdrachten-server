# Betdrachten

Gok voor de fun met je vrienden op voetbal — met **virtuele punten, geen echt geld**.
Iedereen maakt een eigen account (gebruikersnaam + wachtwoord), start met 1000 punten,
en zet in op wedstrijden die de beheerder toevoegt.

## Lokaal draaien

1. Zorg dat [Node.js](https://nodejs.org) is geïnstalleerd (versie 18 of hoger).
2. Open een terminal in deze map en installeer de dependencies:
   ```
   npm install
   ```
3. (Optioneel) kopieer `.env.example` naar `.env` als je instellingen wilt aanpassen
   (bv. een live-odds API key, zie hieronder).
4. Start de server:
   ```
   npm start
   ```
5. Open [http://localhost:3000](http://localhost:3000) in je browser.

De eerste persoon die een account aanmaakt wordt automatisch **beheerder** (te zien
aan het ⭐-sterretje) en krijgt toegang tot het "Beheer"-tabblad om wedstrijden toe
te voegen en uitslagen in te voeren.

## Data

Alle accounts, wedstrijden en inzetten staan in `data/data.json`. Dit bestand wordt
automatisch aangemaakt bij de eerste start, gevuld met een voorbeeldset Premier
League-wedstrijden. Zorg dat je dit bestand **niet** verwijdert als je data wilt
behouden, en maak er af en toe een back-up van als je eraan hecht.

## Live odds (optioneel)

Wedstrijden en quoteringen worden standaard **handmatig** ingevoerd via het
Beheer-tabblad. Wil je dit automatiseren:

1. Maak een gratis account op [the-odds-api.com](https://the-odds-api.com)
   (geen creditcard nodig, gratis tier tot ~500 requests/maand).
2. Zet je API-key in `.env`:
   ```
   ODDS_API_KEY=jouw-key-hier
   ```
3. Herstart de server. In het Beheer-tabblad verschijnt dan een werkende
   "Ververs live wedstrijden"-knop die actuele Premier League-wedstrijden en
   odds ophaalt.

Zonder key blijft alles gewoon werken, dan vul je het zelf in.

## Dit als echte website online zetten (deployen)

Dit is een gewone Node.js/Express-app, dus je kunt hem hosten bij bijna elke
partij die Node ondersteunt. Een paar simpele, vaak gratis opties:

- **Render.com**: nieuw "Web Service" aanmaken, je code uploaden/koppelen aan
  GitHub, build command `npm install`, start command `npm start`.
- **Railway.app**: vergelijkbaar, koppel je GitHub-repo en het start vanzelf.
- **Een eigen VPS**: code uploaden, `npm install && npm start`, eventueel met
  `pm2` om de server te laten doorlopen na een herstart.

Let op: `data/data.json` staat lokaal op de server. Bij gratis hostingdiensten
kan de schijf soms gereset worden bij een herstart — check dit bij je gekozen
provider als je data blijvend wilt bewaren, of vraag je host naar "persistent
storage" / "persistent disk".

## Waarom dit geen gokvergunning nodig heeft

Er wordt nergens echt geld ingezet, gewonnen of uitbetaald — alleen virtuele
punten zonder waarde buiten de app. Zodra je zou overwegen om hier ooit wél
echt geld aan te koppelen, verandert dat de juridische situatie volledig
(vergunningsplicht via de Kansspelautoriteit); dat valt buiten wat deze app doet.
