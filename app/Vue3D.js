"use client";

// Vue 3D illustrative de l'élément calculé, en CSS 3D (sans bibliothèque) : chaque scène est une liste de pavés et de cylindres.
// Repère de la scène : x vers la droite, y vers le haut, z vers l'observateur ; unités en pixels écran, scène centrée sur l'origine.
// La vue est un schéma de principe : elle ne suit pas les valeurs saisies dans le module.
// L'oscillation de la caméra et les animations s'arrêtent si le système demande moins d'animations (prefers-reduced-motion).

// Matériaux : couleur de base des faces
const MATIERES = {
  acier: "#7fa8cc", acier2: "#5b86ad", beton: "#b4bac3", betonT: "rgba(180,186,195,.38)", armature: "#d9622a",
  bois: "#c8955a", sol: "rgba(140,110,80,.32)", sol2: "rgba(110,90,60,.45)", eau: "rgba(80,170,230,.55)", neige: "#f4f8fc",
  plaque: "#9aa7b4", charge: "#ffb547", vitre: "rgba(150,210,255,.25)",
};

// Pavé centré en (x, y, z), dimensions w (x) × h (y) × d (z), rotations facultatives rz / ry / rx (degrés, rz positif = sens trigonométrique, y vers le haut)
const B = (x, y, z, w, h, d, m, o = {}) => ({ t: "b", x, y, z, w, h, d, m, ...o });
// Cylindre d'axe vertical, centre (x, y, z), rayon r, hauteur h
const C = (x, y, z, r, h, m, o = {}) => ({ t: "c", x, y, z, r, h, m, ...o });

// Profilé en I horizontal (axe x) : hauteur h, largeur b
const iX = (x, y, z, L, h, b, m = "acier", e = 4) => [
  B(x, y + (h - e) / 2, z, L, e, b, m), B(x, y - (h - e) / 2, z, L, e, b, m), B(x, y, z, L, h - 2 * e, e * 0.7, m),
];
// Profilé en I horizontal d'axe z
const iZ = (x, y, z, L, h, b, m = "acier", e = 4) => [
  B(x, y + (h - e) / 2, z, b, e, L, m), B(x, y - (h - e) / 2, z, b, e, L, m), B(x, y, z, e * 0.7, h - 2 * e, L, m),
];
// Poteau en I vertical (axe y), âme parallèle à x
const iY = (x, y, z, H, h, b, m = "acier", e = 4) => [
  B(x - (h - e) / 2, y, z, e, H, b, m), B(x + (h - e) / 2, y, z, e, H, b, m), B(x, y, z, h - 2 * e, H, e * 0.7, m),
];
// Barre entre deux points du plan (x, y) à la cote z, section s × s
const barre = (x1, y1, x2, y2, z, s, m = "acier") => {
  const L = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return B((x1 + x2) / 2, (y1 + y2) / 2, z, L, s, s, m, { rz: a });
};
const sol = (y, w = 360, d = 220, m = "sol") => B(0, y - 6, 0, w, 12, d, m);
const armaturesX = (y, z0, L, n, ecart) => Array.from({ length: n }, (_, i) => B(0, y, z0 + (i - (n - 1) / 2) * ecart, L, 3, 3, "armature"));

// Cadre (étrier fermé) dans le plan y-z, en x
const cadre = (x, h, b) => [B(x, h / 2, 0, 2, 2, b, "armature"), B(x, -h / 2, 0, 2, 2, b, "armature"),
  B(x, 0, b / 2, 2, h, 2, "armature"), B(x, 0, -b / 2, 2, h, 2, "armature")];

