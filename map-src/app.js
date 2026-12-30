import * as THREE from 'three';
import OSM from './osm-data.js';
const $ = (id) => document.getElementById(id);
const BAKED_ELEV = [
  316, 315, 314, 314, 314, 314, 318, 321, 319, 316, 313, 313, 312, 311, 312, 309, 304, 305, 304, 302, 316, 315, 317, 318, 319,
  321, 320, 321, 317, 314, 315, 317, 312, 309, 312, 310, 308, 306, 304, 301, 314, 311, 314, 316, 320, 319, 316, 317, 318, 314,
  317, 317, 310, 307, 309, 309, 306, 305, 302, 301, 314, 314, 314, 312, 311, 312, 314, 313, 312, 312, 313, 312, 308, 306, 306,
  305, 305, 303, 305, 305, 315, 316, 313, 311, 315, 313, 310, 309, 308, 307, 308, 309, 308, 308, 304, 305, 304, 303, 303, 303,
  313, 313, 309, 309, 311, 311, 310, 311, 311, 308, 306, 308, 309, 308, 306, 303, 304, 303, 306, 302, 307, 310, 310, 309, 306,
  305, 307, 312, 312, 308, 306, 307, 305, 305, 307, 300, 296, 297, 301, 295, 303, 304, 304, 303, 301, 301, 303, 310, 311, 309,
  301, 300, 304, 302, 297, 292, 285, 273, 276, 277, 300, 297, 299, 299, 300, 300, 300, 300, 299, 300, 298, 297, 294, 290, 282,
  269, 257, 252, 250, 254, 292, 293, 296, 301, 301, 301, 299, 297, 293, 292, 291, 288, 282, 276, 266, 251, 243, 249, 248, 242,
]; // SRTM 30 m, 20 x 10 grid, via Open Topo Data

/* ---------- map coordinates (traced from the Oct 2026 public site map, 1988 x 1406) ---------- */
const MW = 1988,
  MH = 1406;
const warp = ([x, y]) => {
  // site-map position -> true position (spline fitted to OpenStreetMap road junctions)
  const X = x / 1000,
    Y = y / 1000,
    { s: S, c: C } = OSM.tps,
    n = S.length;
  let u = C[n][0] + C[n + 1][0] * X + C[n + 2][0] * Y,
    v = C[n][1] + C[n + 1][1] * X + C[n + 2][1] * Y;
  for (let i = 0; i < n; i++) {
    const r = Math.hypot(X - S[i][0], Y - S[i][1]);
    if (r > 0) {
      const k = r * r * Math.log(r);
      u += C[i][0] * k;
      v += C[i][1] * k;
    }
  }
  return [x + u * 1000, y + v * 1000];
};
const Wp = (a) => a.map(([x, y]) => warp([80 + x / 2.5806, 380 + y / 2.5806])); // west crop
const Mp = (a) => a.map(([x, y]) => warp([650 + x / 2.6667, 380 + y / 2.6667])); // middle crop
const Ep = (a) => a.map(([x, y]) => warp([1200 + x / 2.2857, 380 + y / 2.2857])); // east crop
const SCALE = 0.544 / OSM.geo.mpp; // keeps models the same real-world size
const w1 = (x, y) => Wp([[x, y]])[0],
  m1 = (x, y) => Mp([[x, y]])[0],
  e1 = (x, y) => Ep([[x, y]])[0];

// The whole driveway out to the sealed road, and that road past the entry: both from OpenStreetMap (they run off the top of the site map's page)
const DRIVE = [
  [568.3, -527.6],
  [580.2, -495.1],
  [583.4, -480.3],
  [583.9, -461.3],
  [582.6, -428.6],
  [561.5, 27],
  [541.8, 388.3],
  [540.1, 420],
  [532.5, 572.5],
  [531.3, 596.9],
  [533.1, 613.8],
  [540.6, 629.4],
];
const MAIN_ROAD = [
  [-1284.2, -186.4],
  [-1223.4, -197.5],
  [-1162.6, -208.5],
  [-1101.7, -219.5],
  [-1041.9, -230.3],
  [-982.1, -241.1],
  [-922.2, -251.9],
  [-862.4, -262.6],
  [-802.6, -273.4],
  [-742.8, -284.2],
  [-683.0, -295.0],
  [-623.2, -305.8],
  [-563.3, -316.6],
  [-503.5, -327.4],
  [-443.7, -338.1],
  [-383.9, -348.9],
  [-324.1, -359.7],
  [-264.2, -370.5],
  [-204.4, -381.3],
  [-144.6, -392.1],
  [-84.8, -402.8],
  [-25.0, -413.6],
  [34.9, -424.4],
  [94.7, -435.2],
  [154.5, -446.0],
  [214.3, -456.8],
  [274.1, -467.6],
  [333.9, -478.3],
  [393.8, -489.1],
  [453.6, -499.9],
  [513.4, -510.7],
  [568.3, -527.6],
  [606.5, -539.4],
  [621.1, -546.6],
  [681.7, -576.2],
  [743.2, -617.9],
  [798.0, -670.9],
  [830.0, -713.2],
  [860.0, -761.5],
  [882.4, -813.5],
  [899.8, -868.7],
  [911.9, -938.9],
  [911.1, -1011.8],
  [909.8, -1031.7],
  [906.1, -1077.3],
  [889.8, -1137.4],
  [865.1, -1194.2],
  [838.3, -1242.3],
  [812.4, -1281.0],
  [774.4, -1326.0],
  [726.3, -1382.0],
  [680.6, -1434.1],
  [634.9, -1486.1],
  [589.2, -1538.2],
  [543.6, -1590.3],
  [497.9, -1642.3],
  [452.2, -1694.4],
  [395.6, -1758.4],
  [356.2, -1812.3],
  [335.6, -1853.1],
  [323.3, -1881.4],
  [312.6, -1906.3],
  [297.0, -1957.5],
  [287.7, -2018.5],
]; // about 1.3 km each way from the entry, for the queue
// track through the southern paddock: off the junction, round two bends, back up to the top corner
const SOUTH_TRACK = [
  [1688, 733],
  [1806, 782],
  [1822, 791],
  [1834, 794],
  [1843, 786],
  [1846, 766],
  [1844, 510],
  [1842, 496],
  [1834, 485],
  [1681, 437],
];
// left out: a stray stub, and one of the two side-by-side roads near the south boundary (not there on site)
const GONE = [
  [560.2, 51.1],
  [1751.7, 469.7],
];
const ROADS = [
  ...OSM.roads.filter((r) => !GONE.some((g) => Math.abs(r[0][0] - g[0]) < 1 && Math.abs(r[0][1] - g[1]) < 1)),
  DRIVE,
  MAIN_ROAD,
  SOUTH_TRACK,
];
const TOP = 2100,
  SIDE = 1350; // how far the ground carries on above and beside the site map, to take in the entry road
// areas, colours and names (in osm-data.js) follow the official site map
{
  // the southern paddock, from pins dropped on site corners and track bends (map units; up is east, right is south)
  const b = OSM.boundary,
    find = (x, y) => b.findIndex((p) => Math.round(p[0]) === x && Math.round(p[1]) === y);
  const from = find(1741, 1140),
    to = find(1690, 412),
    SW = [1806, 1191],
    SSW = [1925, 1203],
    SSE = [1937, 408];
  if (from >= 0 && to > from) {
    const old = b.slice(from + 1, to);
    OSM.areas.push({
      c: '#8dc63f',
      camp: true,
      gum: false,
      holes: [],
      p: [b[from], SW, SSW, SSE, b[to], ...old.slice().reverse()],
    });
    b.splice(from + 1, old.length, SW, SSW, SSE);
  }
}
// green over the strip left bare where the second of the side-by-side roads was taken out
OSM.areas.push({
  c: '#8dc63f',
  camp: true,
  gum: false,
  holes: [],
  p: [
    [1739, 472],
    [1760, 477],
    [1764, 734],
    [1742, 738],
  ],
});
const ZONES = OSM.areas.filter((a) => a.camp);
const LABELS = OSM.labels;
const underName = (x, y, m = 0) =>
  LABELS.some(
    (l) =>
      l.big &&
      Math.abs(x - l.at[0]) < Math.max(...l.n.split('\n').map((t) => t.length)) * (l.big ? 6 : 3.6) + 6 + m &&
      Math.abs(y - l.at[1]) < l.n.split('\n').length * (l.big ? 17 : 12) + m,
  );
const PATHS = OSM.paths; // the site map's dotted walking and assembly paths
const TREE_BELTS = [
  // [points, width, count]
  [
    Mp([
      [452, 190],
      [440, 900],
    ]),
    26,
    150,
  ],
  [
    Ep([
      [1085, 135],
      [930, 900],
      [840, 1250],
      [760, 1620],
    ]),
    30,
    210,
  ],
  [
    [
      [330, 835],
      [620, 815],
      [810, 800],
    ].map(warp),
    44,
    120,
  ],
  [
    Wp([
      [1100, 700],
      [1090, 940],
    ]),
    30,
    40,
  ],
  [
    Ep([
      [40, 1040],
      [260, 1180],
    ]),
    24,
    45,
  ],
  [
    Ep([
      [250, 1390],
      [690, 1150],
    ]),
    24,
    70,
  ],
  [
    Mp([
      [500, 1600],
      [640, 1350],
      [800, 1250],
    ]),
    46,
    90,
  ],
  [
    Mp([
      [640, 1520],
      [900, 1700],
      [1060, 1650],
    ]),
    70,
    90,
  ],
  [
    Mp([
      [1150, 1750],
      [1280, 1950],
      [1150, 2050],
    ]),
    70,
    80,
  ],
  [
    Mp([
      [380, 1760],
      [650, 1640],
    ]),
    30,
    30,
  ],
  [
    [
      [130, 470],
      [250, 760],
      [500, 850],
    ].map(warp),
    26,
    50,
  ],
  [
    Ep([
      [0, 100],
      [560, 90],
      [1040, 75],
    ]),
    12,
    60,
  ],
];
const PARKS = [
  // vehicles
  Wp([
    [1320, 460],
    [1590, 460],
    [1590, 600],
    [1330, 595],
  ]),
  Mp([
    [15, 480],
    [265, 480],
    [270, 620],
    [15, 620],
  ]),
  Mp([
    [50, 700],
    [440, 700],
    [450, 870],
    [40, 820],
  ]),
];

/* kind: [glyph, colour] */
const POIS = [];
const poi = (t, p, n) => POIS.push({ t, x: p[0], y: p[1], n });
// icon positions as drawn on the site map (1988 x 1406 frame), names as in its legend
const at = (t, n, ...pts) => pts.forEach((p) => poi(t, warp(p), n));
at(
  'toilet',
  'Toilets',
  [290, 478],
  [507, 612],
  [515, 893],
  [716, 973],
  [975, 612],
  [965, 858],
  [1082, 1080],
  [1250, 815],
  [1359, 408],
  [1368, 596],
  [1550, 775],
  [1575, 1100],
  [1637, 522],
);
at(
  'water',
  'Drinking Water',
  [290, 505],
  [508, 634],
  [564, 867],
  [842, 935],
  [937, 820],
  [1035, 610],
  [1035, 1112],
  [1107, 736],
  [1070, 865],
  [1103, 1014],
  [1223, 702],
  [1209, 816],
  [1330, 418],
  [1345, 642],
  [1332, 900],
  [1527, 797],
  [1531, 1113],
  [1697, 421],
  [1622, 542],
);
[
  ['G8', 486, 613],
  ['G12', 548, 882],
  ['H14', 624, 1004],
  ['M11', 952, 836],
  ['N8', 995, 612],
  ['N15', 1040, 1081],
  ['O10', 1118, 750],
  ['O14', 1128, 1030],
  ['Q11', 1232, 817],
  ['R12', 1348, 895],
  ['S9', 1360, 660],
  ['U11', 1549, 800],
  ['U15', 1553, 1117],
  ['V7', 1638, 546],
].forEach(([g, x, y]) => at('hut', 'Helper Hut ' + g, [x, y]));
at('shower', 'Showers', [913, 810], [1122, 1012]);
at('access', 'Accessible Toilet/Shower', [816, 925]);
at('charge', 'Phone Charging', [821, 909]);
at('aid', 'First Aid', [810, 942]);
at('welfare', 'Welfare', [810, 960]);
at('police', 'Police', [812, 978]);
at('sign', 'Sign In', [818, 1018]);
at('hc', 'Helper Hut Central', [836, 1019]);
at('h11', 'Heaven Eleven', [856, 1018]);
at('artist', 'Artist Merchandise', [871, 1020]);
at('shop', 'Gift Shoppe', [886, 1022]);
at('bar', 'Toucan', [905, 915]);
at('bar', 'Electric Possum', [1016, 1068]);
at('dj', 'DJ Booth', [990, 1072]);
at('bar', 'Sunset Strip Bar', [1216, 1045]);
at('massage', 'Massage', [1052, 1134]);
at('breath', 'Breath Testing', [1073, 925]);
at('ice', 'Ice Sold Here', [1012, 858], [1576, 805]);
at('bus', 'Bus Stop', [592, 521], [1276, 700]);
at('park', 'Late Arrival Parking', [1008, 645], [1366, 720]);
at('alert', 'Secondary Emergency Assembly', [1448, 364]);
at('alert', 'Primary Emergency Assembly', [945, 1031]);

// the DJ booth is part of the stage (and Electric Possum sits beside it), so both ride along when the stage is moved from its first spot
{
  const d = 2.619 - 2.793,
    c = Math.cos(d),
    n = Math.sin(d);
  POIS.filter((p) => p.n === 'DJ Booth' || p.n === 'Electric Possum').forEach((p) => {
    const x = p.x - 920,
      y = p.y - 1059;
    p.x = 910 + x * c + y * n;
    p.y = 1065 - x * n + y * c;
  });
}

