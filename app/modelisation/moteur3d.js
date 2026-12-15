// Moteur de rendu WebGL du modeleur 3D (three.js) : profilés en volume (I, U, tubes, rectangles) orientés selon le repère local
// des barres, éclairage et ombres, grille d'axes avec repères, appuis, charges, résultats (déformée, diagrammes, taux),
// cube de navigation et trièdre. Repère du modèle : Z vers le haut (la caméra suit cette convention).
// Le moteur ne gère pas l'état : l'interface React lui transmet le modèle, la sélection et les options (maj, majSelection).
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { repereLocal, flecheEn } from "../../lib/modele3d/solveur.js";
import { diagramme, etatEn, vecteurAppui, PROFIL, MATERIAUX } from "../../lib/modele3d/modele.js";
import { AUTRE } from "../../lib/modele3d/sectionsAutres.js";
import { fmt } from "../../lib/format.js";
import { geometriePanneau, TYPES_PANNEAU } from "../../lib/modele3d/panneaux.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LETTRE = i => (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + i % 26));
const COUL_CAS = { G: "#7c5c3b", Q: "#d9480f", P: "#a8741a", S: "#1c7ed6", W: "#2b8a3e" };
export const COULEURS_GROUPES = ["#5b7fa6", "#8a6fb0", "#4f9a94", "#b07a4f", "#6b8e3d", "#a65b7f", "#4a6fa5", "#9a8a4f"];

export function couleurTaux(t) {
  if (!(t >= 0)) return "#7b8794";
  if (t > 1) return "#e03131";
  const c = Math.min(t, 1);
  // vert → jaune → orange
  const h = 130 - 100 * c;
  return `hsl(${h}, 70%, 45%)`;
}

// Contour de section (m), axes du plan : X = y local, Y = z local
function formeSection(barre) {
  const s = barre.section;
  if (typeof s !== "string") {
    const b = (s?.b || 300) / 1000, h = (s?.h || 500) / 1000;
    const f = new THREE.Shape(); f.moveTo(-b / 2, -h / 2); f.lineTo(b / 2, -h / 2); f.lineTo(b / 2, h / 2); f.lineTo(-b / 2, h / 2); f.closePath();
    return f;
  }
  const q = AUTRE[s];
  if (q) {
    // cornière (talon en bas à gauche, centre de gravité à l'origine), plat, carré plein, rond plein, ébauche
    const f = new THREE.Shape(), d = q.dims;
    if (q.forme === "corniere") {
      const a = d.a / 1000, t = d.t / 1000, e = (q.e ?? d.a * 0.28) / 1000;
      f.moveTo(-e, -e); f.lineTo(a - e, -e); f.lineTo(a - e, t - e); f.lineTo(t - e, t - e); f.lineTo(t - e, a - e); f.lineTo(-e, a - e); f.closePath();
    } else if (q.forme === "rondPlein" || q.forme === "ebauche") {
      f.absarc(0, 0, d.D / 2000, 0, Math.PI * 2, false);
      if (q.forme === "ebauche") { const tr = new THREE.Path(); tr.absarc(0, 0, d.d / 2000, 0, Math.PI * 2, true); f.holes.push(tr); }
    } else {
      const b = (q.b) / 1000, h = (q.h) / 1000;
      f.moveTo(-b / 2, -h / 2); f.lineTo(b / 2, -h / 2); f.lineTo(b / 2, h / 2); f.lineTo(-b / 2, h / 2); f.closePath();
    }
    return f;
  }
  const p = PROFIL[s];
  if (!p) return null;
  const h = p.h / 1000, b = p.b / 1000, tw = p.tw / 1000, tf = p.tf / 1000;
  if (p.t === "TUBE") {
    const f = new THREE.Shape(), t = p.ep / 1000;
    if (p.forme === "rond") {
      f.absarc(0, 0, h / 2, 0, Math.PI * 2, false);
      const tr = new THREE.Path(); tr.absarc(0, 0, h / 2 - t, 0, Math.PI * 2, true); f.holes.push(tr);
    } else {
      f.moveTo(-b / 2, -h / 2); f.lineTo(b / 2, -h / 2); f.lineTo(b / 2, h / 2); f.lineTo(-b / 2, h / 2); f.closePath();
      const tr = new THREE.Path(); tr.moveTo(-b / 2 + t, -h / 2 + t); tr.lineTo(-b / 2 + t, h / 2 - t); tr.lineTo(b / 2 - t, h / 2 - t); tr.lineTo(b / 2 - t, -h / 2 + t); tr.closePath(); f.holes.push(tr);
    }
    return f;
  }
  const f = new THREE.Shape();
  if (p.t === "UPN") {
    const x0 = -b / 2;
    f.moveTo(x0, -h / 2); f.lineTo(x0 + b, -h / 2); f.lineTo(x0 + b, -h / 2 + tf); f.lineTo(x0 + tw, -h / 2 + tf);
    f.lineTo(x0 + tw, h / 2 - tf); f.lineTo(x0 + b, h / 2 - tf); f.lineTo(x0 + b, h / 2); f.lineTo(x0, h / 2); f.closePath();
    return f;
  }
  f.moveTo(-b / 2, -h / 2); f.lineTo(b / 2, -h / 2); f.lineTo(b / 2, -h / 2 + tf); f.lineTo(tw / 2, -h / 2 + tf);
  f.lineTo(tw / 2, h / 2 - tf); f.lineTo(b / 2, h / 2 - tf); f.lineTo(b / 2, h / 2); f.lineTo(-b / 2, h / 2);
  f.lineTo(-b / 2, h / 2 - tf); f.lineTo(-tw / 2, h / 2 - tf); f.lineTo(-tw / 2, -h / 2 + tf); f.lineTo(-b / 2, -h / 2 + tf); f.closePath();
  return f;
}

