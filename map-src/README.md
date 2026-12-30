# Site map source

`../map.html` is built from this folder. Don't edit `map.html` directly.

## Rebuild

With [Node](https://nodejs.org) installed, from this folder:

```
npm install
npm run build
```

Then upload the new `map.html`.

## What's where

| File | What it holds |
|---|---|
| `app.js` | The map: stalls and pins, venues, models, gestures, GPS dot, editor |
| `osm-data.js` | Roads, buildings, coloured areas, names, boundary |
| `page.html` | The page around the map: buttons, search, styles |
| `build.js` | Puts them together |

Positions are in map units (1988 x 1406). **Up is east**, right is south, left is north.

## Common changes

- **Move a venue or add trees:** open `map-edit.html`, drag, press Send, then copy each venue's `x`, `y` and `rot` into
  `PLACED` in `app.js`.
- **Add a pin** (toilet, water, bar): add a line to the `at(...)` list in `app.js`.
- **Add a venue with a name card:** add it to `VENUES`, with an icon in `VI` and optional text in `INFO`.

## Credits

Road and building data (c) OpenStreetMap contributors (ODbL). Elevation: SRTM. Drawn with three.js (MIT).