const centre = (b) => [b.reduce((a, p) => a + p[0], 0) / b.length, b.reduce((a, p) => a + p[1], 0) / b.length];
OSM.buildings.forEach((b) => {
  const c = centre(b),
    t = POIS.filter((p) => p.t === 'toilet' && !p.real).sort(
      (m, n) => Math.hypot(m.x - c[0], m.y - c[1]) - Math.hypot(n.x - c[0], n.y - c[1]),
    )[0];
  if (t && Math.hypot(t.x - c[0], t.y - c[1]) < 90) {
    t.x = c[0];
    t.y = c[1];
    t.real = true;
  } else {
    poi('toilet', c, 'Toilets');
    POIS[POIS.length - 1].real = true;
  }
});

/* named venues: these get 3D models and name cards */
const VENUES = [
  { id: 'stage', n: 'THE STAGE', p: m1(715, 1815), pr: 10 },
  {
    id: 'booth',
    n: 'SOUND BOOTH',
    p: (() => {
      const a = m1(715, 1815),
        b = m1(800, 1560),
        k = 36 / OSM.geo.mpp / Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    })(),
    pr: 6,
  },
  { id: 'wheel', n: 'MEREDITH EYE', p: m1(1080, 1335), pr: 8 },
  { id: 'flamingo', n: 'PINK FLAMINGO', p: m1(865, 1360), pr: 8 },
  { id: 'food', n: 'INTERNATIONAL FOOD COURT', p: m1(515, 1320), pr: 7 },
  { id: 'south', n: 'SOUTH BANK FOOD', p: m1(985, 1905), pr: 7 },
  { id: 'tucker', n: 'TUCKER TENT', p: m1(465, 1345), pr: 4 },
  { id: 'roch', n: 'THE ROCHESTER', p: m1(1185, 1270), pr: 6 },
  { id: 'arch', n: 'ARCH OF LOVE', p: m1(800, 1472), pr: 7 },
  { id: 'redtree', n: 'RED TREE', p: m1(600, 1500), pr: 6 },
  { id: 'sunset', n: 'SUNSET STRIP', p: warp([1300, 1122]), pr: 5 },
  { id: 'eric', n: "ERIC'S TERRACE", p: warp([1100, 1035]), pr: 7 },
  { id: 'loo1', n: 'THE LOOS', p: m1(470, 1640), pr: 3 },
  { id: 'loo2', n: 'THE LOOS', p: m1(1160, 1800), pr: 3 },
  { id: 'shade1', n: 'SHADE TENT', p: m1(1030, 1515), pr: 3 },
  { id: 'shade2', n: 'SHADE TENT', p: m1(1118, 1600), pr: 3 },
  { id: 'cinema', n: 'ECOPLEX CINEMA', p: m1(180, 1975), pr: 6 },
  { id: 'gate', n: 'ENTRY GATE', p: [582, -455], pr: 9 },
  { id: 'shops', n: 'HELPER HUT CENTRAL ROW', p: warp([859, 1014]), pr: 6 },
  { id: 'recep', n: 'RECEPTION', p: w1(1200, 400), pr: 7 },
  { id: 'inspo', n: 'INSPIRATION POINT', p: m1(1265, 2055), pr: 5 },
  { id: 'gear', n: 'CAMPING GEAR HIRE', p: m1(968, 1200), pr: 3 },
  { id: 'waste', n: 'WASTE WORLD', p: centre(OSM.waste), pr: 2 },
  { id: 'fire', n: 'FIRE RESPONSE', p: w1(1462, 695), pr: 2 },
];
const V = Object.fromEntries(VENUES.map((v) => [v.id, v]));
/* ---------- hand-placed layout (from edit mode) ---------- */
const EDIT = !!window.EDIT,
  LKEY = 'mmf26_layout2';
// positions placed by hand in edit mode, now the defaults (x, y in map units; rot in radians)
const PLACED = {
  loo2: [1080, 1073, 2.687],
  booth: [970, 980, -0.348],
  south: [995, 1103, -3.761],
  tucker: [831, 892, 0],
  food: [839, 912, -1.547],
  loo1: [754, 976, -0.053],
  cinema: [721, 1097, -3.176],
  stage: [910, 1065, 2.619],
  shops: [858, 1011, 2.776],
  wheel: [1061, 895, -0.671],
};
VENUES.forEach((v) => {
  const q = PLACED[v.id];
  if (q) {
    v.p[0] = q[0];
    v.p[1] = q[1];
  }
});
const DEFAULT_P = Object.fromEntries(VENUES.map((v) => [v.id, [...v.p]]));
const clean = (l) => ({ venues: { ...(l && l.venues) }, add: [...((l && l.add) || [])], cut: [...((l && l.cut) || [])] });
let layout = clean(window.LAYOUT);
if (EDIT)
  try {
    const s = JSON.parse(localStorage.getItem(LKEY));
    if (s) layout = clean(s);
  } catch (e) {}
function applyLayout() {
  for (const v of VENUES) {
    const o = layout.venues[v.id];
    v.p[0] = o ? o.x : DEFAULT_P[v.id][0];
    v.p[1] = o ? o.y : DEFAULT_P[v.id][1];
  }
}
applyLayout();
const cleared = (x, y) => layout.cut.some((c) => Math.hypot(x - c[0], y - c[1]) < c[2]);

