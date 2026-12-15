"use client";

// Modeleur 3D : organisation de travail d'un logiciel de calcul de structures (arborescence des services à gauche, vue 3D au
// centre, fenêtre de propriétés contextuelle à droite, ruban d'outils en haut, ligne de commande en bas).
// Rendu WebGL (moteur3d.js, three.js) ; calculs dans lib/modele3d/ (solveur, combinaisons, vérifications EC3, optimisation).
// Souris : clic gauche = outil actif ; Ctrl + clic = ajouter à la sélection ; glisser de gauche à droite = fenêtre
// (éléments entièrement inclus), de droite à gauche = capture (éléments touchés) ; clic droit glissé = orbite ;
// clic milieu glissé = déplacement ; molette = zoom vers le curseur ; cube de navigation = vues normalisées.
// Clavier : Échap, Suppr, Ctrl+Z / Ctrl+Y, Entrée dans la ligne de commande (coordonnées « x ; y ; z » ou relatives « @dx ; dy ; dz »).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmt } from "../../lib/format.js";
import { analyser, optimiser, modeleBatiment, modeleVide, lireTravees, coordonnees, combinaisons, MATERIAUX, APPUIS, CAS, familleSection, vecteurAppui, decouperBarres, troncons, ELEMENTS, SECTIONS_MODELE as SECTIONS, barreType, appliquerType, tronconPoteau } from "../../lib/modele3d/modele.js";
import { AIDES } from "./aides3d.js";
import { climatSite, departementDePostal } from "../../lib/ec3/zonesClimat.js";
import { ChoixCategorie } from "../calculs/commun/Resultats.js";
import { chercherCommunes, chercherAltitude, suggererTerrain } from "../../lib/ec3/geoSite.js";
import { TERRAIN } from "../../lib/ec3/charges.js";
import { silo as nouveauSilo, analyserSilo, positionsAppuis } from "../../lib/modele3d/silos.js";
import { MATERIAUX_SILO, PAROIS_SILO } from "../../lib/ec3/silo.js";
import { TYPES_PANNEAU, panneau, avecPanneaux, appuisPanneau, geometriePanneau } from "../../lib/modele3d/panneaux.js";
import { transformer, translation, rotation, planMiroir, fusionnerNoeuds, prolonger, inverser, plusProches, noeudsDeSelection } from "../../lib/modele3d/edition.js";
import { Moteur3D, couleurTaux } from "./moteur3d.js";
import { useVue3D } from "../vue3d-donnees.js";

const CLE = "m3d-modele-v1";
const EXEMPLE = () => modeleBatiment({ tx: [6, 6], ty: [5], tz: [4] });
const FAMILLES = [...new Set(SECTIONS.map(familleSection))];
const f2 = x => fmt(x, 2);
const cloner = m => JSON.parse(JSON.stringify(m));
const nomSection = s => (typeof s === "string" ? s : `Rect. ${s?.b} × ${s?.h}`);
const CAS_VIDES = () => ({ G: { nodales: [], reparties: [] }, Q: { nodales: [], reparties: [] }, S: { nodales: [], reparties: [] }, W: { nodales: [], reparties: [] } });
const SERVICES_RES = ["resultats", "reactions", "optimisation", "combinaisons"];
const OUTILS_EDIT = ["deplacer", "copier", "miroir", "rotation", "prolonger"];
const NOMS_ACC = { milieu: "Milieu de barre", tiers: "Tiers de barre", quart: "Quart de barre", intersection: "Intersection de barres", proche: "Sur la barre", ortho: "Ortho" };

