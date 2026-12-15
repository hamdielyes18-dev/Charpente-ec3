"use client";

// Vue 3D de l'élément calculé, en CSS 3D (sans bibliothèque), reliée aux valeurs saisies dans le module.
// Chaque module publie ses dimensions et choix principaux (app/vue3d-donnees.js) ; la scène est construite en mètres,
// à l'échelle réelle, puis mise à l'échelle de l'écran pour tenir dans le cadre. Une légende rappelle les cotes.
// Repère : x vers la droite, y vers le haut, z vers l'observateur ; le sol est à y = 0 sauf indication.
// Les très petites pièces (barres, soudures) gardent une épaisseur minimale à l'écran pour rester visibles.
// L'oscillation de la caméra et les animations s'arrêtent si le système demande moins d'animations (prefers-reduced-motion).
import { useDonnees3D } from "./vue3d-donnees.js";
import { SCENES, aEchelle } from "../lib/vue3d/scenes.js";

// Matières : dégradés doux pour un rendu plus réaliste (acier galvanisé, béton clair, bois veiné, armatures rouillées)
const MATIERES = {
  acier: "linear-gradient(180deg,#e3ebf2 0%,#b8c7d5 55%,#98abbd 100%)",
  acier2: "linear-gradient(180deg,#a9bccd 0%,#7f97ad 100%)",
  beton: "linear-gradient(160deg,#ecebe6 0%,#d3d0c8 60%,#c3bfb6 100%)",
  betonT: "rgba(214,211,203,.42)",
  armature: "linear-gradient(180deg,#d27a45 0%,#a8471f 100%)",
  bois: "repeating-linear-gradient(90deg,#d9a96d 0 7px,#c99257 7px 11px,#dcae74 11px 19px,#bf8549 19px 21px)",
  sol: "rgba(156,128,92,.38)", sol2: "rgba(132,106,74,.5)", sol3: "rgba(112,90,62,.6)",
  eau: "linear-gradient(180deg,rgba(90,180,240,.55),rgba(40,120,200,.6))",
  farine: "linear-gradient(180deg,rgba(236,214,160,.7),rgba(206,170,100,.75))",
  neige: "linear-gradient(180deg,#ffffff,#e8f1f8)",
  plaque: "linear-gradient(180deg,#c3ceda,#97a6b5)",
  charge: "#f59e0b",
  vitre: "linear-gradient(135deg,rgba(225,245,255,.55),rgba(150,205,240,.3))",
  maconnerie: "linear-gradient(180deg,#d9ae92,#b98366)",
};

// ---------- Rendu ----------