const ic = (d) => `<svg viewBox="0 0 32 32" fill="none" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const VI = {
  booth: ic(
    '<path d="M6 8h20v4H6z" fill="#e9e6da" stroke="#222"/><path d="M8 12v17M24 12v17M8 29l16-9" stroke="#222" stroke-width="2"/><path d="M7 20h18v4H7z" fill="#8a6437"/>',
  ),
  stage: ic(
    '<path d="M3 5v23M29 5v23" stroke="#222" stroke-width="2"/><path d="M1 8h4v8H1zM27 8h4v8h-4z" fill="#222"/><path d="M6 15l10-6 10 6v13H6z" fill="#2d2a33" stroke="#222"/><path d="M8 18h4v6H8zM20 18h4v6h-4z" fill="#ff7a1a"/><path d="M13 18h6v7h-6z" fill="#ffc23d"/>',
  ),
  wheel: ic(
    '<circle cx="16" cy="14" r="11" stroke="#333" stroke-width="1.6"/><path d="M16 3v22M5 14h22M8 6l16 16M24 6L8 22" stroke="#999"/><path d="M16 14L9 30M16 14l7 16" stroke="#333" stroke-width="2"/><g fill="#e5493a"><circle cx="16" cy="3" r="2.4"/><circle cx="27" cy="14" r="2.4" fill="#f4a623"/><circle cx="5" cy="14" r="2.4" fill="#1d8fe6"/></g>',
  ),
  flamingo: ic(
    '<path d="M15 30V19M15 25l5-3" stroke="#e8338a" stroke-width="1.8"/><ellipse cx="14" cy="17" rx="8" ry="5" fill="#ff4f9f"/><path d="M19 16c7-2 0-6 1-10 1-3 6-3 6 1" stroke="#ff4f9f" stroke-width="3"/><path d="M26 7l1 4-3-2z" fill="#222"/>',
  ),
  food: ic(
    '<path d="M5 12C8 3 24 3 27 12z" fill="#2a9df4"/><path d="M16 10v14" stroke="#555" stroke-width="1.6"/><path d="M4 21h24M2 26h28M9 21l-3 9M23 21l3 9" stroke="#8a5a2b" stroke-width="2.4"/>',
  ),
  south: ic(
    '<path d="M4 14h24l-3-8H7z" fill="#ff9f1c"/><path d="M6 14v14h20V14" stroke="#555" stroke-width="2"/><path d="M6 21h20" stroke="#8a5a2b" stroke-width="3"/>',
  ),
  roch: ic(
    '<path d="M1 27l8-14 8 14z" fill="#e9dfc4" stroke="#7a6a48"/><path d="M15 13h16v14H15z" fill="#b5482f"/><path d="M18 14v12M21 14v12" stroke="#8d321f"/><path d="M24 17h5v10h-5z" fill="#ffe3a0"/>',
  ),
  arch: ic(
    '<path d="M7 30V17a9 9 0 0 1 18 0v13" stroke="#e0a63c" stroke-width="5"/><path d="M7 29v-3M7 21v-2M10 11l1-1M20 10l2 1M25 19v2M25 27v-2" stroke="#4a2a10" stroke-width="2.2"/><path d="M16 9C9 4 13-1 16 3c3-4 7 1 0 6z" fill="#ff3f7a"/>',
  ),
  redtree: ic(
    '<path d="M15 30l1-12-7-7M16 19l8-8M16 16V3M9 11l-1-7M9 11H3M24 11V5M24 11l5-1M16 9l-4-4" stroke="#d3264f" stroke-width="2.6"/>',
  ),
  sunset: ic(
    '<path d="M1 22a15 15 0 0 1 30 0z" fill="#ffd9a0"/><path d="M8 22a8 8 0 0 1 16 0z" fill="#ff7a1a"/><path d="M16 4v5M5 10l3 3M27 10l-3 3" stroke="#ff7a1a" stroke-width="2"/><path d="M1 22h30v5H1z" fill="#8a6a2a"/>',
  ),
  inspo: ic(
    '<path d="M3 27l3-9 7-2 4 11zM15 27l4-13 7 2 3 11z" fill="#8d8f8a"/><path d="M10 14c0-6 5-6 5-10 0 4 5 4 1 10" fill="#4f9a4a"/>',
  ),
  loo: ic(
    '<circle cx="14" cy="8" r="5" stroke="#111" stroke-width="2.4"/><path d="M14 13v9H7l-3 8M14 17l-6 3" stroke="#111" stroke-width="2.4"/><path d="M11 24h13c0 4-3 4-4 6h-6M25 16v9" stroke="#111" stroke-width="2.4"/>',
  ),
  eric: ic(
    '<path d="M5 7h22L16 18z" fill="#8fd3ff" stroke="#222" stroke-width="2"/><path d="M16 18v10M9 29h14" stroke="#222" stroke-width="2.4"/><circle cx="23" cy="7" r="4" fill="#ff7a1a"/>',
  ),
  tent: ic('<path d="M2 27L16 6l14 21z" fill="#f4a623"/><path d="M16 14l-6 13h12z" fill="#3a2a12"/>'),
  cinema: ic(
    '<path d="M3 10h20v15H3z" fill="#2b3a67"/><path d="M23 15l7-4v13l-7-4z" fill="#2b3a67"/><circle cx="13" cy="17" r="4" fill="#8fd3ff"/>',
  ),
};
VI.gate = ic(
  '<path d="M4 29V6M28 29V6" stroke="#6b4a2f" stroke-width="3"/><path d="M2 5h28v7H2z" fill="#f4a623"/><path d="M4 19h24M4 25h24M9 17v10M16 17v10M23 17v10" stroke="#555" stroke-width="1.8"/>',
);
VI.loo1 = VI.loo2 = VI.loo;
VI.tucker = VI.shade1 = VI.shade2 = VI.gear = VI.tent;
const INFO = {
  gate: 'Enter from Meredith-Mt Mercer Rd, about 13 km from Meredith. 2026 gates: 8am Fri to 4:30pm Sun. The festival says follow its directions, not GPS or nav apps.',
  arch: 'A punter-brought arch, about 7 ft of cane, mid-path. Walk through as a pair and tradition says you kiss.',
  booth: 'Sound and lighting booth, up the hill facing the stage.',
  redtree: 'A dead gum painted red at the back of the Sup. Ranga Meet: Saturday 8pm.',
  roch: 'Pre-booked canvas tents and shipping-container cabins between Mulwaverley and Hong Kong.',
  sunset: 'Western tip of Top Camp: big sky, open country, sunset.',
  inspo: 'A secluded rock garden just past South Bank.',
  loo1: 'Waterless composting loos.',
  loo2: 'Waterless composting loos.',
};

/* ---------- geography ---------- */
const DEF = { ...OSM.geo };
let geo = { ...DEF };
try {
  const s = JSON.parse(localStorage.getItem('mmf26_geo3') || 'null');
  if (s && s.mpp) geo = s;
} catch (e) {}
const saveGeo = () => {
  try {
    localStorage.setItem('mmf26_geo3', JSON.stringify(geo));
  } catch (e) {}
};
const rad = (d) => (d * Math.PI) / 180;
function toLL(x, y, g = geo) {
  const X = x - g.px0,
    Y = y - g.py0,
    r = rad(g.up + 90),
    u = rad(g.up);
  const E = g.mpp * (X * Math.sin(r) - Y * Math.sin(u)),
    N = g.mpp * (X * Math.cos(r) - Y * Math.cos(u));
  return [g.lat0 + N / 110574, g.lng0 + E / (111320 * Math.cos(rad(g.lat0)))];
}
function toPx(lat, lng) {
  const E = (lng - geo.lng0) * 111320 * Math.cos(rad(geo.lat0)),
    N = (lat - geo.lat0) * 110574,
    r = rad(geo.up + 90),
    u = rad(geo.up);
  return [geo.px0 + (E * Math.sin(r) + N * Math.cos(r)) / geo.mpp, geo.py0 - (E * Math.sin(u) + N * Math.cos(u)) / geo.mpp];
}

/* ---------- elevation ---------- */
const GNX = 20,
  GNY = 10,
  GX0 = 100,
  GX1 = 1900,
  GY0 = 200,
  GY1 = 1200;
let elev = null,
  exag = 1.5;
const validElev = (a) => Array.isArray(a) && a.length === GNX * GNY && a.every(Number.isFinite);
if (validElev(BAKED_ELEV)) elev = BAKED_ELEV;
try {
  const s = JSON.parse(localStorage.getItem('mmf26_elev') || 'null');
  if (!elev && validElev(s)) elev = s;
} catch (e) {}
const smooth = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
function metres(x, y) {
  if (elev) {
    // the baked grid was sampled with the old alignment: find the same ground spot in it
    const [lat, lng] = toLL(x, y, DEF),
      o = OSM.old,
      E = (lng - o.lng0) * 111320 * Math.cos(rad(o.lat0)),
      N = (lat - o.lat0) * 110574,
      r = rad(o.up + 90),
      u = rad(o.up);
    x = o.px0 + (E * Math.sin(r) + N * Math.cos(r)) / o.mpp;
    y = o.py0 - (E * Math.sin(u) + N * Math.cos(u)) / o.mpp;
  }
  if (!elev) {
    // estimate only: a bowl that rises away from the stage
    const d = Math.hypot((x - V.stage.p[0]) * 0.8, y - V.stage.p[1]);
    return 16 * smooth((d - 40) / 520);
  }
  const fx = Math.max(0, Math.min(GNX - 1.001, ((x - GX0) / (GX1 - GX0)) * (GNX - 1))),
    fy = Math.max(0, Math.min(GNY - 1.001, ((y - GY0) / (GY1 - GY0)) * (GNY - 1)));
  const i = fx | 0,
    j = fy | 0,
    a = fx - i,
    b = fy - j,
    q = (i, j) => elev[j * GNX + i];
  return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
}
let base = 0;
const H = (x, y) => ((metres(x, y) - base) / geo.mpp) * exag;
const P = (x, y, lift = 0) => new THREE.Vector3(x - MW / 2, H(x, y) + lift, y - MH / 2);

/* ---------- ground texture ---------- */
const groundCanvas = document.createElement('canvas'),
  apronCanvas = document.createElement('canvas');
function paintGround() {
  const S = 1.5,
    c = groundCanvas;
  c.width = MW * S;
  c.height = MH * S; // setting the size also wipes and resets it
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(S, S); // kept in main memory, not on the GPU
  g.fillStyle = '#4a4428';
  g.fillRect(0, 0, MW, MH);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() < 0.5 ? '#564d2c' : '#403b23';
    g.fillRect(rnd() * MW, rnd() * MH, 3 + rnd() * 5, 3 + rnd() * 5);
  }
  const path = (p, close) => {
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (close) g.closePath();
  };
  g.lineJoin = g.lineCap = 'round';
  path(OSM.boundary, true);
  g.fillStyle = '#56603a';
  g.fill(); // the site itself
  const shape = (z) => {
    path(z.p, true);
    z.holes.forEach((h) => {
      h.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    });
  };
  OSM.areas.forEach((a) => {
    shape(a);
    g.fillStyle = a.c;
    g.fill('evenodd');
  });
  path(OSM.waste, true);
  g.fillStyle = '#6a5a48';
  g.fill();
  path(OSM.boundary, true);
  g.strokeStyle = '#b5483c';
  g.lineWidth = 3;
  g.stroke();
  ROADS.forEach((r) => {
    path(r);
    g.strokeStyle = '#1f2320';
    g.lineWidth = 12;
    g.stroke();
  });
  ROADS.forEach((r) => {
    path(r);
    g.strokeStyle = '#6d716d';
    g.lineWidth = 8;
    g.stroke();
  });
  g.setLineDash([2, 9]);
  PATHS.forEach((r) => {
    path(r.p);
    g.strokeStyle = r.c;
    g.lineWidth = 4.5;
    g.stroke();
  });
  g.setLineDash([]);
  paintApron();
}
// the strip above the site map: paddock, the driveway and the road
function paintApron() {
  const S = 0.6,
    W = MW + SIDE;
  apronCanvas.width = W * S;
  apronCanvas.height = TOP * S;
  const g = apronCanvas.getContext('2d');
  g.scale(S, S);
  g.translate(SIDE, TOP);
  g.fillStyle = '#4a4428';
  g.fillRect(-SIDE, -TOP, W, TOP);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 20000; i++) {
    g.fillStyle = rnd() < 0.5 ? '#564d2c' : '#403b23';
    g.fillRect(rnd() * W - SIDE, -rnd() * TOP, 3 + rnd() * 5, 3 + rnd() * 5);
  }
  g.lineJoin = g.lineCap = 'round';
  const path = (p) => {
    g.beginPath();
    p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  };
  for (const [c, w] of [
    ['#1f2320', 12],
    ['#6d716d', 8],
  ])
    ROADS.forEach((r) => {
      path(r);
      g.strokeStyle = c;
      g.lineWidth = r === MAIN_ROAD ? w * 1.6 : w;
      g.stroke();
    });
}
function groundTexture() {
  paintGround();
  const t = new THREE.CanvasTexture(groundCanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ---------- three ---------- */
const host = $('gl');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#2b302b');
scene.fog = new THREE.Fog('#2b302b', 1500, 3400);
const camera = new THREE.PerspectiveCamera(40, 1, 5, 6000);
scene.add(new THREE.HemisphereLight('#dfe8ff', '#3a3326', 1.7));
const sun = new THREE.DirectionalLight('#fff1d8', 1.6);
sun.position.set(-500, 700, 300);
scene.add(sun);
const tex = groundTexture();
const terrainGeo = new THREE.PlaneGeometry(MW, MH, 220, 156);
terrainGeo.rotateX(-Math.PI / 2);
scene.add(new THREE.Mesh(terrainGeo, new THREE.MeshLambertMaterial({ map: tex })));
const apronTex = new THREE.CanvasTexture(apronCanvas);
apronTex.colorSpace = THREE.SRGBColorSpace;
apronTex.anisotropy = 8;
const apronGeo = new THREE.PlaneGeometry(MW + SIDE, TOP, 220, 140);
apronGeo.rotateX(-Math.PI / 2);
apronGeo.translate(-SIDE / 2, 0, -(MH + TOP) / 2);
scene.add(new THREE.Mesh(apronGeo, new THREE.MeshLambertMaterial({ map: apronTex })));
const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const glow = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.9)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
// phones can throw away painted images while locked or in the background, so repaint on the way back
function repaintGround() {
  if (document.hidden) return;
  paintGround();
  tex.needsUpdate = true;
  apronTex.needsUpdate = true;
  glow.needsUpdate = true;
}
document.addEventListener('visibilitychange', repaintGround);
addEventListener('pageshow', repaintGround);
renderer.domElement.addEventListener('webglcontextrestored', repaintGround);
groundCanvas.addEventListener('contextrestored', repaintGround);
function halo(color, size, p) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  s.scale.set(size, size * 0.55, 1);
  s.position.copy(p);
  return s;
}

let objects = null,
  wheelSpin = null;
function mesh(g, m, x = 0, y = 0, z = 0, parent) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  if (parent) parent.add(o);
  return o;
}
const box = (w, h, d, m, x, y, z, parent) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z, parent);
let groups = {};
function group(v, face) {
  const g = new THREE.Group();
  g.position.copy(P(v.p[0], v.p[1]));
  const o = layout.venues[v.id],
    d = DEFAULT_P[v.id];
  if (face === V.stage.p) face = DEFAULT_P.stage; // moving the stage must not turn its neighbours // turn is measured from the original spot, so dragging never spins a building
  g.rotation.y =
    o && Number.isFinite(o.rot) ? o.rot : PLACED[v.id] ? PLACED[v.id][2] : face ? Math.atan2(face[0] - d[0], face[1] - d[1]) : 0;
  g.scale.setScalar(SCALE);
  objects.add(g);
  (groups[v.id] = groups[v.id] || []).push(g);
  return g;
}
function marquee(g, r, h, c1, c2, x = 0, z = 0) {
  // striped circus-style tent
  mesh(new THREE.CylinderGeometry(r, r, h * 0.5, 16), mat(c2), x, h * 0.25, z, g);
  const cg = new THREE.ConeGeometry(r * 1.12, h * 0.75, 16).toNonIndexed(),
    n = cg.attributes.position.count,
    col = [],
    a = new THREE.Color(c1),
    b = new THREE.Color(c2);
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / 3) % 2 ? a : b;
    col.push(k.r, k.g, k.b);
  }
  cg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  cg.computeVertexNormals();
  mesh(cg, new THREE.MeshLambertMaterial({ vertexColors: true }), x, h * 0.5 + h * 0.375, z, g);
}
function stall(g, x, z, c) {
  box(13, 7, 9, mat('#d9cfb8'), x, 0, z, g);
  const r = box(15, 1.6, 12, mat(c), x, 8.5, z + 1, g);
  r.rotation.x = 0.18;
}

function beam(g, a, b, r, m) {
  const d = b.clone().sub(a),
    o = mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), m, 0, 0, 0, g);
  o.position.copy(a).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function festoon(g, a, b, n, sag, c) {
  const m = new THREE.MeshBasicMaterial({ color: c });
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      p = a.clone().lerp(b, t);
    p.y -= Math.sin(Math.PI * t) * sag;
    beam(g, prev, p, 0.2, mat('#333'));
    if (i < n) mesh(new THREE.SphereGeometry(1, 6, 5), m, p.x, p.y - 1, p.z, g);
    prev = p;
  }
}
const roofY = (x) => (x < 10 ? 27 + ((x + 45) * 12) / 55 : 39 - ((x - 10) * 11) / 35); // off-centre gable
function buildStage() {
  const g = group(V.stage, m1(800, 1560)); // faces up into the amphitheatre
  const black = mat('#141318'),
    steel = mat('#3b3d42'),
    grey = mat('#9a9c98', { side: THREE.DoubleSide }),
    rib = mat('#7c7e7b'),
    iron = mat('#8b8f93', { side: THREE.DoubleSide });
  const screen = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
  box(90, 6, 44, black, 0, 0, 0, g); // deck
  box(84, 20, 2, mat('#1c1a21', { transparent: true, opacity: 0.45, depthWrite: false }), 0, 6, -20, g);
  for (const x of [-43, -4, 14, 43]) for (const z of [-19, 19]) box(2, roofY(x) - 8, 2, black, x, 6, z, g);
  // roof: long shallow left slope, shorter right slope
  for (const [x0, x1] of [
    [-45, 10],
    [10, 45],
  ]) {
    const y0 = roofY(x0),
      y1 = roofY(x1),
      r = box(Math.hypot(x1 - x0, y1 - y0), 1.2, 47, iron, (x0 + x1) / 2, (y0 + y1) / 2 - 0.6, -0.5, g);
    r.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    for (let x = x0 + 3; x < x1; x += 5) beam(g, V3(x, roofY(x) + 0.8, -23), V3(x, roofY(x) + 0.8, 23), 0.3, rib);
  }
  // deep front fascia, curving down to a narrow leg on the right
  const f = new THREE.Shape();
  f.moveTo(-45, 21);
  f.lineTo(-45, 27.5);
  f.lineTo(10, 39.6);
  f.lineTo(45, 28.6);
  f.quadraticCurveTo(48, 24, 47, 9);
  f.lineTo(43, 9);
  f.quadraticCurveTo(43, 20, 34, 23.5);
  f.lineTo(10, 31.5);
  f.lineTo(-45, 21);
  mesh(new THREE.ExtrudeGeometry(f, { depth: 1.6, bevelEnabled: false }), grey, 0, 0, 22.6, g);
  for (let x = -43; x <= 32; x += 3.6) {
    const low = x < 10 ? 21 + ((x + 45) * 10.5) / 55 : 31.5 - ((x - 10) * 8) / 24;
    const sc = mesh(new THREE.CircleGeometry(1.8, 8, Math.PI, Math.PI), grey, x, low + 0.2, 24.3, g);
    sc.renderOrder = 1;
  }
  for (let x = -42; x <= 42; x += 4) beam(g, V3(x, roofY(x) - 5, 24.4), V3(x, roofY(x), 24.4), 0.22, rib); // corrugations
  for (let x = -40; x <= 40; x += 11.4) {
    const y = roofY(x);
    beam(g, V3(x, y, 23), V3(x, y + 4.5, 23), 0.3, steel);
    for (const d of [-1.3, 1.3]) box(2, 2.4, 1.4, screen('#ffe6b0'), x + d, y + 4, 23, g);
  }
  // screens: wide split one on the left, smaller one on the right, dark band stage between
  const pane = (w, h, c, x, y, z) => mesh(new THREE.PlaneGeometry(w, h), screen(c), x, y, z, g);
  pane(10, 14, '#ff4a1c', -34, 15, 21);
  pane(23, 14, '#ff9d2e', -16, 15.5, 15);
  pane(8, 6, '#ffd34d', -9, 17, 15.2);
  pane(10, 2.6, '#b8321c', -19, 14, 15.3);
  pane(2.6, 8, '#b8321c', -21, 17, 15.4);
  pane(17, 12, '#ff7a22', 25, 15, 21);
  pane(5, 6, '#e5342f', 31, 17, 21.2);
  for (const x of [-2, 4, 9]) {
    mesh(new THREE.CylinderGeometry(2, 2, 2.2, 10), mat('#d9d9d9'), x, 8.5, 6, g).rotation.x = Math.PI / 2;
  }
  box(16, 3, 8, black, 4, 6, 4, g);
  for (let x = -30; x <= 36; x += 6) box(1.8, 2.2, 1.8, black, x, roofY(x) - 9, 20, g); // hanging lamps
  for (const x of [-32, 44]) box(1.6, 24, 1.6, black, x, 0, 31, g); // front poles
  // left wing of black scaffold and speakers
  for (const x of [-62, -54, -46]) for (const z of [2, 16]) box(0.9, 22, 0.9, steel, x, 0, z, g);
  for (const y of [8, 15, 22]) box(17, 0.9, 16, black, -54, y, 9, g);
  for (const x of [-58, -50]) box(6, 7, 6, black, x, 0, 14, g);
  // rust-red shipping container, grey shed behind, white marquee roof to the right
  box(24, 13, 11, mat('#a4492f'), -79, 0, 6, g);
  for (let x = -89; x <= -69; x += 3) box(0.6, 12, 0.4, mat('#83381f'), x, 0.5, 11.7, g);
  box(14, 6, 0.5, screen('#ffd98a'), -79, 5.5, 12, g);
  box(16, 1, 4, black, -79, 4.6, 13.4, g); // DJ booth window and desk
  for (const x of [-83, -75]) mesh(new THREE.CylinderGeometry(2, 2, 0.5, 14), mat('#c9ccd1'), x, 6, 13.4, g);
  box(20, 33, 12, mat('#7f8284'), -34, 0, -30, g);
  for (let x = -43; x <= -25; x += 3) box(0.6, 32, 0.4, mat('#66696b'), x, 0.5, -23.8, g);
  box(24, 10, 16, mat('#cfcfc9'), 68, 0, -6, g);
  const t = mesh(new THREE.ConeGeometry(18, 8, 4), mat('#f2f2ee'), 68, 14, -6, g);
  t.rotation.y = Math.PI / 4;
  t.scale.z = 0.75;
  for (const x of [-60, 52]) {
    // tall truss towers with line arrays
    for (const dx of [-5, 5]) for (const dz of [-5, 5]) beam(g, V3(x + dx, 0, 8 + dz), V3(x + dx, 70, 8 + dz), 0.6, steel);
    for (let y = 10; y <= 70; y += 12)
      for (const dz of [-5, 5]) {
        beam(g, V3(x - 5, y, 8 + dz), V3(x + 5, y, 8 + dz), 0.4, steel);
        beam(g, V3(x - 5, y - 10, 8 + dz), V3(x + 5, y, 8 + dz), 0.3, steel);
      }
    beam(g, V3(x - 11, 70, 8), V3(x + 11, 70, 8), 0.8, steel);
    const in_ = x < 0 ? 4 : -4;
    for (let i = 0; i < 9; i++) box(6, 3.4, 5, black, x + in_ + Math.sign(in_) * i * i * 0.06, 60 - i * 3.8, 15 + i * 0.35, g);
  }
  for (let x = -66; x <= 66; x += 6) box(0.7, 5, 0.7, black, x, 0, 35, g); // crowd barrier
  box(133, 0.8, 0.8, black, 0, 5, 35, g);
  box(133, 0.6, 0.6, black, 0, 2.5, 35, g);
  // four lantern lines from the stage roof out to trees
  const lc = ['#9b4dd6', '#ff4fb0', '#1fa37a', '#ff8a1f', '#f2d43a', '#1ec3d8', '#e5342f', '#9b4dd6'];
  g.updateMatrixWorld(true);
  [
    [-30, -105, 110],
    [-11, -42, 140],
    [11, 42, 140],
    [30, 105, 110],
  ].forEach(([sx, ex, ez], line) => {
    const w = g.localToWorld(V3(ex, 0, ez)),
      foot = (H(w.x + MW / 2, w.z + MH / 2) - g.position.y) / SCALE;
    const from = V3(sx, roofY(sx) + 1, 25),
      to = V3(ex, foot + 50, ez);
    beam(g, V3(ex, foot, ez), V3(ex, foot + 40, ez), 2.2, mat('#5a4130'));
    for (const [dx, dy, r] of [
      [0, 46, 12],
      [-7, 40, 8],
      [8, 42, 8],
    ]) {
      const c = mesh(new THREE.IcosahedronGeometry(r, 0), mat('#2b5c3a', { flatShading: true }), ex + dx, foot + dy, ez, g);
      c.scale.y = 0.8;
    }
    beam(g, from, to, 0.25, black);
    for (let i = 0; i < 8; i++) {
      const p = from.clone().lerp(to, (i + 2.6) / 11),
        c = lc[(i + line * 2) % lc.length],
        m = mat(c, { emissive: c, emissiveIntensity: 0.4 });
      for (let k = 0; k < 3; k++) mesh(new THREE.CylinderGeometry(1.8, 1.8, 1.7, 10), m, p.x, p.y - 1 - k * 1.9, p.z, g);
    }
  });
  festoon(g, V3(-58, 54, 16), V3(-70, 44, 110), 14, 7, '#fff3cf');
  festoon(g, V3(50, 54, 16), V3(70, 44, 110), 14, 7, '#fff3cf');
  g.add(halo('#ff8a2b', 170, V3(0, 12, 14)));
}
function buildLandmarks() {
  {
    const gg = group(V.gate, [583, -478]),
      timber = mat('#8a6437'),
      steel = mat('#b9bcbf'); // entry gate across the driveway
    for (const x of [-13, 13]) box(3, 24, 3, timber, x, 0, 0, gg);
    box(32, 6, 2, mat('#f4a623'), 0, 22, 0, gg);
    for (let i = 0; i < 9; i++)
      mesh(
        new THREE.ConeGeometry(1.6, 3.4, 3),
        mat(['#ff5964', '#35a7ff', '#6bf178'][i % 3]),
        i * 3.4 - 13.6,
        20,
        1.2,
        gg,
      ).rotation.x = Math.PI;
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.set(sx * 12, 0, 0);
      leaf.rotation.y = -sx * 1.15;
      gg.add(leaf); // gates swung open
      for (const y of [3, 6, 9]) box(12, 0.8, 0.8, steel, -sx * 6, y, 0, leaf);
      for (const x of [1, 6, 11]) box(0.8, 8, 0.8, steel, -sx * x, 2, 0, leaf);
    }
    box(10, 9, 8, mat('#e9dfc4'), 24, 0, -4, gg);
    box(12, 1.2, 11, mat('#c0392b'), 24, 9, -3, gg); // ticket hut
    for (let i = 1; i <= 3; i++) {
      box(7, 3.4, 11, mat(['#e8e8e8', '#2e5fa3', '#c0392b'][i - 1]), -4, 1, 18 + i * 15, gg);
      box(6, 3, 5, mat('#333'), -4, 4.4, 17 + i * 15, gg);
    }
  } // cars queueing
  let g = group(V.arch, V.stage.p); // leopard arch with heart
  const fur = mat('#d9a441'),
    spot = mat('#4a2a10');
  for (const x of [-8, 8]) box(3, 17, 3, fur, x, 0, 0, g);
  mesh(new THREE.TorusGeometry(8, 1.6, 8, 20, Math.PI), fur, 0, 17, 0, g);
  for (let i = 0; i < 16; i++) mesh(new THREE.SphereGeometry(0.75, 5, 4), spot, i % 2 ? 8 : -8, 2 + (i >> 1) * 2.1, 1.5, g);
  const lights = ['#4f8cff', '#52e07a', '#c46bff'];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI;
    mesh(
      new THREE.SphereGeometry(0.8, 5, 4),
      new THREE.MeshBasicMaterial({ color: lights[i % 3] }),
      Math.cos(a) * 9.6,
      17 + Math.sin(a) * 9.6,
      0,
      g,
    );
  }
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const t = (i / 30) * Math.PI * 2;
    pts.push(
      V3(
        16 * Math.sin(t) ** 3 * 0.3,
        (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.3 + 31,
        0,
      ),
    );
  }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.9, 6), mat('#c46bff', { emissive: '#5a2a80' }), 0, 0, 0, g);
  g = group(V.redtree); // dead gum painted red
  const red = mat('#d3264f', { emissive: '#3a0511' });
  [
    [[0, 0, 0], [1, 20, 0], 2.6],
    [[1, 20, 0], [-3, 38, 1], 1.7],
    [[1, 16, 0], [14, 28, -2], 1.3],
    [[14, 28, -2], [17, 39, 0], 0.8],
    [[1, 20, 0], [-13, 29, 3], 1.2],
    [[-13, 29, 3], [-19, 31, 2], 0.7],
    [[-13, 29, 3], [-14, 39, 4], 0.6],
    [[-3, 38, 1], [4, 46, 0], 0.8],
    [[14, 28, -2], [22, 30, -4], 0.6],
  ].forEach(([a, b, r]) => beam(g, V3(...a), V3(...b), r, red));
  g = group(V.sunset); // bench facing the view
  for (const x of [-14, 0, 14]) {
    box(10, 1.2, 4, mat('#8a6437'), x, 3, 0, g);
    box(1, 3, 3, mat('#777'), x - 3, 0, 0, g);
    box(1, 3, 3, mat('#777'), x + 3, 0, 0, g);
  }
  g.add(halo('#ff9a2b', 110, V3(0, 14, 18)));
  g = group(V.inspo); // rock garden
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4,
      r = 4 + i * 1.2,
      o = mesh(
        new THREE.DodecahedronGeometry(2.5 + (i % 4)),
        mat(i % 3 ? '#8d8f8a' : '#6f716c', { flatShading: true }),
        Math.cos(a) * r,
        2,
        Math.sin(a) * r,
        g,
      );
    o.scale.y = 0.65;
  }
  for (let i = 0; i < 6; i++)
    mesh(
      new THREE.IcosahedronGeometry(2.6, 0),
      mat('#4f9a4a', { flatShading: true }),
      Math.cos(i * 1.1) * 9,
      3,
      Math.sin(i * 1.1) * 9,
      g,
    );
  g = group(V.roch, V.stage.p); // canvas tents + container cabins
  const canvas = mat('#e9dfc4', { flatShading: true }),
    ridge = new THREE.CylinderGeometry(6.5, 6.5, 13, 3);
  ridge.rotateX(-Math.PI / 2);
  for (let i = -2; i <= 2; i++) mesh(ridge, canvas, i * 15, 3.3, 14, g);
  ['#b5482f', '#3f6f78', '#c98a2e', '#b5482f'].forEach((c, i) => {
    const x = i * 19 - 28;
    box(16, 10, 9, mat(c), x, 0, -10, g);
    box(17, 1, 14, mat('#8b8f93'), x, 10, -8, g);
    box(4, 7, 0.5, mat('#ffe3a0', { emissive: '#6b5320' }), x, 0, -5.3, g);
  });
  for (const id of ['loo1', 'loo2']) {
    if (OSM.buildings.some((b) => Math.hypot(centre(b)[0] - V[id].p[0], centre(b)[1] - V[id].p[1]) < 60)) continue;
    g = group(V[id], V.stage.p); // long timber-framed loo block with numbered doors
    box(62, 13, 10, mat('#8d9093'), 0, 0, 0, g);
    const r = box(66, 1, 17, mat('#b9bcbf'), 0, 14, 2, g);
    r.rotation.x = 0.12;
    for (let i = 0; i < 10; i++) {
      box(4.6, 10, 0.4, mat('#565a5e'), i * 6 - 27, 0, 5.3, g);
      box(1.6, 1.4, 0.3, mat('#fff'), i * 6 - 27, 7.5, 5.6, g);
    }
    for (let i = 0; i <= 10; i++) box(0.8, 14, 0.8, mat('#8a6437'), i * 6 - 30, 0, 8, g);
  }
}
function picnic(g) {
  // long bench yard with umbrella and fence
  const wood = mat('#a58258');
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3; i++) {
      const x = i * 17 - 17,
        z = row * 13 - 13;
      box(13, 0.9, 4, wood, x, 4, z, g);
      for (const d of [-4, 4]) box(13, 0.8, 1.8, wood, x, 2.2, z + d, g);
      for (const l of [-5, 5]) box(0.8, 4, 6, wood, x + l, 0, z, g);
    }
  mesh(new THREE.ConeGeometry(17, 5, 10), mat('#d8cdb4'), -24, 19, -12, g);
  box(1, 17, 1, mat('#666'), -24, 0, -12, g);
  mesh(new THREE.ConeGeometry(9, 4, 8), mat('#2a9df4'), 27, 17, 16, g);
  box(0.8, 15, 0.8, mat('#666'), 27, 0, 16, g);
  for (let x = -34; x <= 34; x += 3.4) {
    box(0.8, 5, 0.8, mat('#6e5538'), x, 0, 24, g);
  }
  for (const x of [-34, 0, 34]) box(1, 15, 1, wood, x, 0, 24, g);
  festoon(g, V3(-34, 15, 24), V3(0, 15, 24), 8, 2, '#ffb347');
  festoon(g, V3(0, 15, 24), V3(34, 15, 24), 8, 2, '#ffb347');
}
function buildWheel() {
  const g = group(V.wheel, V.stage.p),
    m = mat('#f2f0e8'),
    R = 30,
    wheel = new THREE.Group();
  wheel.position.y = R + 9;
  g.add(wheel);
  mesh(new THREE.TorusGeometry(R, 1.3, 6, 40), m, 0, 0, 0, wheel);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2,
      s = mesh(new THREE.BoxGeometry(R, 0.9, 0.9), m, (Math.cos(a) * R) / 2, (Math.sin(a) * R) / 2, 0, wheel);
    s.rotation.z = a;
    mesh(
      new THREE.BoxGeometry(6, 6, 6),
      mat(['#ff5964', '#ffd23f', '#35a7ff', '#6bf178'][i % 4]),
      Math.cos(a) * R,
      Math.sin(a) * R,
      0,
      wheel,
    );
  }
  for (const s of [-1, 1]) {
    const l = box(2.5, R + 14, 2.5, m, s * 9, -2, 4, g);
    l.rotation.z = s * 0.24;
  }
  wheelSpin = wheel;
  g.add(halo('#ffd86b', 110, new THREE.Vector3(0, R, 0)));
}
function buildBooth() {
  const g = group(V.booth, V.stage.p),
    steel = mat('#4a4d53'),
    black = mat('#141318'),
    deck = mat('#8a6437');
  for (const x of [-9, 9]) for (const z of [-7, 7]) box(1, 21, 1, steel, x, 0, z, g);
  box(20, 1.2, 16, deck, 0, 3, 0, g);
  box(20, 1, 16, black, 0, 13, 0, g); // mixing floor + lighting floor
  for (const s of [-1, 1]) {
    beam(g, V3(s * 9, 0, -7), V3(s * 9, 13, 7), 0.35, steel);
    beam(g, V3(-9, 13, -7), V3(9, 3, -7), 0.35, steel);
  }
  box(14, 2.6, 4, black, 0, 4.2, 4, g);
  for (let x = -5; x <= 5; x += 2.5) box(1.6, 0.5, 1.6, new THREE.MeshBasicMaterial({ color: '#6fe0ff' }), x, 6.8, 4, g);
  for (const x of [-4, 4]) {
    box(2, 4, 2, mat('#2a2a30'), x, 4.2, -1, g);
    mesh(new THREE.SphereGeometry(1.2, 8, 6), mat('#d9a27a'), x, 9.4, -1, g);
  }
  mesh(new THREE.CylinderGeometry(1.6, 2.2, 4, 10), black, 0, 16.5, 3, g).rotation.x = Math.PI / 2; // follow spot
  const r = box(23, 1, 19, mat('#e9e6da'), 0, 21, 0, g);
  r.rotation.x = -0.08;
  for (const x of [-11, 11]) box(0.7, 4, 17, black, x, 3, 0, g);
}
function buildFootprints() {
  const wall = mat('#8d9093', { side: THREE.DoubleSide }),
    roof = mat('#d4d7da', { side: THREE.DoubleSide }),
    tall = 3.2 / geo.mpp;
  for (const b of OSM.buildings) {
    const floor = Math.min(...b.map((p) => H(...p))) - 1,
      top = Math.max(...b.map((p) => H(...p))) + tall;
    const shape = new THREE.Shape(b.map(([x, y]) => new THREE.Vector2(x - MW / 2, -(y - MH / 2))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: top - floor, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    mesh(g, [roof, wall], 0, floor, 0, objects);
  }
}
function buildVenues() {
  buildFootprints();
  groups = {};
  buildBooth();
  buildStage();
  buildWheel();
  buildLandmarks();
  let g = group(V.flamingo, V.stage.p); // bar + flamingo
  box(46, 12, 22, mat('#ff7fbf'), 0, 0, 0, g);
  box(52, 2, 30, mat('#ffd1e8'), 0, 17, 2, g);
  for (const x of [-23, 23]) box(2, 17, 2, mat('#fff'), x, 0, 15, g);
  const pink = mat('#ff3f9a');
  box(1.2, 14, 1.2, pink, 0, 19, 0, g);
  const body = mesh(new THREE.SphereGeometry(6, 12, 10), pink, 0, 35, 0, g);
  body.scale.set(1.5, 1, 0.8);
  const neck = mesh(new THREE.TorusGeometry(5, 1.4, 8, 16, Math.PI * 1.25), pink, 9, 40, 0, g);
  neck.rotation.z = -0.5;
  mesh(new THREE.SphereGeometry(2.4, 8, 8), pink, 12.5, 44, 0, g);
  g.add(halo('#ff3f9a', 120, new THREE.Vector3(0, 16, 0)));
  for (const x of [-18, 18]) {
    const c = mat('#8e3f2c');
    box(17, 4, 6, c, x, 1, 28, g);
    box(17, 8, 2.4, c, x, 3, 24.6, g);
    for (const e of [-9, 9]) box(2.6, 7, 6, c, x + e, 1, 28, g);
    box(20, 0.8, 2.4, mat('#d9c39a'), x, 3, 21, g);
  }
  picnic(group(V.food, V.stage.p));
  g = group(V.food, m1(800, 1700));
  g.translateX(-52);
  ['#ff5964', '#ffd23f', '#35a7ff', '#6bf178', '#ff9f1c', '#b388ff'].forEach((c, i) =>
    stall(g, (i % 2) * 18 - 9, (i >> 1) * 17 - 34, c),
  );
  g = group(V.south, V.stage.p);
  ['#ff9f1c', '#2ec4b6', '#e71d36'].forEach((c, i) => stall(g, i * 17 - 17, 0, c));
  g = group(V.tucker);
  marquee(g, 10, 18, '#111111', '#f4a623');
  for (const id of ['shade1', 'shade2']) {
    g = group(V[id], V.stage.p);
    for (const x of [-14, 14]) for (const z of [-8, 8]) box(1.5, 13, 1.5, mat('#ddd'), x, 0, z, g);
    const r = mesh(new THREE.ConeGeometry(23, 8, 4), mat('#eee6d2'), 0, 17, 0, g);
    r.rotation.y = Math.PI / 4;
    r.scale.z = 0.65;
  }
  g = group(V.cinema, m1(180, 2200));
  box(48, 22, 30, mat('#2b3a67'), 0, 0, 0, g);
  box(52, 4, 34, mat('#1b2444'), 0, 22, 0, g);
  mesh(new THREE.PlaneGeometry(36, 13), new THREE.MeshBasicMaterial({ color: '#8fd3ff' }), 0, 12, 15.4, g);
  g = group(V.recep); // rectangle tent, long side along the driveway
  {
    box(22, 10, 38, mat('#ffffff'), 0, 0, 0, g);
    const gable = new THREE.Shape([new THREE.Vector2(-13, 0), new THREE.Vector2(13, 0), new THREE.Vector2(0, 8)]);
    const slab = (len, z, c) =>
      mesh(new THREE.ExtrudeGeometry(gable, { depth: len, bevelEnabled: false }), mat(c, { flatShading: true }), 0, 10, z, g);
    for (let i = 0; i < 6; i++) slab(40 / 6, -20 + (i * 40) / 6, i % 2 ? '#ffffff' : '#1d8fe6');
    box(0.6, 7, 9, mat('#2b3a4a'), -11.2, 0, 0, g);
    box(0.6, 7, 9, mat('#2b3a4a'), 11.2, 0, 0, g);
  } // open doorways
  g = group(V.gear);
  marquee(g, 10, 17, '#3c9a4a', '#f3f0e0');
  {
    // one long shed with four fronts, coloured and lettered as in the legend
    g = group(V.shops, warp([859, 975]));
    const wall = mat('#e9e2cc'),
      dark = mat('#2a2622');
    [
      ['HC', '#ed1c24', '#ffffff'],
      ['H11', '#746db3', '#ffffff'],
      ['A', '#f47920', '#231f20'],
      ['G', '#00a651', '#ffffff'],
    ].forEach(([txt, bg, fg], i) => {
      const x = (1.5 - i) * 14,
        c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const k = c.getContext('2d');
      k.fillStyle = bg;
      k.fillRect(0, 0, 128, 64);
      k.fillStyle = fg;
      k.font = '900 44px system-ui, sans-serif';
      k.textAlign = 'center';
      k.textBaseline = 'middle';
      k.fillText(txt, 64, 35);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      box(13.4, 9, 11, wall, x, 0, 0, g);
      box(14.2, 1.6, 13.5, mat(bg), x, 9, 0.6, g); // bay and roof
      box(10, 4.6, 0.4, dark, x, 0, 5.6, g);
      box(12.6, 0.7, 5, mat(bg), x, 5.4, 7.6, g); // counter opening and awning
      mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshBasicMaterial({ map: t }), x, 13.2, 6.6, g);
      const top = mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: t }), x, 10.7, 0.6, g);
      top.rotation.set(-Math.PI / 2, 0, Math.PI); // lettering on the roof
    });
  }
  g = group(V.waste);
  box(24, 10, 14, mat('#3f7d4a'), 0, 0, 0, g);
  g = group(V.fire);
  box(20, 11, 11, mat('#d7263d'), 0, 2, 0, g);
  box(7, 8, 11, mat('#f5f5f5'), 13, 2, 0, g);
}

/* ---------- instanced tents, cars, trees ---------- */
function inside([x, y], p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
}
function nearRoad(x, y, d) {
  for (const r of ROADS)
    for (let i = 1; i < r.length; i++) {
      const [ax, ay] = r[i - 1],
        [bx, by] = r[i],
        dx = bx - ax,
        dy = by - ay,
        t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < d) return true;
    }
  return false;
}
let seed = 42;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function scatter(poly, spacing, clear, holes = []) {
  const xs = poly.map((p) => p[0]),
    ys = poly.map((p) => p[1]),
    out = [];
  for (let y = Math.min(...ys); y < Math.max(...ys); y += spacing)
    for (let x = Math.min(...xs); x < Math.max(...xs); x += spacing) {
      const px = x + (rnd() - 0.5) * spacing * 0.8,
        py = y + (rnd() - 0.5) * spacing * 0.8;
      if (
        inside([px, py], poly) &&
        !holes.some((h) => inside([px, py], h)) &&
        !nearRoad(px, py, clear) &&
        !VENUES.some((v) => Math.hypot(px - v.p[0], py - v.p[1]) < 34)
      )
        out.push([px, py]);
    }
  return out;
}
function onLawn(x, y) {
  // keep the grass in front of the stage open
  const to = m1(800, 1560),
    l = Math.hypot(to[0] - V.stage.p[0], to[1] - V.stage.p[1]),
    ux = (to[0] - V.stage.p[0]) / l,
    uy = (to[1] - V.stage.p[1]) / l;
  const dx = x - V.stage.p[0],
    dy = y - V.stage.p[1],
    along = dx * ux + dy * uy,
    across = dy * ux - dx * uy;
  return along > -5 && along < 150 * SCALE && Math.abs(across) < 62 * SCALE;
}
const dummy = new THREE.Object3D(),
  col = new THREE.Color();
function instanced(g, m, list, place) {
  const im = new THREE.InstancedMesh(g, m, list.length);
  list.forEach((it, i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    const c = place(dummy, it, i);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    if (c) im.setColorAt(i, col.set(c));
  });
  objects.add(im);
  return im;
}
function buildScatter() {
  seed = 42;
  const tents = ZONES.flatMap((z) => scatter(z.p, 22, 9, z.holes)).filter(
    ([x, y]) => rnd() < 0.82 && !underName(x, y) && !OSM.areas.some((a) => !a.camp && inside([x, y], a.p)),
  );
  const ridge = new THREE.CylinderGeometry(4.6, 4.6, 10, 3, 1);
  ridge.rotateX(-Math.PI / 2); // triangular prism
  const dome = new THREE.SphereGeometry(4.8, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const colours = ['#ff5964', '#ffd23f', '#35a7ff', '#6bf178', '#ff9f1c', '#f4f1de', '#e456c4', '#24c6b0', '#8f7bff'];
  const kinds = [[], []];
  tents.forEach((t) => kinds[rnd() < 0.55 ? 0 : 1].push(t));
  instanced(ridge, mat('#ffffff', { flatShading: true }), kinds[0], (d, [x, y]) => {
    d.position.copy(P(x, y, 2.3));
    d.rotation.y = rnd() * Math.PI;
    d.scale.setScalar(0.8 + rnd() * 0.35);
    return colours[(rnd() * 9) | 0];
  });
  instanced(dome, mat('#ffffff', { flatShading: true }), kinds[1], (d, [x, y]) => {
    d.position.copy(P(x, y));
    d.rotation.y = rnd() * 6;
    d.scale.setScalar(0.75 + rnd() * 0.45);
    return colours[(rnd() * 9) | 0];
  });
  const cars = PARKS.flatMap((p) => scatter(p, 17, 10)).filter(([x, y]) => !underName(x, y, 5));
  instanced(new THREE.BoxGeometry(11, 4.5, 6), mat('#ffffff'), cars, (d, [x, y]) => {
    d.position.copy(P(x, y, 2.5));
    d.rotation.y = 0.1 * rnd();
    return ['#e8e8e8', '#9aa5b1', '#c0392b', '#2e5fa3', '#333333'][(rnd() * 5) | 0];
  });
  const pines = [];
  [
    Mp([
      [452, 190],
      [440, 640],
    ]),
    Ep([
      [1085, 135],
      [1090, 800],
      [930, 1000],
    ]),
    Ep([
      [780, 1620],
      [1180, 1780],
    ]),
    Ep([
      [0, 108],
      [560, 80],
    ]),
  ].forEach((line) => {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1],
        [bx, by] = line[i],
        n = Math.floor(Math.hypot(bx - ax, by - ay) / 9);
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n + rnd() * 3,
          y = ay + ((by - ay) * k) / n + rnd() * 3;
        const size = 0.85 + rnd() * 0.3;
        if (!nearRoad(x, y, 7) && !cleared(x, y)) pines.push([x, y, size]);
      }
    }
  });
  instanced(new THREE.ConeGeometry(7, 26, 7), mat('#173a24', { flatShading: true }), pines, (d, [x, y, k]) => {
    d.position.copy(P(x, y, 14 * k));
    d.scale.setScalar(k);
  });
  const gums = ZONES.filter((z) => z.gum)
    .flatMap((z) => scatter(z.p, 31, 11, z.holes))
    .filter(() => rnd() < 0.8)
    .map(([x, y]) => [x, y, 0.8 + rnd() * 0.55])
    .filter(([x, y]) => !cleared(x, y) && !underName(x, y, 9));
  layout.add.forEach(([x, y, kind]) => {
    if (kind === 'gum') gums.push([x, y, 1]);
  });
  instanced(new THREE.CylinderGeometry(0.7, 1.3, 16, 5), mat('#cfc6b4'), gums, (d, [x, y, k]) => {
    d.position.copy(P(x, y, 8 * k));
    d.scale.setScalar(k);
  });
  [
    [0, 20, 0, 6.2],
    [-4, 16, 2, 4.4],
    [4, 17, -2, 4.6],
  ].forEach(([dx, dy, dz, r]) =>
    instanced(new THREE.IcosahedronGeometry(r, 0), mat('#ffffff', { flatShading: true }), gums, (d, [x, y, k]) => {
      d.position.copy(P(x, y, dy * k));
      d.position.x += dx * k;
      d.position.z += dz * k;
      d.scale.set(k, k * 0.85, k);
      d.rotation.y = x;
      return ['#5f8577', '#6f9484', '#4f7568', '#7d9c86'][((x + y) % 4) | 0];
    }),
  );
  const trees = [];
  TREE_BELTS.forEach(([line, width, n]) => {
    const seg = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])),
      total = seg.reduce((a, b) => a + b, 0);
    for (let k = 0; k < n; k++) {
      let d = rnd() * total,
        i = 0;
      while (d > seg[i]) d -= seg[i++];
      const t = d / seg[i];
      const x = line[i][0] + (line[i + 1][0] - line[i][0]) * t + (rnd() - 0.5) * width,
        y = line[i][1] + (line[i + 1][1] - line[i][1]) * t + (rnd() - 0.5) * width;
      const size = 0.7 + rnd() * 0.7;
      if (
        !cleared(x, y) &&
        !nearRoad(x, y, 10) &&
        Math.hypot(x - V.stage.p[0], y - V.stage.p[1]) > 60 &&
        !VENUES.some((v) => Math.hypot(x - v.p[0], y - v.p[1]) < 28) &&
        !onLawn(x, y) &&
        !underName(x, y, 9)
      )
        trees.push([x, y, size]);
    }
  });
  for (let k = 0; k < 500; k++) {
    const x = rnd() * MW,
      y = rnd() * MH,
      size = 0.5 + rnd() * 0.6;
    if (
      !cleared(x, y) &&
      !ZONES.some((z) => inside([x, y], z.p)) &&
      !nearRoad(x, y, 20) &&
      Math.hypot(x - V.stage.p[0], y - V.stage.p[1]) > 190 &&
      !underName(x, y, 9)
    )
      trees.push([x, y, size]);
  }
  layout.add.forEach(([x, y, kind]) => {
    if (kind === 'tree') trees.push([x, y, 1]);
  });
  couches();
  instanced(new THREE.CylinderGeometry(0.9, 1.3, 8, 5), mat('#6b4a2f'), trees, (d, [x, y, s]) => {
    d.position.copy(P(x, y, 4 * s));
    d.scale.setScalar(s);
  });
  instanced(new THREE.IcosahedronGeometry(6, 0), mat('#ffffff', { flatShading: true }), trees, (d, [x, y, s]) => {
    d.position.copy(P(x, y, 12 * s));
    d.scale.set(s, s * 1.5, s);
    d.rotation.y = rnd() * 6;
    return ['#1f4a32', '#2b5c3a', '#3a6b3f', '#4f7350'][(rnd() * 4) | 0];
  });
}

// couches on the hill: from the sound booth's level up to the road at the top of the amphitheatre, facing the stage
function couches() {
  const [sx, sy] = V.stage.p,
    [bx, by] = V.booth.p,
    level = Math.hypot(bx - sx, by - sy),
    mid = Math.atan2(by - sy, bx - sx);
  const dotted = PATHS.filter((p) => p.c === '#141414' || p.c === '#ed1c24').map((p) => p.p),
    edge = [...ROADS, ...dotted]; // stop at the red and black dotted lines
  const crosses = (x, y, lines = edge) =>
    lines.some((r) =>
      r.some((q, i) => {
        if (!i) return false;
        const p = r[i - 1],
          side = (ax, ay, cx, cy, dx, dy) => (cx - ax) * (dy - ay) - (cy - ay) * (dx - ax);
        return (
          side(sx, sy, x, y, p[0], p[1]) * side(sx, sy, x, y, q[0], q[1]) < 0 &&
          side(p[0], p[1], q[0], q[1], sx, sy) * side(p[0], p[1], q[0], q[1], x, y) < 0
        );
      }),
    );
  const seats = [];
  for (let r = level; r < level * 2.4; r += 9)
    for (let a = -0.85; a <= 0.85; a += 11 / r) {
      const rr = r + (rnd() - 0.5) * 4,
        th = mid + a + ((rnd() - 0.5) * 4) / r,
        x = sx + Math.cos(th) * rr,
        y = sy + Math.sin(th) * rr,
        turn = Math.atan2(sx - x, sy - y) + (rnd() - 0.5) * 0.4,
        colour = ['#8e3b46', '#c8743a', '#3f6e8c', '#6b4f7a', '#d9b44a', '#7a5a40', '#b9483a', '#4e7d5b', '#c9c2b0'][
          (rnd() * 9) | 0
        ];
      if (
        rnd() < 0.82 &&
        !cleared(x, y) &&
        !nearRoad(x, y, 12) &&
        !crosses(x, y) &&
        crosses(sx + (x - sx) * 2.5, sy + (y - sy) * 2.5, dotted) && // a dotted line lies further up the hill
        !OSM.areas.some((a) => a.c === '#d7df23' && inside([x, y], a.p)) &&
        !VENUES.some((v) => v.id !== 'stage' && Math.hypot(x - v.p[0], y - v.p[1]) < 20)
      )
        seats.push([x, y, turn, colour]);
    }
  const block = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  [
    block(9, 2.2, 4.4, 0, 1.3, 0),
    block(9, 3.6, 1.3, 0, 3.4, -2),
    block(1.4, 2, 4.4, -4.4, 2.9, 0),
    block(1.4, 2, 4.4, 4.4, 2.9, 0),
  ].forEach((geo) =>
    instanced(geo, mat('#ffffff', { flatShading: true }), seats, (d, [x, y, turn, colour]) => {
      d.position.copy(P(x, y));
      d.rotation.y = turn;
      return colour;
    }),
  );
  window.__couches = seats.length;
}

function rebuild() {
  base = metres(V.stage.p[0], V.stage.p[1]);
  const pos = terrainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, H(pos.getX(i) + MW / 2, pos.getZ(i) + MH / 2));
  pos.needsUpdate = true;
  terrainGeo.computeVertexNormals();
  terrainGeo.computeBoundingSphere();
  const ap = apronGeo.attributes.position;
  for (let i = 0; i < ap.count; i++) ap.setY(i, H(ap.getX(i) + MW / 2, ap.getZ(i) + MH / 2));
  ap.needsUpdate = true;
  apronGeo.computeVertexNormals();
  apronGeo.computeBoundingSphere();
  if (objects) {
    scene.remove(objects);
    objects.traverse((o) => {
      o.geometry && o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
  }
  objects = new THREE.Group();
  scene.add(objects);
  buildVenues();
  buildScatter();
  updateStatus();
}
function updateStatus() {
  $('elevStatus').innerHTML =
    'Roads and buildings <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · terrain SRTM 30 m';
}

/* ---------- labels ---------- */
const ICONS = {
  toilet: ['#2f2f2f', 'M8 6a2 2 0 1 0 0-.1M6 9h4v5H9v5H7v-5H6zM16 6a2 2 0 1 0 0-.1M14.5 9h3l2 6h-2v4h-3v-4h-2z'],
  water: ['#1b7fd1', 'M12 3c4 5.5 6 8.5 6 11.5a6 6 0 0 1-12 0C6 11.5 8 8.5 12 3z'],
  aid: ['#d7263d', 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z'],
  welfare: ['#0f8b8d', 'M3 6h3l2 9 3-8h2l3 8 2-9h3l-4 13h-2l-3-8-3 8H7z'],
  police: ['#1f3c88', 'M4 5h5v5H4zM14 5h5v5h-5zM9 10h5v5H9zM4 15h5v5H4zM14 15h5v5h-5z'],
  hut: ['#d7263d', 'M12 3l10 8h-3v10H5V11H2z'],
  shower: ['#139cc4', 'M5 9a7 6 0 0 1 14 0zM7 12v3M12 12v5M17 12v3M9 18v3M15 18v3'],
  ice: ['#2a9df4', 'M12 2v20M3 7l18 10M21 7L3 17M9 4l3 3 3-3M9 20l3-3 3 3'],
  info: ['#333', 'M11 10h3v10h-3zM12.5 4a2 2 0 1 0 .1 0'],
  bus: ['#8a6d00', 'M5 4h14v13H5zM7 7v5h10V7zM7 17v3h3v-3zM14 17v3h3v-3z'],
  park: ['#1678c2', 'M7 4h7a5 5 0 0 1 0 10h-3v6H7zM11 8v3h3a1.5 1.5 0 0 0 0-3z'],
  alert: ['#d7263d', 'M12 3l10 18H2zM11 10h2v5h-2zM11 17h2v2h-2z'],
  charge: ['#333', 'M13 2L5 14h6l-1 8 9-13h-6z'],
  shop: ['#2e8b57', 'M5 8h14l-1 13H6zM9 8a3 3 0 0 1 6 0'],
};
const badge = (txt, bg, fg = '#fff', size = 15) =>
  `<svg viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="4" fill="${bg}"/><text x="12" y="${12 + size * 0.36}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="${size}" fill="${fg}">${txt}</text></svg>`;
