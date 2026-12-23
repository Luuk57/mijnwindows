# GitHub-bestanden (Google Sheets Live Sync)

Plaats deze bestanden op de aangegeven plekken in je GitHub-repository:

- `core/firebase-bus.js` -> vervangt de oude Firebase-brug en wijst naar jouw Apps Script Web App.
- `index.html` -> opgeschoonde hoofdmap-index (zonder dubbel geneste service worker script).
- `proggies/locater_telefoon.html` -> gebruikt de gedeelde `core/firebase-bus.js`.

Let op: `Code.gs` hoort NIET op GitHub, maar in **Extensies -> Apps Script** van je Google Sheet.