// Scènes par module (id d'onglet)
const poutreBA = (L = 300, h = 60, b = 36) => [
  B(0, 0, 0, L, h, b, "betonT"), ...armaturesX(-h / 2 + 8, 0, L - 12, 3, 10), ...armaturesX(h / 2 - 8, 0, L - 12, 2, 20),
  ...Array.from({ length: 9 }, (_, i) => cadre(-L / 2 + 20 + i * (L - 40) / 8, h - 10, b - 10)).flat(),
];
const batiment = (toit = true) => [
  sol(-80, 360, 240), B(0, -20, 0, 220, 120, 150, "plaque"),
  ...(toit ? [B(-55, 58, 0, 122, 8, 160, "acier2", { rz: 22 }), B(55, 58, 0, 122, 8, 160, "acier2", { rz: -22 })] : []),
  B(-60, -40, 76, 30, 40, 2, "vitre"), B(20, -40, 76, 30, 40, 2, "vitre"), B(70, -50, 76, 26, 60, 2, "plaque"),
];
const etages = (n = 3) => [
  sol(-110, 340, 240),
  ...Array.from({ length: n }, (_, k) => [
    B(0, -110 + (k + 1) * 64, 0, 240, 8, 160, "beton"),
    ...[-100, 0, 100].flatMap(x => [-60, 60].map(z => B(x, -110 + k * 64 + 30, z, 12, 56, 12, "beton"))),
  ]).flat(),
];
const portique = (pont = false) => [
  sol(-90, 380, 260),
  ...[-80, 0, 80].flatMap(z => [
    ...iY(-140, -15, z, 150, 16, 12), ...iY(140, -15, z, 150, 16, 12),
    ...(pont ? iX(0, 62, z, 296, 16, 12) : [barre(-140, 60, 0, 92, z, 12), barre(0, 92, 140, 60, z, 12)]),
  ]),
  ...(pont
    ? [...iZ(-124, 30, 0, 200, 12, 8, "acier2"), ...iZ(124, 30, 0, 200, 12, 8, "acier2"),
       B(0, 42, 0, 260, 14, 18, "charge", { anime: "pont" }), B(0, 30, 0, 24, 14, 24, "plaque", { anime: "pont" })]
    : [-120, -60, 0, 60, 120].map(x => B(x, 60 + 32 * (1 - Math.abs(x) / 140) + 6, 0, 6, 6, 196, "acier2"))),
];

