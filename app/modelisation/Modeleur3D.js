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
import { TYPES_PANNEAU, panneau, avecPanneaux, appuisPanneau, geometriePanneau } from "../../lib/modele3d/panneaux.js";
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
};
const Icone = ({ d }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
function Bouton({ icone, texte, actif, onClick, titre, accent }) {
  return <button type="button" className={`m3d-outil${actif ? " actif" : ""}${accent ? " accent" : ""}`} title={titre ?? texte} onClick={onClick}><Icone d={I[icone]} /><span>{texte}</span></button>;
}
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
  const [casActif, setCasActif] = useState("G");
  const [service, setService] = useState("barres");
  const [rendu, setRendu] = useState("volume");
  const [plein, setPlein] = useState(false);
  const [optim, setOptim] = useState(null);
  const [legende, setLegende] = useState("");
  const [journal, setJournal] = useState(["Saisie libre : définissez la grille d'axes, choisissez un type d'élément (poteau, poutre, solive, panne, lisse, arbalétrier, contreventement…) puis cliquez sur la grille. Clic droit glissé pour tourner, clic milieu pour déplacer, molette pour zoomer."]);
  const [cmd, setCmd] = useState("");
  const [ouverts, setOuverts] = useState({ structure: true, charges: true, resultats: true });
  const vueRef = useRef(null), moteur = useRef(null), glisse = useRef(null), refCmd = useRef(null);

  const [gx, setGx] = useState("6 6"), [gy, setGy] = useState("5"), [gz, setGz] = useState("4");
  const [secB, setSecB] = useState("IPE 300"), [matB, setMatB] = useState("S235"), [famB, setFamB] = useState("IPE");
  const [rectB, setRectB] = useState({ b: "300", h: "500" }), [typeSec, setTypeSec] = useState("profil");
  const [appuiT, setAppuiT] = useState("encastre");
  const [typeEl, setTypeEl] = useState("poteau");
  const [typePan, setTypePan] = useState("dalle"), [selPan, setSelPan] = useState(null), [ptsPan, setPtsPan] = useState([]);
  const [nivPan, setNivPan] = useState("");
  const [qv, setQv] = useState("-10"), [qdir, setQdir] = useState("Z"), [larg, setLarg] = useState("");
  const [F, setF] = useState({ x: "0", y: "0", z: "-20" });
  const [nDiv, setNDiv] = useState("2");
  const [copie, setCopie] = useState({ dx: "0", dy: "0", dz: "4", n: "1" });
  const [gen, setGen] = useState({ poteau: "HEB 200", poutreX: "IPE 300", poutreY: "IPE 240", g: "3", q: "2.5", s: "0.45", w: "0.6" });

  useVue3D("modele-3d", { nb: modele.barres.length });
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
    E.legende = ""; E.maj({ modele: modeleAff, res, affichage, combo, echelle, casActif, niveau, rendu, sel, survol, depart, outil, selPan }); setLegende(E.legende || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modeleAff, res, affichage, combo, echelle, casActif, niveau, rendu, selPan]);
  useEffect(() => { const E = moteur.current; if (E?.o) { E.o = { ...E.o, sel }; E.majSelection(sel, survol); } }, [sel, survol]);
  useEffect(() => { const E = moteur.current; if (E?.o) { E.o = { ...E.o, survol, depart, outil }; E.majAide({ survol, depart, outil, modele }); } }, [survol, depart, outil, modele]);
  useEffect(() => { const t = setTimeout(() => moteur.current?.redimensionner(), 40); return () => clearTimeout(t); }, [plein]);

  const pointsGrille = useMemo(() => {
    const g = modele.grille ?? { x: [0], y: [0], z: [0] }, pts = [];
    for (const z of niveau === "tous" ? g.z : [+niveau]) for (const y of g.y) for (const x of g.x) pts.push({ x, y, z });
    return pts;
  }, [modele.grille, niveau]);

  // ---------- recherche sous le curseur ----------
  const distSeg = (P, A, B) => { const dx = B.X - A.X, dy = B.Y - A.Y, l2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((P.X - A.X) * dx + (P.Y - A.Y) * dy) / l2)); return Math.hypot(P.X - A.X - t * dx, P.Y - A.Y - t * dy); };
  const chercher = (m, types) => {
    const E = moteur.current; if (!E) return null;
    let best = null;
    if (types.includes("n")) modele.noeuds.forEach((n, k) => { const q = E.ecran(n), d = Math.hypot(q.X - m.X, q.Y - m.Y); if (d < 10 && (!best || d < best.d)) best = { type: "n", k, d }; });
    if (best) return best;
    if (types.includes("b")) {
      if (rendu === "volume") { const k = E.rayon(m.X, m.Y); if (k !== null) return { type: "b", k, d: 0 }; }
      modele.barres.forEach((b, k) => { const d = distSeg(m, E.ecran(modele.noeuds[b.i]), E.ecran(modele.noeuds[b.j])); if (d < 7 && (!best || d < best.d)) best = { type: "b", k, d }; });
    }
    if (best) return best;
    // accrochage sur les barres : milieu, tiers, quarts (le nœud créé ne coupe pas la barre)
    if (types.includes("p")) modele.barres.forEach(b => {
      const A = modele.noeuds[b.i], B = modele.noeuds[b.j];
      for (const [t, nom] of [[1 / 2, "milieu"], [1 / 3, "tiers"], [2 / 3, "tiers"], [1 / 4, "quart"], [3 / 4, "quart"]]) {
        const p = { x: A.x + t * (B.x - A.x), y: A.y + t * (B.y - A.y), z: A.z + t * (B.z - A.z) }, q = E.ecran(p), d = Math.hypot(q.X - m.X, q.Y - m.Y);
        if (d < 12 && (!best || d < best.d)) best = { type: "p", p, d, accroche: nom };
      }
    });
    if (best) return best;
    if (types.includes("p")) pointsGrille.forEach(p => { const q = E.ecran(p), d = Math.hypot(q.X - m.X, q.Y - m.Y); if (d < 15 && (!best || d < best.d)) best = { type: "p", p, d }; });
    return best;
  };
  const typesOutil = { panneau: ["n", "p"], select: ["n", "b"], barre: ["n", "p"], noeud: ["n", "p"], appui: ["n"], charge: ["n", "b"], supprimer: ["n", "b"] };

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
    if (e.button !== 0) return;
    const m = pos(e), E = moteur.current;
    const c = E?.cubeEn(m.X, m.Y);
    if (c) { if (c !== "cube") E.vue(c, modele); return; }
    const h = chercher(m, typesOutil[outil]);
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
    const h = chercher(m, typesOutil[outil]);
    setSurvol(s => { const n = h ? { type: h.type, k: h.k, p: h.p } : null; return JSON.stringify(n) === JSON.stringify(s) ? s : n; });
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
    if (e.key === "Escape") { setPtsPan([]); setDepart(null); setRect(null); setSel({ n: [], b: [] }); if (outil !== "select") { setOutil("select"); dire("Commande terminée."); } return; }
    if (dansChamp) return;
    if (e.key === "Delete" && (sel.n.length || sel.b.length) && !(e.target === refCmd.current && cmd)) { e.preventDefault(); supprimer(sel.n, sel.b); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); annuler(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); retablir(); }
  };

  // ---------- ligne de commande ----------
  const invite = outil === "barre" ? (depart ? "Point final (x ; y ; z, ou @dx ; dy ; dz relatif) — Échap pour terminer :" : (typeEl === "poteau" ? "Poteau : cliquez un point de la grille (descend au niveau inférieur) ou tapez le pied (x ; y ; z) :" : `${ELEMENTS[typeEl].nom} : point de départ (x ; y ; z) :`))
    : outil === "noeud" ? "Position du nœud (x ; y ; z) :" : outil === "appui" ? `Cliquez les nœuds à munir d'un appui « ${APPUIS[appuiT].nom} » :`
      : outil === "charge" ? `Cas ${casActif} : cliquez une barre (charge répartie) ou un nœud (force) :` : outil === "supprimer" ? "Cliquez l'élément à supprimer :"
        : outil === "panneau" ? `${TYPES_PANNEAU[typePan].nom} : ${ptsPan.length ? "point suivant" : "premier coin"} (clic ou x ; y ; z) — Échap pour annuler :`
        : "Commande (dalle, couverture, bardage, poteau, poutre, solive, panne, lisse, arbaletrier, contreventement, treillis, noeud, appui, charge, calculer, optimiser) :";
  const executer = () => {
    const t = cmd.trim(); setCmd(""); if (!t) return;
    dire(`> ${t}`);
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
    if (outil === "panneau") { pointPanneau(p); return; }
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

  // ---------- arborescence ----------
  const item = (id, texte, n, onClick, nv = 1) => (
    <li key={id}><button type="button" className={`m3d-arbre-item${service === id || (id.startsWith("cas-") && service === "charges" && id === `cas-${casActif}`) ? " actif" : ""}`} style={{ paddingLeft: 8 + nv * 14 }} onClick={onClick ?? (() => setService(id))}>
      <span>{texte}</span>{n !== undefined && <em>{n}</em>}</button></li>
  );
  const dossier = (id, texte, enfants) => (
    <li key={id}><button type="button" className="m3d-arbre-dossier" onClick={() => setOuverts(o => ({ ...o, [id]: !o[id] }))} aria-expanded={!!ouverts[id]}>
      <span className="m3d-chevron">{ouverts[id] ? "▾" : "▸"}</span>{texte}</button>{ouverts[id] && <ul>{enfants}</ul>}</li>
  );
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
      {[["g", "G plancher (kN/m²)"], ["q", "Q plancher (kN/m²)"], ["s", "Neige (kN/m²)"], ["w", "Vent façade (kN/m²)"]].map(([k, t]) => champ(`m3d-gen-${k}`, t, gen[k], v => setGen({ ...gen, [k]: v })))}
    </div>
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
          {Object.keys(CAS).map(c => { const v = P.charges?.[c] ?? { q: "", dir: c === "W" ? "n" : "grav" }; return <tr key={c}><th>{c}</th>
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
  else if (service === "fichier") proprietes = <>
    <h3>Fichier</h3>
    <div className="m3d-boutons"><button type="button" className="copy" onClick={exporter}>Enregistrer (JSON)</button><label className="copy m3d-import">Ouvrir…<input type="file" accept="application/json,.json" onChange={importer} hidden /></label></div>
    <button type="button" className="copy" onClick={capture}>Image de la vue (PNG)</button>
    <button type="button" className="copy" onClick={exemple}>Charger le modèle d'exemple</button>
    <div className="hint">Le modèle est aussi conservé automatiquement dans ce navigateur.</div>
  </>;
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

  return (
    <div className={`m3d${plein ? " plein" : ""}`} onKeyDown={onKey}>
      <div className="m3d-ruban" role="toolbar" aria-label="Ruban d'outils">
        <div className="m3d-bloc"><div className="m3d-bloc-boutons">
          <Bouton icone="nouveau" texte="Nouveau" onClick={nouveau} /><Bouton icone="enregistrer" texte="Fichier" onClick={() => setService("fichier")} />
          <Bouton icone="annuler" texte="Annuler" titre="Annuler (Ctrl+Z)" onClick={annuler} /><Bouton icone="retablir" texte="Rétablir" titre="Rétablir (Ctrl+Y)" onClick={retablir} />
        </div><div className="m3d-bloc-titre">Projet</div></div>
        <div className="m3d-bloc"><div className="m3d-bloc-boutons">
          <Bouton icone="select" texte="Sélection" actif={outil === "select"} onClick={() => choisirOutil("select")} />
          <div className="m3d-casrapide"><label htmlFor="m3d-type">Élément</label><select id="m3d-type" value={typeEl} onChange={e => choisirType(e.target.value)}>{Object.entries(ELEMENTS).map(([k, e]) => <option key={k} value={k}>{e.nom}</option>)}</select></div>
          <Bouton icone="barre" texte="Dessiner" actif={outil === "barre"} titre="Dessine l'élément choisi : cliquez deux points de la grille ou tapez les coordonnées" onClick={() => choisirType(typeEl)} />
          <Bouton icone="noeud" texte="Nœud" actif={outil === "noeud"} onClick={() => choisirOutil("noeud")} />
          <Bouton icone="appui" texte="Appui" actif={outil === "appui"} onClick={() => choisirOutil("appui")} />
          <Bouton icone="supprimer" texte="Supprimer" actif={outil === "supprimer"} titre="Supprime la sélection, sinon outil Supprimer" onClick={() => (sel.b.length || sel.n.length ? supprimer(sel.n, sel.b) : choisirOutil("supprimer"))} />
        </div><div className="m3d-bloc-titre">Structure</div></div>
        <div className="m3d-bloc"><div className="m3d-bloc-boutons">
          <div className="m3d-casrapide"><label htmlFor="m3d-casr">Cas actif</label><select id="m3d-casr" value={casActif} onChange={e => setCasActif(e.target.value)}>{Object.keys(CAS).map(k => <option key={k}>{k}</option>)}</select></div>
          <Bouton icone="panneau" texte="Panneau" actif={outil === "panneau"} titre="Panneau de charge : dalle, couverture ou bardage, avec sens porteur" onClick={() => outilPanneau()} />
          <Bouton icone="charge" texte="Charge" actif={outil === "charge"} onClick={() => choisirOutil("charge")} />
        </div><div className="m3d-bloc-titre">Charges</div></div>
        <div className="m3d-bloc"><div className="m3d-bloc-boutons">
          <Bouton icone="calcul" texte="Calculer" accent onClick={calculer} /><Bouton icone="optimiser" texte="Optimiser" onClick={lancerOptim} />
        </div><div className="m3d-bloc-titre">Calcul</div></div>
        <div className="m3d-bloc"><div className="m3d-bloc-boutons">
          <Bouton icone="ajuster" texte="Ajuster" onClick={() => moteur.current?.vue(null, modele)} /><Bouton icone="iso" texte="3D" onClick={() => moteur.current?.vue("iso", modele)} />
          <Bouton icone="face" texte="Face" onClick={() => moteur.current?.vue("face", modele)} /><Bouton icone="cote" texte="Côté" onClick={() => moteur.current?.vue("droite", modele)} />
          <Bouton icone="dessus" texte="Dessus" onClick={() => moteur.current?.vue("dessus", modele)} />
          <Bouton icone={rendu === "volume" ? "rendu" : "filaire"} texte={rendu === "volume" ? "Volumique" : "Filaire"} titre="Basculer entre rendu volumique et filaire" onClick={() => setRendu(r => (r === "volume" ? "filaire" : "volume"))} />
          <Bouton icone="plein" texte={plein ? "Réduire" : "Plein écran"} onClick={() => setPlein(p => !p)} />
        </div><div className="m3d-bloc-titre">Vue</div></div>
      </div>

      <div className="m3d-espace">
        <nav className="m3d-arbre" aria-label="Arborescence du projet">
          <div className="m3d-volet-titre">Arborescence</div>
          <ul>
            {dossier("structure", "Structure", [
              item("grille", "Grille d'axes", `${modele.grille?.x?.length ?? 0}×${modele.grille?.y?.length ?? 0}×${modele.grille?.z?.length ?? 0}`),
              item("barres", "Barres", modele.barres.length),
              ...Object.entries(ELEMENTS).map(([t, e]) => item(`type-${t}`, e.nom, modele.barres.filter(b => (b.type ?? "autre") === t).length || undefined, () => choisirType(t), 2)),
              item("noeuds", "Nœuds et appuis", `${modele.noeuds.length} / ${nbAppuis}`),
              item("generateur", "Générateur d'ossature (option)"),
            ])}
            {dossier("charges", "Charges", [
              item("panneaux", "Panneaux (dalles, couverture, bardage)", modele.panneaux?.length || undefined),
              ...Object.keys(CAS).map(k => item(`cas-${k}`, `Cas ${k} — ${CAS[k].nom.split(" ")[0]}`, nbCharges(k), () => { setCasActif(k); setService("charges"); })),
              item("combinaisons", "Combinaisons", combinaisons(presents).length),
            ])}
            <li><button type="button" className="m3d-arbre-dossier m3d-arbre-calcul" onClick={calculer}><span className="m3d-chevron">▶</span>Calcul linéaire</button></li>
            {dossier("resultats", "Résultats", [
              item("res-taux", "Vérification acier", undefined, () => { setService("resultats"); setAffichage("taux"); }),
              item("res-def", "Déformée", undefined, () => { setService("resultats"); setAffichage("deformee"); }),
              item("res-ef", "Efforts internes", undefined, () => { setService("resultats"); setAffichage("My"); }),
              item("reactions", "Réactions"),
              item("optimisation", "Optimisation"),
            ])}
            {item("fichier", "Fichier", undefined, undefined, 0)}
          </ul>
        </nav>

        <div className="m3d-centre">
          <div className="m3d-vue" ref={vueRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onContextMenu={e => e.preventDefault()}
            onPointerLeave={() => setSurvol(null)} tabIndex={0} aria-label="Vue 3D du modèle" data-outil={outil}>
            {rect && <div className={`m3d-rect ${rect.x1 >= rect.x0 ? "fenetre" : "capture"}`} style={{ left: Math.min(rect.x0, rect.x1), top: Math.min(rect.y0, rect.y1), width: Math.abs(rect.x1 - rect.x0), height: Math.abs(rect.y1 - rect.y0) }} />}
            <div className="m3d-titre-res">{resOk && affichage === "taux" ? `Vérification EN 1993-1-1 — enveloppe des combinaisons — taux maximal ${fmt(res.tauxMax * 100, 0)} %`
              : resOk && affichage !== "modele" ? legende : `Cas actif : ${CAS[casActif].nom}`}</div>
            {survol?.type === "p" && survol.accroche && <div className="m3d-infobulle">{`${survol.accroche === "milieu" ? "Milieu" : survol.accroche === "tiers" ? "Tiers" : "Quart"} de barre (${f2(survol.p.x)} ; ${f2(survol.p.y)} ; ${f2(survol.p.z)})`}</div>}
            {survol && (survol.type === "b" || survol.type === "n") && <div className="m3d-infobulle">{survol.type === "b"
              ? `B${survol.k + 1} · ${nomSection(modele.barres[survol.k]?.section)} · ${modele.barres[survol.k]?.groupe ?? ""}${resOk ? ` · ${fmt(res.verifs[survol.k]?.taux * 100, 0)} %` : ""}`
              : `N${survol.k + 1} (${f2(modele.noeuds[survol.k]?.x)} ; ${f2(modele.noeuds[survol.k]?.y)} ; ${f2(modele.noeuds[survol.k]?.z)}) · ${(APPUIS[modele.noeuds[survol.k]?.appui] ?? APPUIS.libre).nom}`}</div>}
          </div>
          <div className="m3d-commande">
            <div className="m3d-journal" aria-live="polite">{journal.slice(-3).map((l, i) => <div key={i}>{l}</div>)}</div>
            <form onSubmit={e => { e.preventDefault(); executer(); }}>
              <label htmlFor="m3d-cmd">{invite}</label>
              <input id="m3d-cmd" ref={refCmd} value={cmd} onChange={e => setCmd(e.target.value)} autoComplete="off" spellCheck={false} placeholder="ex. 0 ; 0 ; 4   ou   @6 ; 0 ; 0" />
            </form>
            <div className="m3d-etat">{modele.noeuds.length} nœuds · {modele.barres.length} barres{resOk ? ` · masse ${fmt(res.masse / 1000, 2)} t` : ""}
              {sel.b.length + sel.n.length > 0 ? ` · sélection : ${sel.b.length} barre(s), ${sel.n.length} nœud(s)` : ""}</div>
          </div>
        </div>

        <aside className="m3d-proprietes" aria-label="Propriétés">
          <div className="m3d-volet-titre">Propriétés</div>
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
