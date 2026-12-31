# Sup' Planner

## Files
| File | What it is | When you change it |
|---|---|---|
| `festivals.json` | The list in the festival drop-down | Adding a festival |
| `mmf26.json`, `gp27.json` | One per festival: days, key times, sets | Set times drop or change |
| `index.html` | The page: screens and dialogs | Changing wording or layout |
| `styles.css` | How it looks (the generated Tailwind block is at the bottom) | Changing styling |
| `app.js` | How it works | Changing behaviour |
| `qrcode.js` | QR code library (third party) | Never |
| `sw.js` | Offline use and updating | Rarely |
| `map.html` | The site map, built from `map-src/` | Map changes (see `map-src/README.md`) |
| `licences.txt`, `manifest.webmanifest`, icons | Credits and home-screen install | Rarely |

## Before set times: the lineup
`"lineup"` lists the acts so people can heart them. It shows while `"sets"` is empty.
Once you add sets, the timetable replaces the lineup. **Keep each name spelled the same** so hearts carry over
(if you must change a name, give the set `"id"` set to the old name in lower case with no spaces or punctuation).
`musicStarts` drives the countdown after gates open.
Sets take `genre`, `note` and `type` from the matching lineup line, so a set only needs `day`, `start`, `end` and `name`.

## When Golden Plains times drop
Edit `gp27.json` and upload it. Nothing else needs to change.

Add one line per set inside `"sets"`, **in running order**, with a comma between lines (no comma after the last):

```json
  "sets": [
    {"day":"sat","start":"13:00","end":"13:45","name":"Example Band","genre":"Indie rock","note":""},
    {"day":"sat","start":"23:30","end":"00:30","name":"Late Example","genre":"Disco"},
    {"day":"sat","start":"00:30","end":"02:00","name":"After Midnight Example","genre":"Techno"}
  ]
```

- `day` is the night the set belongs to. Times after midnight stay on that night; the app works out the date.
- `start` and `end` are 24-hour times.
- Traditions and breaks: add `"type":"break"`.
- Lasers when the card is tapped: add `"effect":"lasers"`. Eyelids and a warm glow: `"effect":"blink"`.
- A listen button on the card: add `"link":"https://..."`.
- Also fill in `gatesOpen` (like `2027-03-06T08:00`) for the countdown, and `keyTimes`.

## A new festival
Copy `gp27.json`, change `id`, `name`, `fullName`, `days`, `savedAs` and `shareCode` (the last two must be new),
then add a line to `festivals.json`. Change `"default"` there to choose what new visitors see.
For festivals between April and early October set `"utcOffset": "+10:00"`.

## Look of each festival
In the festival's file, `"theme"` sets the colours (six-digit codes like `#211C45`) and `"icon"` names the badge shown top left
(upload that `.svg` beside the file). Tap the badge to toggle the ants.
The home-screen icon (`icon-*.png`, `apple-touch-icon.png`, `manifest.webmanifest`) is shared by all festivals.

## Updates
The app opens from its saved copy, then checks for newer files. If it finds any, it refreshes itself,
or shows "Update ready" if you are already using it. After refreshing it goes back to the same screen and place, and it
waits if you are typing or have something open.
`index.html`, `styles.css`, `app.js` and `qrcode.js` are swapped together, so upload related changes in one commit.
Raise the number in the `CACHE` name in `sw.js` with every release. The footer shows it, so you can tell which version a phone has.
Each phone then checks every file but only downloads the ones that changed.

On a first visit the app and set times are saved first, then it works offline. Fonts and the map follow in the background,
and carry on where they stopped if the signal drops. A thin bar above the bottom tabs shows progress, then "Ready for offline ✓".

## Styling
`styles.css` ends with a generated block of Tailwind classes. A Tailwind class that isn't already there does
nothing, so write a normal CSS rule above that block instead.

## Check it
Open the app after uploading. If a file has a mistake, the app names the file and the problem.
The map and survival guide are shared by all festivals.

## Disclaimer

Unofficial, fan-made tool. Not affiliated with or endorsed by MMF Pty Ltd. For official updates and changes, see [mmf.com.au](https://mmf.com.au) (Meredith) or [goldenplains.com.au](https://goldenplains.com.au/) (Golden Plains).