const SCENES = {
  // Actions
  charges: { el: [...batiment(), B(-55, 66, 0, 120, 4, 160, "neige", { rz: 22 }), B(55, 66, 0, 120, 4, 160, "neige", { rz: -22 })], fx: "neige" },
  vent: { el: batiment(), fx: "vent" },
  "ba-descente": { el: etages(3), fx: "charges" },
  // Charpente métallique
  poutre: { el: [...iX(0, 10, 0, 300, 44, 30), B(-140, -24, 0, 26, 24, 40, "beton"), B(140, -24, 0, 26, 24, 40, "beton")], fx: "charges" },
  poteau: { el: [sol(-110, 260, 200), B(0, -100, 0, 70, 8, 70, "plaque"), ...iY(0, 0, 0, 192, 40, 36), B(0, 100, 0, 60, 8, 60, "plaque")], fx: "compression" },
  assemblage: { el: [...iY(-40, 0, 0, 220, 40, 34), B(-12, 20, 0, 8, 90, 50, "plaque"), ...iX(80, 20, 0, 176, 60, 30, "acier2"),
    ...[-30, 0, 30].flatMap(y => [-14, 14].map(z => B(-6, 20 + y, z, 14, 7, 7, "charge")))] },
  cornieres: { el: [...iY(-60, 0, 0, 220, 40, 34), B(-30, 10, 14, 24, 80, 4, "plaque"), B(-30, 10, -14, 24, 80, 4, "plaque"),
    ...iX(60, 10, 0, 160, 90, 26, "acier2"), ...[-20, 10, 40].map(y => B(-30, y - 10, 0, 6, 6, 40, "charge"))] },
  soudure: { el: [B(0, -40, 0, 240, 10, 160, "plaque"), B(0, 20, 0, 10, 110, 160, "plaque"),
    B(-8, -32, 0, 6, 6, 160, "armature", { rz: 45 }), B(8, -32, 0, 6, 6, 160, "armature", { rz: 45 })] },
  pied: { el: [sol(-100, 300, 220), B(0, -70, 0, 160, 60, 140, "beton"), B(0, -36, 0, 90, 8, 80, "plaque"),
    ...[-30, 30].flatMap(x => [-26, 26].map(z => B(x, -40, z, 5, 24, 5, "charge"))), ...iY(0, 50, 0, 164, 40, 36)] },
  pont: { el: portique(true) },
  portique: { el: portique(false), fx: "vent" },
  treillis: { el: [B(0, 60, 0, 320, 10, 10, "acier"), B(0, -40, 0, 320, 10, 10, "acier"),
    ...[-160, -96, -32, 32, 96, 160].map(x => B(x, 10, 0, 8, 100, 8, "acier2")),
    ...[[-160, -96], [-96, -32], [-32, 32], [32, 96], [96, 160]].map(([a, b], i) => i < 2 ? barre(a, 60, b, -40, 0, 7, "acier2") : barre(a, -40, b, 60, 0, 7, "acier2")),
    B(-160, -56, 0, 24, 20, 30, "beton"), B(160, -56, 0, 24, 20, 30, "beton")], fx: "charges" },
  plancher: { el: [...iX(0, 0, -80, 320, 30, 18), ...iX(0, 0, 80, 320, 30, 18),
    ...[-120, -60, 0, 60, 120].flatMap(x => iZ(x, 18, 0, 180, 16, 10, "acier2")), B(0, 30, 0, 320, 4, 190, "betonT")], fx: "charges" },
  profils: { el: [...iY(-120, 0, 0, 120, 50, 40), B(-30, 0, 0, 44, 120, 44, "acier2"), C(60, 0, 0, 24, 120, "acier"),
    B(130, 0, -12, 40, 120, 6, "plaque"), B(144, 0, 6, 6, 120, 36, "plaque")] },
  // Béton armé
  "ba-poutre": { el: [...poutreBA(), B(-140, -50, 0, 24, 40, 40, "beton"), B(140, -50, 0, 24, 40, 40, "beton")], fx: "charges" },
  "ba-continue": { el: [...poutreBA(340, 50, 32), ...[-160, 0, 160].map(x => B(x, -46, 0, 22, 40, 36, "beton"))], fx: "charges" },
  "ba-te": { el: [B(0, 30, 0, 300, 18, 180, "betonT"), B(0, -14, 0, 300, 70, 40, "betonT"), ...armaturesX(-40, 0, 290, 3, 10),
    ...armaturesX(32, 0, 290, 9, 18)], fx: "charges" },
  "ba-poteau": { el: [sol(-110, 260, 200), B(0, 0, 0, 56, 210, 56, "betonT"),
    ...[-20, 20].flatMap(x => [-20, 20].map(z => B(x, 0, z, 4, 206, 4, "armature"))),
    ...Array.from({ length: 9 }, (_, i) => B(0, -96 + i * 24, 0, 46, 2, 46, "armature"))], fx: "compression" },
  "ba-poteau-circ": { el: [sol(-110, 260, 200), C(0, 0, 0, 34, 210, "betonT"), ...Array.from({ length: 8 }, (_, i) =>
    B(26 * Math.cos(i * Math.PI / 4), 0, 26 * Math.sin(i * Math.PI / 4), 4, 206, 4, "armature"))], fx: "compression" },
  "ba-dalle": { el: [B(0, 30, 0, 300, 14, 200, "betonT"), ...armaturesX(24, 0, 290, 9, 22),
    ...[-140, 140].flatMap(x => [-90, 90].map(z => B(x, -50, z, 16, 146, 16, "beton")))], fx: "charges" },
  "ba-poinconnement": { el: [B(0, 40, 0, 300, 16, 220, "betonT"), B(0, -40, 0, 36, 144, 36, "beton"),
    C(0, 40, 0, 70, 17, "charge", { opacite: 0.35 })], fx: "charges" },
  "ba-escalier": { el: [sol(-100, 340, 200), ...Array.from({ length: 8 }, (_, i) => B(-120 + i * 26, -84 + i * 18 + 9, 0, 26, 18, 120, "beton")),
    B(120, 48, 0, 90, 14, 120, "beton"), barre(-130, -100, 86, 44, 0, 10, "betonT")] },
  "ba-balcon": { el: [B(-110, 0, 0, 40, 220, 220, "beton"), B(10, 40, 0, 200, 14, 200, "betonT"), ...armaturesX(44, 0, 196, 7, 26).map(a => ({ ...a, x: 10 })),
    B(108, 70, 0, 4, 46, 200, "acier"), B(10, 92, 96, 200, 4, 4, "acier")], fx: "charges" },
  "ba-corbeau": { el: [B(-60, 0, 0, 60, 240, 60, "beton"), B(-10, 20, 0, 60, 50, 60, "betonT", { rz: 0 }),
    B(-10, 42, 0, 56, 4, 4, "armature"), ...iX(80, 62, 0, 160, 34, 24, "acier2")], fx: "charges" },
  "ba-linteau": { el: [B(-120, -40, 0, 80, 160, 40, "plaque"), B(120, -40, 0, 80, 160, 40, "plaque"), B(0, 56, 0, 320, 32, 40, "betonT"),
    ...armaturesX(46, 0, 310, 2, 20), B(0, 100, 0, 320, 56, 40, "plaque")], fx: "charges" },
  "ba-voile": { el: [sol(-110, 340, 200), B(0, 0, 0, 220, 210, 18, "betonT"), ...Array.from({ length: 6 }, (_, i) => B(-100 + i * 40, 0, 0, 3, 206, 3, "armature")),
    ...Array.from({ length: 5 }, (_, i) => B(0, -84 + i * 42, 0, 216, 3, 3, "armature"))], fx: "vent" },
  "ba-voile-ouvertures": { el: [sol(-110, 360, 200), ...[-130, -30, 70, 140].map((x, i) => B(x, 0, 0, [40, 60, 60, 20][i], 210, 18, "beton")),
    ...[-80, 20, 105].map((x, i) => B(x, 70, 0, [60, 40, 10][i] + 0, 70, 18, "beton"))], fx: "vent" },
  "ba-contreventement": { el: [...etages(2), B(-110, -46, 0, 10, 128, 120, "betonT"), B(60, -46, -70, 120, 128, 10, "betonT")], fx: "vent" },
  "ba-reservoir": { el: [sol(-100, 340, 260), C(0, -10, 0, 110, 170, "betonT"), C(0, -30, 0, 104, 120, "eau")] },
  "ba-feu": { el: [...poutreBA(), B(0, -46, 0, 300, 6, 36, "charge", { anime: "feu" })] },
  "ba-fluage": { el: [...poutreBA(), B(-140, -50, 0, 24, 40, 40, "beton"), B(140, -50, 0, 24, 40, 40, "beton")], fx: "charges" },
  "ba-ancrage": { el: [B(0, 0, 0, 280, 100, 120, "betonT"), B(-10, 0, 0, 300, 8, 8, "armature"), B(-140, 0, 0, 40, 8, 8, "acier")] },
  "ba-enrobage": { el: [B(0, 0, 0, 160, 200, 120, "betonT"), ...[-50, 0, 50].flatMap(x => [B(x, -70, 0, 6, 6, 116, "armature"), B(x, 70, 0, 6, 6, 116, "armature")])] },
  // Fondations
  "ba-semelle": { el: [sol(-50, 360, 260), B(0, -80, 0, 180, 50, 180, "betonT"), ...armaturesX(-100, 0, 170, 7, 26),
    ...armaturesX(-100, 0, 170, 7, 26).map(a => ({ ...a, ry: 90 })), B(0, 30, 0, 40, 170, 40, "beton")], fx: "compression" },
  "ba-excentree": { el: [sol(-50, 360, 260), B(30, -80, 0, 200, 50, 160, "betonT"), B(-50, 30, 0, 40, 170, 40, "beton"),
    B(-90, 20, 0, 10, 200, 260, "plaque")], fx: "compression" },
  "ba-circulaire": { el: [sol(-50, 360, 260), C(0, -80, 0, 96, 50, "betonT"), C(0, 30, 0, 22, 170, "beton")], fx: "compression" },
  "ba-pieux": { el: [sol(-30, 360, 260), B(0, -10, 0, 200, 60, 200, "betonT"), B(0, 70, 0, 40, 100, 40, "beton"),
    ...[-70, 70].flatMap(x => [-70, 70].map(z => C(x, -110, z, 16, 140, "beton")))], fx: "compression" },
  "ba-pieu": { el: [sol(-10, 300, 220, "sol"), B(0, -70, 0, 300, 110, 220, "sol2"), C(0, -50, 0, 22, 230, "betonT"),
    B(0, 74, 0, 60, 20, 60, "beton")], fx: "compression" },
  "ba-radier": { el: [sol(-60, 380, 280), B(0, -40, 0, 320, 30, 240, "betonT"), ...armaturesX(-48, 0, 310, 9, 26),
    ...[-120, 0, 120].flatMap(x => [-80, 80].map(z => B(x, 40, z, 20, 130, 20, "beton")))], fx: "charges" },
  "ba-portance": { el: [B(0, 18, 0, 360, 24, 260, "sol"), B(0, -40, 0, 360, 92, 260, "sol2"), B(0, -6, 0, 160, 40, 160, "betonT"),
    B(0, 80, 0, 36, 130, 36, "beton")], fx: "compression" },
  "ba-mur": { el: [B(0, -96, 0, 200, 24, 200, "betonT"), B(-50, 20, 0, 22, 212, 200, "betonT"), B(40, 10, 0, 156, 186, 196, "sol"),
    ...Array.from({ length: 7 }, (_, i) => B(-44, 20, -90 + i * 30, 3, 206, 3, "armature"))], fx: "pousse" },
  // Bois
  "bois-poutre": { el: [barre(-150, -40, 150, 40, 70, 16, "acier2"), barre(-150, -40, 150, 40, -70, 16, "acier2"),
    ...[-90, 0, 90].map(x => B(x, x * 40 / 150 + 22, 0, 24, 36, 200, "bois", { rz: 15 }))], fx: "neige" },
  "bois-poteau": { el: [sol(-110, 260, 200), B(0, -98, 0, 70, 10, 70, "plaque"), B(0, 4, 0, 44, 196, 44, "bois"), B(0, 110, 0, 220, 30, 34, "bois")], fx: "compression" },
  // Hydraulique
  pluvial: { el: [...batiment(), B(0, 38, 92, 230, 12, 14, "acier"), C(100, -30, 96, 6, 136, "acier")], fx: "pluie" },
};