const mark = (d, c) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const EXTRA = {
  sign: badge('S', '#004a8f', '#f7941d'),
  artist: badge('A', '#f47920', '#231f20'),
  shop: badge('G', '#00a651'),
  h11: badge('H11', '#746db3', '#fff', 10),
  hc: badge('HC', '#ed1c24', '#fff', 11),
  welfare: badge('W', '#00a99d'),
  police: `<svg viewBox="0 0 24 24"><rect width="24" height="24" fill="#00529c"/><path fill="#fff" d="M2 4h5v5H2zM12 4h5v5h-5zM7 9h5v5H7zM17 9h5v5h-5zM2 14h5v5H2zM12 14h5v5h-5z"/></svg>`,
  bar: mark('M3 5h18l-9 9zM12 14v6M7 21h10', '#231f20'),
  dj: mark('M4 17v-5a8 8 0 0 1 16 0v5M4 14h3v6H4zM17 14h3v6h-3z', '#231f20'),
  access: mark('M9 4v.1M9 8v6h6l2 5M9 11h5M7 12a5 5 0 1 0 7 6', '#0088c8'),
  massage: mark('M3 18h18M5 18l4-5h6l4 2M9 8v.1', '#00875a'),
  breath: mark('M7 9h10v12H7zM10 9V3h4v6M10 13h4', '#231f20'),
};
const svg = (t) => {
  if (EXTRA[t]) return EXTRA[t];
  if (t === 'toilet') return VI.loo;
  const [c, d] = ICONS[t],
    line = ['shower', 'ice', 'shop'].includes(t);
  return `<svg viewBox="0 0 24 24"><path d="${d}" fill="${t === 'ice' || t === 'shop' ? 'none' : c}" ${line ? `stroke="${c}" stroke-width="2"` : ''} fill-rule="evenodd"/></svg>`;
};
const layer = $('labels'),
  labels = [];