const CSS = `
.v3d { position:relative; height:240px; overflow:hidden; perspective:1100px; border-radius:16px; isolation:isolate;
  background:
    radial-gradient(ellipse 60% 30% at 82% 8%, rgba(255,255,255,.75), rgba(255,255,255,0) 70%),
    linear-gradient(180deg, #7fc4f5 0%, #a9dafb 38%, #d6efff 62%, #eaf2f6 74%, #d9e2e8 100%);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.55), 0 10px 28px rgba(5,20,40,.28); }
.v3d::before { content:""; position:absolute; left:8%; right:8%; top:64%; height:22%; z-index:-1;
  background:radial-gradient(ellipse 50% 50% at 50% 50%, rgba(20,45,70,.22), rgba(20,45,70,0) 72%); }
.v3d .cam { position:absolute; left:50%; top:46%; width:0; height:0; transform-style:preserve-3d;
  animation:v3d-oscille 14s ease-in-out infinite; }
@keyframes v3d-oscille { 0%,100% { transform:rotateX(-20deg) rotateY(-34deg); } 50% { transform:rotateX(-20deg) rotateY(30deg); } }
.v3d .o { position:absolute; left:0; top:0; transform-style:preserve-3d; }
.v3d .f { position:absolute; left:0; top:0; box-sizing:border-box; border:1px solid rgba(30,55,80,.22); backface-visibility:visible; }
.v3d .f.fin { border:0; }
.v3d .f.co { filter:brightness(.84) saturate(.95); } .v3d .f.ar { filter:brightness(.74); } .v3d .f.de { filter:brightness(1.12); } .v3d .f.de2 { filter:brightness(.6); }
.v3d .anime-pont { animation:v3d-pont 7s ease-in-out infinite; }
@keyframes v3d-pont { 0%,100% { translate:0 0 calc(-1 * var(--course, 60px)); } 50% { translate:0 0 var(--course, 60px); } }
.v3d .anime-feu .f { animation:v3d-feu 1.2s ease-in-out infinite alternate; }
@keyframes v3d-feu { from { filter:brightness(.9); } to { filter:brightness(1.4); } }
.v3d .cotes { position:absolute; left:10px; bottom:8px; max-width:calc(100% - 20px); box-sizing:border-box; padding:4px 10px;
  font:500 .74rem/1.35 ui-monospace,"SF Mono",Menlo,Consolas,monospace; color:#17324d; pointer-events:none;
  background:rgba(255,255,255,.72); border:1px solid rgba(255,255,255,.9); border-radius:8px; backdrop-filter:blur(4px); }
.v3d .cotes sub { font-size:.8em; }
.v3d .fx { position:absolute; inset:0; pointer-events:none; }
.v3d .fx i { position:absolute; display:block; }
.v3d .fx-charges i { top:12%; width:2px; height:26px; background:#f59e0b; animation:v3d-tombe 2.2s ease-in-out infinite; }
.v3d .fx-charges i::after { content:""; position:absolute; left:-5px; bottom:-6px; border:6px solid transparent; border-top:7px solid #f59e0b; border-bottom:0; }
@keyframes v3d-tombe { 0%,100% { transform:translateY(0); opacity:.45; } 50% { transform:translateY(9px); opacity:1; } }
.v3d .fx-compression i { left:50%; top:4%; width:3px; height:30px; margin-left:-1px; background:#f59e0b; animation:v3d-tombe 1.8s ease-in-out infinite; }
.v3d .fx-compression i::after { content:""; position:absolute; left:-5px; bottom:-6px; border:6px solid transparent; border-top:7px solid #f59e0b; border-bottom:0; }
.v3d .fx-vent i { left:3%; width:52px; height:2px; background:rgba(255,255,255,.95); box-shadow:0 0 0 1px rgba(40,110,170,.35); animation:v3d-vent 2.6s linear infinite; }
@keyframes v3d-vent { 0% { transform:translateX(-30px); opacity:0; } 30% { opacity:1; } 100% { transform:translateX(90px); opacity:0; } }
.v3d .fx-neige i, .v3d .fx-pluie i { top:-6%; width:5px; height:5px; border-radius:50%; background:#fff; box-shadow:0 0 2px rgba(40,90,140,.5); animation:v3d-flocon 4s linear infinite; }
.v3d .fx-pluie i { width:2px; height:12px; border-radius:1px; background:#2f7fc1; animation-duration:1.3s; }
@keyframes v3d-flocon { from { transform:translateY(0); opacity:0; } 15% { opacity:.9; } to { transform:translateY(250px); opacity:0; } }
.v3d .fx-pousse i { right:12%; width:40px; height:2px; background:#f59e0b; animation:v3d-pousse 2.4s ease-in-out infinite; }
@keyframes v3d-pousse { 0%,100% { transform:translateX(0); opacity:.5; } 50% { transform:translateX(-14px); opacity:1; } }
@media (prefers-reduced-motion: reduce) {
  .v3d .cam { animation:none; transform:rotateX(-20deg) rotateY(-28deg); }
  .v3d *, .v3d *::before, .v3d *::after { animation:none !important; }
}`;

// L'opacité est portée par les faces : sur le conteneur, elle aplatirait la 3D (preserve-3d)
function Face({ w, h, t, cls, fond, op }) {
  const fin = w < 7 || h < 7 ? " fin" : "";   // pièces très fines (barres, cadres) : sans contour, la matière reste visible
  return <i className={`f ${cls}${fin}`} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform: t, background: fond, opacity: op }} />;
}