const CSS = `
.v3d { position:relative; height:240px; overflow:hidden; perspective:1100px; border-radius:16px;
  background:radial-gradient(circle at 50% 60%, rgba(92,200,255,.14), rgba(10,24,38,0) 70%); }
.v3d .cam { position:absolute; left:50%; top:54%; width:0; height:0; transform-style:preserve-3d;
  animation:v3d-oscille 14s ease-in-out infinite; }
@keyframes v3d-oscille { 0%,100% { transform:rotateX(-20deg) rotateY(-34deg); } 50% { transform:rotateX(-20deg) rotateY(30deg); } }
.v3d .o { position:absolute; left:0; top:0; transform-style:preserve-3d; }
.v3d .f { position:absolute; left:0; top:0; box-sizing:border-box; border:1px solid rgba(220,240,255,.5); backface-visibility:visible; }
.v3d .f.co { filter:brightness(.8); } .v3d .f.ar { filter:brightness(.7); } .v3d .f.de { filter:brightness(1.18); } .v3d .f.de2 { filter:brightness(.55); }
.v3d .anime-pont { animation:v3d-pont 7s ease-in-out infinite; }
@keyframes v3d-pont { 0%,100% { translate:0 0 -70px; } 50% { translate:0 0 70px; } }
.v3d .anime-feu .f { animation:v3d-feu 1.2s ease-in-out infinite alternate; }
@keyframes v3d-feu { from { filter:brightness(.9); } to { filter:brightness(1.4); } }
.v3d .fx { position:absolute; inset:0; pointer-events:none; }
.v3d .fx i { position:absolute; display:block; }
.v3d .fx-charges i { top:14%; width:2px; height:26px; background:#ffb547; animation:v3d-tombe 2.2s ease-in-out infinite; }
.v3d .fx-charges i::after { content:""; position:absolute; left:-5px; bottom:-6px; border:6px solid transparent; border-top:7px solid #ffb547; border-bottom:0; }
@keyframes v3d-tombe { 0%,100% { transform:translateY(0); opacity:.45; } 50% { transform:translateY(9px); opacity:1; } }
.v3d .fx-compression i { left:50%; top:4%; width:3px; height:30px; margin-left:-1px; background:#ffb547; animation:v3d-tombe 1.8s ease-in-out infinite; }
.v3d .fx-compression i::after { content:""; position:absolute; left:-5px; bottom:-6px; border:6px solid transparent; border-top:7px solid #ffb547; border-bottom:0; }
.v3d .fx-vent i { left:3%; width:52px; height:2px; background:#5cc8ff; animation:v3d-vent 2.6s linear infinite; }
@keyframes v3d-vent { 0% { transform:translateX(-30px); opacity:0; } 30% { opacity:1; } 100% { transform:translateX(90px); opacity:0; } }
.v3d .fx-neige i, .v3d .fx-pluie i { top:-6%; width:5px; height:5px; border-radius:50%; background:#f4f8fc; animation:v3d-flocon 4s linear infinite; }
.v3d .fx-pluie i { width:2px; height:12px; border-radius:1px; background:#7cc6ff; animation-duration:1.3s; }
@keyframes v3d-flocon { from { transform:translateY(0); opacity:0; } 15% { opacity:.9; } to { transform:translateY(250px); opacity:0; } }
.v3d .fx-pousse i { right:12%; width:40px; height:2px; background:#ffb547; animation:v3d-pousse 2.4s ease-in-out infinite; }
@keyframes v3d-pousse { 0%,100% { transform:translateX(0); opacity:.5; } 50% { transform:translateX(-14px); opacity:1; } }
@media (prefers-reduced-motion: reduce) {
  .v3d .cam { animation:none; transform:rotateX(-20deg) rotateY(-28deg); }
  .v3d *, .v3d *::before, .v3d *::after { animation:none !important; }
}`;

