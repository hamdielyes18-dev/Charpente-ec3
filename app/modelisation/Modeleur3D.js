"use client";

// Modeleur 3D : grille d'axes X, Y, Z, saisie à la souris des nœuds, barres, appuis et charges, calcul linéaire (lib/modele3d),
// vérifications EC3 des barres en acier, flèches, optimisation des profilés. Rendu sur canevas 2D en projection orthographique.
// Souris : clic gauche = outil actif ; glisser (clic droit ou Alt + gauche) = orbite ; molette = zoom ; glisser (clic milieu
// ou Maj + gauche) = déplacement. Clavier : Suppr, Ctrl+Z / Ctrl+Y, Échap.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fmt } from "../../lib/format.js";
import { analyser, optimiser, diagramme, modeleBatiment, lireTravees, coordonnees, MATERIAUX, APPUIS, CAS, PROFIL, familleSection, vecteurAppui } from "../../lib/modele3d/modele.js";
import { SECTIONS } from "../../lib/ec3/tubes.js";
import { flecheEn } from "../../lib/modele3d/solveur.js";
import { Verdict } from "../calculs/commun/Resultats.js";
import { useVue3D } from "../vue3d-donnees.js";

const CLE = "m3d-modele-v1";
const FAMILLES = [...new Set(SECTIONS.map(familleSection))];
const LETTRES = i => (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + i % 26));
const f2 = x => fmt(x, 2);
const cloner = m => JSON.parse(JSON.stringify(m));
const OUTILS = [
  ["select", "Sélection", "Clic : sélectionner une barre ou un nœud (Maj : ajouter). Glisser : sélection par rectangle."],
  ["barre", "Barre", "Cliquez deux points de la grille : la barre est créée, enchaînez depuis son extrémité (Échap pour arrêter)."],
  ["noeud", "Nœud", "Cliquez un point de la grille pour créer un nœud."],
  ["appui", "Appui", "Cliquez un nœud pour lui donner l'appui choisi dans le panneau."],
  ["charge", "Charge", "Cliquez une barre (charge répartie) ou un nœud (force) : valeurs du panneau Charges, cas actif."],
  ["supprimer", "Supprimer", "Cliquez une barre ou un nœud pour le supprimer."],
];
const AFFICHAGES = [["modele", "Modèle"], ["deformee", "Déformée"], ["N", "N"], ["Vz", "Vz"], ["My", "My"], ["Mz", "Mz"], ["taux", "Taux"]];

function couleurTaux(t) {
  if (!(t >= 0)) return "#64748b";
  const c = Math.min(t, 1.2) / 1.2;
  if (t > 1) return "#dc2626";
  const r = Math.round(40 + 200 * c), g = Math.round(170 - 40 * c);
  return `rgb(${r},${g},60)`;
}

// ---------- projection orthographique ----------
function projeter(p, v, W, H) {
  const px = p.x - v.cx, py = p.y - v.cy, pz = p.z - v.cz;
  const ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el);
  const x1 = ca * px + sa * py, y1 = -sa * px + ca * py;
  const sy = pz * ce + y1 * se, prof = y1 * ce - pz * se;
  return { X: W / 2 + v.panX + v.zoom * x1, Y: H / 2 + v.panY - v.zoom * sy, prof };
}
const distSeg = (P, A, B) => {
  const dx = B.X - A.X, dy = B.Y - A.Y, l2 = dx * dx + dy * dy || 1e-9;
  const t = Math.max(0, Math.min(1, ((P.X - A.X) * dx + (P.Y - A.Y) * dy) / l2));
  return Math.hypot(P.X - A.X - t * dx, P.Y - A.Y - t * dy);
};

function modeleDepart() {
  return modeleBatiment({ tx: [6, 6], ty: [5], tz: [4] });
}