function Element({ e }) {
  const fond = MATIERES[e.m] ?? e.m;
  const pos = `translate3d(${e.x}px,${-e.y}px,${e.z}px) rotateY(${e.ry ?? 0}deg) rotateZ(${-(e.rz ?? 0)}deg) rotateX(${e.rx ?? 0}deg)`;
  const cls = `o${e.anime ? ` anime-${e.anime}` : ""}`;
  if (e.t === "c") {
    const nb = 14, larg = 2 * e.r * Math.tan(Math.PI / nb) + 0.6;
    return (
      <div className={cls} style={{ transform: pos }}>
        {Array.from({ length: nb }, (_, i) => (
          <Face key={i} w={larg} h={e.h} cls={i % 3 ? "co" : ""} fond={fond} op={e.opacite} t={`rotateY(${i * 360 / nb}deg) translateZ(${e.r}px)`} />
        ))}
        <i className="f de" style={{ width: 2 * e.r, height: 2 * e.r, marginLeft: -e.r, marginTop: -e.r, borderRadius: "50%", background: fond, opacity: e.opacite,
          transform: `rotateX(90deg) translateZ(${e.h / 2}px)` }} />
      </div>
    );
  }
  const { w, h, d } = e;
  return (
    <div className={cls} style={{ transform: pos }}>
      <Face w={w} h={h} cls="" fond={fond} op={e.opacite} t={`translateZ(${d / 2}px)`} />
      <Face w={w} h={h} cls="ar" fond={fond} op={e.opacite} t={`rotateY(180deg) translateZ(${d / 2}px)`} />
      <Face w={d} h={h} cls="co" fond={fond} op={e.opacite} t={`rotateY(90deg) translateZ(${w / 2}px)`} />
      <Face w={d} h={h} cls="co" fond={fond} op={e.opacite} t={`rotateY(-90deg) translateZ(${w / 2}px)`} />
      <Face w={w} h={d} cls="de" fond={fond} op={e.opacite} t={`rotateX(90deg) translateZ(${h / 2}px)`} />
      <Face w={w} h={d} cls="de2" fond={fond} op={e.opacite} t={`rotateX(-90deg) translateZ(${h / 2}px)`} />
    </div>
  );
}

const EFFETS = {
  charges: [22, 34, 46, 58, 70].map((l, i) => ({ left: `${l}%`, animationDelay: `${i * 0.25}s` })),
  compression: [{}],
  vent: [18, 34, 50, 66].map((t, i) => ({ top: `${t}%`, animationDelay: `${i * 0.6}s` })),
  neige: Array.from({ length: 14 }, (_, i) => ({ left: `${8 + i * 6.3}%`, animationDelay: `${(i * 0.73) % 4}s` })),
  pluie: Array.from({ length: 18 }, (_, i) => ({ left: `${6 + i * 5}%`, animationDelay: `${(i * 0.37) % 1.3}s` })),
  pousse: [36, 50, 64].map((t, i) => ({ top: `${t}%`, animationDelay: `${i * 0.4}s` })),
};

// Légende : indices écrits X_{Ed}
const Cotes = ({ texte }) => <>{texte.split(/(_\{[^}]+\})/).map((s, i) => s.startsWith("_{") ? <sub key={i}>{s.slice(2, -1)}</sub> : s)}</>;

export { MODULES_3D } from "../lib/vue3d/scenes.js";

export default function Vue3D({ module, legende, donnees: imposees, sansCotes = false }) {
  const publiees = useDonnees3D(module);
  const fabrique = SCENES[module];
  if (!fabrique) return null;
  const scene = fabrique(imposees ?? publiees ?? {});
  const { el, course } = aEchelle(scene);
  return (
    <figure className="v3d" role="img" aria-label={`Vue 3D : ${legende ?? module}${scene.cotes ? ` — ${scene.cotes.replace(/_\{([^}]+)\}/g, "$1")}` : ""}`}
      style={{ margin: 0, "--course": `${course}px` }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="cam" aria-hidden="true">
        {el.map((e, i) => <Element key={i} e={e} />)}
      </div>
      {scene.fx && EFFETS[scene.fx] && (
        <div className={`fx fx-${scene.fx}`} aria-hidden="true">
          {EFFETS[scene.fx].map((s, i) => <i key={i} style={s} />)}
        </div>
      )}
      {!sansCotes && scene.cotes && <figcaption className="cotes" aria-hidden="true"><Cotes texte={scene.cotes} /></figcaption>}
    </figure>
  );
}