function Face({ w, h, t, cls, fond }) {
  return <i className={`f ${cls}`} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform: t, background: fond }} />;
}

function Element({ e }) {
  const fond = MATIERES[e.m] ?? e.m;
  const pos = `translate3d(${e.x}px,${-e.y}px,${e.z}px) rotateY(${e.ry ?? 0}deg) rotateZ(${-(e.rz ?? 0)}deg) rotateX(${e.rx ?? 0}deg)`;
  const cls = `o${e.anime ? ` anime-${e.anime}` : ""}`;
  if (e.t === "c") {
    const n = 14, larg = 2 * e.r * Math.tan(Math.PI / n) + 0.6;
    return (
      <div className={cls} style={{ transform: pos, opacity: e.opacite }}>
        {Array.from({ length: n }, (_, i) => (
          <Face key={i} w={larg} h={e.h} cls={i % 3 ? "co" : ""} fond={fond} t={`rotateY(${i * 360 / n}deg) translateZ(${e.r}px)`} />
        ))}
        <i className="f de" style={{ width: 2 * e.r, height: 2 * e.r, marginLeft: -e.r, marginTop: -e.r, borderRadius: "50%", background: fond,
          transform: `rotateX(90deg) translateZ(${e.h / 2}px)` }} />
      </div>
    );
  }
  const { w, h, d } = e;
  return (
    <div className={cls} style={{ transform: pos }}>
      <Face w={w} h={h} cls="" fond={fond} t={`translateZ(${d / 2}px)`} />
      <Face w={w} h={h} cls="ar" fond={fond} t={`rotateY(180deg) translateZ(${d / 2}px)`} />
      <Face w={d} h={h} cls="co" fond={fond} t={`rotateY(90deg) translateZ(${w / 2}px)`} />
      <Face w={d} h={h} cls="co" fond={fond} t={`rotateY(-90deg) translateZ(${w / 2}px)`} />
      <Face w={w} h={d} cls="de" fond={fond} t={`rotateX(90deg) translateZ(${h / 2}px)`} />
      <Face w={w} h={d} cls="de2" fond={fond} t={`rotateX(-90deg) translateZ(${h / 2}px)`} />
    </div>
  );
}