// Étiquette (sprite de taille constante à l'écran)
function etiquette(texte, { couleur = "#0b2545", fond = "rgba(255,255,255,.92)", bord = null, rond = false, px = 13, gras = true } = {}) {
  const dpr = 2, fs = px * dpr, c = document.createElement("canvas"), x = c.getContext("2d");
  x.font = `${gras ? 600 : 500} ${fs}px Inter, system-ui, sans-serif`;
  const w = Math.ceil(x.measureText(texte).width), pad = 5 * dpr;
  const W = rond ? Math.max(w + 2 * pad, fs * 1.7) : w + 2 * pad, H = rond ? W : fs + 2 * pad;
  c.width = W; c.height = H;
  x.font = `${gras ? 600 : 500} ${fs}px Inter, system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
  if (fond) {
    x.fillStyle = fond;
    if (rond) { x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 2, 0, 7); x.fill(); if (bord) { x.lineWidth = 2 * dpr; x.strokeStyle = bord; x.stroke(); } }
    else { const r = 4 * dpr; x.beginPath(); x.roundRect(0, 0, W, H, r); x.fill(); if (bord) { x.lineWidth = dpr; x.strokeStyle = bord; x.stroke(); } }
  }
  x.fillStyle = couleur; x.fillText(texte, W / 2, H / 2 + dpr);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, transparent: true }));
  sp.userData.px = { w: W / dpr, h: H / dpr }; sp.renderOrder = 10;
  return sp;
}

function vider(g) {
  g.traverse(o => {
    o.geometry?.dispose?.();
    const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(mm => { if (mm.userData?.partage) return; mm.map?.dispose?.(); mm.dispose?.(); });
  });
  g.clear();
}

export class Moteur3D {
  constructor(el, { onCube } = {}) {
    this.el = el; this.onCube = onCube;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.setClearColor(0x000000, 0); r.autoClear = false;
    el.appendChild(r.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.05, 5000); this.camera.up.set(0, 0, 1);
    this.camera.position.set(-15, -20, 14);
    const c = this.controls = new OrbitControls(this.camera, r.domElement);
    c.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
    c.enableDamping = false; c.screenSpacePanning = true; c.zoomToCursor = true; c.rotateSpeed = 0.8;
    c.addEventListener("change", () => this.rendre());
    // lumières
    this.scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x8a96a3, 1.35));
    const d = this.soleil = new THREE.DirectionalLight(0xffffff, 1.9);
    d.position.set(12, -18, 30); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.02;
    this.scene.add(d, d.target);
    const d2 = new THREE.DirectionalLight(0xdfe9ff, 0.55); d2.position.set(-20, 15, 10); this.scene.add(d2);
    this.sol = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.09 }));
    this.sol.receiveShadow = true; this.scene.add(this.sol);
    // groupes
    for (const k of ["gGrille", "gPan", "gBarres", "gNoeuds", "gCharges", "gRes", "gAide", "gSel"]) { this[k] = new THREE.Group(); this.scene.add(this[k]); }
    this.mBarres = [];
    this.matN = { base: new THREE.MeshStandardMaterial({ color: 0x1f2d3d, roughness: 0.6 }), sel: new THREE.MeshStandardMaterial({ color: 0xf08c00 }), sur: new THREE.MeshStandardMaterial({ color: 0x1c7ed6 }) };
    for (const m of Object.values(this.matN)) m.userData.partage = true;
    // cube de navigation et trièdre
    this.sceneCube = new THREE.Scene(); this.camCube = new THREE.PerspectiveCamera(30, 1, 0.1, 50); this.camCube.up.set(0, 0, 1);
    this.creerCube();
    this.taille = { W: 800, H: 500 };
    this.ro = new ResizeObserver(() => this.redimensionner()); this.ro.observe(el);
    this.redimensionner();
  }

  creerCube() {
    const faces = [["DROITE", "+x"], ["GAUCHE", "-x"], ["DESSUS", "+y"], ["DESSOUS", "-y"], ["FACE", "+z"], ["ARRIÈRE", "-z"]];
    const mats = faces.map(([t]) => {
      const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#f8fbff"); g.addColorStop(1, "#dbe5f0"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      x.strokeStyle = "#8aa2bd"; x.lineWidth = 8; x.strokeRect(4, 4, 248, 248);
      x.fillStyle = "#24476e"; x.font = `700 ${t.length > 6 ? 40 : 48}px Inter, system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 128, 132);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tex });
    });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), mats);
    cube.rotation.x = Math.PI / 2;           // Y local → Z du modèle : faces lisibles avec Z vers le haut
    this.cube = cube; this.sceneCube.add(cube);
    const ar = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.6, 1.6, 1.6)), new THREE.LineBasicMaterial({ color: 0x6d86a3 }));
    ar.rotation.x = Math.PI / 2; this.sceneCube.add(ar);
    const axes = [[V(1, 0, 0), 0xe03131, "X"], [V(0, 1, 0), 0x2f9e44, "Y"], [V(0, 0, 1), 0x1c7ed6, "Z"]];
    for (const [d, col, n] of axes) {
      const o = V(-0.95, -0.95, -0.95);
      this.sceneCube.add(new THREE.ArrowHelper(d, o, 1.55, col, 0.28, 0.16));
      const e = etiquette(n, { couleur: "#" + col.toString(16).padStart(6, "0"), fond: null, px: 14 }); e.position.copy(o.clone().add(d.clone().multiplyScalar(1.85)));
      e.material.sizeAttenuation = true; e.scale.set(0.36, 0.36, 1); this.sceneCube.add(e);
    }
    this.sceneCube.add(new THREE.AmbientLight(0xffffff, 1));
  }

  // Clic dans le cube : renvoie le nom de la vue ou null
  cubeEn(x, y) {
    // cube en bas à droite de la vue
    const s = this.tCube, { W, H } = this.taille, y0 = H - s - 12;
    if (!(x > W - s - 12 && x < W - 12 && y > y0 && y < H - 12)) return null;
    const ndc = new THREE.Vector2(((x - (W - s - 12)) / s) * 2 - 1, -((y - y0) / s) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camCube);
    const h = rc.intersectObject(this.cube)[0];
    if (!h) return "cube";
    return ["droite", "gauche", "dessus", "dessous", "face", "arriere"][h.face.materialIndex];
  }

  redimensionner() {
    const W = Math.max(this.el.clientWidth, 200), H = Math.max(this.el.clientHeight, 200);
    this.taille = { W, H }; this.tCube = Math.round(Math.min(120, Math.max(96, W * 0.12)));
    this.renderer.setSize(W, H, false); this.renderer.domElement.style.width = W + "px"; this.renderer.domElement.style.height = H + "px";
    this.camera.aspect = W / H; this.camera.updateProjectionMatrix();
    this.rendre();
  }

  echelleEtiquettes() {
    const k = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / this.taille.H, { W, H } = this.taille;
    this.scene.traverse(o => {
      if (o.isSprite && o.userData.px && !o.material.sizeAttenuation) o.scale.set(o.userData.px.w * k, o.userData.px.h * k, 1);
      if (o.material?.isLineMaterial) o.material.resolution.set(W, H);
    });
  }

  rendre() {
    if (this.attente) return;
    this.attente = requestAnimationFrame(() => {
      this.attente = 0;
      const r = this.renderer, { W, H } = this.taille;
      this.echelleEtiquettes();
      r.setViewport(0, 0, W, H); r.setScissorTest(false); r.clear(); r.render(this.scene, this.camera);
      // cube de navigation (coin supérieur droit)
      const s = this.tCube, dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
      this.camCube.position.copy(dir.multiplyScalar(-6)); this.camCube.quaternion.copy(this.camera.quaternion);
      r.clearDepth(); r.setScissorTest(true); r.setScissor(W - s - 12, 12, s, s); r.setViewport(W - s - 12, 12, s, s);
      r.render(this.sceneCube, this.camCube); r.setScissorTest(false);
    });
  }

  ligne(points, couleur, largeur = 2, { pointille = false, segments = false, opacite = 1 } = {}) {
    const g = segments ? new LineSegmentsGeometry() : new LineGeometry();
    g.setPositions(points.flatMap(p => [p.x, p.y, p.z]));
    const m = new LineMaterial({ color: couleur, linewidth: largeur, dashed: pointille, dashSize: 0.25, gapSize: 0.18, transparent: opacite < 1, opacity: opacite, depthTest: true });
    m.resolution.set(this.taille.W, this.taille.H);
    const l = segments ? new LineSegments2(g, m) : new Line2(g, m);
    if (pointille) l.computeLineDistances();
    return l;
  }
  label(texte, pos, opts) { const e = etiquette(texte, opts); e.position.copy(pos); return e; }

  // Taille caractéristique du modèle (m)
  bornes(modele) {
    const pts = [...modele.noeuds];
    const g = modele.grille;
    if (g) for (const z of [Math.min(...g.z), Math.max(...g.z)]) for (const y of [Math.min(...g.y), Math.max(...g.y)]) for (const x of [Math.min(...g.x), Math.max(...g.x)]) pts.push({ x, y, z });
    if (!pts.length) pts.push({ x: 0, y: 0, z: 0 }, { x: 10, y: 10, z: 4 });
    const b = new THREE.Box3(); pts.forEach(p => b.expandByPoint(V(p.x, p.y, p.z)));
    return b;
  }

  // Reconstruction complète de la scène
  maj(o) {
    this.o = o;
    const { modele, res, affichage, combo, echelle = 1, casActif, niveau, rendu } = o;
    for (const g of [this.gGrille, this.gPan, this.gBarres, this.gNoeuds, this.gCharges, this.gRes]) vider(g);
    const bx = this.bornes(modele), D = Math.max(bx.getSize(new THREE.Vector3()).length(), 2);
    this.D = D;
    // sol et ombres
    const c = bx.getCenter(new THREE.Vector3());
    this.sol.scale.set(D * 4, D * 4, 1); this.sol.position.set(c.x, c.y, bx.min.z - 0.02);
    const sh = this.soleil.shadow.camera; sh.left = sh.bottom = -D; sh.right = sh.top = D; sh.near = 0.5; sh.far = D * 6; sh.updateProjectionMatrix();
    this.soleil.position.set(c.x + D * 0.35, c.y - D * 0.5, bx.max.z + D * 2.5); this.soleil.target.position.copy(c);
    // grille
    const g = modele.grille;
    if (g) {
      const pts = [], ptsA = [];
      for (const z of g.z) {
        const actif = niveau === "tous" || +niveau === z, cible = actif ? pts : ptsA;
        for (const x of g.x) cible.push(V(x, g.y[0], z), V(x, g.y[g.y.length - 1], z));
        for (const y of g.y) cible.push(V(g.x[0], y, z), V(g.x[g.x.length - 1], y, z));
      }
      if (pts.length) { const l = this.ligne(pts, 0x4c7cb5, 1, { segments: true, pointille: true, opacite: 0.75 }); this.gGrille.add(l); }
      if (ptsA.length) { const l = this.ligne(ptsA, 0x9fb4cc, 1, { segments: true, pointille: true, opacite: 0.35 }); this.gGrille.add(l); }
      const z0 = Math.min(...g.z), ext = Math.max(0.8, D * 0.05);
      g.x.forEach((x, i) => { this.gGrille.add(this.ligne([V(x, g.y[0] - ext * 0.7, z0), V(x, g.y[0], z0)], 0x4c7cb5, 1)); this.gGrille.add(this.label(LETTRE(i), V(x, g.y[0] - ext, z0), { rond: true, bord: "#2f5f97", couleur: "#2f5f97", px: 12 })); });
      g.y.forEach((y, i) => { this.gGrille.add(this.ligne([V(g.x[0] - ext * 0.7, y, z0), V(g.x[0], y, z0)], 0x4c7cb5, 1)); this.gGrille.add(this.label(String(i + 1), V(g.x[0] - ext, y, z0), { rond: true, bord: "#2f5f97", couleur: "#2f5f97", px: 12 })); });
      for (const z of g.z) this.gGrille.add(this.label(`${z >= 0 ? "+" : ""}${fmt(z, 2)}`, V(g.x[g.x.length - 1] + ext * 0.8, g.y[0], z), { couleur: "#3d5a80", fond: "rgba(255,255,255,.75)", px: 11 }));
    }
    // barres
    const avecRes = res && !res.erreur;
    const comboC = avecRes ? res.combos[Math.min(combo, res.combos.length - 1)] : null;
    const groupes = [...new Set(modele.barres.map(b => b.groupe || ""))];
    this.mBarres = [];
    const geos = new Map();
    const resultatsTrace = avecRes && ["deformee", "N", "Vz", "My", "Mz"].includes(affichage);
    modele.barres.forEach((b, k) => {
      const pi = modele.noeuds[b.i], pj = modele.noeuds[b.j];
      if (!pi || !pj) return;
      const { L, R } = repereLocal(pi, pj, b.beta);
      let coul = COULEURS_GROUPES[groupes.indexOf(b.groupe || "") % COULEURS_GROUPES.length];
      if (typeof b.section !== "string") coul = MATERIAUX[b.materiau]?.acier ? coul : (b.materiau?.startsWith("C2") || b.materiau?.startsWith("C3")) ? "#a8a29e" : "#c08a4e";
      if (avecRes && (affichage === "taux" || affichage === "modele")) coul = couleurTaux(res.verifs[k]?.taux);
      const xl = V(...R[0]), yl = V(...R[1]), zl = V(...R[2]);
      let obj;
      if (rendu === "filaire") {
        obj = this.ligne([V(pi.x, pi.y, pi.z), V(pj.x, pj.y, pj.z)], new THREE.Color(coul), 3.2);
      } else {
        const cle = typeof b.section === "string" ? b.section : `R${b.section?.b}x${b.section?.h}`;
        if (!geos.has(cle)) { const f = formeSection(b); geos.set(cle, f ? new THREE.ExtrudeGeometry(f, { depth: 1, bevelEnabled: false, curveSegments: 20 }) : null); }
        const geo = geos.get(cle);
        if (!geo) return;
        const mat = new THREE.MeshStandardMaterial({ color: coul, metalness: 0.35, roughness: 0.48, transparent: resultatsTrace, opacity: resultatsTrace ? 0.28 : 1 });
        obj = new THREE.Mesh(geo, mat);
        obj.matrixAutoUpdate = false;
        obj.matrix.makeBasis(yl, zl, xl.clone().multiplyScalar(L)).setPosition(pi.x, pi.y, pi.z);
        obj.castShadow = !resultatsTrace; obj.receiveShadow = true;
      }
      obj.userData = { barre: k, couleur: coul };
      this.gBarres.add(obj); this.mBarres[k] = obj;
      // rotules : petites sphères claires aux extrémités libérées
      for (const [e, p0, s] of [["i", pi, 1], ["j", pj, -1]]) if (b.rel?.[e]) {
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x222222 }));
        sp.position.set(p0.x + s * xl.x * 0.25, p0.y + s * xl.y * 0.25, p0.z + s * xl.z * 0.25); this.gBarres.add(sp);
      }
      if (avecRes && affichage === "taux") this.gRes.add(this.label(`${fmt(res.verifs[k].taux * 100, 0)} %`, V((pi.x + pj.x) / 2, (pi.y + pj.y) / 2, (pi.z + pj.z) / 2).add(zl.clone().multiplyScalar(0.35)),
        { couleur: res.verifs[k].taux > 1 ? "#c92a2a" : "#1b4332", px: 11 }));
    });
    // nœuds et appuis
    const rN = Math.max(0.05, D * 0.004);
    const gN = new THREE.SphereGeometry(rN, 14, 10), mN = this.matN.base;
    this.mNoeuds = [];
    modele.noeuds.forEach((n, i) => {
      const m = new THREE.Mesh(gN, mN); m.position.set(n.x, n.y, n.z); m.userData = { noeud: i }; this.gNoeuds.add(m); this.mNoeuds[i] = m;
      const a = vecteurAppui(n.appui);
      if (!a.some(Boolean)) return;
      const s = Math.max(0.35, D * 0.022), mat = new THREE.MeshStandardMaterial({ color: 0x2b6cb0, metalness: 0.1, roughness: 0.5 });
      if (a.every(Boolean)) {
        const bloc = new THREE.Mesh(new THREE.BoxGeometry(s * 1.6, s * 1.6, s * 0.35), mat); bloc.position.set(n.x, n.y, n.z - s * 0.18); bloc.castShadow = true; this.gNoeuds.add(bloc);
      } else {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(s * 0.6, s * 0.9, 4), mat);
        cone.rotation.x = -Math.PI / 2; cone.rotation.y = Math.PI / 4; cone.position.set(n.x, n.y, n.z - s * 0.45); cone.castShadow = true; this.gNoeuds.add(cone);
        if (!(a[0] && a[1])) for (const dx of [-0.3, 0.3]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.12, s * 0.12, s * 0.9, 12), mat); r.position.set(n.x + dx * s, n.y, n.z - s * 1.02); this.gNoeuds.add(r); }
      }
    });
    // panneaux de charge (dalles, couvertures, bardages)
    this.dessinerPanneaux(modele, o.selPan, D, resultatsTrace);
    this.dessinerSilos(modele, o.selSilo, resultatsTrace);
    // charges du cas actif (vue du modèle)
    if (!resultatsTrace) this.dessinerCharges(modele, casActif, D);
    // résultats
    if (resultatsTrace) this.dessinerResultats(modele, res, comboC, affichage, echelle, D);
    this.majSelection(o.sel, o.survol);
    this.majAide(o);
    this.rendre();
  }

  fleche(depart, dir, long, couleur) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.6 });
    const rT = Math.max(0.012, long * 0.035), lc = Math.min(long * 0.35, Math.max(0.12, long * 0.3));
    const tige = new THREE.Mesh(new THREE.CylinderGeometry(rT, rT, long - lc, 8), m), tete = new THREE.Mesh(new THREE.ConeGeometry(rT * 3.2, lc, 14), m);
    tige.position.y = (long - lc) / 2; tete.position.y = long - lc / 2; g.add(tige, tete);
    // orienter Y local sur dir, pointe au point d'application
    g.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
    g.position.copy(depart.clone().sub(dir.clone().normalize().multiplyScalar(long)));
    return g;
  }

  // Silos : virole translucide, trémie, niveau de produit, nom
  dessinerSilos(modele, selSilo, discret) {
    (modele.silos ?? []).forEach((S, k) => {
      const sel = selSilo === k, circ = S.forme === "circulaire", dx = circ ? +S.dia : +S.a, dy = circ ? +S.dia : +S.b, hv = +S.hv;
      if (!(dx > 0 && dy > 0 && hv > 0)) return;
      const coul = sel ? "#f59f00" : "#a8741a", dc = Math.min(dx, dy);
      const plat = S.tremie === "plat", beta = Math.min(Math.max(+S.beta || 30, 5), 80) * Math.PI / 180, so = Math.max(+S.sortie || 0, 0);
      const hh = plat ? 0 : Math.min(Math.max(((dc - so) / 2) / Math.tan(beta), 0.1), 40);
      const mat = (c, op) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: discret ? op * 0.4 : op, roughness: 0.7, depthWrite: false, side: THREE.DoubleSide });
      const ajouter = (geo, c, op, x, y, z, ech) => {
        const m = new THREE.Mesh(geo, mat(c, op)); m.rotation.x = Math.PI / 2; m.position.set(S.x + x, S.y + y, z); if (ech) m.scale.set(...ech);
        m.userData = { silo: k }; this.gPan.add(m);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: coul })); e.rotation.copy(m.rotation); e.position.copy(m.position); e.scale.copy(m.scale); this.gPan.add(e);
      };
      const rc = Math.min(Math.max(+S.rayonAngle || 0, 0), Math.min(dx, dy) / 2);
      const formeRect = f => {                                    // rectangle à angles arrondis, centré, rétréci du facteur f
        const w = dx * f / 2, h = dy * f / 2, r = rc * f, sh = new THREE.Shape();
        sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); if (r > 0) sh.absarc(w - r, -h + r, r, -Math.PI / 2, 0); sh.lineTo(w, h - r); if (r > 0) sh.absarc(w - r, h - r, r, 0, Math.PI / 2);
        sh.lineTo(-w + r, h); if (r > 0) sh.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); sh.lineTo(-w, -h + r); if (r > 0) sh.absarc(-w + r, -h + r, r, Math.PI, 1.5 * Math.PI);
        return sh;
      };
      const corps = (h, f, c, op, zBase) => {
        if (circ) return ajouter(new THREE.CylinderGeometry(dx / 2 * f, dx / 2 * f, h, 40), c, op, 0, 0, zBase + h / 2);
        const geo = new THREE.ExtrudeGeometry(formeRect(f), { depth: h, bevelEnabled: false, curveSegments: 10 });   // extrusion selon +Z, pas de rotation
        const m = new THREE.Mesh(geo, mat(c, op)); m.position.set(S.x, S.y, zBase); m.userData = { silo: k }; this.gPan.add(m);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: coul })); e.position.copy(m.position); this.gPan.add(e);
      };
      corps(hv, 1, "#cbd5e1", 0.18, +S.z);
      const r = Math.min(Math.max(+S.remplissage || 0, 0), 100) / 100;
      if (r > 0) corps(hv * r, 0.97, "#e0b24d", 0.55, +S.z);
      if (!plat) {
        const rt = circ ? dx / 2 : dc / 2 / Math.SQRT1_2 * 1, rs = circ ? so / 2 : so / 2 / Math.SQRT1_2;
        const g = new THREE.CylinderGeometry(rt, rs, hh, circ ? 40 : 4);
        const m = new THREE.Mesh(g, mat("#cbd5e1", 0.3)); m.rotation.x = Math.PI / 2; m.rotation.y = circ ? 0 : Math.PI / 4;
        m.position.set(S.x, S.y, +S.z - hh / 2); if (!circ) m.scale.set(dx / dc, 1, dy / dc);
        m.rotation.order = "XZY"; this.gPan.add(m);
      }
      if (!discret) this.gPan.add(this.label(`${S.nom} · silo ${circ ? `⌀ ${dx}` : `${dx} × ${dy}`} m`, V(S.x, S.y, +S.z + hv + Math.max(0.3, hv * 0.04)), { couleur: sel ? "#c2410c" : "#343a40", fond: "rgba(255,255,255,.8)", px: 11 }));
    });
  }

  // Panneaux : surface translucide, contour, double flèche du sens porteur, normale (couvertures et bardages), nom
  dessinerPanneaux(modele, selPan, D, discret) {
    (modele.panneaux ?? []).forEach((P, ip) => {
      const g = geometriePanneau(P); if (g.aire < 1e-9) return;
      const sel = selPan === ip, t = TYPES_PANNEAU[P.type] ?? TYPES_PANNEAU.dalle;
      const pts = [g.A, g.B, g.C, g.D].map(p => V(p.x, p.y, p.z));
      const geo = new THREE.BufferGeometry().setFromPoints([pts[0], pts[1], pts[2], pts[0], pts[2], pts[3]]);
      const mat = new THREE.MeshBasicMaterial({ color: sel ? "#f59f00" : t.couleur, transparent: true, opacity: discret ? 0.08 : sel ? 0.34 : 0.2, side: THREE.DoubleSide, depthWrite: false });
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 1; m.userData = { panneau: ip }; this.gPan.add(m);
      this.gPan.add(this.ligne([...pts, pts[0]], new THREE.Color(sel ? "#e8590c" : t.couleur), sel ? 2.6 : 1.6, { pointille: !sel }));
      if (discret) return;
      const c = pts[0].clone().add(pts[2]).multiplyScalar(0.5), n = V(...g.n), dec = n.clone().multiplyScalar(Math.max(0.05, D * 0.004));
      const coul = sel ? "#e8590c" : "#495057";
      const sens = P.sens === "deux" ? [V(...g.e1).normalize(), V(...g.e2).normalize()] : [V(...(P.sens === "2" ? g.e2 : g.e1)).normalize()];
      for (const d of sens) {
        const l = Math.min(g.L1, g.L2) * 0.22;
        const a = c.clone().add(dec).sub(d.clone().multiplyScalar(l)), b = c.clone().add(dec).add(d.clone().multiplyScalar(l));
        this.gPan.add(this.fleche(b, d, l, coul), this.fleche(a, d.clone().negate(), l, coul));
      }
      if (P.type !== "dalle") { const ln = Math.min(g.L1, g.L2) * 0.22; this.gPan.add(this.fleche(c.clone().add(n.clone().multiplyScalar(ln)), n, ln, "#2b8a3e")); }
      this.gPan.add(this.label(`${P.nom || `P${ip + 1}`} · ${t.nom}`, c.clone().add(n.clone().multiplyScalar(Math.max(0.3, D * 0.02))), { couleur: sel ? "#c2410c" : "#343a40", fond: "rgba(255,255,255,.8)", px: 11 }));
    });
  }

  dessinerCharges(modele, cas, D) {
    const ch = modele.charges?.[cas] ?? {}, coul = COUL_CAS[cas] ?? "#d9480f";
    const qmax = Math.max(1e-9, ...(ch.reparties ?? []).map(c => Math.hypot(...c.q)), ...(ch.nodales ?? []).map(c => Math.hypot(c.F[0], c.F[1], c.F[2])));
    const Lf = Math.max(0.6, D * 0.07), peu = (ch.reparties?.length ?? 0) + (ch.nodales?.length ?? 0) <= 16 && !(ch.reparties ?? []).some(c => c.panneau !== undefined);
    for (const c of ch.reparties ?? []) {
      const b = modele.barres[c.b]; if (!b) continue;
      const pi = modele.noeuds[b.i], pj = modele.noeuds[b.j], qn = Math.hypot(...c.q); if (!qn) continue;
      let dir = V(...c.q);
      if (c.repere === "local") { const R = repereLocal(pi, pj, b.beta).R; dir = V(...R[0]).multiplyScalar(c.q[0]).add(V(...R[1]).multiplyScalar(c.q[1])).add(V(...R[2]).multiplyScalar(c.q[2])); }
      dir.normalize();
      const long = Lf * (0.4 + 0.6 * qn / qmax), L = Math.hypot(pj.x - pi.x, pj.y - pi.y, pj.z - pi.z), n = Math.max(3, Math.min(12, Math.round(L / (D * 0.06)) + 1));
      const queues = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), p = V(pi.x + (pj.x - pi.x) * t, pi.y + (pj.y - pi.y) * t, pi.z + (pj.z - pi.z) * t);
        this.gCharges.add(this.fleche(p, dir, long, coul)); queues.push(p.clone().sub(dir.clone().multiplyScalar(long)));
      }
      this.gCharges.add(this.ligne([queues[0], queues[queues.length - 1]], new THREE.Color(coul), 2));
      if (peu) { const m = queues[0].clone().add(queues[queues.length - 1]).multiplyScalar(0.5).sub(dir.clone().multiplyScalar(Lf * 0.18));
        this.gCharges.add(this.label(`${fmt(qn, 2)} kN/m`, m, { couleur: coul, px: 11 })); }
    }
    for (const c of ch.nodales ?? []) {
      const n = modele.noeuds[c.n]; if (!n) continue;
      const v = V(c.F[0], c.F[1], c.F[2]), fn = v.length(); if (!fn) continue;
      const long = Lf * (0.6 + 0.7 * fn / qmax), p = V(n.x, n.y, n.z);
      this.gCharges.add(this.fleche(p, v, long, coul));
      if (peu) this.gCharges.add(this.label(`${fmt(fn, 1)} kN`, p.clone().sub(v.clone().normalize().multiplyScalar(long * 1.15)), { couleur: coul, px: 11 }));
    }
  }

  dessinerResultats(modele, res, co, aff, echelle, D) {
    const pr = res.prep;
    if (aff === "deformee") {
      let dmax = 0;
      modele.barres.forEach((_, k) => { for (let i = 0; i <= 12; i++) { const f = etatEn(res, co, k, pr[k].L * i / 12); dmax = Math.max(dmax, Math.hypot(f.u, f.v, f.w)); } });
      const s = dmax > 0 ? 0.06 * D / dmax * echelle : 0;
      let pmax = null, vmax = 0;
      modele.barres.forEach((b, k) => {
        const P = pr[k], R = P.R, n0 = modele.noeuds[b.i], pts = [];
        for (let i = 0; i <= 16; i++) {
          const t = P.L * i / 16, f = etatEn(res, co, k, t);
          const dg = [0, 1, 2].map(c => R[0][c] * f.u + R[1][c] * f.v + R[2][c] * f.w), m = Math.hypot(...dg);
          const p = V(n0.x + R[0][0] * t + s * dg[0], n0.y + R[0][1] * t + s * dg[1], n0.z + R[0][2] * t + s * dg[2]);
          if (m > vmax) { vmax = m; pmax = p; }
          pts.push(p);
        }
        this.gRes.add(this.ligne(pts, 0x1971c2, 3));
      });
      if (pmax) this.gRes.add(this.label(`${fmt(vmax * 1000, 1)} mm`, pmax.clone().add(V(0, 0, D * 0.03)), { couleur: "#1864ab", px: 12 }));
      this.legende = `Déformée — ${co.nom} — déplacement maximal ${fmt(dmax * 1000, 1)} mm (amplifié ×${fmt(s, 0)})`;
      return;
    }
    const cle = aff, diag = modele.barres.map((_, k) => diagramme(res, co, k, 16));
    const vmax = Math.max(1e-9, ...diag.flatMap(d => d.map(p => Math.abs(p[cle]))));
    const s = 0.08 * D / vmax * echelle, axe = cle === "Mz" || cle === "Vy" ? 1 : 2, signe = cle === "My" ? -1 : 1;
    const peu = modele.barres.length <= 40;
    modele.barres.forEach((b, k) => {
      const R = pr[k].R, n0 = modele.noeuds[b.i], d = diag[k], e = V(...R[axe]), x = V(...R[0]);
      const base = t => V(n0.x, n0.y, n0.z).add(x.clone().multiplyScalar(t));
      const pos = [], col = [], cP = new THREE.Color(0x1c7ed6), cN = new THREE.Color(0xe03131), contour = [];
      for (let i = 0; i < d.length - 1; i++) {
        const a = d[i], c = d[i + 1];
        const A = base(a.s), C = base(c.s), A2 = A.clone().add(e.clone().multiplyScalar(signe * s * a[cle])), C2 = C.clone().add(e.clone().multiplyScalar(signe * s * c[cle]));
        for (const p of [A, C, C2, A, C2, A2]) pos.push(p.x, p.y, p.z);
        const cc = (a[cle] + c[cle]) >= 0 ? cP : cN; for (let j = 0; j < 6; j++) col.push(cc.r, cc.g, cc.b);
        if (!i) contour.push(A, A2); contour.push(C2);
      }
      contour.push(base(pr[k].L));
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      this.gRes.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })));
      this.gRes.add(this.ligne(contour, 0x1f3a5f, 1.4));
      this.gRes.add(this.ligne([base(0), base(pr[k].L)], 0x495057, 2));
      if (peu || this.o?.sel?.b?.includes(k)) {
        const ex = d.reduce((m, p) => (Math.abs(p[cle]) > Math.abs(m[cle]) ? p : m), d[0]);
        if (Math.abs(ex[cle]) > 0.02 * vmax) this.gRes.add(this.label(fmt(ex[cle], 1), base(ex.s).add(e.clone().multiplyScalar(signe * s * ex[cle] * 1.12)), { couleur: ex[cle] >= 0 ? "#1864ab" : "#c92a2a", px: 11 }));
      }
    });
    this.legende = `${cle} — ${co.nom} — maximum ${fmt(vmax, 1)} ${cle[0] === "M" ? "kN·m" : "kN"}`;
  }

  // Mise en évidence de la sélection et du survol (sans reconstruire la scène)
  majSelection(sel = { n: [], b: [] }, survol = null) {
    const sb = new Set(sel.b), sn = new Set(sel.n);
    this.mBarres.forEach((m, k) => {
      if (!m) return;
      const choisi = sb.has(k), sur = survol?.type === "b" && survol.k === k;
      const c = new THREE.Color(choisi ? "#f08c00" : m.userData.couleur);
      if (m.isMesh) { m.material.color.copy(c); m.material.emissive?.set(choisi ? 0x7a3d00 : sur ? 0x1d4f91 : 0x000000); }
      else { m.material.color.copy(sur && !choisi ? new THREE.Color("#1c7ed6") : c); m.material.linewidth = choisi || sur ? 5 : 3.2; }
    });
    (this.mNoeuds ?? []).forEach((m, i) => { const s = sn.has(i), u = survol?.type === "n" && survol.k === i; m.scale.setScalar(s || u ? 2.2 : 1); m.material = s ? this.matN.sel : u ? this.matN.sur : this.matN.base; });
    // repère local de la barre sélectionnée (une seule)
    vider(this.gSel);
    if (sel.b.length === 1 && this.o?.modele) {
      const b = this.o.modele.barres[sel.b[0]], pi = this.o.modele.noeuds[b?.i], pj = this.o.modele.noeuds[b?.j];
      if (pi && pj) {
        const { R } = repereLocal(pi, pj, b.beta), m = V((pi.x + pj.x) / 2, (pi.y + pj.y) / 2, (pi.z + pj.z) / 2), l = Math.max(0.5, this.D * 0.045);
        [[0, 0xe03131, "x"], [1, 0x2f9e44, "y"], [2, 0x1c7ed6, "z"]].forEach(([a, c, n]) => {
          this.gSel.add(new THREE.ArrowHelper(V(...R[a]), m, l, c, l * 0.25, l * 0.14));
          const e = this.label(n, m.clone().add(V(...R[a]).multiplyScalar(l * 1.2)), { couleur: "#" + c.toString(16).padStart(6, "0"), fond: null, px: 12 }); this.gSel.add(e);
        });
      }
    }
    this.rendre();
  }

  // Aides de saisie : point accroché, barre en cours (élastique)
  // apercu : segments [[A, B], …] des éléments déplacés, copiés ou symétrisés (orange, pointillés)
  majAide({ survol, depart, outil, modele, apercu, centre } = this.o ?? {}) {
    vider(this.gAide);
    const r = Math.max(0.08, (this.D ?? 10) * 0.008);
    const p = survol?.type === "p" ? survol.p : survol?.type === "n" ? modele?.noeuds[survol.k] : null;
    const saisie = ["barre", "noeud", "panneau", "deplacer", "copier", "miroir", "rotation"].includes(outil);
    const vert = ["deplacer", "copier", "miroir", "rotation"].includes(outil) ? 0xe8590c : 0x2f9e44, txt = vert === 0x2f9e44 ? "#2b8a3e" : "#d9480f";
    if (p && saisie) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r * 1.6, r * 0.25, 8, 24), new THREE.MeshBasicMaterial({ color: vert, depthTest: false }));
      m.position.set(p.x, p.y, p.z); m.quaternion.copy(this.camera.quaternion); m.renderOrder = 20; this.gAide.add(m);
    }
    if (depart && saisie && outil !== "noeud") {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r * 1.2, 14, 10), new THREE.MeshBasicMaterial({ color: vert, depthTest: false })); s.position.set(depart.x, depart.y, depart.z); s.renderOrder = 20; this.gAide.add(s);
      if (p) {
        const l = this.ligne([V(depart.x, depart.y, depart.z), V(p.x, p.y, p.z)], vert, 2.5, { pointille: true }); this.gAide.add(l);
        this.gAide.add(this.label(`${fmt(Math.hypot(p.x - depart.x, p.y - depart.y, p.z - depart.z), 2)} m`, V((p.x + depart.x) / 2, (p.y + depart.y) / 2, (p.z + depart.z) / 2), { couleur: txt, px: 12 }));
      }
    }
    if (apercu?.length) {
      const l = this.ligne(apercu.flatMap(([A, B]) => [V(A.x, A.y, A.z), V(B.x, B.y, B.z)]), 0xe8590c, 2.5, { segments: true, pointille: true, opacite: 0.9 });
      l.renderOrder = 19; this.gAide.add(l);
    }
    this.rendre();
  }

  // Projection écran (pixels CSS) d'un point du modèle
  ecran(p) {
    const v = V(p.x, p.y, p.z).project(this.camera);
    return { X: (v.x + 1) / 2 * this.taille.W, Y: (1 - v.y) / 2 * this.taille.H, devant: v.z < 1 };
  }

  // Barre visée par le rayon de la souris (rendu volumique), sinon null
  rayon(X, Y) {
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(X / this.taille.W * 2 - 1, -Y / this.taille.H * 2 + 1), this.camera);
    const h = rc.intersectObjects(this.mBarres.filter(m => m?.isMesh), false)[0];
    return h ? h.object.userData.barre : null;
  }

  vue(type, modele) {
    const b = this.bornes(modele), c = b.getCenter(new THREE.Vector3()), D = Math.max(b.getSize(new THREE.Vector3()).length(), 2);
    const dirs = { iso: V(-0.55, -0.75, 0.42), face: V(0, -1, 0.0001), arriere: V(0, 1, 0.0001), droite: V(1, 0, 0.0001), gauche: V(-1, 0, 0.0001), dessus: V(0, -0.0001, 1), dessous: V(0, -0.0001, -1) };
    const dir = (dirs[type] ?? (() => { const d = new THREE.Vector3(); this.camera.getWorldDirection(d); return d.negate(); })()).clone().normalize();
    const dist = D / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * (this.camera.aspect < 1 ? 1.25 / this.camera.aspect : 1.05);
    this.camera.position.copy(c.clone().add(dir.multiplyScalar(dist)));
    this.controls.target.copy(c); this.camera.near = dist / 200; this.camera.far = dist * 20; this.camera.updateProjectionMatrix();
    this.controls.update(); this.rendre();
  }

  image() { this.renderer.render(this.scene, this.camera); return this.renderer.domElement.toDataURL("image/png"); }

  dispose() {
    this.ro.disconnect(); this.controls.dispose();
    for (const g of [this.gGrille, this.gPan, this.gBarres, this.gNoeuds, this.gCharges, this.gRes, this.gAide, this.gSel]) vider(g);
    this.renderer.dispose(); this.renderer.domElement.remove();
  }
}