function addLabel(item, html, cls, lift, pr, minZoom) {
  const el = document.createElement('button');
  el.className = cls;
  el.innerHTML = html;
  el.title = item.n;
  layer.appendChild(el);
  el.onclick = () => {
    if (INFO[item.id]) banner(INFO[item.id], 6000);
    else if (item.t) banner(item.n);
    flyTo(item.x ?? item.p[0], item.y ?? item.p[1], 420, item.id === 'stage' ? 160 : cam.az);
  }; // stage: swing round to its front
  labels.push({ el, x: item.x ?? item.p[0], y: item.y ?? item.p[1], lift, pr, minZoom });
}
VENUES.filter((v) => v.id !== 'shops').forEach((v) =>
  addLabel(
    v,
    `${VI[v.id] || ''}<span>${v.n}</span>`,
    'card' + (v.id === 'stage' ? ' main' : ''),
    v.id === 'stage'
      ? 66
      : v.id === 'wheel'
        ? 78
        : v.id === 'flamingo'
          ? 52
          : v.id === 'arch'
            ? 34
            : v.id === 'redtree'
              ? 46
              : 38,
    v.pr,
    v.pr >= 7 ? 1e9 : v.pr >= 4 ? 1100 : 750,
  ),
);
// icons the site map stacks on one spot become a single pin that opens into a list as you zoom in
const GROUPS = [
  { side: 'left', icon: 'aid', names: ['Phone Charging', 'Accessible Toilet/Shower', 'First Aid', 'Welfare', 'Police'] },
  {
    side: 'above',
    lift: 30,
    icon: 'hc',
    at: 'shops',
    names: ['Helper Hut Central', 'Heaven Eleven', 'Artist Merchandise', 'Gift Shoppe'],
  },
];
const grouped = new Set(GROUPS.flatMap((g) => g.names));
GROUPS.forEach((g) => {
  const items = g.names.map((n) => POIS.find((p) => p.n === n));
  const spot = {
    n: g.names.join(', '),
    x: items.reduce((a, p) => a + p.x, 0) / items.length,
    y: items.reduce((a, p) => a + p.y, 0) / items.length,
  };
  addLabel(
    spot,
    `<i>${svg(g.icon)}</i><ul>${items.map((p) => `<li>${svg(p.t)}<span>${p.n}</span></li>`).join('')}</ul>`,
    'group ' + g.side,
    g.lift || 14,
    9,
    1e9,
  );
  const l = labels[labels.length - 1];
  l.side = g.side;
  if (g.at) Object.defineProperties(l, { x: { get: () => V[g.at].p[0] }, y: { get: () => V[g.at].p[1] } }); // stays with its building
});
POIS.filter((p) => !grouped.has(p.n)).forEach((p) =>
  addLabel(
    p,
    svg(p.t) + '<b></b>',
    'pin ' + p.t,
    14,
    ['aid', 'info', 'alert'].includes(p.t) ? 6 : ['toilet', 'water', 'hut'].includes(p.t) ? 2 : 3,
    ['aid', 'info', 'alert'].includes(p.t) ? 1e9 : 1150,
  ),
);
// names printed on the site map: they appear as you zoom in (the big camp headings always show)
function addName(n, at, cls, pr, minZoom, dir) {
  const el = document.createElement('span');
  el.className = cls;
  el.textContent = n;
  el.title = n;
  layer.appendChild(el);
  labels.push({ el, x: at[0], y: at[1], lift: 2, pr, minZoom, dir, text: true });
}
LABELS.forEach((l) => addName(l.n, l.at, l.big ? 'area big' : 'area', l.big ? 6.5 : 1.5, l.big ? 1e9 : 720));
{
  // on site: Interstellar Overdrive is the remaining one of the old pair, and Floating In Space is the southern track
  const by = (n) => OSM.roadnames.find((r) => r.n === n),
    a = by('INTERSTELLAR OVERDRIVE DRIVE'),
    b = by('WE ARE FLOATING IN SPACE WAY');
  if (a && b) {
    a.at = b.at;
    a.dir = b.dir;
    b.at = [1845, 640];
    b.dir = [0, 1];
  }
}
OSM.roadnames.forEach((r) => addName(r.n, r.at, 'road', 1, 560, r.dir));
addName('DRIVEWAY', [572, -210], 'road', 1, 1200, [-0.046, 0.999]);
addName('MEREDITH-MT MERCER RD', [393.8, -489.1], 'road', 2, 2300, [0.984, -0.178]);
addName('MEREDITH-MT MERCER RD', [-324.1, -359.7], 'road', 2, 2300, [0.984, -0.178]);
addName('MEREDITH-MT MERCER RD', [911.9, -938.9], 'road', 2, 2300, [0.079, -0.997]);
addName('TO MEREDITH', [395.6, -1758.4], 'road', 2, 2300, [-0.631, -0.775]);
layer.querySelectorAll('.pin').forEach((el) => {
  el.querySelector('b').textContent = el.title;
});
labels.forEach((l) => {
  l.cap = l.el.querySelector(':scope.pin > b');
});
labels.sort((a, b) => b.pr - a.pr);
const tmp = new THREE.Vector3();
function placeLabels() {
  const w = host.clientWidth,
    h = host.clientHeight,
    used = [],
    far = cam.dist > 720,
    caps = [],
    near = cam.dist < 520;
  if (near !== layer.classList.contains('near')) {
    layer.classList.toggle('near', near);
    labels.forEach((l) => (l.w = l.h = 0));
  }
  if (far !== layer.classList.contains('far')) {
    layer.classList.toggle('far', far);
    labels.forEach((l) => (l.w = l.h = 0));
  } // zoomed out: venue icons only
  for (const l of labels) {
    tmp.copy(P(l.x, l.y, l.lift)).project(camera);
    const sx = ((tmp.x + 1) / 2) * w,
      sy = ((1 - tmp.y) / 2) * h;
    let show = tmp.z < 1 && sx > -40 && sx < w + 40 && sy > 0 && sy < h + 30 && cam.dist < l.minZoom;
    let turn = 0;
    if (show && l.dir) {
      tmp.copy(P(l.x + l.dir[0] * 20, l.y + l.dir[1] * 20, l.lift)).project(camera);
      turn = Math.atan2(((1 - tmp.y) / 2) * h - sy, ((tmp.x + 1) / 2) * w - sx);
      if (turn > Math.PI / 2) turn -= Math.PI;
      if (turn < -Math.PI / 2) turn += Math.PI;
    } // never upside down
    if (show) {
      let bw = l.w || (l.w = l.el.offsetWidth || 28),
        bh = l.h || (l.h = l.el.offsetHeight || 28);
      const c = Math.abs(Math.cos(turn)),
        s = Math.abs(Math.sin(turn));
      [bw, bh] = [bw * c + bh * s, bw * s + bh * c];
      const open = near && l.side,
        r = l.text
          ? [sx - bw / 2, sy - bh / 2, sx + bw / 2, sy + bh / 2]
          : open === 'left'
            ? [sx - bw, sy - bh / 2, sx, sy + bh / 2]
            : open === 'below'
              ? [sx - bw / 2, sy, sx + bw / 2, sy + bh]
              : [sx - bw / 2, sy - bh, sx + bw / 2, sy];
      if (used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) show = false;
      else used.push(r);
    }
    l.el.style.visibility = show ? 'visible' : 'hidden';
    if (l.cap) {
      l.cap.style.visibility = 'hidden';
      if (show && cam.dist < 520) caps.push([l, sx, sy]);
    }
    if (show)
      l.el.style.transform = l.text
        ? `translate(${sx}px,${sy}px) translate(-50%,-50%) rotate(${turn}rad)`
        : `translate(${sx}px,${sy}px) translate(${near && l.side === 'left' ? '-100%,-50%' : near && l.side === 'below' ? '-50%,0' : '-50%,-100%'})`;
  }
  for (const [l, sx, sy] of caps) {
    // names under the icon, or beside it where that is taken
    const cw = l.cw || (l.cw = l.cap.offsetWidth),
      ch = 12;
    for (const [dx, dy] of [
      [0, 7],
      [0, 19],
      [cw / 2 + 15, -14],
      [-cw / 2 - 15, -14],
      [0, -40],
      [0, -52],
    ]) {
      const r = [sx + dx - cw / 2, sy + dy - ch / 2, sx + dx + cw / 2, sy + dy + ch / 2];
      if (used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue;
      used.push(r);
      l.cap.style.visibility = 'visible';
      l.cap.style.transform = `translate(${dx}px,${dy + 24}px)`;
      break;
    }
  }
}

/* ---------- map type: 2D or 3D ---------- */
function markView() {
  const now = cam.tilt > 3 ? '3d' : '2d';
  document.querySelectorAll('#views button').forEach((b) => {
    b.classList.toggle('on', b.dataset.view === now);
    b.setAttribute('aria-pressed', b.dataset.view === now);
  });
}
function setView(v) {
  cam.tilt = v === '2d' ? 0 : HOME.tilt;
  applyCam();
  try {
    localStorage.setItem('mmf_view', v);
  } catch (e) {}
}
/* ---------- camera & gestures ---------- */
const HOME = { x: 930, y: 900, dist: 820, az: 0, tilt: 50 };
const cam = { ...HOME };
function applyCam() {
  const t = rad(cam.tilt),
    a = rad(cam.az),
    target = P(cam.x, cam.y);
  const dist = cam.dist * Math.max(1, (0.8 / camera.aspect) * 1.0);
  camera.position.set(
    target.x + Math.sin(a) * Math.sin(t) * dist,
    target.y + Math.cos(t) * dist,
    target.z + Math.cos(a) * Math.sin(t) * dist,
  );
  camera.up.set(-Math.sin(a), 0, -Math.cos(a));
  if (cam.tilt > 3) camera.up.set(0, 1, 0);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  scene.fog.near = dist * 1.3;
  scene.fog.far = dist * 3.4;
  $('compassSvg').style.transform = `rotate(${cam.az - geo.up}deg)`; // red arrow = true north
  markView();
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function panBy(dx, dy) {
  const k = (cam.dist * Math.max(1, 0.8 / camera.aspect) * 2 * Math.tan(rad(camera.fov / 2))) / host.clientHeight;
  const a = rad(cam.az),
    mx = dx * k,
    mz = (dy * k) / Math.max(0.4, Math.cos(rad(cam.tilt)));
  const [meX, meY] = mePos || [0, 0]; // the dot can be out past the map, so let the view be dragged to it
  cam.y = clamp(cam.y - (-mx * Math.sin(a) + mz * Math.cos(a)), Math.min(-1900, meY), Math.max(MH, meY));
  cam.x = clamp(cam.x - (mx * Math.cos(a) + mz * Math.sin(a)), Math.min(cam.y < 0 ? -1200 : 0, meX), Math.max(MW, meX));
}
const ptrs = new Map();
let g2 = null,
  follow = false,
  picking = false;
host.addEventListener('pointerdown', (e) => {
  host.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, rot: e.button === 2 || e.shiftKey });
  g2 = null;
  follow = false;
  $('btnMe').classList.remove('on');
});
host.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (ptrs.size === 1) {
    if (p.rot) {
      cam.az -= dx * 0.4;
      cam.tilt = clamp(cam.tilt - dy * 0.3, 0, 68);
    } else panBy(dx, dy);
  } else {
    const [a, b] = [...ptrs.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y),
      ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      my = (a.y + b.y) / 2;
    if (g2) {
      cam.dist = clamp((cam.dist * g2.d) / (d || 1), 220, 2200);
      let da = ang - g2.ang;
      da = ((da + 540) % 360) - 180;
      cam.az += da;
      cam.tilt = clamp(cam.tilt - (my - g2.my) * 0.25, 0, 68);
    }
    g2 = { d, ang, my };
  }
  applyCam();
});
const end = (e) => {
  const p = ptrs.get(e.pointerId);
  ptrs.delete(e.pointerId);
  g2 = null;
  if (p && picking && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 8) pickAt(e.clientX, e.clientY);
};
host.addEventListener('pointerup', end);
host.addEventListener('pointercancel', end);
host.addEventListener('contextmenu', (e) => e.preventDefault());
// fingers that land on a label or pin still move and pinch the map (queried here: the label layer is declared further down)
{
  const over = $('labels'),
    down = new Map();
  let dragged = false;
  over.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    if (!ptrs.size) dragged = false;
    const at = { x: e.clientX, y: e.clientY };
    down.set(e.pointerId, at);
    ptrs.set(e.pointerId, { ...at, sx: at.x, sy: at.y });
    g2 = null;
    follow = false;
    if (ptrs.size > 1) dragged = true;
  });
  over.addEventListener('pointermove', (e) => {
    const at = down.get(e.pointerId);
    if (at && Math.hypot(e.clientX - at.x, e.clientY - at.y) > 8) dragged = true;
    if (at && dragged) host.dispatchEvent(new PointerEvent('pointermove', e));
  });
  for (const t of ['pointerup', 'pointercancel'])
    over.addEventListener(t, (e) => {
      if (down.delete(e.pointerId)) {
        ptrs.delete(e.pointerId);
        g2 = null;
      }
    });
  over.addEventListener(
    'click',
    (e) => {
      if (dragged) {
        e.stopPropagation();
        dragged = false;
      }
    },
    true,
  );
}
host.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0015), 220, 2200);
    applyCam();
  },
  { passive: false },
);
let anim = null;
function flyTo(x, y, dist, az = cam.az) {
  const s = { ...cam },
    turn = ((az - cam.az + 540) % 360) - 180,
    t0 = performance.now();
  anim = (now) => {
    const k = Math.min(1, (now - t0) / 700),
      e = smooth(k);
    cam.x = s.x + (x - s.x) * e;
    cam.y = s.y + (y - s.y) * e;
    cam.dist = s.dist + (dist - s.dist) * e;
    cam.az = s.az + turn * e;
    if (k === 1) anim = null;
    applyCam();
  };
}
function resize() {
  const w = host.clientWidth,
    h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  labels.forEach((l) => (l.w = 0));
  applyCam();
}
addEventListener('resize', resize);