// Effets animés superposés (charges, vent, neige…), positions fixes en pourcentage
const EFFETS = {
  charges: [22, 34, 46, 58, 70].map((l, i) => ({ left: `${l}%`, animationDelay: `${i * 0.25}s` })),
  compression: [{}],
  vent: [18, 34, 50, 66].map((t, i) => ({ top: `${t}%`, animationDelay: `${i * 0.6}s` })),
  neige: Array.from({ length: 14 }, (_, i) => ({ left: `${8 + i * 6.3}%`, animationDelay: `${(i * 0.73) % 4}s` })),
  pluie: Array.from({ length: 18 }, (_, i) => ({ left: `${6 + i * 5}%`, animationDelay: `${(i * 0.37) % 1.3}s` })),
  pousse: [36, 50, 64].map((t, i) => ({ top: `${t}%`, animationDelay: `${i * 0.4}s` })),
};

export const MODULES_3D = Object.keys(SCENES);

export default function Vue3D({ module, legende }) {
  const scene = SCENES[module];
  if (!scene) return null;
  return (
    <figure className="v3d" role="img" aria-label={`Vue 3D de principe : ${legende ?? module}`} style={{ margin: 0 }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="cam" aria-hidden="true">
        {scene.el.map((e, i) => <Element key={i} e={e} />)}
      </div>
      {scene.fx && (
        <div className={`fx fx-${scene.fx}`} aria-hidden="true">
          {EFFETS[scene.fx].map((s, i) => <i key={i} style={s} />)}
        </div>
      )}
    </figure>
  );
}