export default function Modeleur3D() {
  const [modele, setModeleBrut] = useState(modeleDepart);
  const histo = useRef({ arriere: [], avant: [] });
  const [outil, setOutil] = useState("select");
  const [sel, setSel] = useState({ n: [], b: [] });
  const [vue, setVue] = useState({ az: -0.62, el: 0.42, zoom: 30, cx: 6, cy: 2.5, cz: 2, panX: 0, panY: 0 });
  const [survol, setSurvol] = useState(null);           // { type: "n" | "b" | "p", k, p }
  const [depart, setDepart] = useState(null);           // point de départ d'une barre en cours
  const [rect, setRect] = useState(null);               // rectangle de sélection
  const [res, setRes] = useState(null);
  const [affichage, setAffichage] = useState("modele");
  const [combo, setCombo] = useState(0);
  const [echelle, setEchelle] = useState(1);
  const [niveau, setNiveau] = useState("tous");
  const [casActif, setCasActif] = useState("G");
  const [panneau, setPanneau] = useState("grille");
  const [message, setMessage] = useState("");
  const [optim, setOptim] = useState(null);
  const canvas = useRef(null), boite = useRef(null), [taille, setTaille] = useState({ W: 900, H: 560 });
  const glisse = useRef(null);

  // saisies des panneaux
  const [gx, setGx] = useState("6 6"), [gy, setGy] = useState("5"), [gz, setGz] = useState("4");
  const [secB, setSecB] = useState("IPE 300"), [matB, setMatB] = useState("S235"), [famB, setFamB] = useState("IPE");
  const [rectB, setRectB] = useState({ b: "300", h: "500" }), [typeSec, setTypeSec] = useState("profil");
  const [appuiT, setAppuiT] = useState("encastre");
  const [qv, setQv] = useState("-10"), [qdir, setQdir] = useState("Z"), [larg, setLarg] = useState("");
  const [F, setF] = useState({ x: "0", y: "0", z: "-20" });
  const [copie, setCopie] = useState({ dx: "0", dy: "0", dz: "4", n: "1" });
  const [gen, setGen] = useState({ poteau: "HEB 200", poutreX: "IPE 300", poutreY: "IPE 240", g: "3", q: "2.5", s: "0.45", w: "0.6" });

  useVue3D("modele-3d", { nb: modele.barres.length });

  // modification du modèle (avec annulation) : les résultats deviennent obsolètes
  const setModele = useCallback((f, garderRes = false) => {
    setModeleBrut(m => {
      const n = typeof f === "function" ? f(cloner(m)) : f;
      if (n === m) return m;
      histo.current.arriere.push(JSON.stringify(m)); if (histo.current.arriere.length > 60) histo.current.arriere.shift();
      histo.current.avant = [];
      return n;
    });
    if (!garderRes) { setRes(null); setOptim(null); }
  }, []);
  const annuler = () => { const h = histo.current; if (!h.arriere.length) return; h.avant.push(JSON.stringify(modele)); setModeleBrut(JSON.parse(h.arriere.pop())); setRes(null); setSel({ n: [], b: [] }); };
  const retablir = () => { const h = histo.current; if (!h.avant.length) return; h.arriere.push(JSON.stringify(modele)); setModeleBrut(JSON.parse(h.avant.pop())); setRes(null); setSel({ n: [], b: [] }); };

  // sauvegarde locale
  useEffect(() => {
    try { const s = localStorage.getItem(CLE); if (s) { const m = JSON.parse(s); if (m?.noeuds && m?.barres) { setModeleBrut(m); ajuster(m); return; } } } catch { /* rien */ }
    ajuster(modele);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { try { localStorage.setItem(CLE, JSON.stringify(modele)); } catch { /* rien */ } }, [modele]);

  // taille du canevas
  useEffect(() => {
    const el = boite.current; if (!el) return;
    const ro = new ResizeObserver(() => setTaille({ W: Math.max(320, el.clientWidth), H: Math.max(360, Math.min(680, Math.round(el.clientWidth * 0.62))) }));
    ro.observe(el); return () => ro.disconnect();
  }, []);

  const pointsGrille = useMemo(() => {
    const g = modele.grille ?? { x: [0], y: [0], z: [0] }, pts = [];
    const zs = niveau === "tous" ? g.z : [+niveau];
    for (const z of zs) for (const y of g.y) for (const x of g.x) pts.push({ x, y, z });
    return pts;
  }, [modele.grille, niveau]);

  function ajuster(m = modele, v0 = vue) {
    const pts = [...m.noeuds, ...(m.grille ? [{ x: Math.min(...m.grille.x), y: Math.min(...m.grille.y), z: Math.min(...m.grille.z) }, { x: Math.max(...m.grille.x), y: Math.max(...m.grille.y), z: Math.max(...m.grille.z) }] : [])];
    if (!pts.length) return;
    const mn = k => Math.min(...pts.map(p => p[k])), mx = k => Math.max(...pts.map(p => p[k]));
    const c = { cx: (mn("x") + mx("x")) / 2, cy: (mn("y") + mx("y")) / 2, cz: (mn("z") + mx("z")) / 2 };
    const D = Math.max(Math.hypot(mx("x") - mn("x"), mx("y") - mn("y"), mx("z") - mn("z")), 1);
    const el = boite.current, W = el?.clientWidth ?? 900, H = Math.min(680, W * 0.62);
    setVue({ ...v0, ...c, zoom: 0.8 * Math.min(W, H) / D, panX: 0, panY: 0 });
  }
  const vueType = t => {
    const o = { iso: [-0.62, 0.42], xz: [0, 0], yz: [-Math.PI / 2, 0], xy: [0, Math.PI / 2 - 1e-4] }[t];
    ajuster(modele, { ...vue, az: o[0], el: o[1] });
  };

  // ---------- résultats d'affichage ----------
  const comboCourant = res && !res.erreur ? res.combos[Math.min(combo, res.combos.length - 1)] : null;

  // ---------- dessin ----------
  useEffect(() => {
    const cv = canvas.current; if (!cv) return;
    const { W, H } = taille, dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#f7f9fc"; ctx.fillRect(0, 0, W, H);
    const P = p => projeter(p, vue, W, H);
    const g = modele.grille;
    // grille
    if (g) {
      ctx.lineWidth = 1;
      for (const z of g.z) {
        const actif = niveau === "tous" || +niveau === z;
        ctx.strokeStyle = actif ? "rgba(31,95,168,.28)" : "rgba(31,95,168,.08)"; ctx.setLineDash([5, 4]);
        for (const x of g.x) { const a = P({ x, y: g.y[0], z }), b = P({ x, y: g.y[g.y.length - 1], z }); ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke(); }
        for (const y of g.y) { const a = P({ x: g.x[0], y, z }), b = P({ x: g.x[g.x.length - 1], y, z }); ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke(); }
      }
      ctx.setLineDash([]);
      // repères des axes (bulles) au niveau bas
      const z0 = Math.min(...g.z), ext = 0.9;
      ctx.font = "600 11px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const bulle = (p, t) => { const q = P(p); ctx.fillStyle = "#fff"; ctx.strokeStyle = "#1f5fa8"; ctx.beginPath(); ctx.arc(q.X, q.Y, 10, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#1f5fa8"; ctx.fillText(t, q.X, q.Y + 0.5); };
      g.x.forEach((x, i) => bulle({ x, y: g.y[0] - ext, z: z0 }, LETTRES(i)));
      g.y.forEach((y, i) => bulle({ x: g.x[0] - ext, y, z: z0 }, String(i + 1)));
      ctx.textAlign = "left"; ctx.fillStyle = "#5b6577";
      for (const z of g.z) { const q = P({ x: g.x[g.x.length - 1] + ext, y: g.y[0], z }); ctx.fillText(`${z >= 0 ? "+" : ""}${f2(z)}`, q.X + 4, q.Y); }
    }
    // triède global
    { const o = { X: 46, Y: H - 40 }, ax = [["X", { x: 1, y: 0, z: 0 }, "#dc2626"], ["Y", { x: 0, y: 1, z: 0 }, "#16a34a"], ["Z", { x: 0, y: 0, z: 1 }, "#2563eb"]];
      const O = projeter({ x: 0, y: 0, z: 0 }, { ...vue, cx: 0, cy: 0, cz: 0, panX: 0, panY: 0, zoom: 26 }, 0, 0);
      for (const [n, d, c] of ax) { const q = projeter(d, { ...vue, cx: 0, cy: 0, cz: 0, panX: 0, panY: 0, zoom: 26 }, 0, 0);
        ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(o.X, o.Y); ctx.lineTo(o.X + q.X - O.X, o.Y + q.Y - O.Y); ctx.stroke();
        ctx.fillStyle = c; ctx.font = "700 11px Inter, system-ui"; ctx.fillText(n, o.X + (q.X - O.X) * 1.25 - 3, o.Y + (q.Y - O.Y) * 1.25); } }

    const N = modele.noeuds.map(P);
    const avecRes = comboCourant && affichage !== "modele";
    // barres (de l'arrière vers l'avant)
    const ordre = modele.barres.map((b, k) => k).sort((a, b) => (N[modele.barres[b].i].prof + N[modele.barres[b].j].prof) - (N[modele.barres[a].i].prof + N[modele.barres[a].j].prof));
    const selB = new Set(sel.b), selN = new Set(sel.n);
    for (const k of ordre) {
      const b = modele.barres[k], A = N[b.i], B = N[b.j];
      let couleur = "#475569", lw = 2.6;
      if (res && !res.erreur && (affichage === "taux" || affichage === "modele")) couleur = couleurTaux(res.verifs[k]?.taux);
      if (affichage === "deformee" && avecRes) couleur = "rgba(71,85,105,.35)";
      if (selB.has(k)) { couleur = "#f59e0b"; lw = 4; }
      if (survol?.type === "b" && survol.k === k) lw += 1.5;
      ctx.strokeStyle = couleur; ctx.lineWidth = lw; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(A.X, A.Y); ctx.lineTo(B.X, B.Y); ctx.stroke();
      // rotules
      for (const [ext, Pn, Po] of [["i", A, B], ["j", B, A]]) if (b.rel?.[ext]) {
        const l = Math.hypot(Po.X - Pn.X, Po.Y - Pn.Y) || 1, t = 7 / l;
        ctx.fillStyle = "#fff"; ctx.strokeStyle = couleur; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(Pn.X + (Po.X - Pn.X) * t, Pn.Y + (Po.Y - Pn.Y) * t, 3.5, 0, 7); ctx.fill(); ctx.stroke();
      }
      if (res && !res.erreur && affichage === "taux") {
        ctx.fillStyle = couleurTaux(res.verifs[k].taux); ctx.font = "600 10px Inter, system-ui"; ctx.textAlign = "center";
        ctx.fillText(`${fmt(res.verifs[k].taux * 100, 0)} %`, (A.X + B.X) / 2, (A.Y + B.Y) / 2 - 7);
      }
    }
    // résultats : déformée et diagrammes
    if (avecRes) {
      const pr = res.prep;
      if (affichage === "deformee") {
        let dmax = 0;
        modele.barres.forEach((_, k) => { const bb = comboCourant.barres[k]; for (let i = 0; i <= 12; i++) { const f = flecheEn(pr[k], bb.dl, bb.q, pr[k].L * i / 12); dmax = Math.max(dmax, Math.hypot(f.u, f.v, f.w)); } });
        const pts = modele.noeuds, ext = Math.max(...["x", "y", "z"].map(c => Math.max(...pts.map(p => p[c])) - Math.min(...pts.map(p => p[c]))), 1);
        const s = dmax > 0 ? 0.06 * ext / dmax * echelle : 0;
        ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2.2;
        modele.barres.forEach((b, k) => {
          const Pk = pr[k], bb = comboCourant.barres[k], R = Pk.R, n0 = modele.noeuds[b.i];
          ctx.beginPath();
          for (let i = 0; i <= 12; i++) {
            const t = Pk.L * i / 12, f = flecheEn(Pk, bb.dl, bb.q, t);
            const dg = [0, 1, 2].map(c => R[0][c] * f.u + R[1][c] * f.v + R[2][c] * f.w);
            const q = P({ x: n0.x + R[0][0] * t + s * dg[0], y: n0.y + R[0][1] * t + s * dg[1], z: n0.z + R[0][2] * t + s * dg[2] });
            i ? ctx.lineTo(q.X, q.Y) : ctx.moveTo(q.X, q.Y);
          }
          ctx.stroke();
        });
        ctx.fillStyle = "#1e3a8a"; ctx.font = "600 12px Inter, system-ui"; ctx.textAlign = "left";
        ctx.fillText(`Déplacement maximal : ${fmt(dmax * 1000, 1)} mm (amplifié ×${fmt(s, 0)})`, 12, 20);
      } else {
        const cle = affichage, diag = modele.barres.map((_, k) => diagramme(res, comboCourant, k, 16));
        const vmax = Math.max(1e-9, ...diag.flatMap(d => d.map(p => Math.abs(p[cle]))));
        const pts = modele.noeuds, ext = Math.max(...["x", "y", "z"].map(c => Math.max(...pts.map(p => p[c])) - Math.min(...pts.map(p => p[c]))), 1);
        const s = 0.08 * ext / vmax * echelle, axe = cle === "Mz" || cle === "Vy" ? 1 : 2, signe = cle === "My" ? -1 : 1;
        const unite = cle[0] === "M" ? "kN·m" : "kN";
        modele.barres.forEach((b, k) => {
          const R = pr[k].R, n0 = modele.noeuds[b.i], d = diag[k];
          const base = t => ({ x: n0.x + R[0][0] * t, y: n0.y + R[0][1] * t, z: n0.z + R[0][2] * t });
          const off = (t, v) => { const o = base(t), e = R[axe]; return P({ x: o.x + signe * s * v * e[0], y: o.y + signe * s * v * e[1], z: o.z + signe * s * v * e[2] }); };
          ctx.beginPath(); const a0 = P(base(0)); ctx.moveTo(a0.X, a0.Y);
          d.forEach(p => { const q = off(p.s, p[cle]); ctx.lineTo(q.X, q.Y); });
          const a1 = P(base(pr[k].L)); ctx.lineTo(a1.X, a1.Y); ctx.closePath();
          const pos = d.reduce((m, p) => m + p[cle], 0) >= 0;
          ctx.fillStyle = pos ? "rgba(37,99,235,.22)" : "rgba(220,38,38,.2)"; ctx.fill();
          ctx.strokeStyle = pos ? "#2563eb" : "#dc2626"; ctx.lineWidth = 1.2; ctx.stroke();
          const ex = d.reduce((m, p) => (Math.abs(p[cle]) > Math.abs(m[cle]) ? p : m), d[0]);
          if (Math.abs(ex[cle]) > 0.02 * vmax && (modele.barres.length <= 40 || sel.b.includes(k))) {
            const q = off(ex.s, ex[cle]); ctx.fillStyle = "#0f172a"; ctx.font = "600 10px Inter, system-ui"; ctx.textAlign = "center";
            ctx.fillText(fmt(ex[cle], 1), q.X, q.Y - 4);
          }
        });
        ctx.fillStyle = "#1e3a8a"; ctx.font = "600 12px Inter, system-ui"; ctx.textAlign = "left";
        ctx.fillText(`${cle} maximal : ${fmt(vmax, 1)} ${unite} — ${comboCourant.nom}`, 12, 20);
      }
    }
    // charges du cas actif (vue modèle)
    if (!avecRes) {
      const ch = modele.charges?.[casActif] ?? {};
      const qmax = Math.max(1e-9, ...(ch.reparties ?? []).map(c => Math.hypot(...c.q)), ...(ch.nodales ?? []).map(c => Math.hypot(c.F[0], c.F[1], c.F[2])));
      const fleche = (p0, dir, lpx, coul) => {
        const a = P(p0), e = P({ x: p0.x - dir[0], y: p0.y - dir[1], z: p0.z - dir[2] });
        const l = Math.hypot(e.X - a.X, e.Y - a.Y) || 1, ux = (e.X - a.X) / l, uy = (e.Y - a.Y) / l;
        const sx = a.X + ux * lpx, sy = a.Y + uy * lpx;
        ctx.strokeStyle = coul; ctx.fillStyle = coul; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(a.X, a.Y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(a.X + ux * 7 - uy * 3.5, a.Y + uy * 7 + ux * 3.5); ctx.lineTo(a.X + ux * 7 + uy * 3.5, a.Y + uy * 7 - ux * 3.5); ctx.fill();
        return { sx, sy };
      };
      for (const c of ch.reparties ?? []) {
        const b = modele.barres[c.b]; if (!b) continue;
        const pi = modele.noeuds[b.i], pj = modele.noeuds[b.j], qn = Math.hypot(...c.q);
        let dir = c.q;
        if (c.repere === "local" && res?.prep?.[c.b]) { const R = res.prep[c.b].R; dir = [0, 1, 2].map(m => R[0][m] * c.q[0] + R[1][m] * c.q[1] + R[2][m] * c.q[2]); }
        const u = dir.map(v => v / (qn || 1)), lpx = 10 + 26 * qn / qmax;
        let d0 = null, d1 = null;
        for (let i = 0; i <= 6; i++) { const t = i / 6, p0 = { x: pi.x + (pj.x - pi.x) * t, y: pi.y + (pj.y - pi.y) * t, z: pi.z + (pj.z - pi.z) * t }; const r = fleche(p0, u, lpx, "#d97706"); if (!i) d0 = r; d1 = r; }
        ctx.strokeStyle = "#d97706"; ctx.beginPath(); ctx.moveTo(d0.sx, d0.sy); ctx.lineTo(d1.sx, d1.sy); ctx.stroke();
        ctx.fillStyle = "#92400e"; ctx.font = "600 10px Inter, system-ui"; ctx.textAlign = "center"; ctx.fillText(`${fmt(qn, 1)} kN/m`, (d0.sx + d1.sx) / 2, (d0.sy + d1.sy) / 2 - 5);
      }
      for (const c of ch.nodales ?? []) {
        const n = modele.noeuds[c.n]; if (!n) continue;
        const v = [c.F[0], c.F[1], c.F[2]], fn = Math.hypot(...v); if (!fn) continue;
        const r = fleche(n, v.map(x => x / fn), 14 + 30 * fn / qmax, "#b45309");
        ctx.fillStyle = "#92400e"; ctx.font = "600 10px Inter, system-ui"; ctx.textAlign = "center"; ctx.fillText(`${fmt(fn, 1)} kN`, r.sx, r.sy - 5);
      }
    }
    // nœuds et appuis
    modele.noeuds.forEach((n, i) => {
      const q = N[i], ap = vecteurAppui(n.appui);
      const choisi = selN.has(i), survole = survol?.type === "n" && survol.k === i;
      if (ap.some(Boolean)) {
        const tout = ap.every(Boolean), trans = ap[0] && ap[1] && ap[2];
        ctx.fillStyle = tout ? "#0f172a" : trans ? "#334155" : "#64748b"; ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 1.2;
        if (tout) { ctx.fillRect(q.X - 8, q.Y + 2, 16, 5); for (let k = -8; k < 8; k += 4) { ctx.beginPath(); ctx.moveTo(q.X + k, q.Y + 7); ctx.lineTo(q.X + k - 3, q.Y + 11); ctx.stroke(); } }
        else if (trans) { ctx.beginPath(); ctx.moveTo(q.X, q.Y); ctx.lineTo(q.X - 7, q.Y + 10); ctx.lineTo(q.X + 7, q.Y + 10); ctx.closePath(); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(q.X, q.Y); ctx.lineTo(q.X - 7, q.Y + 9); ctx.lineTo(q.X + 7, q.Y + 9); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(q.X - 4, q.Y + 12, 2.2, 0, 7); ctx.arc(q.X + 4, q.Y + 12, 2.2, 0, 7); ctx.fill(); }
      }
      ctx.fillStyle = choisi ? "#f59e0b" : survole ? "#1f5fa8" : "#0f172a";
      const r = choisi || survole ? 4.5 : 2.8; ctx.fillRect(q.X - r, q.Y - r, 2 * r, 2 * r);
    });
    // aide à la saisie : point accroché, barre en cours
    if (survol?.type === "p" && ["barre", "noeud"].includes(outil)) { const q = P(survol.p); ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.X, q.Y, 7, 0, 7); ctx.stroke(); }
    if (depart && outil === "barre") {
      const a = P(depart), cible = survol?.p ?? (survol?.type === "n" ? modele.noeuds[survol.k] : null);
      ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.arc(a.X, a.Y, 5, 0, 7); ctx.fill();
      if (cible) { const b = P(cible); ctx.strokeStyle = "#16a34a"; ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a.X, a.Y); ctx.lineTo(b.X, b.Y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#166534"; ctx.font = "600 11px Inter, system-ui"; ctx.textAlign = "center";
        ctx.fillText(`${f2(Math.hypot(cible.x - depart.x, cible.y - depart.y, cible.z - depart.z))} m`, (a.X + b.X) / 2, (a.Y + b.Y) / 2 - 8); }
    }
    if (rect) { ctx.strokeStyle = "#1f5fa8"; ctx.fillStyle = "rgba(31,95,168,.08)"; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
      const x = Math.min(rect.x0, rect.x1), y = Math.min(rect.y0, rect.y1), w = Math.abs(rect.x1 - rect.x0), h = Math.abs(rect.y1 - rect.y0);
      ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]); }
    // info-bulle
    if (survol?.type === "b" || survol?.type === "n") {
      const k = survol.k; let t;
      if (survol.type === "b") {
        const b = modele.barres[k], pi = modele.noeuds[b.i], pj = modele.noeuds[b.j];
        t = `Barre ${k + 1} · ${typeof b.section === "string" ? b.section : `${b.section.b}×${b.section.h}`} · ${f2(Math.hypot(pj.x - pi.x, pj.y - pi.y, pj.z - pi.z))} m${res && !res.erreur ? ` · taux ${fmt(res.verifs[k].taux * 100, 0)} %` : ""}`;
      } else { const n = modele.noeuds[k]; t = `Nœud ${k + 1} · (${f2(n.x)} ; ${f2(n.y)} ; ${f2(n.z)}) · ${(APPUIS[n.appui] ?? APPUIS.libre).nom}`; }
      ctx.font = "600 11px Inter, system-ui"; const w = ctx.measureText(t).width + 14;
      ctx.fillStyle = "rgba(15,23,42,.88)"; ctx.fillRect(W - w - 10, H - 30, w, 22); ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.fillText(t, W - w - 3, H - 18.5);
    }
  }, [modele, vue, taille, sel, survol, depart, rect, res, affichage, comboCourant, echelle, niveau, casActif, outil]);

  // ---------- souris ----------
  const posSouris = e => { const r = canvas.current.getBoundingClientRect(); return { X: e.clientX - r.left, Y: e.clientY - r.top }; };
  const chercher = (m, types) => {
    const { W, H } = taille, P = p => projeter(p, vue, W, H);
    let best = null;
    if (types.includes("n")) modele.noeuds.forEach((n, k) => { const d = Math.hypot(P(n).X - m.X, P(n).Y - m.Y); if (d < 9 && (!best || d < best.d)) best = { type: "n", k, d }; });
    if (best) return best;
    if (types.includes("b")) modele.barres.forEach((b, k) => { const d = distSeg(m, P(modele.noeuds[b.i]), P(modele.noeuds[b.j])); if (d < 6 && (!best || d < best.d)) best = { type: "b", k, d }; });
    if (best) return best;
    if (types.includes("p")) pointsGrille.forEach(p => { const q = P(p), d = Math.hypot(q.X - m.X, q.Y - m.Y); if (d < 14 && (!best || d < best.d)) best = { type: "p", p, d }; });
    return best;
  };
  const typesOutil = { select: ["n", "b"], barre: ["n", "p"], noeud: ["n", "p"], appui: ["n"], charge: ["n", "b"], supprimer: ["n", "b"] };

  const indexNoeud = (m, p) => {
    let k = m.noeuds.findIndex(n => Math.abs(n.x - p.x) < 1e-6 && Math.abs(n.y - p.y) < 1e-6 && Math.abs(n.z - p.z) < 1e-6);
    if (k < 0) { k = m.noeuds.length; m.noeuds.push({ x: p.x, y: p.y, z: p.z, appui: "libre" }); }
    return k;
  };
  const sectionCourante = () => (typeSec === "profil" ? secB : { b: +rectB.b || 300, h: +rectB.h || 500 });
  const groupeAuto = (a, b) => { const dz = Math.abs(b.z - a.z), dh = Math.hypot(b.x - a.x, b.y - a.y); return dz > 2 * dh ? "Poteaux" : dh > 2 * dz ? "Poutres" : "Diagonales"; };

  const supprimer = (nds, brs) => setModele(m => {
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

  const chargeBarre = k => {
    const q = +String(qv).replace(",", "."), l = larg === "" ? 1 : +String(larg).replace(",", ".");
    if (!Number.isFinite(q) || !Number.isFinite(l)) return;
    const v = q * l, vec = qdir === "X" ? [v, 0, 0] : qdir === "Y" ? [0, v, 0] : qdir === "z" ? [0, 0, v] : [0, 0, v];
    setModele(m => { (m.charges[casActif] ??= { nodales: [], reparties: [] }).reparties.push({ b: k, q: vec, repere: qdir === "z" ? "local" : "global" }); return m; });
  };
  const chargeNoeud = k => {
    const v = [F.x, F.y, F.z].map(s => +String(s).replace(",", "."));
    if (!v.every(Number.isFinite) || !v.some(Boolean)) return;
    setModele(m => { (m.charges[casActif] ??= { nodales: [], reparties: [] }).nodales.push({ n: k, F: [...v, 0, 0, 0] }); return m; });
  };

  const onDown = e => {
    e.preventDefault(); canvas.current.focus();
    const m = posSouris(e);
    if (e.button === 2 || e.button === 1 || e.altKey || e.shiftKey && outil !== "select") {
      glisse.current = { mode: e.button === 1 || e.shiftKey ? "pan" : "orbite", m, v: vue }; return;
    }
    if (e.button !== 0) return;
    const h = chercher(m, typesOutil[outil]);
    if (outil === "select") {
      if (!h) { glisse.current = { mode: "rect", m, add: e.shiftKey }; setRect({ x0: m.X, y0: m.Y, x1: m.X, y1: m.Y }); if (!e.shiftKey) setSel({ n: [], b: [] }); return; }
      const cle = h.type;
      setSel(s => {
        if (!e.shiftKey) return { n: cle === "n" ? [h.k] : [], b: cle === "b" ? [h.k] : [] };
        const l = s[cle].includes(h.k) ? s[cle].filter(x => x !== h.k) : [...s[cle], h.k];
        return { ...s, [cle]: l };
      });
      setPanneau(res && !res.erreur ? "resultats" : "proprietes");
      return;
    }
    if (outil === "barre") {
      if (!h) return;
      const p = h.type === "n" ? modele.noeuds[h.k] : h.p;
      if (!depart) { setDepart({ x: p.x, y: p.y, z: p.z }); return; }
      if (Math.hypot(p.x - depart.x, p.y - depart.y, p.z - depart.z) < 1e-6) return;
      const d0 = depart;
      setModele(mm => {
        const i = indexNoeud(mm, d0), j = indexNoeud(mm, p);
        if (mm.barres.some(b => (b.i === i && b.j === j) || (b.i === j && b.j === i))) return mm;
        mm.barres.push({ i, j, section: sectionCourante(), materiau: matB, groupe: groupeAuto(d0, p), beta: 0, rel: { i: false, j: false } });
        return mm;
      });
      setDepart({ x: p.x, y: p.y, z: p.z }); return;
    }
    if (outil === "noeud" && h) { const p = h.type === "n" ? modele.noeuds[h.k] : h.p; setModele(mm => { indexNoeud(mm, p); return mm; }); return; }
    if (outil === "appui" && h?.type === "n") { setModele(mm => { mm.noeuds[h.k].appui = appuiT; return mm; }); return; }
    if (outil === "charge" && h) { h.type === "b" ? chargeBarre(h.k) : chargeNoeud(h.k); return; }
    if (outil === "supprimer" && h) { h.type === "b" ? supprimer([], [h.k]) : supprimer([h.k], []); setSel({ n: [], b: [] }); }
  };
  const onMove = e => {
    const m = posSouris(e), g = glisse.current;
    if (g?.mode === "orbite") { setVue({ ...g.v, az: g.v.az + (m.X - g.m.X) * 0.008, el: Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.0001, g.v.el + (m.Y - g.m.Y) * 0.008)) }); return; }
    if (g?.mode === "pan") { setVue({ ...g.v, panX: g.v.panX + m.X - g.m.X, panY: g.v.panY + m.Y - g.m.Y }); return; }
    if (g?.mode === "rect") { setRect(r => ({ ...r, x1: m.X, y1: m.Y })); return; }
    const h = chercher(m, typesOutil[outil]);
    setSurvol(h ? { type: h.type, k: h.k, p: h.p } : null);
  };
  const onUp = () => {
    const g = glisse.current; glisse.current = null;
    if (g?.mode === "rect" && rect) {
      const { W, H } = taille, P = p => projeter(p, vue, W, H);
      const x0 = Math.min(rect.x0, rect.x1), x1 = Math.max(rect.x0, rect.x1), y0 = Math.min(rect.y0, rect.y1), y1 = Math.max(rect.y0, rect.y1);
      if (x1 - x0 > 4 || y1 - y0 > 4) {
        const dans = q => q.X >= x0 && q.X <= x1 && q.Y >= y0 && q.Y <= y1;
        const ns = modele.noeuds.map((n, k) => (dans(P(n)) ? k : -1)).filter(k => k >= 0);
        const bs = modele.barres.map((b, k) => (dans(P(modele.noeuds[b.i])) && dans(P(modele.noeuds[b.j])) ? k : -1)).filter(k => k >= 0);
        setSel(s => g.add ? { n: [...new Set([...s.n, ...ns])], b: [...new Set([...s.b, ...bs])] } : { n: ns, b: bs });
        setPanneau(res && !res.erreur ? "resultats" : "proprietes");
      }
      setRect(null);
    }
  };
  useEffect(() => {
    const cv = canvas.current; if (!cv) return;
    const roue = e => {
      e.preventDefault();
      const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      setVue(v => { const f = Math.exp(-e.deltaY * 0.0015), z = Math.max(0.5, Math.min(2000, v.zoom * f)), k = z / v.zoom;
        const ox = mx - taille.W / 2 - v.panX, oy = my - taille.H / 2 - v.panY;
        return { ...v, zoom: z, panX: v.panX - ox * (k - 1), panY: v.panY - oy * (k - 1) }; });
    };
    cv.addEventListener("wheel", roue, { passive: false });
    return () => cv.removeEventListener("wheel", roue);
  }, [taille]);
  const onKey = e => {
    if (e.key === "Escape") { setDepart(null); setRect(null); setSel({ n: [], b: [] }); }
    else if ((e.key === "Delete" || e.key === "Backspace") && (sel.n.length || sel.b.length)) { e.preventDefault(); supprimer(sel.n, sel.b); setSel({ n: [], b: [] }); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); annuler(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); retablir(); }
  };

  // ---------- actions des panneaux ----------
  const appliquerGrille = () => {
    const tx = lireTravees(gx), ty = lireTravees(gy), tz = lireTravees(gz);
    const g = { x: coordonnees(tx), y: coordonnees(ty), z: coordonnees(tz) };
    setModele(m => { m.grille = g; return m; }, true); setNiveau("tous");
    ajuster({ ...modele, grille: g });
  };
  const generer = () => {
    const tx = lireTravees(gx), ty = lireTravees(gy), tz = lireTravees(gz);
    if (!tx.length || !tz.length) { setMessage("Grille : au moins une travée selon X et un niveau selon Z."); return; }
    const m = modeleBatiment({ tx, ty, tz, poteau: gen.poteau, poutreX: gen.poutreX, poutreY: gen.poutreY, materiau: matB, g: +gen.g, q: +gen.q, s: +gen.s, w: +gen.w });
    setModele(m); setSel({ n: [], b: [] }); ajuster(m); setMessage(`Ossature générée : ${m.noeuds.length} nœuds, ${m.barres.length} barres.`);
  };
  const vider = () => { setModele(m => ({ ...m, noeuds: [], barres: [], charges: { G: { nodales: [], reparties: [] }, Q: { nodales: [], reparties: [] }, S: { nodales: [], reparties: [] }, W: { nodales: [], reparties: [] } } })); setSel({ n: [], b: [] }); };
  const appliquerProprietes = () => {
    if (!sel.b.length) return;
    const s = sectionCourante();
    setModele(m => { for (const k of sel.b) Object.assign(m.barres[k], { section: s, materiau: matB }); return m; });
  };
  const modifierBarres = (f) => setModele(m => { for (const k of sel.b) f(m.barres[k]); return m; });
  const copier = () => {
    const d = [copie.dx, copie.dy, copie.dz].map(v => +String(v).replace(",", ".")), n = Math.min(Math.max(Math.round(+copie.n), 1), 30);
    if (!d.every(Number.isFinite) || !sel.b.length) return;
    setModele(m => {
      for (let r = 1; r <= n; r++) for (const k of sel.b) {
        const b = m.barres[k], pi = m.noeuds[b.i], pj = m.noeuds[b.j];
        const i = indexNoeud(m, { x: pi.x + r * d[0], y: pi.y + r * d[1], z: pi.z + r * d[2] }), j = indexNoeud(m, { x: pj.x + r * d[0], y: pj.y + r * d[1], z: pj.z + r * d[2] });
        if (!m.barres.some(x => (x.i === i && x.j === j) || (x.i === j && x.j === i))) m.barres.push({ ...cloner(b), i, j });
      }
      return m;
    });
  };
  const calculer = () => {
    const r = analyser(modele);
    setRes(r); setCombo(r.combos ? Math.max(0, r.combos.findIndex(c => c.type === "ELU" && c.nom.includes("1,5"))) : 0);
    if (!r.erreur && affichage === "modele") setAffichage("taux");
    setPanneau("resultats");
  };
  const lancerOptim = () => {
    const o = optimiser(modele, { cible: +modele.limites?.cible || 1 });
    if (o.erreur) { setMessage(o.erreur); return; }
    setOptim(o);
  };
  const appliquerOptim = () => { if (!optim) return; setModele(optim.modele); setRes(optim.res); setAffichage("taux"); setOptim(null); };
  const exporter = () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(modele, null, 1)], { type: "application/json" }));
    a.download = "modele-3d.json"; a.click(); URL.revokeObjectURL(a.href);
  };
  const importer = e => {
    const f = e.target.files?.[0]; if (!f) return;
    f.text().then(t => { const m = JSON.parse(t); if (!m.noeuds || !m.barres) throw new Error(); setModele(m); ajuster(m); setMessage("Modèle importé."); })
      .catch(() => setMessage("Fichier non reconnu (modèle JSON attendu).")); e.target.value = "";
  };

  const barre1 = sel.b.length === 1 ? modele.barres[sel.b[0]] : null;
  const noeud1 = sel.n.length === 1 ? modele.noeuds[sel.n[0]] : null;
  const chargesCas = modele.charges?.[casActif] ?? { nodales: [], reparties: [] };
  const verifSel = res && !res.erreur && sel.b.length === 1 ? res.verifs[sel.b[0]] : null;
  const classement = res && !res.erreur ? res.verifs.map((v, k) => ({ ...v, k })).sort((a, b) => b.taux - a.taux) : [];

  return (
    <div className="m3d">
      <div className="card">
        <h2>Modélisation 3D de la structure</h2>
        <div className="m3d-barre" role="toolbar" aria-label="Outils de modélisation">
          {OUTILS.map(([id, t, aide]) => (
            <button key={id} type="button" className={outil === id ? "actif" : ""} title={aide} onClick={() => { setOutil(id); setDepart(null); }}>{t}</button>
          ))}
          <span className="m3d-sep" />
          {[["iso", "3D"], ["xz", "Face XZ"], ["yz", "Côté YZ"], ["xy", "Dessus XY"]].map(([t, n]) => <button key={t} type="button" onClick={() => vueType(t)}>{n}</button>)}
          <button type="button" onClick={() => ajuster()}>Ajuster</button>
          <span className="m3d-sep" />
          <button type="button" onClick={annuler} title="Ctrl+Z">Annuler</button>
          <button type="button" onClick={retablir} title="Ctrl+Y">Rétablir</button>
          <span className="m3d-sep" />
          <button type="button" className="m3d-calc" onClick={calculer}>Calculer</button>
          <button type="button" onClick={() => { setPanneau("resultats"); lancerOptim(); }}>Optimiser</button>
        </div>
        <div className="m3d-aide">{OUTILS.find(o => o[0] === outil)[2]} Orbite : clic droit (ou Alt) et glisser · Déplacement : clic milieu (ou Maj) · Zoom : molette.</div>
        <div className="m3d-zone">
          <div className="m3d-canevas" ref={boite}>
            <canvas ref={canvas} tabIndex={0} aria-label="Vue 3D du modèle" onMouseDown={onDown} onMouseMove={onMove} onMouseUp={onUp}
              onMouseLeave={() => { setSurvol(null); onUp(); }} onContextMenu={e => e.preventDefault()} onKeyDown={onKey} />
            <div className="m3d-etat">
              {modele.noeuds.length} nœuds · {modele.barres.length} barres
              {res && !res.erreur && <> · masse {fmt(res.masse / 1000, 2)} t · taux max {fmt(res.tauxMax * 100, 0)} %</>}
              {sel.b.length + sel.n.length > 0 && <> · sélection : {sel.b.length} barre(s), {sel.n.length} nœud(s)</>}
            </div>
          </div>
          <div className="m3d-panneau">
            <div className="m3d-onglets">
              {[["grille", "Grille"], ["proprietes", "Propriétés"], ["charges", "Charges"], ["resultats", "Résultats"]].map(([id, t]) => (
                <button key={id} type="button" className={panneau === id ? "actif" : ""} onClick={() => setPanneau(id)}>{t}</button>
              ))}
            </div>
            {message && <div className="hint m3d-msg">{message}</div>}

            {panneau === "grille" && <div className="m3d-corps">
              <label htmlFor="m3d-gx">Travées selon X (m)</label>
              <input id="m3d-gx" value={gx} onChange={e => setGx(e.target.value)} />
              <label htmlFor="m3d-gy">Travées selon Y (m)</label>
              <input id="m3d-gy" value={gy} onChange={e => setGy(e.target.value)} />
              <label htmlFor="m3d-gz">Hauteurs d'étages selon Z (m)</label>
              <input id="m3d-gz" value={gz} onChange={e => setGz(e.target.value)} />
              <div className="hint">Exemple : « 6 6 2*5 » donne quatre travées (6, 6, 5 et 5 m). Axes X repérés A, B, C…, axes Y 1, 2, 3…, niveaux en cotes.</div>
              <button type="button" className="copy" onClick={appliquerGrille}>Appliquer la grille</button>
              <label htmlFor="m3d-niv">Niveau de travail (accrochage)</label>
              <select id="m3d-niv" value={niveau} onChange={e => setNiveau(e.target.value)}>
                <option value="tous">Tous les niveaux</option>
                {(modele.grille?.z ?? []).map(z => <option key={z} value={z}>{`Niveau ${f2(z)} m`}</option>)}
              </select>
              <h3>Générer une ossature sur la grille</h3>
              <div className="m3d-2">
                {[["poteau", "Poteaux"], ["poutreX", "Poutres X"], ["poutreY", "Poutres Y"]].map(([k, t]) => (
                  <div key={k}><label htmlFor={`m3d-gen-${k}`}>{t}</label>
                    <select id={`m3d-gen-${k}`} value={gen[k]} onChange={e => setGen({ ...gen, [k]: e.target.value })}>
                      {FAMILLES.map(f => <optgroup key={f} label={f}>{SECTIONS.filter(p => familleSection(p) === f).map(p => <option key={p.n}>{p.n}</option>)}</optgroup>)}
                    </select></div>
                ))}
                {[["g", "G plancher (kN/m²)"], ["q", "Q plancher (kN/m²)"], ["s", "Neige toiture (kN/m²)"], ["w", "Vent façade X (kN/m²)"]].map(([k, t]) => (
                  <div key={k}><label htmlFor={`m3d-gen-${k}`}>{t}</label><input id={`m3d-gen-${k}`} value={gen[k]} onChange={e => setGen({ ...gen, [k]: e.target.value })} /></div>
                ))}
              </div>
              <div className="hint">Poteaux encastrés en pied à chaque intersection, poutres selon X et Y à chaque niveau ; plancher porteur selon Y (charges sur les poutres X, largeur d'influence), vent ramené aux nœuds de la façade x = 0.</div>
              <div className="m3d-boutons">
                <button type="button" className="copy" onClick={generer}>Générer</button>
                <button type="button" className="copy" onClick={vider}>Vider le modèle</button>
              </div>
              <h3>Fichier</h3>
              <div className="m3d-boutons">
                <button type="button" className="copy" onClick={exporter}>Enregistrer (JSON)</button>
                <label className="copy m3d-import">Ouvrir…<input type="file" accept="application/json,.json" onChange={importer} hidden /></label>
              </div>
              <div className="hint">Le modèle est aussi conservé dans ce navigateur.</div>
            </div>}

            {panneau === "proprietes" && <div className="m3d-corps">
              <h3>Section des nouvelles barres et de la sélection</h3>
              <div className="m3d-2">
                <div><label htmlFor="m3d-mat">Matériau</label>
                  <select id="m3d-mat" value={matB} onChange={e => setMatB(e.target.value)}>{Object.entries(MATERIAUX).map(([k, m]) => <option key={k} value={k}>{m.nom}</option>)}</select></div>
                <div><label htmlFor="m3d-typesec">Type de section</label>
                  <select id="m3d-typesec" value={typeSec} onChange={e => setTypeSec(e.target.value)}><option value="profil">Profilé acier</option><option value="rect">Rectangulaire</option></select></div>
              </div>
              {typeSec === "profil" ? <div className="m3d-2">
                <div><label htmlFor="m3d-fam">Famille</label>
                  <select id="m3d-fam" value={famB} onChange={e => { setFamB(e.target.value); setSecB(SECTIONS.find(p => familleSection(p) === e.target.value).n); }}>{FAMILLES.map(f => <option key={f}>{f}</option>)}</select></div>
                <div><label htmlFor="m3d-sec">Profilé</label>
                  <select id="m3d-sec" value={secB} onChange={e => setSecB(e.target.value)}>{SECTIONS.filter(p => familleSection(p) === famB).map(p => <option key={p.n}>{p.n}</option>)}</select></div>
              </div> : <div className="m3d-2">
                <div><label htmlFor="m3d-rb">Largeur b (mm)</label><input id="m3d-rb" value={rectB.b} onChange={e => setRectB({ ...rectB, b: e.target.value })} /></div>
                <div><label htmlFor="m3d-rh">Hauteur h (mm)</label><input id="m3d-rh" value={rectB.h} onChange={e => setRectB({ ...rectB, h: e.target.value })} /></div>
              </div>}
              <button type="button" className="copy" disabled={!sel.b.length} onClick={appliquerProprietes}>Appliquer aux {sel.b.length} barre(s) sélectionnée(s)</button>
              {sel.b.length > 0 && <>
                <h3>Barres sélectionnées</h3>
                {barre1 && <div className="hint">Barre {sel.b[0] + 1} : nœuds {barre1.i + 1} → {barre1.j + 1}, {typeof barre1.section === "string" ? barre1.section : `${barre1.section.b} × ${barre1.section.h} mm`}, {MATERIAUX[barre1.materiau]?.nom}, groupe « {barre1.groupe} »</div>}
                <div className="m3d-2">
                  <div><label htmlFor="m3d-grp">Groupe (optimisation)</label><input id="m3d-grp" value={barre1?.groupe ?? ""} placeholder="ex. Poutres X"
                    onChange={e => { const v = e.target.value; modifierBarres(b => { b.groupe = v; }); }} /></div>
                  <div><label htmlFor="m3d-beta">Rotation β (°)</label>
                    <select id="m3d-beta" value={barre1?.beta ?? 0} onChange={e => { const v = +e.target.value; modifierBarres(b => { b.beta = v; }); }}>{[0, 90, 180, 270].map(v => <option key={v} value={v}>{v}</option>)}</select></div>
                  {[["ky", "Longueur de flambement ky·L"], ["kz", "Longueur de flambement kz·L"], ["kLT", "Longueur de déversement kLT·L"]].map(([k, t]) => (
                    <div key={k}><label htmlFor={`m3d-${k}`}>{t}</label><input id={`m3d-${k}`} type="number" step="0.05" min="0.1" value={barre1?.[k] ?? 1}
                      onChange={e => { const v = +e.target.value; if (v > 0) modifierBarres(b => { b[k] = v; }); }} /></div>
                  ))}
                </div>
                <div className="m3d-cases">
                  <label><input type="checkbox" checked={!!barre1?.rel?.i} onChange={e => { const v = e.target.checked; modifierBarres(b => { b.rel = { ...(b.rel ?? {}), i: v }; }); }} /> Rotule à l'origine</label>
                  <label><input type="checkbox" checked={!!barre1?.rel?.j} onChange={e => { const v = e.target.checked; modifierBarres(b => { b.rel = { ...(b.rel ?? {}), j: v }; }); }} /> Rotule à l'extrémité</label>
                  <label><input type="checkbox" checked={!!barre1?.maintenue} onChange={e => { const v = e.target.checked; modifierBarres(b => { b.maintenue = v; }); }} /> Semelle comprimée maintenue (pas de déversement)</label>
                </div>
                <h3>Copier la sélection</h3>
                <div className="m3d-4">
                  {[["dx", "ΔX"], ["dy", "ΔY"], ["dz", "ΔZ"], ["n", "Nombre"]].map(([k, t]) => <div key={k}><label htmlFor={`m3d-c${k}`}>{t}</label><input id={`m3d-c${k}`} value={copie[k]} onChange={e => setCopie({ ...copie, [k]: e.target.value })} /></div>)}
                </div>
                <div className="m3d-boutons">
                  <button type="button" className="copy" onClick={copier}>Copier</button>
                  <button type="button" className="copy" onClick={() => { supprimer(sel.n, sel.b); setSel({ n: [], b: [] }); }}>Supprimer la sélection</button>
                </div>
              </>}
              <h3>Appuis</h3>
              <label htmlFor="m3d-appui">Type d'appui (outil Appui ou nœuds sélectionnés)</label>
              <select id="m3d-appui" value={appuiT} onChange={e => setAppuiT(e.target.value)}>{Object.entries(APPUIS).map(([k, a]) => <option key={k} value={k}>{a.nom}</option>)}</select>
              <button type="button" className="copy" disabled={!sel.n.length} onClick={() => setModele(m => { for (const k of sel.n) m.noeuds[k].appui = appuiT; return m; })}>Appliquer aux {sel.n.length} nœud(s) sélectionné(s)</button>
              {noeud1 && <div className="m3d-4">
                {["x", "y", "z"].map(c => <div key={c}><label htmlFor={`m3d-n${c}`}>{c.toUpperCase()} (m)</label><input id={`m3d-n${c}`} type="number" step="0.1" value={noeud1[c]}
                  onChange={e => { const v = +e.target.value; if (Number.isFinite(v)) setModele(m => { m.noeuds[sel.n[0]][c] = v; return m; }); }} /></div>)}
              </div>}
            </div>}

            {panneau === "charges" && <div className="m3d-corps">
              <label htmlFor="m3d-cas">Cas de charges actif</label>
              <select id="m3d-cas" value={casActif} onChange={e => setCasActif(e.target.value)}>{Object.entries(CAS).map(([k, c]) => <option key={k} value={k}>{c.nom}</option>)}</select>
              <div className="m3d-cases"><label><input type="checkbox" checked={modele.poidsPropre !== false} onChange={e => { const v = e.target.checked; setModele(m => { m.poidsPropre = v; return m; }); }} /> Poids propre des barres ajouté au cas G</label></div>
              <h3>Charge répartie sur barre</h3>
              <div className="m3d-2">
                <div><label htmlFor="m3d-qv">Valeur (kN/m ou kN/m²)</label><input id="m3d-qv" value={qv} onChange={e => setQv(e.target.value)} /></div>
                <div><label htmlFor="m3d-qdir">Direction</label>
                  <select id="m3d-qdir" value={qdir} onChange={e => setQdir(e.target.value)}>
                    <option value="Z">Z global (négatif = vers le bas)</option><option value="X">X global</option><option value="Y">Y global</option><option value="z">z local de la barre</option>
                  </select></div>
                <div><label htmlFor="m3d-larg">Largeur d'influence (m, vide = charge linéique)</label><input id="m3d-larg" value={larg} onChange={e => setLarg(e.target.value)} /></div>
              </div>
              <button type="button" className="copy" disabled={!sel.b.length} onClick={() => sel.b.forEach(chargeBarre)}>Appliquer aux {sel.b.length} barre(s) sélectionnée(s)</button>
              <h3>Force sur nœud (kN)</h3>
              <div className="m3d-4">
                {["x", "y", "z"].map(c => <div key={c}><label htmlFor={`m3d-f${c}`}>F{c.toUpperCase()}</label><input id={`m3d-f${c}`} value={F[c]} onChange={e => setF({ ...F, [c]: e.target.value })} /></div>)}
              </div>
              <button type="button" className="copy" disabled={!sel.n.length} onClick={() => sel.n.forEach(chargeNoeud)}>Appliquer aux {sel.n.length} nœud(s) sélectionné(s)</button>
              <div className="hint">Outil Charge : un clic sur une barre ou un nœud applique directement ces valeurs au cas actif.</div>
              <h3>Charges du cas {casActif}</h3>
              <div className="m3d-liste">
                {chargesCas.reparties.length + chargesCas.nodales.length === 0 && <div className="hint">Aucune charge.</div>}
                {chargesCas.reparties.map((c, i) => (
                  <div key={`r${i}`}><span>Barre {c.b + 1} : q = ({c.q.map(v => fmt(v, 2)).join(" ; ")}) kN/m {c.repere === "local" ? "local" : "global"}</span>
                    <button type="button" className="del" aria-label="Supprimer la charge" onClick={() => setModele(m => { m.charges[casActif].reparties.splice(i, 1); return m; })}>×</button></div>
                ))}
                {chargesCas.nodales.map((c, i) => (
                  <div key={`n${i}`}><span>Nœud {c.n + 1} : F = ({c.F.slice(0, 3).map(v => fmt(v, 2)).join(" ; ")}) kN</span>
                    <button type="button" className="del" aria-label="Supprimer la charge" onClick={() => setModele(m => { m.charges[casActif].nodales.splice(i, 1); return m; })}>×</button></div>
                ))}
              </div>
            </div>}

            {panneau === "resultats" && <div className="m3d-corps">
              {!res && !optim && <div className="hint">Cliquez « Calculer » : un calcul par cas de charges, puis les combinaisons ELU (6.10) et ELS caractéristiques.</div>}
              {res?.erreur && <Verdict erreur={res.erreur} />}
              {res && !res.erreur && <>
                <Verdict ok={res.tauxMax <= 1} tauxMax={res.tauxMax} message={res.tauxMax <= 1 ? "Toutes les barres sont vérifiées" : "Des barres ne sont pas vérifiées"} />
                <div className="m3d-2">
                  <div><label htmlFor="m3d-aff">Affichage</label>
                    <select id="m3d-aff" value={affichage} onChange={e => setAffichage(e.target.value)}>{AFFICHAGES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
                  <div><label htmlFor="m3d-combo">Combinaison</label>
                    <select id="m3d-combo" value={combo} onChange={e => setCombo(+e.target.value)}>{res.combos.map((c, i) => <option key={i} value={i}>{`${c.type} : ${c.nom}`}</option>)}</select></div>
                  <div><label htmlFor="m3d-ech">Échelle des diagrammes</label><input id="m3d-ech" type="range" min="0.2" max="4" step="0.1" value={echelle} onChange={e => setEchelle(+e.target.value)} /></div>
                </div>
                <div className="hint">Masse d'acier et autres matériaux : {fmt(res.masse / 1000, 2)} t. Taux : enveloppe de toutes les combinaisons.</div>
              </>}
              <h3>Optimisation</h3>
              <div className="m3d-2">
                <div><label htmlFor="m3d-cible">Taux visé</label><input id="m3d-cible" type="number" step="0.05" min="0.5" max="1" value={modele.limites?.cible ?? 1}
                  onChange={e => { const v = +e.target.value; setModele(m => { m.limites = { ...(m.limites ?? {}), cible: v }; return m; }, true); }} /></div>
                <div><label htmlFor="m3d-lf">Flèche limite L/…</label><input id="m3d-lf" type="number" step="10" value={modele.limites?.fleche ?? 250}
                  onChange={e => { const v = +e.target.value; setModele(m => { m.limites = { ...(m.limites ?? {}), fleche: v }; return m; }); }} /></div>
                <div><label htmlFor="m3d-ld">Déplacement poteaux H/…</label><input id="m3d-ld" type="number" step="10" value={modele.limites?.deplacement ?? 150}
                  onChange={e => { const v = +e.target.value; setModele(m => { m.limites = { ...(m.limites ?? {}), deplacement: v }; return m; }); }} /></div>
              </div>
              <div className="hint">Pour chaque groupe de barres en acier, le plus léger profilé de la même famille respectant le taux visé et les flèches ; calcul refait jusqu'à stabilité.</div>
              <button type="button" className="copy" onClick={lancerOptim}>Optimiser les profilés</button>
              {optim && <div className="m3d-optim">
                <div>Masse : {fmt(optim.masse0 / 1000, 2)} t → <strong>{fmt(optim.masse / 1000, 2)} t</strong> ({fmt((optim.masse / optim.masse0 - 1) * 100, 0)} %), taux maximal {fmt(optim.tauxMax * 100, 0)} %</div>
                {optim.journal.length === 0 ? <div className="hint">Profilés déjà optimaux.</div> :
                  <ul>{optim.journal.map((j, i) => <li key={i}>Itération {j.iteration}, {j.groupe} : {j.de} → {j.vers}</li>)}</ul>}
                <div className="m3d-boutons">
                  <button type="button" className="copy m3d-calc" onClick={appliquerOptim}>Appliquer</button>
                  <button type="button" className="copy" onClick={() => setOptim(null)}>Ignorer</button>
                </div>
              </div>}
              {verifSel && <>
                <h3>Barre {sel.b[0] + 1} : {typeof modele.barres[sel.b[0]].section === "string" ? modele.barres[sel.b[0]].section : "section rectangulaire"} ({f2(verifSel.L)} m)</h3>
                <div className="hint">Enveloppe ELU : N de {fmt(verifSel.enveloppe.N[0], 1)} à {fmt(verifSel.enveloppe.N[1], 1)} kN, |Vz| {fmt(verifSel.enveloppe.Vz, 1)} kN, |My| {fmt(verifSel.enveloppe.My, 1)} kN·m, |Mz| {fmt(verifSel.enveloppe.Mz, 1)} kN·m.</div>
                {!verifSel.acier && <div className="hint">Matériau autre que l'acier : efforts et flèches seulement (dimensionner avec les modules Béton armé ou Bois).</div>}
                <table><tbody>{verifSel.details.map(d => (
                  <tr key={d.cle}><td>{d.nom}<div className="hint">{d.combo}{d.ref ? ` · ${d.ref}` : ""}</div></td>
                    <td className="num">{d.sol !== undefined ? `${fmt(d.sol, 1)} / ${fmt(d.res, 1)} ${d.unite}` : ""}</td>
                    <td className="num" style={{ color: d.taux > 1 ? "var(--ko)" : "var(--ok)" }}>{fmt(d.taux * 100, 0)} %</td></tr>
                ))}</tbody></table>
              </>}
              {res && !res.erreur && <>
                <h3>Barres (par taux décroissant)</h3>
                <div className="m3d-tableau"><table><thead><tr><th>Barre</th><th>Section</th><th>Groupe</th><th>Taux</th></tr></thead><tbody>
                  {classement.slice(0, 200).map(v => (
                    <tr key={v.k} className={sel.b.includes(v.k) ? "m3d-ligne-sel" : ""} onClick={() => setSel({ n: [], b: [v.k] })} style={{ cursor: "pointer" }}>
                      <td>{v.k + 1}</td><td>{typeof modele.barres[v.k].section === "string" ? modele.barres[v.k].section : "Rect."}</td><td>{modele.barres[v.k].groupe}</td>
                      <td className="num" style={{ color: v.taux > 1 ? "var(--ko)" : undefined }}>{fmt(v.taux * 100, 0)} %</td></tr>
                  ))}</tbody></table></div>
                {comboCourant && <>
                  <h3>Réactions d'appui — {comboCourant.nom}</h3>
                  <div className="m3d-tableau"><table><thead><tr><th>Nœud</th><th>RX</th><th>RY</th><th>RZ</th><th>MX</th><th>MY</th><th>MZ</th></tr></thead><tbody>
                    {comboCourant.reactions.map((r, i) => r && <tr key={i}><td>{i + 1}</td>{r.map((v, c) => <td key={c} className="num">{fmt(Math.abs(v) < 1e-9 ? 0 : v, 1)}</td>)}</tr>)}
                  </tbody></table></div>
                  <div className="hint">Forces en kN, moments en kN·m, repère global (Z vers le haut).</div>
                </>}
              </>}
            </div>}
          </div>
        </div>
        <div className="note"><strong>À vérifier :</strong> calcul élastique linéaire au premier ordre (pas d'effets P-Δ ni d'imperfections globales, §5.2 et §5.3 de l'EN 1993-1-1 :
          vérifier α<sub>cr</sub> ≥ 10 ou majorer les efforts) ; nœuds rigides sauf rotules déclarées ; vérification des barres par le critère linéaire de section (§6.2.1(7))
          et l'interaction de l'annexe B avec C<sub>m</sub> = 1 (prudent), longueurs de flambement et de déversement prises égales à k × longueur de la barre ; M<sub>cr</sub> avec C<sub>1</sub> = 1 ;
          sections de classe 4 vérifiées sur la section brute ; combinaisons 6.10 avec ψ<sub>0</sub> de la catégorie A/B ; barres en béton ou en bois : efforts et flèches seulement.
          Les assemblages, pieds de poteaux et fondations se vérifient dans les modules dédiés.</div>
      </div>
    </div>
  );
}