/* ---------- your dot, search and alignment ---------- */
const me = document.createElement('div');
me.id = 'me';
layer.appendChild(me);
let mePos = null,
  fix = null,
  watch = null;
function banner(t, ms = 3000) {
  const b = $('banner');
  b.textContent = t;
  b.style.display = 'block';
  clearTimeout(b._t);
  b._t = setTimeout(() => (b.style.display = 'none'), ms);
}
function fromFix() {
  if (!fix) return;
  const [x, y] = toPx(fix.lat, fix.lng);
  // your dot shows anywhere there is ground to stand on: the site map, or the brown paddock above and beside it
  if (!(x >= 0 && x <= MW && y >= 0 && y <= MH) && !(x >= -SIDE && x <= MW && y >= -TOP && y < 0)) {
    mePos = null;
    banner("You're not at the site, so your dot is hidden.");
    return;
  }
  mePos = [x, y];
  if (follow) {
    cam.x = x;
    cam.y = y;
    applyCam();
  }
}
function startGPS() {
  if (watch !== null) return;
  if (!navigator.geolocation) return banner('GPS is not available');
  watch = navigator.geolocation.watchPosition(
    (p) => {
      fix = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
      $('gpsStatus').textContent = 'GPS: ±' + Math.round(fix.acc) + ' m';
      fromFix();
    },
    (e) => {
      $('gpsStatus').textContent = 'GPS: ' + e.message;
      if (e.code !== e.PERMISSION_DENIED) return banner('GPS: ' + e.message);
      // refused: stop, so the next tap on the button asks again
      navigator.geolocation.clearWatch(watch);
      watch = null;
      follow = false;
      $('btnMe').classList.remove('on');
      banner('Location is off for this app. Allow it in your phone\'s settings, then tap the button again.', 7000);
    },
    { enableHighAccuracy: true, maximumAge: 2000 },
  );
}
$('btnMe').onclick = () => {
  startGPS();
  follow = true;
  $('btnMe').classList.add('on');
  if (mePos) flyTo(mePos[0], mePos[1], 500);
  else banner('Finding you…');
};
const sheets = ['sheetExplore', 'sheetCal'];
function sheet(id) {
  sheets.forEach((s) => $(s).classList.toggle('open', s === id));
}
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => sheet()));
const searchable = [
  ...VENUES.filter((v) => !['loo1', 'loo2', 'shops'].includes(v.id)).map((v) => ({ n: v.n, p: v.p, id: v.id })),
  ...LABELS.filter((l) => !/PARKING\b|AMPHI|SPORTS|BUS ZONE|GREEN WEDGE/.test(l.n)).map((l) => ({
    n: l.n.replace('\n', ' '),
    p: l.at,
  })),
  ...POIS.filter((p, i, a) => a.findIndex((q) => q.n === p.n) === i).map((p) => ({ n: p.n, p: [p.x, p.y], near: p.t })),
];
function list(q = '') {
  const el = $('list');
  el.innerHTML = '';
  searchable
    .filter((s) => s.n.toLowerCase().includes(q))
    .forEach((s) => {
      const b = document.createElement('button');
      b.innerHTML = (VI[s.id] || (s.near && ICONS[s.near] ? svg(s.near) : '')) + '<span></span>';
      b.lastChild.textContent = s.n;
      b.onclick = () => {
        let p = s.p;
        if (s.near) {
          const from = mePos || [cam.x, cam.y];
          const best = POIS.filter((o) => o.n === s.n).sort(
            (a, c) => Math.hypot(a.x - from[0], a.y - from[1]) - Math.hypot(c.x - from[0], c.y - from[1]),
          )[0];
          p = [best.x, best.y];
        }
        sheet();
        $('q').blur();
        if (document.body.classList.contains('official')) setView('2d');
        flyTo(p[0], p[1], 420);
      };
      el.appendChild(b);
    });
  if (!el.children.length) el.textContent = 'Nothing found.';
}
$('q').onfocus = () => {
  list($('q').value.trim().toLowerCase());
  sheet('sheetExplore');
};
$('q').oninput = (e) => {
  list(e.target.value.trim().toLowerCase());
  sheet('sheetExplore');
};
$('compass').onclick = () => {
  cam.az = 0;
  applyCam();
};
$('btnHome').onclick = () => {
  follow = false;
  Object.assign(cam, HOME);
  applyCam();
};
function syncCal() {
  $('rScale').value = geo.mpp;
  $('rRot').value = geo.up;
  $('rHill').value = exag;
  $('vScale').textContent = geo.mpp.toFixed(2) + ' m/px';
  $('vRot').textContent = Math.round(geo.up) + '°';
  $('vHill').textContent = exag.toFixed(1) + '×';
}
$('btnCal').onclick = () => {
  startGPS();
  syncCal();
  sheet('sheetCal');
};
$('rScale').oninput = (e) => {
  geo.mpp = +e.target.value;
  saveGeo();
  syncCal();
  fromFix();
};
$('rScale').onchange = () => {
  rebuild();
  applyCam();
};
$('rRot').oninput = (e) => {
  geo.up = +e.target.value;
  saveGeo();
  syncCal();
  fromFix();
  applyCam();
};
$('rHill').oninput = (e) => {
  exag = +e.target.value;
  syncCal();
};
$('rHill').onchange = () => {
  rebuild();
  applyCam();
};
$('btnReset').onclick = () => {
  geo = { ...DEF };
  exag = 1.5;
  saveGeo();
  syncCal();
  rebuild();
  applyCam();
  fromFix();
};
$('btnPick').onclick = () => {
  if (!fix) {
    startGPS();
    return banner('Waiting for GPS…');
  }
  picking = true;
  sheet();
  banner('Tap where you are standing', 15000);
};
const ray = new THREE.Raycaster();
function pickAt(sx, sy) {
  const r = host.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((sx - r.left) / r.width) * 2 - 1, (-(sy - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObject(scene.children.find((o) => o.geometry === terrainGeo))[0];
  if (!hit) return;
  picking = false;
  geo.lat0 = fix.lat;
  geo.lng0 = fix.lng;
  geo.px0 = hit.point.x + MW / 2;
  geo.py0 = hit.point.z + MH / 2;
  saveGeo();
  fromFix();
  banner('Locked. Walk to a second spot and nudge the sliders.');
}

/* ---------- loop: draws every frame, pauses when hidden ---------- */
let last = performance.now();
function frame(now) {
  if (!host.clientWidth) {
    last = now;
    requestAnimationFrame(frame);
    return;
  } // hidden: save battery
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (anim) anim(now);
  if (wheelSpin) wheelSpin.rotation.z += dt * 0.25;
  placeLabels();
  if (mePos) {
    tmp.copy(P(mePos[0], mePos[1], 6)).project(camera);
    me.style.display = tmp.z < 1 ? 'block' : 'none';
    me.style.transform = `translate(${((tmp.x + 1) / 2) * host.clientWidth}px,${((1 - tmp.y) / 2) * host.clientHeight}px)`;
  } else me.style.display = 'none';
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
resize();
rebuild();
applyCam();
requestAnimationFrame(frame);
window.__mmf = { cam, applyCam };
$('views').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) setView(b.dataset.view);
};
try {
  const v = localStorage.getItem('mmf_view');
  if ((v === '2d' || v === '3d') && !EDIT) setView(v);
} catch (e) {}
markView();
if (EDIT) startEditor();
addEventListener('message', (e) => {
  const mode = e.data && e.data.mapMode;
  if (!mode || e.source !== parent) return;
  document.body.classList.toggle('preview', mode === 'preview');
  document.body.classList.toggle('full', mode === 'full');
  sheet();
  $('q').blur();
  resize();
});

/* ---------- edit mode (test page only) ---------- */
function startEditor() {
  document.body.classList.add('edit');
  const css = document.createElement('style');
  css.textContent = `
  body.edit #labels button{pointer-events:none!important}
  body.edit .top{display:none!important} body.edit #elevStatus{bottom:auto;top:calc(env(safe-area-inset-top) + 64px);right:84px}
  body.edit .rail{bottom:auto;top:calc(env(safe-area-inset-top) + 12px)}
  body.edit #btnHome{display:none!important}
  body.edit #btnCal{display:flex!important}
  body.edit .sheet{z-index:20}
  body.edit #compass{top:calc(env(safe-area-inset-top) + 12px)}
  body.edit #banner{top:calc(env(safe-area-inset-top) + 12px);left:64px;right:76px;transform:none;max-width:none}
  #ed{position:fixed;z-index:6;left:0;right:0;bottom:0;background:#12241f;padding:8px 8px calc(env(safe-area-inset-bottom) + 8px);border-radius:16px 16px 0 0;box-shadow:0 -4px 20px #0008}
  #ed .r{display:flex;gap:6px;margin-top:6px}
  #ed button{flex:1;min-width:0;min-height:42px;border:0;border-radius:10px;background:#c8f4da;color:#0f2a33;font:800 12px/1.15 inherit;font-family:inherit;padding:4px}
  #ed button.on{background:#f4a623} #ed button:disabled{opacity:.35}
  #edName{font-size:13px;font-weight:800;text-align:center;min-height:17px}
  #edOut{width:100%;height:110px;margin-top:6px;display:none;font:11px monospace}`;
  document.head.appendChild(css);
  const bar = document.createElement('div');
  bar.id = 'ed';
  const b = (id, t) => `<button id="${id}">${t}</button>`;
  bar.innerHTML = `<div id="edName"></div>
    <div class="r" id="edTools">${b('tMove', 'Move')}${b('tGum', '+ Blue gum')}${b('tTree', '+ Bush tree')}${b('tCut', 'Clear trees')}</div>
    <div class="r">${b('eL', '⟲ Turn')}${b('eR', 'Turn ⟳')}${b('eMark', '📍 Mark here')}${b('eOne', 'Put back')}</div>
    <div class="r">${b('eUndo', 'Undo')}${b('eReset', 'Reset all')}${b('eSend', 'Send layout')}</div><textarea id="edOut" readonly></textarea>`;
  document.body.appendChild(bar);

  let tool = 'tMove',
    sel = null,
    drag = null,
    down = null,
    undo = [];
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(20, 25, 40),
    new THREE.MeshBasicMaterial({ color: '#ffe14d', side: THREE.DoubleSide, depthTest: false, transparent: true }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 9;
  ring.visible = false;
  scene.add(ring);
  const save = () => {
    try {
      localStorage.setItem(LKEY, JSON.stringify(layout));
    } catch (e) {
      banner('Could not save on this phone. Use Send layout before closing.', 6000);
    }
  };
  const remember = () => {
    undo.push(JSON.stringify(layout));
    if (undo.length > 100) undo.shift();
  };
  function refresh() {
    applyLayout();
    rebuild();
    applyCam();
    labels.forEach((l) => {
      const v = VENUES.find((v) => v.n === l.el.title && l.el.classList.contains('card') && !l.id);
      if (v) l.id = v.id;
      if (l.id) {
        l.x = V[l.id].p[0];
        l.y = V[l.id].p[1];
      }
    });
    show();
  }
  function show() {
    ring.visible = !!sel;
    if (sel) ring.position.copy(P(V[sel].p[0], V[sel].p[1], 3));
    $('edName').textContent =
      tool === 'tMove'
        ? sel
          ? V[sel].n + ' · drag to move'
          : 'Tap a building to pick it up'
        : tool === 'tCut'
          ? 'Tap to clear trees'
          : 'Tap to plant';
    for (const id of ['eL', 'eR', 'eMark', 'eOne']) $(id).disabled = !sel;
    $('eUndo').disabled = !undo.length;
    ['tMove', 'tGum', 'tTree', 'tCut'].forEach((id) => $(id).classList.toggle('on', id === tool));
  }
  function ground(e) {
    const r = host.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1),
      camera,
    );
    const hit = ray.intersectObject(scene.children.find((o) => o.geometry === terrainGeo))[0];
    return hit && [hit.point.x + MW / 2, hit.point.z + MH / 2];
  }
  const screenOf = (v) => {
    tmp.copy(P(v.p[0], v.p[1], 8)).project(camera);
    return [((tmp.x + 1) / 2) * host.clientWidth, ((1 - tmp.y) / 2) * host.clientHeight];
  };
  const nearest = (e) =>
    VENUES.map((v) => {
      const [x, y] = screenOf(v);
      return [Math.hypot(x - e.clientX, y - e.clientY), v.id];
    })
      .sort((a, c) => a[0] - c[0])
      .find((a) => a[0] < 44);
  function place(id, x, y) {
    const o = layout.venues[id] || {};
    layout.venues[id] = {
      x: Math.round(clamp(x, 0, MW)),
      y: Math.round(clamp(y, 0, MH)),
      rot: o.rot ?? +groups[id][0].rotation.y.toFixed(3),
    };
  }

  // capture phase: a drag that starts on the picked-up building moves it, anything else still pans and zooms
  host.addEventListener(
    'pointerdown',
    (e) => {
      down = ptrs.size ? null : { x: e.clientX, y: e.clientY };
      if (drag) {
        drag = null;
        refresh();
        return;
      }
      if (picking || tool !== 'tMove' || !sel || ptrs.size) return;
      const [sx, sy] = screenOf(V[sel]),
        g = ground(e);
      if (g && Math.hypot(sx - e.clientX, sy - e.clientY) < 48) {
        e.stopImmediatePropagation();
        host.setPointerCapture(e.pointerId);
        drag = { id: e.pointerId, dx: V[sel].p[0] - g[0], dy: V[sel].p[1] - g[1], moved: false };
      }
    },
    true,
  );
  host.addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopImmediatePropagation();
      if (!drag.moved && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return;
      const g = ground(e);
      if (!g) return;
      if (!drag.moved) {
        remember();
        drag.moved = true;
        const from = P(...V[sel].p);
        for (const m of groups[sel]) m.userData.off = m.position.clone().sub(from);
      }
      place(sel, g[0] + drag.dx, g[1] + drag.dy);
      applyLayout();
      const at = P(...V[sel].p);
      for (const m of groups[sel]) m.position.copy(at).add(m.userData.off);
      ring.position.copy(P(V[sel].p[0], V[sel].p[1], 3));
    },
    true,
  );
  const up = (e) => {
    if (drag && e.pointerId === drag.id) {
      e.stopImmediatePropagation();
      const m = drag.moved;
      drag = null;
      if (m) {
        save();
        refresh();
      }
      return;
    }
    if (picking || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    down = null;
    if (tool === 'tMove') {
      const n = nearest(e);
      sel = n ? n[1] : null;
      return show();
    }
    const g = ground(e);
    if (!g) return;
    remember();
    const [x, y] = g.map(Math.round);
    if (tool === 'tCut') {
      layout.add = layout.add.filter((t) => Math.hypot(t[0] - x, t[1] - y) >= 22);
      layout.cut.push([x, y, 22]);
    } else layout.add.push([x, y, tool === 'tGum' ? 'gum' : 'tree']);
    save();
    refresh();
  };
  host.addEventListener('pointerup', up, true);
  host.addEventListener(
    'pointercancel',
    () => {
      down = null;
      if (drag) {
        drag = null;
        refresh();
      }
    },
    true,
  );

  ['tMove', 'tGum', 'tTree', 'tCut'].forEach(
    (id) =>
      ($(id).onclick = () => {
        tool = id;
        if (id !== 'tMove') sel = null;
        show();
      }),
  );
  const turn = (a) => {
    remember();
    place(sel, ...V[sel].p);
    layout.venues[sel].rot = +(layout.venues[sel].rot + rad(a)).toFixed(3);
    save();
    refresh();
  };
  $('eL').onclick = () => turn(5);
  $('eR').onclick = () => turn(-5);
  $('eMark').onclick = () => {
    startGPS();
    if (!fix) return banner('Finding you… tap Mark again in a moment');
    const [x, y] = toPx(fix.lat, fix.lng);
    if (x < 0 || x > MW || y < 0 || y > MH) return banner("You're not at the site, so Mark can't be used here.");
    remember();
    place(sel, x, y);
    save();
    refresh();
    banner('Marked (GPS ±' + Math.round(fix.acc) + ' m)');
  };
  $('eOne').onclick = () => {
    if (!layout.venues[sel]) return;
    remember();
    delete layout.venues[sel];
    save();
    refresh();
  };
  $('eUndo').onclick = () => {
    if (!undo.length) return;
    layout = clean(JSON.parse(undo.pop()));
    save();
    refresh();
  };
  let armed = 0;
  $('eReset').onclick = () => {
    if (Date.now() - armed > 3000) {
      armed = Date.now();
      return banner('Tap Reset all again to clear your changes');
    }
    armed = 0;
    remember();
    layout = clean();
    save();
    sel = null;
    refresh();
  };
  $('eSend').onclick = async () => {
    const text = JSON.stringify(layout),
      out = $('edOut');
    try {
      if (navigator.share) return await navigator.share({ title: 'Map layout', text });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      banner('Layout copied. Paste it into the chat.');
    } catch (e) {
      out.value = text;
      out.style.display = 'block';
      out.select();
      banner('Select the text and copy it');
    }
  };
  Object.assign(cam, { x: V.stage.p[0] + 20, y: V.stage.p[1] - 90, dist: 560, tilt: 30 });
  refresh();
}
