# Modulaire Windows 95/98 Web-OS (Tablet & Telefoon)

Deze zip bevat de modulaire basis om direct in 1 keer naar GitHub te uploaden:

- `core/modules.js` — Centrale lijst van alle apps/modules voor **tablet én telefoon**.
- `core/firebase-bus.js` — Gedeelde Firebase-brug (`WinBus`) met live listeners en veilige `saveTrip()` / `finishTrip()`.
- `tablet.html` — Windows 95/98 desktop die zijn bureaublad & Startmenu automatisch opbouwt uit `core/modules.js`.
- `telefoon.html` — Mobiel menu dat zijn grote touch-tegels automatisch opbouwt uit `core/modules.js`.
- `proggies/vervoer_telefoon.html` — De schone mobiele Vervoer-app gekoppeld aan `WinBus`.

## Een nieuwe module toevoegen
Open `core/modules.js` en voeg één object toe aan `MODULES`. Hij verschijnt direct op zowel de tablet als de telefoon.