// Icônes du ruban (trait 1,6, 24 × 24)
const I = {
  nouveau: "M6 3h8l4 4v14H6zM14 3v4h4",
  enregistrer: "M5 3h12l2 2v16H5zM8 3v6h8V3M8 21v-7h8v7",
  annuler: "M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-3",
  retablir: "M15 7l5 5-5 5M20 12H9a5 5 0 000 10h3",
  supprimer: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14",
  select: "M5 3l13 8-6 1.5L9 19z",
  barre: "M4 20L20 4M4 20h3M17 4h3",
  noeud: "M12 8a4 4 0 110 8 4 4 0 010-8zM12 2v4M12 18v4M2 12h4M18 12h4",
  appui: "M12 4v8M6 18l6-6 6 6zM4 21h16",
  grille: "M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16",
  poteau: "M10 3h4v18h-4zM7 3h10M7 21h10",
  poutre: "M3 9h18v6H3zM3 7h18M3 17h18",
  projet: "M5 3h14v18H5zM8 7h8M8 11h8M8 15h5",
  recherche: "M11 4a7 7 0 110 14 7 7 0 010-14zM20 20l-4-4",
  image: "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M15 9h.01",
  silo: "M6 4h12v10l-4 5h-4l-4-5zM6 8h12M12 19v2",
  panneau: "M3 8l9-4 9 4-9 4zM3 8v8l9 4 9-4V8M8 10.5l8-3.5",
  charge: "M6 3v12M12 3v12M18 3v12M3 15l3 4 3-4M9 15l3 4 3-4M15 15l3 4 3-4",
  ajuster: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  iso: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  face: "M5 5h14v14H5zM5 12h14",
  dessus: "M5 5h14v14H5zM12 5v14M5 12h14",
  cote: "M8 3h8v18H8zM8 12h8",
  rendu: "M12 3l8 4.5v9L12 21l-8-4.5v-9z",
  filaire: "M4 20L12 4l8 16zM8 12h8",
  plein: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 9h6v6H9z",
  calcul: "M5 3h14v18H5zM8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M8 18h8",
  optimiser: "M4 20h16M6 16l4-6 3 3 5-8M15 5h3v3",
  deplacer: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3",
  copier: "M9 9h11v11H9zM5 15H4V4h11v1",
  miroir: "M12 2v20M9 6L3 18h6zM15 6l6 12h-6z",
  rotation: "M20 12a8 8 0 11-2.3-5.7M20 4v4h-4M12 12h.01",
  prolonger: "M3 18l9-9M15 6l1.5-1.5M20 2v20",
  fusionner: "M4 5l7 7-7 7M20 5l-7 7 7 7",
  inverser: "M4 8h14l-3-3M20 16H6l3 3",
  aimant: "M6 3v9a6 6 0 0012 0V3h-4v9a2 2 0 01-4 0V3zM6 7h4M14 7h4",
  ortho: "M5 3v16h16M5 19l5-5",
};
const Icone = ({ d }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const lireNb = s => +String(s).replace(",", ".");

export default function Modeleur3D() {
  const [modele, setModeleBrut] = useState(() => modeleVide());
  const histo = useRef({ arriere: [], avant: [] });
  const [outil, setOutil] = useState("select");
  const [sel, setSel] = useState({ n: [], b: [] });
  const [survol, setSurvol] = useState(null);
  const [depart, setDepart] = useState(null);
  const [rect, setRect] = useState(null);
  const [res, setRes] = useState(null);
  const [affichage, setAffichage] = useState("modele");
  const [combo, setCombo] = useState(0);
  const [echelle, setEchelle] = useState(1);
  const [niveau, setNiveau] = useState("tous");
  const [geo, setGeo] = useState({ etat: "", communes: [], message: "" });
  // Localisation : communes du code postal, puis altitude (IGN, secours Open-Meteo) et terrain suggéré pour la commune choisie
  const appliquerCommune = async (c) => {
    setGeo(g => ({ ...g, etat: "alt", message: `Altitude de ${c.nom} en cours…` }));
    const alt = await chercherAltitude(c.lon, c.lat), ter = suggererTerrain(c);
    setModele(m => { m.site = { ...(m.site ?? {}), commune: c.nom, insee: c.code, terrain: ter.terrain, ...(alt.erreur ? {} : { altitude: alt.altitude }) }; return m; });
    setGeo(g => ({ ...g, etat: "ok", message: `${c.nom} : ${alt.erreur ? alt.erreur : `altitude ${alt.altitude} m (${alt.source}, centre de la commune)`} ; terrain ${ter.terrain} suggéré — ${ter.motif}.` }));
  };
  const localiser = async (cp) => {
    setGeo({ etat: "cp", communes: [], message: "Recherche des communes…" });
    const r = await chercherCommunes(cp);
    if (r.erreur) { setGeo({ etat: "err", communes: [], message: r.erreur }); return; }
    setGeo({ etat: "ok", communes: r.communes, message: "" });
    await appliquerCommune(r.communes[0]);
  };
  const [casActif, setCasActif] = useState("G");
  const [service, setService] = useState("projet");
  const [station, setStation] = useState("toutes"), [filtre, setFiltre] = useState(""), [rech, setRech] = useState(""), [rechI, setRechI] = useState(0);
  const [replies, setReplies] = useState({});
  const refRech = useRef(null);
  const [rendu, setRendu] = useState("volume");
  const [plein, setPlein] = useState(false);
  const [optim, setOptim] = useState(null);
  const [legende, setLegende] = useState("");
  const [journal, setJournal] = useState(["Saisie libre : définissez la grille d'axes, choisissez un type d'élément (poteau, poutre, solive, panne, lisse, arbalétrier, contreventement…) puis cliquez sur la grille. Clic droit glissé pour tourner, clic milieu pour déplacer, molette pour zoomer."]);
  const [cmd, setCmd] = useState("");
    const vueRef = useRef(null), moteur = useRef(null), glisse = useRef(null), refCmd = useRef(null);

  const [gx, setGx] = useState("6 6"), [gy, setGy] = useState("5"), [gz, setGz] = useState("4");
  const [secB, setSecB] = useState("IPE 300"), [matB, setMatB] = useState("S235"), [famB, setFamB] = useState("IPE");
  const [rectB, setRectB] = useState({ b: "300", h: "500" }), [typeSec, setTypeSec] = useState("profil");
  const [appuiT, setAppuiT] = useState("encastre");
  const [typeEl, setTypeEl] = useState("poteau");
  const [selSilo, setSelSilo] = useState(null);
  const [typePan, setTypePan] = useState("dalle"), [selPan, setSelPan] = useState(null), [ptsPan, setPtsPan] = useState([]);
  const [nivPan, setNivPan] = useState("");
  const [qv, setQv] = useState("-10"), [qdir, setQdir] = useState("Z"), [larg, setLarg] = useState("");
  const [F, setF] = useState({ x: "0", y: "0", z: "-20" });
  const [nDiv, setNDiv] = useState("2");
  const [copie, setCopie] = useState({ dx: "0", dy: "0", dz: "4", n: "1" });
  // accrochage (options de saisie) et paramètres des outils de modification
  const [acc, setAcc] = useState({ actif: true, noeud: true, grille: true, milieu: true, division: true, intersection: true, proche: false, ortho: false });
  const [edit, setEdit] = useState({ copies: "1", angle: "90", axe: "Z", copiesRot: "0", garder: true });
  const [prolA, setProlA] = useState(null);
  const [gen, setGen] = useState({ poteau: "HEB 200", poutreX: "IPE 300", poutreY: "IPE 240", g: "3", q: "2.5", cat: "B", s: "0.45", w: "0.6" });

  useVue3D("modele-3d", { nb: modele.barres.length });
  // aide détaillée de chaque case : icône « i » (survol ou clavier) et info-bulle, d'après aides3d.js
  const racine = useRef(null);
  useEffect(() => {
    const R = racine.current; if (!R) return;
    const texte = e => {
      if (e.id && AIDES[e.id]) return AIDES[e.id];
      const al = e.getAttribute("aria-label") ?? "";
      if (al && AIDES[al]) return AIDES[al];
      if (al.startsWith("Charge ")) return AIDES[al] ?? AIDES["Charge G"];
      if (al.startsWith("Direction ")) return AIDES.Direction;
      if (al.startsWith("Projection horizontale")) return AIDES["Projection horizontale"];
      const lab = (e.closest("label")?.textContent ?? "").replace(/\s+/g, " ").trim();
      const k = Object.keys(AIDES).find(c => lab && lab.startsWith(c));
      return k ? AIDES[k] : "";
    };
    R.querySelectorAll(".m3d-saisie input, .m3d-saisie select, .m3d-proprietes input, .m3d-proprietes select, #m3d-cmd").forEach(e => {
      if (e.type === "file") return;
      const t = texte(e); if (!t) return;
      e.title = t;
      const lab = e.id ? R.querySelector(`label[for="${e.id}"]`) : e.closest("label");
      if (e.id === "m3d-cmd") return;
      if (lab && !lab.querySelector(".m3d-aide")) {
        const i = document.createElement("span"); i.className = "m3d-aide"; i.tabIndex = 0; i.setAttribute("role", "note"); i.dataset.aide = t; i.textContent = "i"; i.title = t;
        lab.appendChild(i);
      } else if (lab) { const i = lab.querySelector(".m3d-aide"); if (i && i.dataset.aide !== t) { i.dataset.aide = t; i.title = t; } }
    });
  });

  const dire = t => setJournal(j => [...j.slice(-30), t]);
  // modèle affiché : charges des panneaux réparties sur les barres porteuses (sinon modèle seul et message)
  const repPan = useMemo(() => avecPanneaux(modele), [modele]);
  const modeleAff = repPan.modele ?? modele;

  const setModele = useCallback((f, garderRes = false) => {
    setModeleBrut(m => {
      const n = typeof f === "function" ? f(cloner(m)) : f;
      if (n === m) return m;
      histo.current.arriere.push(JSON.stringify(m)); if (histo.current.arriere.length > 80) histo.current.arriere.shift();
      histo.current.avant = [];
      return n;
    });
    if (!garderRes) { setRes(null); setOptim(null); setAffichage("modele"); }
  }, []);
  const annuler = () => { const h = histo.current; if (!h.arriere.length) return; h.avant.push(JSON.stringify(modele)); setModeleBrut(JSON.parse(h.arriere.pop())); setRes(null); setSel({ n: [], b: [] }); dire("Annuler."); };
  const retablir = () => { const h = histo.current; if (!h.avant.length) return; h.arriere.push(JSON.stringify(modele)); setModeleBrut(JSON.parse(h.avant.pop())); setRes(null); setSel({ n: [], b: [] }); dire("Rétablir."); };

  // moteur 3D
  useEffect(() => {
    const m = moteur.current = new Moteur3D(vueRef.current);
    vueRef.current.moteur = m;
    let initial = modele;
    try { const s = localStorage.getItem(CLE); if (s) { const x = JSON.parse(s); if (x?.noeuds && x?.barres && JSON.stringify(x) !== JSON.stringify(EXEMPLE())) { initial = x; setModeleBrut(x); } } } catch { /* rien */ }
    m.maj({ modele: initial, sel: { n: [], b: [] }, niveau: "tous", casActif: "G", rendu: "volume", affichage: "modele" });
    m.vue("iso", initial);
    return () => m.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { try { localStorage.setItem(CLE, JSON.stringify(modele)); } catch { /* rien */ } }, [modele]);
  useEffect(() => {
    const E = moteur.current; if (!E) return;
    E.legende = ""; E.maj({ modele: modeleAff, res, affichage, combo, echelle, casActif, niveau, rendu, sel, survol, depart, outil, selPan, selSilo }); setLegende(E.legende || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeleAff, res, affichage, combo, echelle, casActif, niveau, rendu, selPan, selSilo]);
  useEffect(() => { const E = moteur.current; if (E?.o) { E.o = { ...E.o, sel }; E.majSelection(sel, survol); } }, [sel, survol]);
  useEffect(() => { const t = setTimeout(() => moteur.current?.redimensionner(), 40); return () => clearTimeout(t); }, [plein]);

  const pointsGrille = useMemo(() => {
    const g = modele.grille ?? { x: [0], y: [0], z: [0] }, pts = [];
    for (const z of niveau === "tous" ? g.z : [+niveau]) for (const y of g.y) for (const x of g.x) pts.push({ x, y, z });
    return pts;
  }, [modele.grille, niveau]);

  // ---------- recherche sous le curseur ----------
  const distSeg = (P, A, B) => { const dx = B.X - A.X, dy = B.Y - A.Y, l2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((P.X - A.X) * dx + (P.Y - A.Y) * dy) / l2)); return Math.hypot(P.X - A.X - t * dx, P.Y - A.Y - t * dy); };
  // intersections de barres (hors nœuds existants) : points d'accrochage
  const intersections = useMemo(() => {
    const N = modele.noeuds, B = modele.barres, pts = [];
    if (B.length > 600) return pts;
    for (let a = 0; a < B.length; a++) for (let c = a + 1; c < B.length; c++) {
      const u = B[a], v = B[c]; if (u.i === v.i || u.i === v.j || u.j === v.i || u.j === v.j) continue;
      const r = plusProches(N[u.i], N[u.j], N[v.i], N[v.j]);
      if (!r || r.d > 1e-4 || r.s < -1e-9 || r.s > 1 + 1e-9 || r.t < -1e-9 || r.t > 1 + 1e-9) continue;
      const p = { x: +r.P.x.toFixed(6), y: +r.P.y.toFixed(6), z: +r.P.z.toFixed(6) };
      if (!N.some(n => Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z) < 1e-4) && !pts.some(q => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 1e-4)) pts.push(p);
    }
    return pts;
  }, [modele.noeuds, modele.barres]);
  const chercher = (m, types) => {
    const E = moteur.current; if (!E) return null;
    const A = acc.actif ? acc : {};
    let best = null;
    const essai = (p, rayon, accroche) => { const q = E.ecran(p), d = Math.hypot(q.X - m.X, q.Y - m.Y); if (q.devant !== false && d < rayon && (!best || d < best.d)) best = { type: "p", p, d, accroche }; };
    if (types.includes("n") && (A.noeud || !types.includes("p"))) modele.noeuds.forEach((n, k) => { const q = E.ecran(n), d = Math.hypot(q.X - m.X, q.Y - m.Y); if (d < 10 && (!best || d < best.d)) best = { type: "n", k, d }; });
    if (best) return best;
    if (types.includes("b")) {
      if (rendu === "volume") { const k = E.rayon(m.X, m.Y); if (k !== null) return { type: "b", k, d: 0 }; }
      modele.barres.forEach((b, k) => { const d = distSeg(m, E.ecran(modele.noeuds[b.i]), E.ecran(modele.noeuds[b.j])); if (d < 7 && (!best || d < best.d)) best = { type: "b", k, d }; });
    }
    if (best || !types.includes("p")) return best;
    // intersections de barres, puis milieu et divisions (tiers, quarts) : le nœud créé ne coupe pas la barre
    if (A.intersection) intersections.forEach(p => essai(p, 12, "intersection"));
    if (best) return best;
    if (A.milieu || A.division) modele.barres.forEach(b => {
      const P = modele.noeuds[b.i], Q = modele.noeuds[b.j];
      for (const [t, nom] of [[1 / 2, "milieu"], [1 / 3, "tiers"], [2 / 3, "tiers"], [1 / 4, "quart"], [3 / 4, "quart"]]) {
        if (nom === "milieu" ? !A.milieu : !A.division) continue;
        essai({ x: P.x + t * (Q.x - P.x), y: P.y + t * (Q.y - P.y), z: P.z + t * (Q.z - P.z) }, 12, nom);
      }
    });
    if (best) return best;
    if (A.grille) pointsGrille.forEach(p => essai(p, 15, undefined));
    if (best) return best;
    // point quelconque sur une barre (au centimètre)
    if (A.proche) modele.barres.forEach(b => {
      const P = modele.noeuds[b.i], Q = modele.noeuds[b.j], L = Math.hypot(Q.x - P.x, Q.y - P.y, Q.z - P.z);
      if (distSeg(m, E.ecran(P), E.ecran(Q)) > 8 || L < 1e-6) return;
      const en = t => ({ x: P.x + t * (Q.x - P.x), y: P.y + t * (Q.y - P.y), z: P.z + t * (Q.z - P.z) });
      const dist = t => { const q = E.ecran(en(t)); return Math.hypot(q.X - m.X, q.Y - m.Y); };
      let lo = 0, hi = 1;
      for (let it = 0; it < 40; it++) { const a1 = lo + (hi - lo) / 3, a2 = hi - (hi - lo) / 3; if (dist(a1) < dist(a2)) hi = a2; else lo = a1; }
      const t = Math.round((lo + hi) / 2 * L * 100) / (L * 100);
      if (t > 0 && t < 1) essai(en(t), 9, "proche");
    });
    return best;
  };
  // mode orthogonal : à partir du point de départ, le point est ramené sur l'axe global dominant
  const chercherPt = (m, types) => {
    const h = chercher(m, types);
    if (!acc.ortho || !depart || !h || h.type === "b") return h;
    const p = h.type === "n" ? modele.noeuds[h.k] : h.p, d = ["x", "y", "z"].map(c => p[c] - depart[c]), i = d.map(Math.abs).indexOf(Math.max(...d.map(Math.abs)));
    const q = { ...depart }; q["xyz"[i]] = p["xyz"[i]];
    return { type: "p", p: q, d: h.d, accroche: "ortho" };
  };
  const typesOutil = { deplacer: ["n", "p"], copier: ["n", "p"], miroir: ["n", "p"], rotation: ["n", "p"], prolonger: ["b"], panneau: ["n", "p"], silo: ["n", "p"], select: ["n", "b"], barre: ["n", "p"], noeud: ["n", "p"], appui: ["n"], charge: ["n", "b"], supprimer: ["n", "b"] };

  // ---------- édition ----------
  const indexNoeud = (m, p) => {
    let k = m.noeuds.findIndex(n => Math.abs(n.x - p.x) < 1e-6 && Math.abs(n.y - p.y) < 1e-6 && Math.abs(n.z - p.z) < 1e-6);
    if (k < 0) { k = m.noeuds.length; m.noeuds.push({ x: p.x, y: p.y, z: p.z, appui: "libre" }); }
    return k;
  };
  const sectionCourante = () => (typeSec === "profil" ? secB : { b: lireNb(rectB.b) || 300, h: lireNb(rectB.h) || 500 });
  const ajouterBarre = (a, p, enchainer = true) => {
    if (Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) < 1e-6) return;
    const s = sectionCourante();
    setModele(mm => {
      const i = indexNoeud(mm, a), j = indexNoeud(mm, p);
      if (mm.barres.some(b => (b.i === i && b.j === j) || (b.i === j && b.j === i))) return mm;
      mm.barres.push(barreType(typeEl, i, j, { section: s, materiau: matB }));
      return mm;
    });
    dire(`${ELEMENTS[typeEl].nom} de (${f2(a.x)} ; ${f2(a.y)} ; ${f2(a.z)}) à (${f2(p.x)} ; ${f2(p.y)} ; ${f2(p.z)}), ${nomSection(s)}, ${f2(Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z))} m.`);
    setDepart(enchainer ? { x: p.x, y: p.y, z: p.z } : null);
  };
  // ---------- panneaux de charge ----------
  const pareil = (a, b) => Math.abs(a - b) < 1e-6;
  const creerPanneau = (A, B, C) => {
    const P = panneau(typePan, [A, B, C].map(p => ({ x: p.x, y: p.y, z: p.z })), "1");
    if (geometriePanneau(P).aire < 1e-6) { dire("Panneau : points alignés, recommencez."); return; }
    const k = modele.panneaux?.length ?? 0; P.nom = `P${k + 1}`;
    setModele(m => { m.panneaux = [...(m.panneaux ?? []), P]; return m; });
    setSelPan(k); setPtsPan([]); setDepart(null); setService("panneaux");
    dire(`${TYPES_PANNEAU[typePan].nom} ${P.nom} créée : sens porteur selon l'arête 1 (modifiable dans les propriétés).`);
  };
  // 2 coins opposés d'un rectangle horizontal ou vertical (plan d'axes), sinon 3 sommets (rampant de couverture)
  const pointPanneau = p => {
    const pts = [...ptsPan, { x: p.x, y: p.y, z: p.z }];
    if (pts.length === 2) {
      const [A, C] = pts;
      if (pareil(A.x, C.x) && pareil(A.y, C.y) && pareil(A.z, C.z)) return;
      if (pareil(A.z, C.z) && !pareil(A.x, C.x) && !pareil(A.y, C.y)) return creerPanneau(A, { x: C.x, y: A.y, z: A.z }, C);
      if (pareil(A.x, C.x) && !pareil(A.y, C.y) && !pareil(A.z, C.z)) return creerPanneau(A, { x: A.x, y: C.y, z: A.z }, C);
      if (pareil(A.y, C.y) && !pareil(A.x, C.x) && !pareil(A.z, C.z)) return creerPanneau(A, { x: C.x, y: A.y, z: A.z }, C);
      dire("Panneau incliné : cliquez le troisième sommet (le quatrième est déduit).");
    }
    if (pts.length === 3) return creerPanneau(...pts);
    setPtsPan(pts); setDepart(pts[pts.length - 1]);
    if (pts.length === 1) dire("Panneau : cliquez le coin opposé (rectangle horizontal ou vertical) ou le deuxième sommet d'un rampant.");
  };
  const modifierPanneau = f => { if (selPan === null) return; setModele(m => { m.panneaux = m.panneaux.map((P, k) => { if (k !== selPan) return P; const Q = structuredClone(P); f(Q); return Q; }); return m; }); };
  const supprimerPanneau = () => { if (selPan === null) return; setModele(m => { m.panneaux = m.panneaux.filter((_, k) => k !== selPan); return m; }); dire(`Panneau ${modele.panneaux[selPan]?.nom ?? ""} supprimé.`); setSelPan(null); };
  // ---------- silos ----------
  const creerSilo = p => {
    const k = modele.silos?.length ?? 0, S = nouveauSilo(`S${k + 1}`, +f2(p.x).replace(",", "."), +f2(p.y).replace(",", "."), +f2(p.z).replace(",", "."));
    S.x = Math.round(p.x * 1000) / 1000; S.y = Math.round(p.y * 1000) / 1000; S.z = Math.round(p.z * 1000) / 1000;
    setModele(m => { m.silos = [...(m.silos ?? []), S]; return m; });
    setSelSilo(k); setService("silos");
    dire(`Silo ${S.nom} posé en (${f2(S.x)} ; ${f2(S.y)}) à la cote z = ${f2(S.z)} m : réglez ses dimensions et son produit dans les propriétés.`);
  };
  const modifierSilo = f => { if (selSilo === null) return; setModele(m => { m.silos = m.silos.map((S, k) => { if (k !== selSilo) return S; const Q = structuredClone(S); f(Q); return Q; }); return m; }); };
  const supprimerSilo = () => { if (selSilo === null) return; setModele(m => { m.silos = m.silos.filter((_, k) => k !== selSilo); return m; }); dire(`Silo ${modele.silos[selSilo]?.nom ?? ""} supprimé.`); setSelSilo(null); };
  // crée les poteaux d'appui du silo (n nœuds sous le silo, poteaux jusqu'au sol, anneau de poutres entre les têtes)
  const genererAppuis = () => {
    const S = modele.silos?.[selSilo]; if (!S) return;
    const n = Math.round(+S.nbAppuis);
    if (!(n >= 3 && n <= 24)) { dire("Nombre d'appuis : entre 3 et 24."); return; }
    const pos = positionsAppuis(S, n), z0 = +S.z;
    setModele(mm => {
      const hauts = pos.map(q => indexNoeud(mm, { x: +q.x.toFixed(3), y: +q.y.toFixed(3), z: z0 }));
      hauts.forEach((i, k) => {
        if (z0 > 1e-6) {
          const j = indexNoeud(mm, { x: mm.noeuds[i].x, y: mm.noeuds[i].y, z: 0 }); mm.noeuds[j].appui = "encastre";
          mm.barres.push(barreType("poteau", j, i, { section: "HEB 200", materiau: "S355" }));
        } else mm.noeuds[i].appui = "encastre";
        const i2 = hauts[(k + 1) % n];
        if (n > 2 && i !== i2 && !mm.barres.some(b => (b.i === i && b.j === i2) || (b.i === i2 && b.j === i))) mm.barres.push(barreType("poutre", i, i2, { section: "IPE 300", materiau: "S355" }));
      });
      return mm;
    });
    dire(`${n} appuis créés sous ${S.nom} : poteaux HEB 200 encastrés au sol et anneau de poutres IPE 300 (profilés modifiables).`);
  };
  const outilSilo = () => { setOutil("silo"); setDepart(null); setService("silos"); dire("Silo : cliquez le centre du silo, à la cote de la jonction virole/trémie (nœud ou point de la grille)."); };
  const panneauNiveau = () => {
    const g = modele.grille, z = +nivPan; if (!g || !Number.isFinite(z) || nivPan === "") return;
    const x0 = Math.min(...g.x), x1 = Math.max(...g.x), y0 = Math.min(...g.y), y1 = Math.max(...g.y);
    creerPanneau({ x: x0, y: y0, z }, { x: x1, y: y0, z }, { x: x1, y: y1, z });
  };
  const outilPanneau = t => { if (t) setTypePan(t); setOutil("panneau"); setPtsPan([]); setDepart(null); setService("panneaux"); dire(`${TYPES_PANNEAU[t ?? typePan].nom} : cliquez deux coins opposés sur la grille (trois sommets pour un rampant).`); };

  // choix d'un type d'élément : profil et matériau par défaut, outil de dessin actif
  const choisirType = t => {
    const e = ELEMENTS[t]; setTypeEl(t); setTypeSec("profil"); setSecB(e.section);
    const pr = SECTIONS.find(x => x.n === e.section); if (pr) setFamB(familleSection(pr));
    setOutil("barre"); setDepart(null); setService("barres");
    dire(t === "poteau" ? "Poteau : cliquez un point de la grille à un niveau (le poteau descend au niveau inférieur), ou deux points." : `${e.nom} : cliquez le point de départ puis le point d'arrivée (Échap pour terminer).`);
  };
  const supprimer = (nds, brs) => {
    setModele(m => {
      const dn = new Set(nds), db = new Set(brs);
      m.barres.forEach((b, k) => { if (dn.has(b.i) || dn.has(b.j)) db.add(k); });
      const mapB = new Map(); let nb = 0; m.barres.forEach((_, k) => { if (!db.has(k)) mapB.set(k, nb++); });
      const mapN = new Map(); let nn = 0; m.noeuds.forEach((_, k) => { if (!dn.has(k)) mapN.set(k, nn++); });
      m.noeuds = m.noeuds.filter((_, k) => !dn.has(k));
      m.barres = m.barres.filter((_, k) => !db.has(k)).map(b => ({ ...b, i: mapN.get(b.i), j: mapN.get(b.j) }));
      for (const c of Object.values(m.charges ?? {})) {
        c.reparties = (c.reparties ?? []).filter(x => mapB.has(x.b)).map(x => ({ ...x, b: mapB.get(x.b) }));
        c.nodales = (c.nodales ?? []).filter(x => mapN.has(x.n)).map(x => ({ ...x, n: mapN.get(x.n) }));
      }
      return m;
    });
    dire(`Suppression : ${brs.length} barre(s), ${nds.length} nœud(s).`); setSel({ n: [], b: [] });
  };
  const assurerCas = m => { m.charges ??= CAS_VIDES(); m.charges[casActif] ??= { nodales: [], reparties: [] }; m.charges[casActif].nodales ??= []; m.charges[casActif].reparties ??= []; };
  const chargeBarre = k => {
    const q = lireNb(qv), l = larg === "" ? 1 : lireNb(larg);
    if (!Number.isFinite(q) || !Number.isFinite(l) || !q) return;
    const v = q * l, vec = qdir === "X" ? [v, 0, 0] : qdir === "Y" ? [0, v, 0] : [0, 0, v];
    setModele(m => { assurerCas(m); m.charges[casActif].reparties.push({ b: k, q: vec, repere: qdir === "z" ? "local" : "global" }); return m; });
    dire(`Cas ${casActif} : ${f2(v)} kN/m (${qdir === "z" ? "z local" : qdir + " global"}) sur B${k + 1}.`);
  };
  const chargeNoeud = k => {
    const v = [F.x, F.y, F.z].map(lireNb);
    if (!v.every(Number.isFinite) || !v.some(Boolean)) return;
    setModele(m => { assurerCas(m); m.charges[casActif].nodales.push({ n: k, F: [...v, 0, 0, 0] }); return m; });
    dire(`Cas ${casActif} : force (${v.map(f2).join(" ; ")}) kN au nœud N${k + 1}.`);
  };

  // ---------- souris ----------
  const pos = e => { const r = vueRef.current.getBoundingClientRect(); return { X: e.clientX - r.left, Y: e.clientY - r.top }; };
  const allerResultats = () => SERVICES_RES.includes(service) && res && !res.erreur;
  const onDown = e => {
    // la vue garde le focus clavier (raccourcis), même si l'orbite empêche le comportement par défaut
    if (document.activeElement !== vueRef.current && !vueRef.current.contains(document.activeElement)) vueRef.current.focus({ preventScroll: true });
    if (e.button !== 0) return;
    const m = pos(e), E = moteur.current;
    const c = E?.cubeEn(m.X, m.Y);
    if (c) { if (c !== "cube") E.vue(c, modele); return; }
    const h = chercherPt(m, typesOutil[outil]);
    if (OUTILS_EDIT.includes(outil)) { editerClic(h); return; }
    if (outil === "select") {
      const add = e.ctrlKey || e.metaKey || e.shiftKey;
      if (!h) { glisse.current = { m, add }; setRect({ x0: m.X, y0: m.Y, x1: m.X, y1: m.Y }); return; }
      const cle = h.type;
      setSel(s => {
        if (!add) return { n: cle === "n" ? [h.k] : [], b: cle === "b" ? [h.k] : [] };
        const l = s[cle].includes(h.k) ? s[cle].filter(x => x !== h.k) : [...s[cle], h.k];
        return { ...s, [cle]: l };
      });
      setService(allerResultats() ? "resultats" : cle === "b" ? "barres" : "noeuds");
      return;
    }
    if (outil === "barre") {
      if (!h) return; const p = h.type === "n" ? modele.noeuds[h.k] : h.p;
      if (!depart && typeEl === "poteau") { const t = tronconPoteau(modele.grille?.z, p); if (t) { ajouterBarre(t[0], t[1], false); return; } }
      if (!depart) { setDepart({ x: p.x, y: p.y, z: p.z }); return; }
      ajouterBarre(depart, p, typeEl !== "poteau"); return;
    }
    if (outil === "panneau") { if (h) pointPanneau(h.type === "n" ? modele.noeuds[h.k] : h.p); return; }
    if (outil === "silo") { if (h) creerSilo(h.type === "n" ? modele.noeuds[h.k] : h.p); return; }
    if (outil === "noeud" && h) { const p = h.type === "n" ? modele.noeuds[h.k] : h.p; setModele(mm => { indexNoeud(mm, p); return mm; }); dire(`Nœud en (${f2(p.x)} ; ${f2(p.y)} ; ${f2(p.z)}).`); return; }
    if (outil === "appui" && h?.type === "n") { setModele(mm => { mm.noeuds[h.k].appui = appuiT; return mm; }); dire(`Appui « ${APPUIS[appuiT].nom} » au nœud N${h.k + 1}.`); return; }
    if (outil === "charge" && h) { h.type === "b" ? chargeBarre(h.k) : chargeNoeud(h.k); return; }
    if (outil === "supprimer" && h) h.type === "b" ? supprimer([], [h.k]) : supprimer([h.k], []);
  };
  const onMove = e => {
    const m = pos(e);
    if (glisse.current) { setRect(r => (r ? { ...r, x1: m.X, y1: m.Y } : r)); return; }
    if (e.buttons & 6) return;            // orbite ou déplacement en cours
    if (moteur.current?.cubeEn(m.X, m.Y)) { setSurvol(null); return; }
    const h = chercherPt(m, typesOutil[outil]);
    setSurvol(s => { const n = h ? { type: h.type, k: h.k, p: h.p, accroche: h.accroche } : null; return JSON.stringify(n) === JSON.stringify(s) ? s : n; });
  };
  const onUp = () => {
    const g = glisse.current; glisse.current = null;
    if (!g || !rect) { setRect(null); return; }
    const E = moteur.current, x0 = Math.min(rect.x0, rect.x1), x1 = Math.max(rect.x0, rect.x1), y0 = Math.min(rect.y0, rect.y1), y1 = Math.max(rect.y0, rect.y1);
    if (x1 - x0 > 4 || y1 - y0 > 4) {
      const fenetre = rect.x1 >= rect.x0;          // gauche → droite : fenêtre ; droite → gauche : capture
      const dans = q => q.X >= x0 && q.X <= x1 && q.Y >= y0 && q.Y <= y1;
      const coupe = (A, B) => [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].some(t => dans({ X: A.X + (B.X - A.X) * t, Y: A.Y + (B.Y - A.Y) * t }));
      const ns = modele.noeuds.map((n, k) => (dans(E.ecran(n)) ? k : -1)).filter(k => k >= 0);
      const bs = modele.barres.map((b, k) => { const A = E.ecran(modele.noeuds[b.i]), B = E.ecran(modele.noeuds[b.j]); return (fenetre ? dans(A) && dans(B) : coupe(A, B)) ? k : -1; }).filter(k => k >= 0);
      setSel(s => (g.add ? { n: [...new Set([...s.n, ...ns])], b: [...new Set([...s.b, ...bs])] } : { n: ns, b: bs }));
      dire(`Sélection par ${fenetre ? "fenêtre" : "capture"} : ${bs.length} barre(s), ${ns.length} nœud(s).`);
      setService(allerResultats() ? "resultats" : bs.length ? "barres" : "noeuds");
    } else if (!g.add) setSel({ n: [], b: [] });
    setRect(null);
  };
  const onKey = e => {
    const dansChamp = ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName) && e.target !== refCmd.current;
    if (e.key === "Escape") { setRech(""); setPtsPan([]); setProlA(null); setDepart(null); setRect(null); setSel({ n: [], b: [] }); if (outil !== "select") { setOutil("select"); dire("Commande terminée."); } return; }
    if (dansChamp) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === " " && e.target !== refCmd.current) { e.preventDefault(); refRech.current?.focus(); return; }
    if (ctrl && e.shiftKey && k === "b") { e.preventDefault(); choisirType("poteau"); return; }
    if (ctrl && k === "b") { e.preventDefault(); choisirType("autre"); return; }
    if (!ctrl && e.shiftKey && k === "b" && e.target !== refCmd.current) { e.preventDefault(); choisirType("poutre"); return; }
    if (ctrl && k === "g") { e.preventDefault(); setService("grille"); return; }
    if (ctrl && k === "t") { e.preventDefault(); outilPanneau("dalle"); return; }
    if (ctrl && k === "a" && e.target !== refCmd.current) { e.preventDefault(); setSel({ n: modele.noeuds.map((_, i) => i), b: modele.barres.map((_, i) => i) }); dire(`Tout sélectionné : ${modele.barres.length} barre(s), ${modele.noeuds.length} nœud(s).`); return; }
    if (ctrl && k === "m") { e.preventDefault(); outilEdition("deplacer"); return; }
    if (ctrl && k === "d") { e.preventDefault(); outilEdition("copier"); return; }
    if (e.key === "F3") { e.preventDefault(); setAcc(a => ({ ...a, actif: !a.actif })); dire(`Accrochage ${acc.actif ? "désactivé" : "activé"} (F3).`); return; }
    if (e.key === "F8") { e.preventDefault(); setAcc(a => ({ ...a, ortho: !a.ortho })); dire(`Mode orthogonal ${acc.ortho ? "désactivé" : "activé"} (F8).`); return; }
    if (ctrl && e.key === "Enter") { e.preventDefault(); calculer(); return; }
    if (e.key === "Delete" && (sel.n.length || sel.b.length) && !(e.target === refCmd.current && cmd)) { e.preventDefault(); supprimer(sel.n, sel.b); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); annuler(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); retablir(); }
  };

  // ---------- ligne de commande ----------
  const invite = outil === "barre" ? (depart ? "Point final (x ; y ; z, ou @dx ; dy ; dz relatif) — Échap pour terminer :" : (typeEl === "poteau" ? "Poteau : cliquez un point de la grille (descend au niveau inférieur) ou tapez le pied (x ; y ; z) :" : `${ELEMENTS[typeEl].nom} : point de départ (x ; y ; z) :`))
    : outil === "noeud" ? "Position du nœud (x ; y ; z) :" : outil === "appui" ? `Cliquez les nœuds à munir d'un appui « ${APPUIS[appuiT].nom} » :`
      : outil === "charge" ? `Cas ${casActif} : cliquez une barre (charge répartie) ou un nœud (force) :` : outil === "supprimer" ? "Cliquez l'élément à supprimer :"
        : outil === "deplacer" || outil === "copier" ? (depart ? "Point de destination (x ; y ; z, ou @dx ; dy ; dz) :" : `${outil === "copier" ? "Copier" : "Déplacer"} : point de base (clic ou x ; y ; z), ou vecteur @dx ; dy ; dz :`)
        : outil === "miroir" ? `Miroir : ${depart ? "second" : "premier"} point de la ligne de symétrie :` : outil === "rotation" ? `Rotation de ${edit.angle}° autour de ${edit.axe} : centre (x ; y ; z), ou un nombre pour changer l'angle :`
        : outil === "prolonger" ? (prolA === null ? "Cliquez la barre à prolonger :" : "Cliquez la barre limite :")
        : outil === "panneau" ? `${TYPES_PANNEAU[typePan].nom} : ${ptsPan.length ? "point suivant" : "premier coin"} (clic ou x ; y ; z) — Échap pour annuler :`
        : "Commande (dalle, couverture, bardage, poteau, poutre, solive, panne, lisse, arbaletrier, contreventement, treillis, noeud, appui, charge, calculer, optimiser) :";
  const executer = () => {
    const t = cmd.trim(); setCmd(""); if (!t) return;
    dire(`> ${t}`);
    const motsEdit = { deplacer: "deplacer", déplacer: "deplacer", copier: "copier", copie: "copier", miroir: "miroir", symetrie: "miroir", symétrie: "miroir", rotation: "rotation", tourner: "rotation", prolonger: "prolonger" };
    if (motsEdit[t.toLowerCase()]) { outilEdition(motsEdit[t.toLowerCase()]); return; }
    if (t.toLowerCase() === "fusionner") { fusionner(); return; }
    if (outil === "rotation" && /^-?[\d.,]+$/.test(t)) { setEdit(x => ({ ...x, angle: t })); dire(`Angle de rotation : ${t}°.`); return; }
    const mots = { barre: "barre", noeud: "noeud", nœud: "noeud", appui: "appui", charge: "charge", supprimer: "supprimer", selection: "select", sélection: "select" };
    const k = t.toLowerCase();
    if (mots[k]) { choisirOutil(mots[k]); return; }
    const typeMot = Object.keys(ELEMENTS).find(e => e === k.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/s$/, ""));
    if (typeMot) { choisirType(typeMot); return; }
    if (TYPES_PANNEAU[k] || k === "panneau") { outilPanneau(TYPES_PANNEAU[k] ? k : undefined); return; }
    if (k === "calculer" || k === "calcul") { calculer(); return; }
    if (k === "optimiser") { lancerOptim(); return; }
    if (k === "ajuster" || k === "zoom") { moteur.current?.vue(null, modele); return; }
    const rel = t.startsWith("@"), v = t.replace("@", "").split(/[;\s]+/).filter(Boolean).map(lireNb);
    if (v.length !== 3 || !v.every(Number.isFinite)) { dire("Saisie non reconnue : trois coordonnées attendues, par exemple 6 ; 0 ; 4 ou @0 ; 0 ; 4."); return; }
    const base = rel ? (depart ?? { x: 0, y: 0, z: 0 }) : { x: 0, y: 0, z: 0 }, p = { x: base.x + v[0], y: base.y + v[1], z: base.z + v[2] };
    if (["deplacer", "copier"].includes(outil) && rel && !depart) { const n = outil === "copier" ? nbCopies(edit.copies, 1) : 0; appliquerEdition(translation(p), n, `${outil === "copier" ? `Copie (${n} fois)` : "Déplacement"} de (${v.map(f2).join(" ; ")}) m`); return; }
    if (["deplacer", "copier", "miroir", "rotation"].includes(outil)) { editerPoint(p); return; }
    if (outil === "panneau") { pointPanneau(p); return; }
    if (outil === "silo") { creerSilo(p); return; }
    if (outil === "noeud") { setModele(mm => { indexNoeud(mm, p); return mm; }); dire(`Nœud en (${f2(p.x)} ; ${f2(p.y)} ; ${f2(p.z)}).`); return; }
    if (outil !== "barre") setOutil("barre");
    if (!depart) { setDepart(p); dire(`Départ en (${f2(p.x)} ; ${f2(p.y)} ; ${f2(p.z)}).`); } else ajouterBarre(depart, p, typeEl !== "poteau");
  };

  // ---------- services ----------
  const appliquerGrille = () => {
    const g = { x: coordonnees(lireTravees(gx)), y: coordonnees(lireTravees(gy)), z: coordonnees(lireTravees(gz)) };
    setModele(m => { m.grille = g; return m; }, true); setNiveau("tous");
    setTimeout(() => moteur.current?.vue(null, { ...modele, grille: g }), 60); dire(`Grille : ${g.x.length} axes X, ${g.y.length} axes Y, ${g.z.length} niveaux. Aucun élément n'est créé : dessinez poteaux, poutres et autres barres sur la grille.`);
  };
  const generer = () => {
    const tx = lireTravees(gx), ty = lireTravees(gy), tz = lireTravees(gz);
    if (!tx.length || !tz.length) { dire("Grille : au moins une travée selon X et un niveau selon Z."); return; }
    const m = modeleBatiment({ tx, ty, tz, poteau: gen.poteau, poutreX: gen.poutreX, poutreY: gen.poutreY, materiau: matB, g: lireNb(gen.g), q: lireNb(gen.q), s: lireNb(gen.s), w: lireNb(gen.w) });
    setModele(m); setSel({ n: [], b: [] }); setTimeout(() => moteur.current?.vue("iso", m), 60);
    dire(`Ossature générée : ${m.noeuds.length} nœuds, ${m.barres.length} barres, charges G, Q, S et W.`);
  };
  const exemple = () => { const m = EXEMPLE(); setModele(m); setSel({ n: [], b: [] }); setTimeout(() => moteur.current?.vue("iso", m), 60); dire("Modèle d'exemple chargé : portique à deux travées."); };
  const nouveau = () => { setModele(m => ({ ...m, noeuds: [], barres: [], charges: CAS_VIDES() })); setSel({ n: [], b: [] }); setDepart(null); dire("Nouveau modèle vide (grille conservée). Choisissez un élément dans le ruban (Élément) puis dessinez sur la grille."); };
  const appliquerSection = () => {
    if (!sel.b.length) return;
    const s = sectionCourante();
    setModele(m => { for (const k of sel.b) Object.assign(m.barres[k], { section: s, materiau: matB }); return m; });
    dire(`${nomSection(s)} (${MATERIAUX[matB].nom}) affecté à ${sel.b.length} barre(s).`);
  };
  // nœuds intermédiaires : la barre reste un seul élément (elle est découpée seulement pour le calcul)
  const diviser = () => {
    const n = Math.round(lireNb(nDiv)); if (!(n >= 2 && n <= 20) || !sel.b.length) return;
    setModele(m => { for (const k of sel.b) { const b = m.barres[k], A = m.noeuds[b.i], B = m.noeuds[b.j]; for (let r = 1; r < n; r++) indexNoeud(m, { x: A.x + r / n * (B.x - A.x), y: A.y + r / n * (B.y - A.y), z: A.z + r / n * (B.z - A.z) }); } return m; });
    dire(`${n - 1} nœud(s) intermédiaire(s) par barre sur ${sel.b.length} barre(s), sans les couper.`);
  };
  const scinder = () => {
    if (!sel.b.length) return;
    setModele(m => { decouperBarres(m, 1e-4, new Set(sel.b)); return m; }); dire("Barres sélectionnées scindées en barres séparées à leurs nœuds intermédiaires.");
    setSel({ n: [], b: [] });
  };
  const modifierBarres = f => setModele(m => { for (const k of sel.b) f(m.barres[k]); return m; });
  const copier = () => {
    const d = [copie.dx, copie.dy, copie.dz].map(lireNb), n = Math.min(Math.max(Math.round(lireNb(copie.n)), 1), 30);
    if (!d.every(Number.isFinite) || !sel.b.length) return;
    setModele(m => {
      for (let r = 1; r <= n; r++) for (const k of sel.b) {
        const b = m.barres[k], pi = m.noeuds[b.i], pj = m.noeuds[b.j];
        const i = indexNoeud(m, { x: pi.x + r * d[0], y: pi.y + r * d[1], z: pi.z + r * d[2] }), j = indexNoeud(m, { x: pj.x + r * d[0], y: pj.y + r * d[1], z: pj.z + r * d[2] });
        if (!m.barres.some(x => (x.i === i && x.j === j) || (x.i === j && x.j === i))) m.barres.push({ ...cloner(b), i, j });
      }
      return m;
    });
    dire(`Copie de ${sel.b.length} barre(s), ${n} fois, translation (${d.map(f2).join(" ; ")}) m.`);
  };
  // ---------- modification : déplacer, copier, miroir, rotation, prolonger ----------
  const NOMS_EDIT = { deplacer: "Déplacer", copier: "Copier", miroir: "Miroir", rotation: "Rotation", prolonger: "Prolonger" };
  const silosSel = !sel.n.length && !sel.b.length && selSilo !== null && modele.silos?.[selSilo] ? [selSilo] : [];   // silo choisi dans son panneau, sans autre sélection
  const aSel = sel.n.length + sel.b.length + silosSel.length > 0;
  const outilEdition = o => {
    setService("modifier"); setDepart(null); setProlA(null);
    if (o === "prolonger") { setOutil(o); dire("Prolonger : cliquez la barre à prolonger (côté de l'extrémité à déplacer), puis la barre limite."); return; }
    if (!aSel) { setOutil("select"); dire(`${NOMS_EDIT[o]} : sélectionnez d'abord les barres ou nœuds (clic, Ctrl + clic ou fenêtre), puis relancez la commande.`); return; }
    setOutil(o);
    dire(o === "rotation" ? `Rotation de ${edit.angle}° autour de ${edit.axe} : cliquez le centre (ou tapez x ; y ; z).`
      : o === "miroir" ? "Miroir : cliquez deux points de la ligne de symétrie (plan vertical contenant cette ligne ; deux points à la verticale : plan horizontal)."
        : `${NOMS_EDIT[o]} : cliquez le point de base, puis le point de destination (ou tapez @dx ; dy ; dz).`);
  };
  const appliquerEdition = (f, copies, quoi) => {
    const r = transformer(modele, { ...sel, silos: silosSel }, f, { copies });
    setModele(r.modele); setSel(r.sel); setDepart(null); setOutil("select"); setSurvol(null);
    const { noeuds, barres, panneaux, silos } = r.nb, ps = `${panneaux ? `, ${panneaux} panneau(x)` : ""}${silos ? `, ${silos} silo(s)` : ""}`;
    dire(copies ? `${quoi} : ${barres} barre(s), ${noeuds} nœud(s)${ps} créés.` : `${quoi} : ${barres} barre(s), ${noeuds} nœud(s)${ps} ; nœuds confondus fusionnés.`);
  };
  const nbCopies = (v, min) => Math.min(Math.max(Math.round(lireNb(v)) || 0, min), 50);
  const editerPoint = p => {
    if (outil === "rotation") {
      const a = lireNb(edit.angle); if (!Number.isFinite(a) || !a) { dire("Angle de rotation invalide."); return; }
      const n = nbCopies(edit.copiesRot, 0);
      appliquerEdition(rotation(p, a, edit.axe), n, n ? `Rotation-copie (${n} × ${f2(a)}° autour de ${edit.axe})` : `Rotation de ${f2(a)}° autour de ${edit.axe}`); return;
    }
    if (!depart) { setDepart({ x: p.x, y: p.y, z: p.z }); dire(outil === "miroir" ? "Miroir : second point de la ligne de symétrie." : "Point de destination (clic, ou @dx ; dy ; dz) :"); return; }
    if (outil === "miroir") {
      if (Math.hypot(p.x - depart.x, p.y - depart.y, p.z - depart.z) < 1e-6) return;
      appliquerEdition(planMiroir(depart, p), edit.garder ? 1 : 0, edit.garder ? "Miroir avec copie" : "Miroir"); return;
    }
    const d = { x: p.x - depart.x, y: p.y - depart.y, z: p.z - depart.z };
    if (Math.hypot(d.x, d.y, d.z) < 1e-9) return;
    const n = outil === "copier" ? nbCopies(edit.copies, 1) : 0;
    appliquerEdition(translation(d), n, `${outil === "copier" ? `Copie (${n} fois)` : "Déplacement"} de (${f2(d.x)} ; ${f2(d.y)} ; ${f2(d.z)}) m`);
  };
  const editerClic = h => {
    if (outil === "prolonger") {
      if (h?.type !== "b") return;
      if (prolA === null) { setProlA(h.k); setSel({ n: [], b: [h.k] }); dire(`B${h.k + 1} : cliquez maintenant la barre limite.`); return; }
      const r = prolonger(modele, prolA, h.k);
      if (r.erreur) { dire(`Prolonger : ${r.erreur}`); setProlA(null); setSel({ n: [], b: [] }); return; }
      setModele(r.modele); setProlA(null); setSel({ n: [], b: [] }); dire(`B${prolA + 1} prolongée jusqu'en (${f2(r.point.x)} ; ${f2(r.point.y)} ; ${f2(r.point.z)}). Cliquez une autre barre à prolonger, ou Échap.`); return;
    }
    if (!h) return;
    editerPoint(h.type === "n" ? modele.noeuds[h.k] : h.p);
  };
  const fusionner = () => { const r = fusionnerNoeuds(modele); if (!r.fusionnes && !r.supprimees) { dire("Aucun nœud confondu."); return; } setModele(r.modele); setSel({ n: [], b: [] }); dire(`${r.fusionnes} nœud(s) fusionné(s), ${r.supprimees} barre(s) nulle(s) ou en double supprimée(s).`); };
  const inverserSel = () => { if (!sel.b.length) { dire("Inverser : sélectionnez des barres."); return; } setModele(m => inverser(m, sel.b)); dire(`Sens inversé pour ${sel.b.length} barre(s) (rotules échangées).`); };
  // aperçu des éléments déplacés, copiés ou symétrisés à la position du curseur
  const pointSurvol = survol ? (survol.type === "n" ? modele.noeuds[survol.k] : survol.p) : null;
  const apercu = useMemo(() => {
    if (!pointSurvol || !depart || !["deplacer", "copier", "miroir"].includes(outil) || !sel.b.length) return null;
    const f = outil === "miroir" ? (Math.hypot(pointSurvol.x - depart.x, pointSurvol.y - depart.y) < 1e-6 && Math.abs(pointSurvol.z - depart.z) < 1e-6 ? null : planMiroir(depart, pointSurvol))
      : translation({ x: pointSurvol.x - depart.x, y: pointSurvol.y - depart.y, z: pointSurvol.z - depart.z });
    if (!f) return null;
    const n = outil === "copier" ? nbCopies(edit.copies, 1) : 1, seg = [];
    for (const k of sel.b.slice(0, 400)) { let A = modele.noeuds[modele.barres[k].i], B = modele.noeuds[modele.barres[k].j]; for (let r = 0; r < n; r++) { A = f(A); B = f(B); seg.push([A, B]); } }
    return seg;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointSurvol?.x, pointSurvol?.y, pointSurvol?.z, depart, outil, sel, modele, edit.copies]);
  useEffect(() => { const E = moteur.current; if (E?.o) { E.o = { ...E.o, survol, depart, outil, apercu }; E.majAide({ survol, depart, outil, modele, apercu }); } }, [survol, depart, outil, modele, apercu]);

  function calculer() {
    const r = analyser(modele);
    setRes(r); setService("resultats");
    if (r.erreur) { dire(`Calcul impossible : ${r.erreur}`); return; }
    setCombo(Math.max(0, r.combos.findIndex(c => c.type === "ELU" && c.nom.includes("1,5"))));
    setAffichage("taux");
    dire(`Calcul linéaire terminé : ${r.presents.length} cas, ${r.combos.length} combinaisons ; taux maximal ${fmt(r.tauxMax * 100, 0)} %, masse ${fmt(r.masse / 1000, 2)} t.`);
  }
  function lancerOptim() {
    setService("optimisation");
    const o = optimiser(modele, { cible: +modele.limites?.cible || 1 });
    if (o.erreur) { dire(`Optimisation impossible : ${o.erreur}`); return; }
    setOptim(o); dire(`Optimisation : ${fmt(o.masse0 / 1000, 2)} t → ${fmt(o.masse / 1000, 2)} t, taux maximal ${fmt(o.tauxMax * 100, 0)} %. « Appliquer » pour retenir.`);
  }
  const appliquerOptim = () => { if (!optim) return; const r = optim.res; setModele(optim.modele); setRes(r); setAffichage("taux"); setOptim(null); setService("resultats"); dire("Profilés optimisés appliqués."); };
  const exporter = () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(modele, null, 1)], { type: "application/json" }));
    a.download = "modele-3d.json"; a.click(); URL.revokeObjectURL(a.href); dire("Modèle enregistré (modele-3d.json).");
  };
  const capture = () => { const a = document.createElement("a"); a.href = moteur.current.image(); a.download = "vue-3d.png"; a.click(); dire("Image de la vue enregistrée."); };
  const importer = e => {
    const f = e.target.files?.[0]; if (!f) return;
    f.text().then(t => { const m = JSON.parse(t); if (!m.noeuds || !m.barres) throw new Error(); setModele(m); setTimeout(() => moteur.current?.vue("iso", m), 60); dire(`Modèle ouvert : ${f.name}.`); })
      .catch(() => dire("Fichier non reconnu (modèle JSON attendu).")); e.target.value = "";
  };
  function choisirOutil(o) {
    setOutil(o); setDepart(null);
    if (o === "charge") setService("charges"); else if (o === "appui") setService("noeuds"); else if (["barre", "noeud"].includes(o)) setService("barres");
  }

  const resOk = res && !res.erreur;
  const comboC = resOk ? res.combos[Math.min(combo, res.combos.length - 1)] : null;
  const barre1 = sel.b.length === 1 ? modele.barres[sel.b[0]] : null;
  const noeud1 = sel.n.length === 1 ? modele.noeuds[sel.n[0]] : null;
  const chargesCas = { nodales: [], reparties: [], ...(modele.charges?.[casActif] ?? {}) };
  const verifSel = resOk && sel.b.length === 1 ? res.verifs[sel.b[0]] : null;
  const classement = resOk ? res.verifs.map((v, k) => ({ ...v, k })).sort((a, b) => b.taux - a.taux) : [];
  const nbCharges = c => (modele.charges?.[c]?.reparties?.length ?? 0) + (modele.charges?.[c]?.nodales?.length ?? 0);
  const presents = Object.keys(CAS).filter(c => c === "G" || nbCharges(c) > 0);
  const groupes = [...new Set(modele.barres.map(b => b.groupe || ""))];
  const nbAppuis = modele.noeuds.filter(n => vecteurAppui(n.appui).some(Boolean)).length;

  // ---------- panneau de saisie : commandes par catégorie (station de travail), recherche ----------
  const nbType = t => modele.barres.filter(b => (b.type ?? "autre") === t).length || undefined;
  const ICONE_TYPE = { poteau: "poteau", poutre: "poutre", solive: "poutre", panne: "poutre", lisse: "poutre", arbaletrier: "barre", contreventement: "barre", treillis: "barre", autre: "barre" };
  const RAC_TYPE = { autre: "Ctrl+B", poutre: "Maj+B", poteau: "Ctrl+Maj+B" };
  const CATEGORIES = [
    { id: "grilles", st: "structure", nom: "Grilles et niveaux", cmds: [
      { id: "grille", nom: "Grille rectangulaire", ic: "grille", rac: "Ctrl+G", n: `${modele.grille?.x?.length ?? 0}×${modele.grille?.y?.length ?? 0}×${modele.grille?.z?.length ?? 0}`, fn: () => setService("grille") },
      { id: "generateur", nom: "Générateur d'ossature", ic: "iso", fn: () => setService("generateur") }] },
    { id: "membres1d", st: "structure", nom: "Éléments 1D", cmds: [
      ...["autre", "poutre", "poteau", "solive", "panne", "lisse", "arbaletrier", "contreventement", "treillis"].map(t => ({ id: `type-${t}`, nom: t === "autre" ? "Barre" : ELEMENTS[t].nom, ic: ICONE_TYPE[t], rac: RAC_TYPE[t], n: nbType(t), actif: outil === "barre" && typeEl === t, fn: () => choisirType(t) })),
      { id: "noeud", nom: "Nœud", ic: "noeud", actif: outil === "noeud", n: modele.noeuds.length || undefined, fn: () => choisirOutil("noeud") },
      { id: "noeud-barre", nom: "Nœud interne sur barre", ic: "noeud", fn: () => { setService("barres"); dire("Nœud interne : accrochez le milieu, les tiers ou les quarts d'une barre avec l'outil Nœud, ou sélectionnez des barres puis « Diviser en n parties »."); choisirOutil("noeud"); } },
      { id: "barres", nom: "Propriétés des barres", ic: "select", n: modele.barres.length || undefined, fn: () => setService("barres") }] },
    { id: "modification", st: "structure", nom: "Modification", cmds: [
      { id: "deplacer", nom: "Déplacer", ic: "deplacer", rac: "Ctrl+M", actif: outil === "deplacer", fn: () => outilEdition("deplacer") },
      { id: "copier", nom: "Copier (une ou plusieurs fois)", ic: "copier", rac: "Ctrl+D", actif: outil === "copier", fn: () => outilEdition("copier") },
      { id: "miroir", nom: "Miroir", ic: "miroir", actif: outil === "miroir", fn: () => outilEdition("miroir") },
      { id: "rotation", nom: "Rotation", ic: "rotation", actif: outil === "rotation", fn: () => outilEdition("rotation") },
      { id: "prolonger", nom: "Prolonger jusqu'à une barre", ic: "prolonger", actif: outil === "prolonger", fn: () => outilEdition("prolonger") },
      { id: "diviser", nom: "Diviser une barre (nœuds internes)", ic: "noeud", fn: () => { setService("barres"); dire(sel.b.length ? "Indiquez le nombre de parties puis « Ajouter les nœuds »." : "Sélectionnez les barres à diviser."); } },
      { id: "fusionner", nom: "Fusionner les nœuds confondus", ic: "fusionner", fn: fusionner },
      { id: "inverser", nom: "Inverser le sens des barres", ic: "inverser", fn: inverserSel },
      { id: "accrochage", nom: "Options d'accrochage", ic: "aimant", rac: "F3", fn: () => setService("modifier") }] },
    { id: "membres2d", st: "structure", nom: "Éléments 2D (panneaux de charge)", cmds: Object.entries(TYPES_PANNEAU).map(([k, t]) => ({ id: `pan-${k}`, nom: t.nom, ic: "panneau", rac: k === "dalle" ? "Ctrl+T" : undefined, n: (modele.panneaux ?? []).filter(P => P.type === k).length || undefined, actif: outil === "panneau" && typePan === k, fn: () => outilPanneau(k) })) },
    { id: "appuis", st: "structure", nom: "Appuis", cmds: Object.entries(APPUIS).filter(([k]) => k !== "libre").map(([k, a]) => ({ id: `appui-${k}`, nom: a.nom, ic: "appui", actif: outil === "appui" && appuiT === k, fn: () => { setAppuiT(k); choisirOutil("appui"); } })) },
    { id: "charges", st: "charges", nom: "Charges", cmds: [
      ...Object.keys(CAS).map(k => ({ id: `cas-${k}`, nom: `Cas ${k} — ${CAS[k].nom.split(" ")[0]}`, ic: "charge", n: nbCharges(k), actif: service === "charges" && casActif === k, fn: () => { setCasActif(k); setService("charges"); } })),
      { id: "charge", nom: "Charge sur barre ou nœud", ic: "charge", actif: outil === "charge", fn: () => choisirOutil("charge") },
      { id: "silos", nom: "Silos (poids du produit stocké)", ic: "silo", actif: outil === "silo", n: modele.silos?.length || undefined, fn: outilSilo },
      { id: "panneaux", nom: "Panneaux de charge", ic: "panneau", n: modele.panneaux?.length || undefined, fn: () => setService("panneaux") },
      { id: "combinaisons", nom: "Combinaisons", ic: "calcul", n: combinaisons(presents).length, fn: () => setService("combinaisons") }] },
    { id: "calcul", st: "calcul", nom: "Calcul", cmds: [
      { id: "calculer", nom: "Calcul linéaire", ic: "calcul", rac: "Ctrl+Entrée", fn: calculer },
      { id: "optimiser", nom: "Optimisation des profilés", ic: "optimiser", fn: lancerOptim }] },
    { id: "resultats", st: "resultats", nom: "Résultats", cmds: [
      ...[["taux", "Vérification EN 1993-1-1"], ["deformee", "Déformée"], ["N", "Effort normal N"], ["Vz", "Effort tranchant Vz"], ["My", "Moment My"], ["Mz", "Moment Mz"]].map(([a, t]) => ({ id: `res-${a}`, nom: t, ic: a === "deformee" ? "iso" : "calcul", actif: service === "resultats" && affichage === a, fn: () => { setService("resultats"); setAffichage(a); if (!res) dire("Lancez d'abord le calcul (Ctrl+Entrée)."); } })),
      { id: "reactions", nom: "Réactions d'appui", ic: "appui", fn: () => setService("reactions") },
      { id: "optimisation", nom: "Résultat de l'optimisation", ic: "optimiser", fn: () => setService("optimisation") }] },
    { id: "projet", st: "projet", nom: "Projet", cmds: [
      { id: "donnees", nom: "Données du projet", ic: "projet", fn: () => setService("projet") },
      { id: "nouveau", nom: "Nouveau modèle", ic: "nouveau", fn: nouveau },
      { id: "fichier", nom: "Ouvrir, enregistrer, exemple", ic: "enregistrer", fn: () => setService("fichier") },
      { id: "image", nom: "Image de la vue", ic: "image", fn: capture }] },
  ];
  const STATIONS = { toutes: "Toutes", structure: "Structure", charges: "Charges", calcul: "Calcul", resultats: "Résultats", projet: "Projet" };
  const sansAccent = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const toutes = CATEGORIES.flatMap(c => c.cmds.map(x => ({ ...x, cat: c.nom })));
  const trouvees = rech.trim() ? toutes.filter(x => sansAccent(`${x.nom} ${x.cat}`).includes(sansAccent(rech.trim()))).slice(0, 9) : [];
  const lancer = x => { setRech(""); setRechI(0); refRech.current?.blur(); x.fn(); };
  const categoriesVues = CATEGORIES.filter(c => station === "toutes" || c.st === station)
    .map(c => ({ ...c, cmds: filtre.trim() ? c.cmds.filter(x => sansAccent(x.nom).includes(sansAccent(filtre.trim()))) : c.cmds })).filter(c => c.cmds.length);
  const champ = (id, label, valeur, onChange, props = {}) => <div key={id}><label htmlFor={id}>{label}</label><input id={id} value={valeur} onChange={e => onChange(e.target.value)} {...props} /></div>;
  const selecteurSection = (
    <>
      <div className="m3d-2">
        <div><label htmlFor="m3d-mat">Matériau</label><select id="m3d-mat" value={matB} onChange={e => setMatB(e.target.value)}>{Object.entries(MATERIAUX).map(([k, m]) => <option key={k} value={k}>{m.nom}</option>)}</select></div>
        <div><label htmlFor="m3d-typesec">Section</label><select id="m3d-typesec" value={typeSec} onChange={e => setTypeSec(e.target.value)}><option value="profil">Profilé acier</option><option value="rect">Rectangulaire</option></select></div>
      </div>
      {typeSec === "profil" ? <div className="m3d-2">
        <div><label htmlFor="m3d-fam">Famille</label><select id="m3d-fam" value={famB} onChange={e => { setFamB(e.target.value); setSecB(SECTIONS.find(p => familleSection(p) === e.target.value).n); }}>{FAMILLES.map(f => <option key={f}>{f}</option>)}</select></div>
        <div><label htmlFor="m3d-sec">Profilé</label><select id="m3d-sec" value={secB} onChange={e => setSecB(e.target.value)}>{SECTIONS.filter(p => familleSection(p) === famB).map(p => <option key={p.n}>{p.n}</option>)}</select></div>
      </div> : <div className="m3d-2">{champ("m3d-rb", "Largeur b (mm)", rectB.b, v => setRectB({ ...rectB, b: v }))}{champ("m3d-rh", "Hauteur h (mm)", rectB.h, v => setRectB({ ...rectB, h: v }))}</div>}
    </>
  );
  const limite = (cle, v) => { const x = lireNb(v); if (x > 0) setModele(m => { m.limites = { ...(m.limites ?? {}), [cle]: x }; return m; }, cle === "cible"); };

  let proprietes;
  if (service === "grille") proprietes = <>
    <h3>Grille d'axes</h3>
    {champ("m3d-gx", "Travées selon X (m)", gx, setGx)}{champ("m3d-gy", "Travées selon Y (m)", gy, setGy)}{champ("m3d-gz", "Hauteurs d'étages selon Z (m)", gz, setGz)}
    <div className="hint">« 6 6 2*5 » : quatre travées de 6, 6, 5 et 5 m. Axes X repérés A, B, C…, axes Y 1, 2, 3…, niveaux cotés.</div>
    <button type="button" className="copy accent" onClick={appliquerGrille}>Appliquer la grille</button>
    <label htmlFor="m3d-niv">Plan de travail (accrochage)</label>
    <select id="m3d-niv" value={niveau} onChange={e => setNiveau(e.target.value)}><option value="tous">Tous les niveaux</option>{(modele.grille?.z ?? []).map(z => <option key={z} value={z}>{`Niveau ${f2(z)} m`}</option>)}</select>
  </>;
  else if (service === "generateur") proprietes = <>
    <h3>Générateur d'ossature</h3>
    <div className="hint">Option : remplace le modèle courant. Sur la grille d'axes : poteaux encastrés à chaque intersection, poutres selon X et Y à chaque niveau, plancher porteur selon Y, neige en toiture, vent sur la façade x = 0.</div>
    <div className="m3d-2">
      {[["poteau", "Poteaux"], ["poutreX", "Poutres X"], ["poutreY", "Poutres Y"]].map(([k, t]) => <div key={k}><label htmlFor={`m3d-gen-${k}`}>{t}</label>
        <select id={`m3d-gen-${k}`} value={gen[k]} onChange={e => setGen({ ...gen, [k]: e.target.value })}>{FAMILLES.map(f => <optgroup key={f} label={f}>{SECTIONS.filter(p => familleSection(p) === f).map(p => <option key={p.n}>{p.n}</option>)}</optgroup>)}</select></div>)}
      <ChoixCategorie id="m3d-gen-cat" valeur={gen.cat ?? ""} codes={["A-plancher", "B", "C1", "C2", "C3", "C4", "C5", "D1", "D2", "E1"]} onChoix={(code, c) => setGen({ ...gen, cat: code, ...(c ? { q: String(c.qk) } : {}) })} />
      {[["g", "G plancher (kN/m²)"], ["q", "Q plancher (kN/m²)"], ["s", "Neige (kN/m²)"], ["w", "Vent façade (kN/m²)"]].map(([k, t]) => champ(`m3d-gen-${k}`, t, gen[k], v => setGen({ ...gen, [k]: v, ...(k === "q" ? { cat: "" } : {}) })))}
    </div>
    <div className="m3d-boutons"><button type="button" className="copy" disabled={!climatSite(modele.site)} title="Neige et vent calculés d'après le code postal de « Données du projet »" onClick={() => {
      const H = Math.max(...(modele.grille?.z ?? [6]), 3), c = climatSite(modele.site, { mu: 0.8, z: H });
      if (!c || c.erreur) { dire(c?.erreur ?? "Renseignez d'abord le code postal dans « Données du projet »."); return; }
      setGen({ ...gen, s: String(+c.s.toFixed(2)), w: String(+(0.8 * c.qp).toFixed(2)) }); dire(`Site ${c.dep.code} : neige ${fmt(c.s, 2)} kN/m² (zone ${c.zone}, ${fmt(c.altitude, 0)} m) ; vent sur façade ${fmt(0.8 * c.qp, 2)} kN/m² (0,8 × qp à ${fmt(H, 1)} m, région ${c.region}).`);
    }}>Neige et vent du site</button></div>
    <button type="button" className="copy accent" onClick={generer}>Générer</button>
  </>;
  else if (service === "barres") proprietes = <>
    <h3>{sel.b.length ? `Barres sélectionnées (${sel.b.length})` : "Nouvelles barres"}</h3>
    {barre1 && <table className="m3d-prop"><tbody>
      <tr><th>Nom</th><td>B{sel.b[0] + 1}</td></tr><tr><th>Nœuds</th><td>N{barre1.i + 1} → N{barre1.j + 1}</td></tr>
      <tr><th>Longueur</th><td>{f2(Math.hypot(...["x", "y", "z"].map(c => modele.noeuds[barre1.j][c] - modele.noeuds[barre1.i][c])))} m</td></tr>
      <tr><th>Type</th><td>{ELEMENTS[barre1.type]?.nom ?? "Barre"}</td></tr>
      <tr><th>Nœuds intermédiaires</th><td>{troncons(modele.noeuds, [barre1])[0].length - 1}</td></tr>
      <tr><th>Section</th><td>{nomSection(barre1.section)}</td></tr><tr><th>Matériau</th><td>{MATERIAUX[barre1.materiau]?.nom}</td></tr>
    </tbody></table>}
    {selecteurSection}
    {sel.b.length > 0 ? <button type="button" className="copy accent" onClick={appliquerSection}>Affecter à la sélection</button>
      : <div className="hint">Type « {ELEMENTS[typeEl].nom} » : section et matériau des prochaines barres dessinées. {ELEMENTS[typeEl].rel ? "Barre articulée aux deux extrémités." : "Barre encastrée à ses extrémités (rotules modifiables)."}{ELEMENTS[typeEl].fleche ? ` Flèche limite L/${ELEMENTS[typeEl].fleche}.` : ""} Sélectionnez des barres pour modifier leurs propriétés.</div>}
    {sel.b.length > 0 && <>
      <div className="m3d-2">
        <div><label htmlFor="m3d-tsel">Type d'élément</label><select id="m3d-tsel" value={barre1?.type ?? ""} onChange={e => { const t = e.target.value; if (!t) return; modifierBarres(b => appliquerType(b, t)); dire(`${sel.b.length} barre(s) changée(s) en ${ELEMENTS[t].nom.toLowerCase()} (liaisons, groupe et limite de flèche du type).`); }}>
          {!barre1?.type && <option value="">{sel.b.length > 1 ? "(plusieurs)" : "(non défini)"}</option>}{Object.entries(ELEMENTS).map(([k, e]) => <option key={k} value={k}>{e.nom}</option>)}</select></div>
        {champ("m3d-fl", "Flèche limite L/…", barre1?.fleche ?? modele.limites?.fleche ?? 250, v => { const x = lireNb(v); if (x > 0) modifierBarres(b => { b.fleche = x; }); }, { type: "number", step: "10", min: "50" })}
        {champ("m3d-grp", "Groupe (optimisation)", barre1?.groupe ?? "", v => modifierBarres(b => { b.groupe = v; }), { placeholder: "ex. Poutres X" })}
        <div><label htmlFor="m3d-beta">Rotation β (°)</label><select id="m3d-beta" value={barre1?.beta ?? 0} onChange={e => { const v = +e.target.value; modifierBarres(b => { b.beta = v; }); }}>{[0, 90, 180, 270].map(v => <option key={v} value={v}>{v}</option>)}</select></div>
        {[["ky", "Flambement ky"], ["kz", "Flambement kz"], ["kLT", "Déversement kLT"]].map(([k, t]) => champ(`m3d-${k}`, t, barre1?.[k] ?? 1, v => { const x = lireNb(v); if (x > 0) modifierBarres(b => { b[k] = x; }); }, { type: "number", step: "0.05", min: "0.1" }))}
      </div>
      <div className="m3d-cases">
        <label><input type="checkbox" checked={!!barre1?.rel?.i} onChange={e => { const v = e.target.checked; modifierBarres(b => { b.rel = { ...(b.rel ?? {}), i: v }; }); }} /> Rotule à l'origine</label>
        <label><input type="checkbox" checked={!!barre1?.rel?.j} onChange={e => { const v = e.target.checked; modifierBarres(b => { b.rel = { ...(b.rel ?? {}), j: v }; }); }} /> Rotule à l'extrémité</label>
        <label><input type="checkbox" checked={!!barre1?.maintenue} onChange={e => { const v = e.target.checked; modifierBarres(b => { b.maintenue = v; }); }} /> Semelle comprimée maintenue</label>
      </div>
      <h3>Nœuds sur la barre</h3>
      <div className="m3d-2">
        {champ("m3d-ndiv", "Diviser en n parties", nDiv, setNDiv, { type: "number", min: "2", max: "20" })}
        <div><label>&nbsp;</label><button type="button" className="copy" onClick={diviser}>Ajouter les nœuds</button></div>
      </div>
      <div className="hint">Les nœuds ajoutés (ou ceux d'une barre qui s'y raccorde) relient les éléments sans couper la barre : elle reste un seul élément pour la sélection, les propriétés et les vérifications (longueur de flambement = longueur de la barre). Le calcul la découpe en interne. « Scinder » la coupe réellement en barres séparées.</div>
      <button type="button" className="copy" onClick={scinder}>Scinder aux nœuds</button>
      <h3>Copier par translation</h3>
      <div className="m3d-4">{[["dx", "ΔX"], ["dy", "ΔY"], ["dz", "ΔZ"], ["n", "Nombre"]].map(([k, t]) => champ(`m3d-c${k}`, t, copie[k], v => setCopie({ ...copie, [k]: v })))}</div>
      <div className="m3d-boutons"><button type="button" className="copy" onClick={copier}>Copier</button><button type="button" className="copy" onClick={() => supprimer(sel.n, sel.b)}>Supprimer</button></div>
    </>}
    <h3>Groupes</h3>
    <div className="m3d-groupes">{groupes.map(g => <button type="button" key={g || "-"} onClick={() => setSel({ n: [], b: modele.barres.map((b, k) => ((b.groupe || "") === g ? k : -1)).filter(k => k >= 0) })}>
      {g || "(sans groupe)"} <em>{modele.barres.filter(b => (b.groupe || "") === g).length}</em></button>)}</div>
  </>;
  else if (service === "noeuds") proprietes = <>
    <h3>{sel.n.length ? `Nœuds sélectionnés (${sel.n.length})` : "Appuis"}</h3>
    {noeud1 && <div className="m3d-4">{["x", "y", "z"].map(c => champ(`m3d-n${c}`, `${c.toUpperCase()} (m)`, noeud1[c], v => { const x = lireNb(v); if (Number.isFinite(x)) setModele(m => { m.noeuds[sel.n[0]][c] = x; return m; }); }, { type: "number", step: "0.1" }))}</div>}
    <label htmlFor="m3d-appui">Type d'appui</label>
    <select id="m3d-appui" value={appuiT} onChange={e => setAppuiT(e.target.value)}>{Object.entries(APPUIS).map(([k, a]) => <option key={k} value={k}>{a.nom}</option>)}</select>
    <div className="m3d-ddl" aria-label="Degrés de liberté bloqués">{["X", "Y", "Z", "RX", "RY", "RZ"].map((d, i) => <span key={d} className={APPUIS[appuiT].v[i] ? "bloque" : ""}>{d}</span>)}</div>
    {sel.n.length > 0 ? <button type="button" className="copy accent" onClick={() => { setModele(m => { for (const k of sel.n) m.noeuds[k].appui = appuiT; return m; }); dire(`Appui « ${APPUIS[appuiT].nom} » affecté à ${sel.n.length} nœud(s).`); }}>Affecter à la sélection</button>
      : <div className="hint">Outil Appui : cliquez les nœuds. Ou sélectionnez des nœuds (fenêtre ou capture) puis « Affecter ».</div>}
    <div className="hint">{nbAppuis} nœud(s) avec appui sur {modele.noeuds.length}.</div>
  </>;
  else if (service === "panneaux") {
    const P = selPan !== null ? modele.panneaux?.[selPan] : null, gP = P ? geometriePanneau(P) : null;
    const axeTxt = e => { const n = Math.hypot(...e), a = e.map(v => Math.abs(v) / n); return a[0] > 0.99 ? "X" : a[1] > 0.99 ? "Y" : a[2] > 0.99 ? "Z" : "incliné"; };
    const nbLignes = P ? (P.sens === "deux" ? ["1", "2"] : [P.sens]).map(sn => appuisPanneau(P, modele.noeuds, modele.barres, sn).lignes) : [];
    proprietes = <>
      <h3>Panneaux de charge</h3>
      <div className="hint">Surfaces sans rigidité qui reçoivent les charges en kN/m² et les transmettent aux barres porteuses de leur plan (solives, pannes, lisses, poutres), selon le sens porteur, par largeurs d'influence.</div>
      <div className="m3d-cas">{Object.entries(TYPES_PANNEAU).map(([k, t]) => <button type="button" key={k} className={typePan === k ? "actif" : ""} onClick={() => outilPanneau(k)}><strong style={{ color: t.couleur }}>■</strong><span>{t.nom}</span></button>)}</div>
      <div className="hint">Outil Panneau : deux coins opposés sur la grille (rectangle horizontal ou vertical) ; pour un rampant de couverture, trois sommets.</div>
      <div className="m3d-2">
        <div><label htmlFor="m3d-nivpan">Panneau sur tout un niveau</label><select id="m3d-nivpan" value={nivPan} onChange={e => setNivPan(e.target.value)}><option value="">Niveau…</option>{(modele.grille?.z ?? []).map(z => <option key={z} value={z}>{`${f2(z)} m`}</option>)}</select></div>
        <div><label>&nbsp;</label><button type="button" className="copy" onClick={panneauNiveau} disabled={nivPan === ""}>{`Créer (${TYPES_PANNEAU[typePan].nom.toLowerCase()})`}</button></div>
      </div>
      {(modele.panneaux?.length ?? 0) > 0 && <div className="m3d-groupes">{modele.panneaux.map((Q, k) => <button type="button" key={k} className={selPan === k ? "actif" : ""} onClick={() => setSelPan(selPan === k ? null : k)}>{Q.nom || `P${k + 1}`} <em>{TYPES_PANNEAU[Q.type]?.nom}</em></button>)}</div>}
      {repPan.erreur && <div className="verdict ko"><span>✖</span><div>{repPan.erreur}</div></div>}
      {P && <>
        <h3>{`${P.nom || `P${selPan + 1}`} — ${TYPES_PANNEAU[P.type]?.nom}`}</h3>
        <table className="m3d-prop"><tbody>
          <tr><th>Arête 1 (A → B)</th><td>{f2(gP.L1)} m · {axeTxt(gP.e1)}</td></tr><tr><th>Arête 2 (B → C)</th><td>{f2(gP.L2)} m · {axeTxt(gP.e2)}</td></tr>
          <tr><th>Aire</th><td>{f2(gP.aire)} m²</td></tr>
          <tr><th>Lignes d'appui</th><td>{nbLignes.map(l => `${l.length} (${l.reduce((s, x) => s + x.barres.length, 0)} barres)`).join(" + ")}</td></tr>
        </tbody></table>
        <div className="m3d-2">
          <div><label htmlFor="m3d-ptype">Type</label><select id="m3d-ptype" value={P.type} onChange={e => modifierPanneau(Q => { Q.type = e.target.value; })}>{Object.entries(TYPES_PANNEAU).map(([k, t]) => <option key={k} value={k}>{t.nom}</option>)}</select></div>
          <div><label htmlFor="m3d-psens">Sens porteur</label><select id="m3d-psens" value={P.sens} onChange={e => { const v = e.target.value; modifierPanneau(Q => { Q.sens = v; }); dire(`${P.nom} : sens porteur ${v === "deux" ? "dans les deux directions (moitié chacune)" : `selon l'arête ${v} (${axeTxt(v === "1" ? gP.e1 : gP.e2)})`}.`); }}>
            <option value="1">{`Selon l'arête 1 (${axeTxt(gP.e1)})`}</option><option value="2">{`Selon l'arête 2 (${axeTxt(gP.e2)})`}</option><option value="deux">Deux directions (½ + ½)</option></select></div>
        </div>
        <table className="m3d-pancharges"><thead><tr><th>Cas</th><th>q (kN/m²)</th><th>Direction</th><th title="Par m² de projection horizontale (neige)">Proj.</th></tr></thead><tbody>
          {Object.keys(CAS).filter(c => c !== "P").map(c => { const v = P.charges?.[c] ?? { q: "", dir: c === "W" ? "n" : "grav" }; return <tr key={c}><th>{c}</th>
            <td><input aria-label={`Charge ${c}`} value={v.q ?? ""} onChange={e => { const t = e.target.value; modifierPanneau(Q => { Q.charges = { ...(Q.charges ?? {}), [c]: { ...v, q: t === "" ? "" : lireNb(t) } }; }); }} /></td>
            <td><select aria-label={`Direction ${c}`} value={v.dir} onChange={e => { const t = e.target.value; modifierPanneau(Q => { Q.charges = { ...(Q.charges ?? {}), [c]: { ...v, dir: t } }; }); }}>
              <option value="grav">Gravité (−Z)</option><option value="n">Normale (flèche verte)</option><option value="X">+X global</option><option value="Y">+Y global</option><option value="Z">+Z global</option></select></td>
            <td><input type="checkbox" aria-label={`Projection horizontale ${c}`} checked={!!v.proj} onChange={e => { const t = e.target.checked; modifierPanneau(Q => { Q.charges = { ...(Q.charges ?? {}), [c]: { ...v, proj: t } }; }); }} /></td></tr>; })}
        </tbody></table>
        <div className="hint">Valeur négative pour inverser le sens (dépression). La flèche verte indique la normale du panneau ; la double flèche, le sens porteur. Les charges réparties obtenues s'affichent sur les barres pour le cas actif.</div>
        <div className="m3d-boutons"><button type="button" className="copy" onClick={() => modifierPanneau(Q => { Q.pts = [Q.pts[2], Q.pts[1], Q.pts[0]]; if (Q.sens !== "deux") Q.sens = Q.sens === "2" ? "1" : "2"; })}>Inverser la normale</button><button type="button" className="copy" onClick={supprimerPanneau}>Supprimer</button></div>
      </>}
    </>;
  }
  else if (service === "silos") {
    const S = selSilo !== null ? modele.silos?.[selSilo] : null, A = S ? analyserSilo(S, modele.noeuds, modele.site) : null;
    const ch = (id, lib, k, props = {}) => champ(id, lib, S[k], v => { const x = lireNb(v); modifierSilo(Q => { Q[k] = v === "" || !Number.isFinite(x) ? v : x; }); }, props);
    const circ = S?.forme === "circulaire";
    proprietes = <>
      <h3>Silos</h3>
      <div className="hint">Un silo est posé sur la structure : il lui transmet le poids du produit stocké (cas P) et le poids de son enveloppe (cas G), à parts égales sur les nœuds situés sous son emprise à la cote de la jonction virole/trémie. Les pressions sur les parois (EN 1991-4) se calculent dans le module Silos de la rubrique Actions.</div>
      <div className="m3d-boutons"><button type="button" className={`copy${outil === "silo" ? " actif" : ""}`} onClick={outilSilo}>Poser un silo (clic)</button></div>
      {(modele.silos?.length ?? 0) > 0 && <div className="m3d-groupes">{modele.silos.map((Q, k) => <button type="button" key={k} className={selSilo === k ? "actif" : ""} onClick={() => setSelSilo(k)}>{Q.nom}</button>)}</div>}
      {S && <>
        <div className="m3d-3">{[["x", "Centre X (m)"], ["y", "Centre Y (m)"], ["z", "Cote z d'appui (m)"]].map(([k, t]) => ch(`m3d-sil-${k}`, t, k))}</div>
        <div className="m3d-2">
          <div><label htmlFor="m3d-sil-forme">Section</label><select id="m3d-sil-forme" value={S.forme} onChange={e => { const v = e.target.value; modifierSilo(Q => { Q.forme = v; }); }}><option value="circulaire">Circulaire</option><option value="rectangulaire">Rectangulaire</option></select></div>
          {circ ? ch("m3d-sil-dia", "Diamètre (m)", "dia") : ch("m3d-sil-a", "Côté a, selon X (m)", "a")}
          {!circ && ch("m3d-sil-b", "Côté b, selon Y (m)", "b")}
          {!circ && ch("m3d-sil-rc", "Rayon des angles (m)", "rayonAngle")}
          {ch("m3d-sil-hv", "Hauteur de virole (m)", "hv")}
        </div>
        <div className="m3d-2">
          <div><label htmlFor="m3d-sil-mat">Produit stocké</label><select id="m3d-sil-mat" value={S.matId} onChange={e => { const v = e.target.value; modifierSilo(Q => { Q.matId = v; }); }}>{MATERIAUX_SILO.map(m => <option key={m.id} value={m.id}>{m.nom}</option>)}<option value="perso">Produit personnalisé (je saisis ses propriétés)</option></select></div>
          <div><label htmlFor="m3d-sil-paroi">Paroi verticale</label><select id="m3d-sil-paroi" value={S.paroi} onChange={e => { const v = +e.target.value; modifierSilo(Q => { Q.paroi = v; Q.paroiTremie = v; }); }}>{PAROIS_SILO.map(([v, t], i) => <option key={v} value={i}>{t.split(" — ")[0]}</option>)}</select></div>
          <div><label htmlFor="m3d-sil-aac">Classe des actions</label><select id="m3d-sil-aac" value={S.aac} onChange={e => { const v = +e.target.value; modifierSilo(Q => { Q.aac = v; }); }}><option value="1">1 — petit silo</option><option value="2">2 — courant</option><option value="3">3 — grand (essais)</option></select></div>
          <div><label htmlFor="m3d-sil-tremie">Fond</label><select id="m3d-sil-tremie" value={S.tremie} onChange={e => { const v = e.target.value; modifierSilo(Q => { Q.tremie = v; }); }}><option value="plat">Fond plat</option><option value="conique">Trémie conique</option><option value="pyramidale">Trémie pyramidale</option><option value="coin">Trémie en coin</option></select></div>
          {S.tremie !== "plat" && ch("m3d-sil-beta", "Demi-angle trémie β (°)", "beta")}
          {S.tremie !== "plat" && ch("m3d-sil-sortie", "Largeur de sortie (m)", "sortie")}
          {ch("m3d-sil-ep", "Épaisseur de tôle (mm)", "epaisseur")}
          {ch("m3d-sil-nb", "Nombre d'appuis", "nbAppuis", { type: "number", min: "3", max: "24", step: "1" })}
          {ch("m3d-sil-rayon", "Rayon d'appui (m, 0 = emprise)", "rayonAppui")}
          <div style={{ gridColumn: "1 / -1" }}><label><input type="checkbox" checked={S.climatAuto !== false} onChange={e => { const v = e.target.checked; modifierSilo(Q => { Q.climatAuto = v; }); }} /> Neige et vent du site (code postal de « Données du projet »)</label></div>
          {(S.climatAuto === false || !climatSite(modele.site)) && ch("m3d-sil-neige", "Neige sur le toit (kN/m²)", "neige")}
          {(S.climatAuto === false || !climatSite(modele.site)) && ch("m3d-sil-qv", "Vent : pression de pointe qp (kN/m²)", "qVent")}
          {ch("m3d-sil-cf", "Vent : coefficient cf (0 = auto)", "cfVent")}
          <div><label htmlFor="m3d-sil-dv">Vent : direction</label><select id="m3d-sil-dv" value={S.dirVent ?? "+X"} onChange={e => { const v = e.target.value; modifierSilo(Q => { Q.dirVent = v; }); }}><option value="+X">Vers +X</option><option value="-X">Vers −X</option><option value="+Y">Vers +Y</option><option value="-Y">Vers −Y</option></select></div>
          {ch("m3d-sil-equip", "Toit et équipements (kN)", "equip")}
          {ch("m3d-sil-rempl", "Remplissage (%)", "remplissage")}
        </div>
        {S.matId === "perso" && <div className="m3d-2">
          <div><label htmlFor="m3d-sil-p-nom">Nom du produit</label><input id="m3d-sil-p-nom" value={S.perso?.nom ?? ""} onChange={e => { const v = e.target.value; modifierSilo(Q => { Q.perso = { ...Q.perso, nom: v }; }); }} /></div>
          {[["gu", "γ poids volumique (kN/m³)"], ["phii", "φi frottement interne (°)"], ["phir", "φr angle de repos (°)"], ["K", "K pression latérale"], ["mu", "μ frottement paroi"], ["aK", "aK"], ["amu", "aμ"], ["aphi", "aφ"], ["Cop", "Cop"]].map(([k, t]) =>
            champ(`m3d-sil-p-${k}`, t, S.perso?.[k] ?? "", v => { modifierSilo(Q => { Q.perso = { ...Q.perso, [k]: v }; }); }))}
        </div>}
        {A?.erreur ? <div className="verdict ko"><span>✖</span><div>{A.erreur}</div></div> : A && <table className="m3d-resume"><tbody>
          <tr><th>Silo {A.r.classe}</th><td>h<sub>c</sub>/d<sub>c</sub> = {f2(A.r.el)}</td></tr>
          <tr><th>Produit (cas P)</th><td>{fmt(A.produit, 0)} kN ({fmt(A.produit / 9.81, 1)} t)</td></tr>
          <tr><th>Enveloppe (cas G)</th><td>{fmt(A.enveloppe, 0)} kN</td></tr>
          <tr><th>Nombre d'appuis</th><td>{A.appuis.length} sous le silo{+S.nbAppuis > 0 && A.appuis.length !== Math.round(+S.nbAppuis) ? ` (souhaité : ${Math.round(+S.nbAppuis)} : voir « Créer les appuis »)` : ""} ; {nbAppuis} appui(s) sur l'ensemble de la structure</td></tr>
          <tr><th>Nœuds d'appui</th><td>{A.appuis.length ? `${A.appuis.length} : ${A.appuis.slice(0, 8).map(i => `N${i + 1}`).join(", ")}${A.appuis.length > 8 ? "…" : ""} (${fmt((A.produit + A.enveloppe) / A.appuis.length, 1)} kN chacun)` : "aucun : voir la cote z"}</td></tr>
          {A.site && <tr><th>Site {A.site.dep.code}</th><td>zone de neige {A.site.zone}, région de vent {A.site.region}, altitude {fmt(A.site.altitude, 0)} m : s = {fmt(A.site.s, 2)} kN/m², q<sub>p</sub> = {fmt(A.site.qp, 2)} kN/m² à {fmt(A.site.z, 1)} m</td></tr>}
          {S.climatAuto !== false && !A.site && <tr><th>Site</th><td>aucun code postal : valeurs saisies. Renseignez-le dans « Données du projet ».</td></tr>}
          {A.neige > 0 && <tr><th>Neige (cas S)</th><td>{fmt(A.neige, 1)} kN sur le toit</td></tr>}
          {A.vent.F > 0 && <tr><th>Vent (cas W)</th><td>F = {fmt(A.vent.F, 1)} kN (c<sub>f</sub> = {fmt(A.vent.cf, 2)}, largeur {fmt(A.vent.larg, 2)} m), moment de renversement {fmt(A.vent.moment, 0)} kN·m</td></tr>}
          <tr><th>Pression horizontale en pied</th><td>{fmt(A.r.base.phf, 1)} kPa (remplissage), {fmt(A.r.base.phe, 1)} kPa (vidange)</td></tr>
        </tbody></table>}
        <div className="hint">Les nœuds d'appui sont ceux situés à la cote z, sous l'emprise du silo (marge 10 cm) : dessinez un anneau de poutres et des poteaux sous le silo. La répartition est à parts égales : pour un appui non symétrique, ajoutez des charges nodales à la main. La neige (cas S) s'applique sur l'aire en plan du toit, le vent (cas W) comme une force sur la virole et la trémie avec son moment de renversement ; la vidange excentrée et les actions dynamiques ne sont pas ajoutées. Coefficients de combinaison du cas P pris égaux à 1 : à vérifier.</div>
        <div className="m3d-boutons"><button type="button" className="copy" onClick={genererAppuis}>Créer les appuis</button><button type="button" className="copy" onClick={supprimerSilo}>Supprimer le silo</button></div>
      </>}
    </>;
  }
  else if (service === "charges") proprietes = <>
    <h3>Cas de charges</h3>
    <div className="m3d-cas">{Object.entries(CAS).map(([k, c]) => <button type="button" key={k} className={casActif === k ? "actif" : ""} onClick={() => setCasActif(k)}><strong>{k}</strong><span>{c.nom.replace(/^\S+\s/, "")}</span><em>{nbCharges(k)}</em></button>)}</div>
    <div className="m3d-cases"><label><input type="checkbox" checked={modele.poidsPropre !== false} onChange={e => { const v = e.target.checked; setModele(m => { m.poidsPropre = v; return m; }); }} /> Poids propre ajouté au cas G</label></div>
    <h3>Charge répartie</h3>
    <div className="m3d-2">
      {champ("m3d-qv", "Valeur (kN/m ou kN/m²)", qv, setQv)}
      <div><label htmlFor="m3d-qdir">Direction</label><select id="m3d-qdir" value={qdir} onChange={e => setQdir(e.target.value)}><option value="Z">Z global (− = bas)</option><option value="X">X global</option><option value="Y">Y global</option><option value="z">z local</option></select></div>
      {champ("m3d-larg", "Largeur d'influence (m)", larg, setLarg, { placeholder: "vide = linéique" })}
    </div>
    <button type="button" className="copy" disabled={!sel.b.length} onClick={() => sel.b.forEach(chargeBarre)}>Appliquer aux {sel.b.length} barre(s) sélectionnée(s)</button>
    <h3>Force nodale (kN)</h3>
    <div className="m3d-4">{["x", "y", "z"].map(c => champ(`m3d-f${c}`, `F${c.toUpperCase()}`, F[c], v => setF({ ...F, [c]: v })))}</div>
    <button type="button" className="copy" disabled={!sel.n.length} onClick={() => sel.n.forEach(chargeNoeud)}>Appliquer aux {sel.n.length} nœud(s) sélectionné(s)</button>
    <div className="hint">Outil Charge du ruban : un clic sur une barre ou un nœud applique directement ces valeurs au cas actif.</div>
    <h3>Charges du cas {casActif}</h3>
    <div className="m3d-liste">
      {chargesCas.reparties.length + chargesCas.nodales.length === 0 && <div className="hint">Aucune charge.</div>}
      {chargesCas.reparties.map((c, i) => <div key={`r${i}`}><span>B{c.b + 1} : ({c.q.map(v => fmt(v, 2)).join(" ; ")}) kN/m{c.repere === "local" ? " local" : ""}</span>
        <button type="button" className="del" aria-label="Supprimer la charge" onClick={() => setModele(m => { m.charges[casActif].reparties.splice(i, 1); return m; })}>×</button></div>)}
      {chargesCas.nodales.map((c, i) => <div key={`n${i}`}><span>N{c.n + 1} : ({c.F.slice(0, 3).map(v => fmt(v, 2)).join(" ; ")}) kN</span>
        <button type="button" className="del" aria-label="Supprimer la charge" onClick={() => setModele(m => { m.charges[casActif].nodales.splice(i, 1); return m; })}>×</button></div>)}
    </div>
  </>;
  else if (service === "combinaisons") proprietes = <>
    <h3>Combinaisons (EN 1990)</h3>
    <div className="hint">Générées d'après les cas chargés : ELU éq. 6.10 (chaque action variable dominante, G favorable sous le vent) et ELS caractéristiques. ψ0 : Q 0,7 ; S 0,5 ; W 0,6.</div>
    <ul className="m3d-combis">{combinaisons(presents).map((c, i) => <li key={i}><strong>{c.type}</strong> {c.nom}</li>)}</ul>
  </>;
  else if (service === "reactions") proprietes = <>
    <h3>Réactions d'appui</h3>
    {!resOk ? <div className="hint">Lancez le calcul.</div> : <>
      <div><label htmlFor="m3d-combo2">Combinaison</label><select id="m3d-combo2" value={combo} onChange={e => setCombo(+e.target.value)}>{res.combos.map((c, i) => <option key={i} value={i}>{`${c.type} : ${c.nom}`}</option>)}</select></div>
      <div className="m3d-tableau"><table><thead><tr><th>Nœud</th><th>RX</th><th>RY</th><th>RZ</th><th>MX</th><th>MY</th><th>MZ</th></tr></thead><tbody>
        {comboC.reactions.map((r, i) => r && <tr key={i}><td>N{i + 1}</td>{r.map((v, c) => <td key={c} className="num">{fmt(Math.abs(v) < 1e-9 ? 0 : v, 1)}</td>)}</tr>)}
        <tr className="m3d-total"><td>Σ</td>{[0, 1, 2, 3, 4, 5].map(c => <td key={c} className="num">{c < 3 ? fmt(comboC.reactions.filter(Boolean).reduce((s, r) => s + r[c], 0), 1) : ""}</td>)}</tr>
      </tbody></table></div>
      <div className="hint">kN et kN·m, repère global (Z vers le haut).</div>
    </>}
  </>;
  else if (service === "optimisation") proprietes = <>
    <h3>Optimisation des profilés</h3>
    <div className="m3d-2">
      {champ("m3d-cible", "Taux visé", modele.limites?.cible ?? 1, v => limite("cible", v), { type: "number", step: "0.05", min: "0.5", max: "1" })}
      {champ("m3d-lf", "Flèche L/…", modele.limites?.fleche ?? 250, v => limite("fleche", v), { type: "number", step: "10" })}
      {champ("m3d-ld", "Déplacement H/…", modele.limites?.deplacement ?? 150, v => limite("deplacement", v), { type: "number", step: "10" })}
    </div>
    <div className="hint">Par groupe de barres en acier : plus léger profilé de la même famille respectant le taux visé et les flèches, avec recalcul jusqu'à stabilité.</div>
    <button type="button" className="copy accent" onClick={lancerOptim}>Optimiser</button>
    {optim && <div className="m3d-optim">
      <div>Masse : {fmt(optim.masse0 / 1000, 2)} t → <strong>{fmt(optim.masse / 1000, 2)} t</strong> ({fmt((optim.masse / optim.masse0 - 1) * 100, 0)} %) · taux maximal {fmt(optim.tauxMax * 100, 0)} %</div>
      {optim.journal.length === 0 ? <div className="hint">Profilés déjà optimaux.</div> : <ul>{optim.journal.map((j, i) => <li key={i}>Itération {j.iteration} · {j.groupe} : {j.de} → {j.vers}</li>)}</ul>}
      <div className="m3d-boutons"><button type="button" className="copy accent" onClick={appliquerOptim}>Appliquer</button><button type="button" className="copy" onClick={() => setOptim(null)}>Ignorer</button></div>
    </div>}
  </>;
  else if (service === "modifier") proprietes = <>
    <h3>Outils de modification</h3>
    <div className="m3d-outils-edit">
      {OUTILS_EDIT.map(o => <button type="button" key={o} className={`m3d-cmd${outil === o ? " actif" : ""}`} onClick={() => outilEdition(o)}><Icone d={I[o]} /><span>{NOMS_EDIT[o]}</span></button>)}
      <button type="button" className="m3d-cmd" onClick={fusionner}><Icone d={I.fusionner} /><span>Fusionner nœuds</span></button>
      <button type="button" className="m3d-cmd" onClick={inverserSel}><Icone d={I.inverser} /><span>Inverser sens</span></button>
    </div>
    <div className="hint">{aSel ? `Sélection : ${sel.b.length} barre(s), ${sel.n.length} nœud(s)${silosSel.length ? `, silo ${modele.silos[selSilo].nom}` : ""} — les nœuds intermédiaires, les panneaux et les silos posés sur la sélection suivent.` : "Sélectionnez d'abord les éléments (clic, Ctrl + clic, fenêtre de gauche à droite, capture de droite à gauche)."}</div>
    <div className="m3d-2">
      {champ("m3d-ecop", "Copier : nombre de copies", edit.copies, v => setEdit({ ...edit, copies: v }), { type: "number", min: "1", max: "50" })}
      <div><label htmlFor="m3d-egar">Miroir</label><select id="m3d-egar" value={edit.garder ? "1" : "0"} onChange={e => setEdit({ ...edit, garder: e.target.value === "1" })}><option value="1">Conserver l'original</option><option value="0">Sans copie</option></select></div>
      {champ("m3d-eang", "Rotation : angle (°)", edit.angle, v => setEdit({ ...edit, angle: v }), { type: "number", step: "15" })}
      <div><label htmlFor="m3d-eaxe">Axe de rotation</label><select id="m3d-eaxe" value={edit.axe} onChange={e => setEdit({ ...edit, axe: e.target.value })}>{["Z", "X", "Y"].map(a => <option key={a} value={a}>{`Parallèle à ${a}`}</option>)}</select></div>
      {champ("m3d-erc", "Rotation : copies (0 = déplacer)", edit.copiesRot, v => setEdit({ ...edit, copiesRot: v }), { type: "number", min: "0", max: "50" })}
    </div>
    <div className="hint">Déplacer et copier : point de base puis destination, ou vecteur « @dx ; dy ; dz » dans la ligne de commande. Les charges réparties des barres copiées et les appuis des nœuds copiés suivent. Après un déplacement, les nœuds confondus sont fusionnés.</div>
    <h3>Accrochage</h3>
    <div className="m3d-cases">
      <label><input type="checkbox" checked={acc.actif} onChange={e => setAcc({ ...acc, actif: e.target.checked })} /> Accrochage actif (F3)</label>
      {[["noeud", "Nœuds"], ["grille", "Points de la grille"], ["milieu", "Milieux de barre"], ["division", "Tiers et quarts de barre"], ["intersection", "Intersections de barres"], ["proche", "Point quelconque sur une barre (au cm)"], ["ortho", "Mode orthogonal (F8) : parallèle à X, Y ou Z"]].map(([k, t]) =>
        <label key={k}><input type="checkbox" checked={acc[k]} disabled={k !== "ortho" && !acc.actif} onChange={e => setAcc({ ...acc, [k]: e.target.checked })} /> {t}</label>)}
    </div>
  </>;
  else if (service === "fichier") proprietes = <>
    <h3>Fichier</h3>
    <div className="m3d-boutons"><button type="button" className="copy" onClick={exporter}>Enregistrer (JSON)</button><label className="copy m3d-import">Ouvrir…<input type="file" accept="application/json,.json" onChange={importer} hidden /></label></div>
    <button type="button" className="copy" onClick={capture}>Image de la vue (PNG)</button>
    <button type="button" className="copy" onClick={exemple}>Charger le modèle d'exemple</button>
    <div className="hint">Le modèle est aussi conservé automatiquement dans ce navigateur.</div>
  </>;
  else if (service === "projet") {
    const profils = new Set(modele.barres.map(b => nomSection(b.section))), mats = new Set(modele.barres.map(b => b.materiau));
    const site = modele.site ?? {}, majSite = (k, v) => setModele(m => { m.site = { ...(m.site ?? {}), [k]: v }; return m; });
    const cs = climatSite(site, { mu: 0.8, z: 10 });
    proprietes = <>
      <h3>Site de la construction</h3>
      <div className="hint">Saisissez le code postal : le logiciel en déduit le département, la zone de neige et la région de vent (annexes nationales françaises), puis les charges de neige et de vent des silos.</div>
      <div className="m3d-2">
        {champ("m3d-site-cp", "Code postal", site.cp ?? "", v => majSite("cp", v.trim()), { inputMode: "numeric", maxLength: 5, placeholder: "ex. 31000" })}
        {champ("m3d-site-alt", "Altitude du site (m)", site.altitude ?? "", v => majSite("altitude", v === "" ? "" : lireNb(v)), { placeholder: "ex. 150" })}
        <div><label htmlFor="m3d-site-ter">Catégorie de terrain</label><select id="m3d-site-ter" value={site.terrain ?? "II"} onChange={e => majSite("terrain", e.target.value)}>{Object.entries(TERRAIN).map(([k, t]) => <option key={k} value={k}>{`${k} — ${t[2]}`}</option>)}</select></div>
        <div className="m3d-boutons"><button type="button" className="copy" id="m3d-site-loc" disabled={!/^\d{5}$/.test(site.cp ?? "") || geo.etat === "cp" || geo.etat === "alt"} onClick={() => localiser(site.cp)}>Localiser : altitude et terrain automatiques</button></div>
        {geo.communes.length > 1 && <div><label htmlFor="m3d-site-com">Commune du code postal</label><select id="m3d-site-com" value={site.insee ?? ""} onChange={e => appliquerCommune(geo.communes.find(c => c.code === e.target.value))}>{geo.communes.map(c => <option key={c.code} value={c.code}>{c.nom}</option>)}</select></div>}
        {cs && !cs.erreur && cs.dep.neige.length > 1 && <div><label htmlFor="m3d-site-zn">Zone de neige (département partagé)</label><select id="m3d-site-zn" value={cs.zone} onChange={e => majSite("zoneNeige", e.target.value)}>{cs.dep.neige.map(z => <option key={z} value={z}>{z}</option>)}</select></div>}
        {cs && !cs.erreur && cs.dep.vent.length > 1 && <div><label htmlFor="m3d-site-rv">Région de vent (département partagé)</label><select id="m3d-site-rv" value={cs.region} onChange={e => majSite("regionVent", e.target.value)}>{cs.dep.vent.map(r => <option key={r} value={r}>{r}</option>)}</select></div>}
      </div>
      {geo.message && <div className={geo.etat === "err" ? "verdict ko" : "hint"}>{geo.message} {geo.etat === "ok" && "À vérifier : le terrain est une estimation (densité de population), l'altitude est celle du centre de la commune."}</div>}
      {cs?.erreur && <div className="verdict ko"><span>✖</span><div>{cs.erreur}</div></div>}
      {cs && !cs.erreur && <table className="m3d-prop"><tbody>
        <tr><th>Département</th><td>{cs.dep.code} — {cs.dep.nom}</td></tr>
        <tr><th>Zone de neige</th><td>{cs.zone}{cs.ambigu.neige ? ` (le département compte ${cs.dep.neige.join(" / ")} : zone la plus défavorable prise par défaut)` : ""} ; s<sub>k</sub> = {fmt(cs.sk, 2)} kN/m² à {fmt(cs.altitude, 0)} m</td></tr>
        <tr><th>Région de vent</th><td>{cs.region}{cs.ambigu.vent ? ` (le département compte ${cs.dep.vent.join(" / ")} : région la plus défavorable prise par défaut)` : ""} ; v<sub>b,0</sub> = {cs.vb} m/s, q<sub>b</sub> = {fmt(cs.qb, 3)} kN/m²</td></tr>
        <tr><th>Pression de pointe à 10 m</th><td>q<sub>p</sub> = {fmt(cs.qp, 2)} kN/m² (terrain {cs.terrain})</td></tr>
      </tbody></table>}
      <div className="hint">À vérifier : tableaux par département (annexes nationales de 2007) ; pour un département partagé entre plusieurs zones, la zone se décide à la commune ou au canton : choisissez-la ci-dessus. Aucune altitude déduite du code postal : saisissez-la.</div>
      <h3>Données du projet</h3>
      <table className="m3d-prop m3d-donnees"><tbody>
        <tr><th>Normes</th><td>Eurocodes (EN 1990, EN 1993-1-1)</td></tr>
        <tr><th>Structure</th><td>Générale XYZ</td></tr>
        <tr><th>Nombre de nœuds</th><td>{modele.noeuds.length}</td></tr>
        <tr><th>Nombre de barres</th><td>{modele.barres.length}</td></tr>
        <tr><th>Panneaux de charge</th><td>{modele.panneaux?.length ?? 0}</td></tr>
        <tr><th>Silos</th><td>{modele.silos?.length ?? 0}</td></tr>
        <tr><th>Appuis</th><td>{nbAppuis}</td></tr>
        <tr><th>Profilés utilisés</th><td>{profils.size}</td></tr>
        <tr><th>Cas de charge</th><td>{presents.length}</td></tr>
        <tr><th>Combinaisons</th><td>{combinaisons(presents).length}</td></tr>
        <tr><th>Matériaux utilisés</th><td>{[...mats].map(m => MATERIAUX[m]?.nom ?? m).join(", ") || "—"}</td></tr>
        <tr><th>Poids propre</th><td>{modele.poidsPropre === false ? "non" : "inclus dans G"}</td></tr>
        {resOk && <tr><th>Masse d'acier</th><td>{fmt(res.masse / 1000, 2)} t</td></tr>}
        {resOk && <tr><th>Taux maximal</th><td>{fmt(res.tauxMax * 100, 0)} %</td></tr>}
      </tbody></table>
      {profils.size > 0 && <><h3>Profilés</h3><div className="m3d-groupes">{[...profils].map(p => <span key={p} className="m3d-puce">{p} <em>{modele.barres.filter(b => nomSection(b.section) === p).length}</em></span>)}</div></>}
      <div className="hint">Espace : rechercher une commande · Ctrl+G grille · Ctrl+B barre · Maj+B poutre · Ctrl+Maj+B poteau · Ctrl+T dalle · Ctrl+Entrée calcul · Échap : fin de commande.</div>
    </>;
  }
  else proprietes = <>
    <h3>Résultats</h3>
    {!res && <div className="hint">Lancez le calcul (bouton Calculer du ruban ou commande « calculer »).</div>}
    {res?.erreur && <div className="verdict ko"><span>✖</span><div>{res.erreur}</div></div>}
    {resOk && <>
      <div className={`verdict ${res.tauxMax <= 1 ? "ok" : "ko"}`}><span>{res.tauxMax <= 1 ? "✔" : "✖"}</span><div>{res.tauxMax <= 1 ? "Toutes les barres vérifiées" : "Barres non vérifiées"}<small>Taux maximal {fmt(res.tauxMax * 100, 0)} % · masse {fmt(res.masse / 1000, 2)} t</small></div></div>
      <div className="m3d-segments">{[["taux", "Taux"], ["deformee", "Déformée"], ["N", "N"], ["Vz", "Vz"], ["My", "My"], ["Mz", "Mz"], ["modele", "Modèle"]].map(([k, t]) => <button type="button" key={k} className={affichage === k ? "actif" : ""} onClick={() => setAffichage(k)}>{t}</button>)}</div>
      <div><label htmlFor="m3d-combo">Combinaison</label><select id="m3d-combo" value={combo} onChange={e => setCombo(+e.target.value)}>{res.combos.map((c, i) => <option key={i} value={i}>{`${c.type} : ${c.nom}`}</option>)}</select></div>
      <div><label htmlFor="m3d-ech">Échelle des diagrammes</label><input id="m3d-ech" type="range" min="0.2" max="4" step="0.1" value={echelle} onChange={e => setEchelle(+e.target.value)} /></div>
      {affichage === "taux" && <div className="m3d-legende"><span style={{ background: couleurTaux(0.1) }} />0 %<span style={{ background: couleurTaux(0.5) }} />50 %<span style={{ background: couleurTaux(0.95) }} />100 %<span style={{ background: couleurTaux(1.2) }} />&gt; 100 %</div>}
      {verifSel && <>
        <h3>Barre B{sel.b[0] + 1} · {nomSection(modele.barres[sel.b[0]].section)} · {f2(verifSel.L)} m</h3>
        <div className="hint">Enveloppe ELU : N {fmt(verifSel.enveloppe.N[0], 1)} à {fmt(verifSel.enveloppe.N[1], 1)} kN · |Vz| {fmt(verifSel.enveloppe.Vz, 1)} kN · |My| {fmt(verifSel.enveloppe.My, 1)} kN·m · |Mz| {fmt(verifSel.enveloppe.Mz, 1)} kN·m</div>
        {!verifSel.acier && <div className="hint">Béton ou bois : efforts et flèches seulement (dimensionner dans les modules Béton armé ou Bois).</div>}
        <table className="m3d-verifs"><tbody>{verifSel.details.map(d => (
          <tr key={d.cle}><td>{d.nom}<div className="hint">{d.combo}{d.ref ? ` · ${d.ref}` : ""}</div></td>
            <td className="num">{d.sol !== undefined ? `${fmt(d.sol, 1)} / ${fmt(d.res, 1)} ${d.unite}` : ""}</td>
            <td className="num" style={{ color: d.taux > 1 ? "var(--ko)" : "var(--ok)" }}>{fmt(d.taux * 100, 0)} %</td></tr>))}</tbody></table>
      </>}
      <h3>Barres par taux décroissant</h3>
      <div className="m3d-tableau"><table><thead><tr><th>Barre</th><th>Section</th><th>Groupe</th><th>Taux</th></tr></thead><tbody>
        {classement.slice(0, 300).map(v => (
          <tr key={v.k} className={sel.b.includes(v.k) ? "m3d-ligne-sel" : ""} onClick={() => setSel({ n: [], b: [v.k] })} style={{ cursor: "pointer" }}>
            <td>B{v.k + 1}</td><td>{nomSection(modele.barres[v.k].section)}</td><td>{modele.barres[v.k].groupe}</td>
            <td className="num"><span className="m3d-pastille" style={{ background: couleurTaux(v.taux) }} />{fmt(v.taux * 100, 0)} %</td></tr>))}
      </tbody></table></div>
    </>}
  </>;

  const TITRES = { projet: "Données du projet", grille: "Grille d'axes", generateur: "Générateur d'ossature", barres: "Barres", noeuds: "Nœuds et appuis", charges: "Charges", panneaux: "Panneaux de charge", silos: "Silos", combinaisons: "Combinaisons", reactions: "Réactions", optimisation: "Optimisation", fichier: "Fichier", resultats: "Résultats", modifier: "Modification et accrochage" };
  const outilV = (ic, t, actif, fn) => <button type="button" className={`m3d-flot-btn${actif ? " actif" : ""}`} title={t} aria-label={t} aria-pressed={!!actif} onClick={fn}><Icone d={I[ic]} /></button>;
  return (
    <div ref={racine} className={`m3d${plein ? " plein" : ""}`} onKeyDown={onKey}>
      <header className="m3d-haut" role="toolbar" aria-label="Barre d'outils">
        <div className="m3d-marque"><span className="m3d-logo" aria-hidden="true"><Icone d={I.iso} /></span><div><strong>Modeleur 3D</strong><small>{`${modele.noeuds.length} nœuds · ${modele.barres.length} barres`}</small></div></div>
        <div className="m3d-haut-outils">
          {outilV("nouveau", "Nouveau", false, nouveau)}{outilV("enregistrer", "Fichier", service === "fichier", () => setService("fichier"))}
          {outilV("annuler", "Annuler (Ctrl+Z)", false, annuler)}{outilV("retablir", "Rétablir (Ctrl+Y)", false, retablir)}
          <span className="m3d-sep" />
          {Object.entries(STATIONS).filter(([k]) => k !== "toutes").map(([k, t]) => <button type="button" key={k} className={`m3d-station${station === k ? " actif" : ""}`} onClick={() => setStation(station === k ? "toutes" : k)}>{t}</button>)}
        </div>
        <div className="m3d-recherche">
          <Icone d={I.recherche} />
          <input ref={refRech} value={rech} placeholder="Cliquez ici ou appuyez sur Espace et tapez une commande…" aria-label="Rechercher une commande"
            onChange={e => { setRech(e.target.value); setRechI(0); }}
            onKeyDown={e => {
              if (e.key === "ArrowDown") { e.preventDefault(); setRechI(i => Math.min(i + 1, trouvees.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setRechI(i => Math.max(i - 1, 0)); }
              else if (e.key === "Enter" && trouvees[rechI]) { e.preventDefault(); lancer(trouvees[rechI]); }
              else if (e.key === "Escape") { setRech(""); e.currentTarget.blur(); }
            }} />
          {trouvees.length > 0 && <ul className="m3d-suggestions" role="listbox">{trouvees.map((x, i) => <li key={x.id}><button type="button" className={i === rechI ? "actif" : ""} onMouseDown={e => { e.preventDefault(); lancer(x); }}>
            <Icone d={I[x.ic] ?? I.barre} /><span>{x.nom}</span><small>{x.cat}</small>{x.rac && <kbd>{x.rac}</kbd>}</button></li>)}</ul>}
        </div>
        <div className="m3d-haut-droite">
          <label htmlFor="m3d-casr" className="m3d-visuel-cache">Cas actif</label>
          <select id="m3d-casr" className="m3d-cas-actif" value={casActif} onChange={e => setCasActif(e.target.value)} title="Cas de charge actif">{Object.entries(CAS).map(([k, c]) => <option key={k} value={k}>{`${k} — ${c.nom.split(" ")[0]}`}</option>)}</select>
          <button type="button" className="m3d-calculer" onClick={calculer} title="Calcul linéaire (Ctrl+Entrée)"><Icone d={I.calcul} />Calculer</button>
          {outilV("optimiser", "Optimiser les profilés", false, lancerOptim)}
          {outilV("projet", "Données du projet", service === "projet", () => setService("projet"))}
          {outilV("plein", plein ? "Réduire" : "Plein écran", plein, () => setPlein(p => !p))}
        </div>
      </header>

      <div className="m3d-espace">
        <nav className="m3d-saisie" aria-label="Panneau de saisie">
          <div className="m3d-volet-titre">Panneau de saisie</div>
          <div className="m3d-filtres">
            <select aria-label="Station de travail" value={station} onChange={e => setStation(e.target.value)}>{Object.entries(STATIONS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            <input aria-label="Filtrer les commandes" placeholder="Filtrer…" value={filtre} onChange={e => setFiltre(e.target.value)} />
          </div>
          {categoriesVues.map(c => <section key={c.id} className="m3d-cat">
            <button type="button" className="m3d-cat-titre" aria-expanded={!replies[c.id]} onClick={() => setReplies(r => ({ ...r, [c.id]: !r[c.id] }))}><span className="m3d-chevron">{replies[c.id] ? "▸" : "▾"}</span>{c.nom}</button>
            {!replies[c.id] && <ul>{c.cmds.map(x => <li key={x.id}><button type="button" className={`m3d-cmd${x.actif ? " actif" : ""}`} onClick={x.fn}>
              <Icone d={I[x.ic] ?? I.barre} /><span>{x.nom}</span>{x.rac ? <kbd>{x.rac}</kbd> : x.n !== undefined ? <em>{x.n}</em> : null}</button></li>)}</ul>}
          </section>)}
        </nav>

        <div className="m3d-centre">
          <div className="m3d-vue" ref={vueRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onContextMenu={e => e.preventDefault()}
            onPointerLeave={() => setSurvol(null)} tabIndex={0} aria-label="Vue 3D du modèle" data-outil={outil}>
            {rect && <div className={`m3d-rect ${rect.x1 >= rect.x0 ? "fenetre" : "capture"}`} style={{ left: Math.min(rect.x0, rect.x1), top: Math.min(rect.y0, rect.y1), width: Math.abs(rect.x1 - rect.x0), height: Math.abs(rect.y1 - rect.y0) }} />}
            <div className="m3d-titre-res">{resOk && affichage === "taux" ? `Vérification EN 1993-1-1 — enveloppe des combinaisons — taux maximal ${fmt(res.tauxMax * 100, 0)} %`
              : resOk && affichage !== "modele" ? legende : `Cas actif : ${CAS[casActif].nom}`}</div>
            {survol?.type === "p" && survol.accroche && <div className="m3d-infobulle">{`${NOMS_ACC[survol.accroche] ?? ""} (${f2(survol.p.x)} ; ${f2(survol.p.y)} ; ${f2(survol.p.z)})`}</div>}
            {survol && (survol.type === "b" || survol.type === "n") && <div className="m3d-infobulle">{survol.type === "b"
              ? `B${survol.k + 1} · ${nomSection(modele.barres[survol.k]?.section)} · ${modele.barres[survol.k]?.groupe ?? ""}${resOk ? ` · ${fmt(res.verifs[survol.k]?.taux * 100, 0)} %` : ""}`
              : `N${survol.k + 1} (${f2(modele.noeuds[survol.k]?.x)} ; ${f2(modele.noeuds[survol.k]?.y)} ; ${f2(modele.noeuds[survol.k]?.z)}) · ${(APPUIS[modele.noeuds[survol.k]?.appui] ?? APPUIS.libre).nom}`}</div>}
            <div className="m3d-flot m3d-flot-v" role="toolbar" aria-label="Outils de saisie" onPointerDown={e => e.stopPropagation()}>
              {outilV("select", "Sélection (Échap)", outil === "select", () => choisirOutil("select"))}
              {outilV(ICONE_TYPE[typeEl], `Dessiner : ${ELEMENTS[typeEl].nom}`, outil === "barre", () => choisirType(typeEl))}
              {outilV("noeud", "Nœud", outil === "noeud", () => choisirOutil("noeud"))}
              {outilV("appui", "Appui", outil === "appui", () => choisirOutil("appui"))}
              {outilV("panneau", "Panneau de charge", outil === "panneau", () => outilPanneau())}
              {outilV("silo", "Silo (produit stocké)", outil === "silo", outilSilo)}
              {outilV("charge", "Charge", outil === "charge", () => choisirOutil("charge"))}
              {outilV("supprimer", "Supprimer (Suppr)", outil === "supprimer", () => (sel.b.length || sel.n.length ? supprimer(sel.n, sel.b) : choisirOutil("supprimer")))}
              <span className="m3d-sep-h" />
              {outilV("deplacer", "Déplacer (Ctrl+M)", outil === "deplacer", () => outilEdition("deplacer"))}
              {outilV("copier", "Copier (Ctrl+D)", outil === "copier", () => outilEdition("copier"))}
              {outilV("miroir", "Miroir", outil === "miroir", () => outilEdition("miroir"))}
              {outilV("rotation", "Rotation", outil === "rotation", () => outilEdition("rotation"))}
              {outilV("prolonger", "Prolonger jusqu'à une barre", outil === "prolonger", () => outilEdition("prolonger"))}
              {outilV("fusionner", "Fusionner les nœuds confondus", false, fusionner)}
            </div>
            <div className="m3d-flot m3d-flot-h" role="toolbar" aria-label="Vue" onPointerDown={e => e.stopPropagation()}>
              {outilV("ajuster", "Ajuster", false, () => moteur.current?.vue(null, modele))}{outilV("iso", "Vue 3D", false, () => moteur.current?.vue("iso", modele))}
              {outilV("face", "Face", false, () => moteur.current?.vue("face", modele))}{outilV("cote", "Côté", false, () => moteur.current?.vue("droite", modele))}
              {outilV("dessus", "Dessus", false, () => moteur.current?.vue("dessus", modele))}
              <span className="m3d-sep" />
              {outilV(rendu === "volume" ? "rendu" : "filaire", rendu === "volume" ? "Rendu volumique (basculer en filaire)" : "Rendu filaire (basculer en volumique)", false, () => setRendu(r => (r === "volume" ? "filaire" : "volume")))}
              {outilV("image", "Image de la vue", false, capture)}
            </div>
          </div>
          <div className="m3d-commande">
            <div className="m3d-journal" aria-live="polite">{journal.slice(-3).map((l, i) => <div key={i}>{l}</div>)}</div>
            <form onSubmit={e => { e.preventDefault(); executer(); }}>
              <label htmlFor="m3d-cmd">{invite}</label>
              <input id="m3d-cmd" ref={refCmd} value={cmd} onChange={e => setCmd(e.target.value)} autoComplete="off" spellCheck={false} placeholder="ex. 0 ; 0 ; 4   ou   @6 ; 0 ; 0" />
            </form>
            <div className="m3d-pied-etat">
              <div className="m3d-etat">{modele.noeuds.length} nœuds · {modele.barres.length} barres{resOk ? ` · masse ${fmt(res.masse / 1000, 2)} t` : ""}
                {sel.b.length + sel.n.length > 0 ? ` · sélection : ${sel.b.length} barre(s), ${sel.n.length} nœud(s)` : ""}</div>
              <div className="m3d-barre-acc" role="toolbar" aria-label="Accrochage">
                <button type="button" className={`m3d-acc-tete${acc.actif ? " actif" : ""}`} aria-pressed={acc.actif} title="Accrochage (F3)" onClick={() => setAcc(a => ({ ...a, actif: !a.actif }))}><Icone d={I.aimant} /></button>
                {[["noeud", "Nœud"], ["grille", "Grille"], ["milieu", "Milieu"], ["division", "1/3 · 1/4"], ["intersection", "Intersection"], ["proche", "Sur barre"]].map(([k, t]) =>
                  <button type="button" key={k} className={`m3d-acc${acc[k] && acc.actif ? " actif" : ""}`} disabled={!acc.actif} aria-pressed={acc[k]} onClick={() => setAcc(a => ({ ...a, [k]: !a[k] }))}>{t}</button>)}
                <button type="button" className={`m3d-acc${acc.ortho ? " actif" : ""}`} aria-pressed={acc.ortho} title="Mode orthogonal (F8)" onClick={() => setAcc(a => ({ ...a, ortho: !a.ortho }))}><Icone d={I.ortho} />Ortho</button>
              </div>
            </div>
          </div>
        </div>

        <aside className="m3d-proprietes" aria-label="Propriétés">
          <div className="m3d-volet-titre">{TITRES[service] ?? "Propriétés"}{service !== "projet" && <button type="button" className="m3d-fermer" title="Données du projet" aria-label="Revenir aux données du projet" onClick={() => setService("projet")}>×</button>}</div>
          <div className="m3d-corps">{proprietes}</div>
        </aside>
      </div>
      <div className="note"><strong>À vérifier :</strong> calcul élastique linéaire au premier ordre (pas d'effets P-Δ ni d'imperfections globales, §5.2 et §5.3 de l'EN 1993-1-1 :
        vérifier α<sub>cr</sub> ≥ 10 ou majorer les efforts) ; nœuds rigides sauf rotules déclarées ; barres vérifiées par le critère linéaire de section (§6.2.1(7))
        et l'interaction de l'annexe B avec C<sub>m</sub> = 1 (prudent) ; longueurs de flambement et de déversement égales à k × longueur de barre ; M<sub>cr</sub> avec C<sub>1</sub> = 1 ;
        classe 4 vérifiée sur la section brute ; combinaisons 6.10 avec ψ<sub>0</sub> de la catégorie A/B ; béton et bois : efforts et flèches seulement. Limites de flèche par type d'élément (poutres et solives L/250, pannes et arbalétriers L/200, lisses L/150) à confirmer ; contreventements comptés en traction et en compression ; pannes et lisses sans maintien apporté par la couverture ou le bardage ; panneaux de charge répartis à une direction par largeurs d'influence (« deux directions » : moitié par sens, approché), sans effet diaphragme ; cornières, plats, ronds et carrés pleins, ébauches vérifiés en élastique (flambement sur l'axe faible, sans déversement). Profilés représentés sans congés de laminage.</div>
    </div>
  );
}
