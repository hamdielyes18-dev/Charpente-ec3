// Graphiques du module Poteau : courbes χ(λ̄), formes de flambement, schéma des charges.
import { fmt } from "../../../lib/format.js";
import { ALPHA, chiFl } from "../../../lib/ec3/commun.js";
import { PIEDS, TETES } from "../../../lib/ec3/poteau.js";
import { SymboleAppui, suivant } from "../commun/Appuis.js";

const BLEU = "#1f5fa8", ROUGE = "#b42318";
const st = (fill, size, extra = {}) => ({ fill, fontSize: size, ...extra });

// Courbes de réduction χ(λ̄) des deux axes, avec les points de calcul
export function DiagrammeChi({ lamY, lamZ, chiY, chiZ, cY, cZ }) {
  const W = 640, H = 230, pl = 56, pr = 18, pt = 26, pb = 36, xmax = 2.5;
  const sx = x => pl + x / xmax * (W - pl - pr), sy = y => pt + (1 - y) * (H - pt - pb);
  // Étiquette d'un point placée à gauche quand le point est près du bord droit
  const etiq = lam => sx(lam) > W - 200 ? { x: sx(lam) - 8, textAnchor: "end" } : { x: sx(lam) + 8 };
  const courbe = a => {
    const pts = [];
    for (let i = 0; i <= 125; i++) { const x = i * 0.02; pts.push(`${sx(x).toFixed(1)},${sy(chiFl(x, a)).toFixed(1)}`); }
    return pts.join(" ");
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <text x={pl} y="16" style={st("var(--text)", 13, { fontWeight: 600 })}>
        χ(λ̄) : courbe {cY} (bleu, axe y-y) et courbe {cZ} (rouge, axe z-z)
      </text>
      {[0, 0.25, 0.5, 0.75, 1].map(y => (
        <g key={y}>
          <line x1={pl} y1={sy(y)} x2={W - pr} y2={sy(y)} stroke="var(--border)" />
          <text x={pl - 6} y={sy(y) + 4} textAnchor="end" style={st("var(--muted)", 11)}>{fmt(y, 2)}</text>
        </g>
      ))}
      {[0, 0.5, 1, 1.5, 2, 2.5].map(x => (
        <text key={x} x={sx(x)} y={H - 14} textAnchor="middle" style={st("var(--muted)", 11)}>{fmt(x, 1)}</text>
      ))}
      <polyline points={courbe(ALPHA[cY])} fill="none" stroke={BLEU} strokeWidth="2" />
      <polyline points={courbe(ALPHA[cZ])} fill="none" stroke={ROUGE} strokeWidth="2" />
      <circle cx={sx(lamY)} cy={sy(chiY)} r="5" fill={BLEU} />
      <circle cx={sx(lamZ)} cy={sy(chiZ)} r="5" fill={ROUGE} />
      <text {...etiq(lamY)} y={sy(chiY) - 6} style={st(BLEU, 12)}>y-y : λ̄ = {fmt(lamY, 2)}, χ = {fmt(chiY, 2)}</text>
      <text {...etiq(lamZ)} y={sy(chiZ) + 16} style={st(ROUGE, 12)}>z-z : λ̄ = {fmt(lamZ, 2)}, χ = {fmt(chiZ, 2)}</text>
      <text x={W - pr} y={H - 2} textAnchor="end" style={st("var(--muted)", 11)}>λ̄</text>
    </svg>
  );
}

// Modes d'Euler w(t), t = 0 au pied, 1 en tête (normalisés à 1). β = 4,4934 : racine de tan β = β.
const B = 4.4934;
const MODES = {
  "articule-articulee": t => Math.sin(Math.PI * t),
  "encastre-encastree": t => (1 - Math.cos(2 * Math.PI * t)) / 2,
  "encastre-libre": t => 1 - Math.cos(Math.PI * t / 2),
  "encastre-guidee": t => (1 - Math.cos(Math.PI * t)) / 2,
  "articule-guidee": t => Math.sin(Math.PI * t / 2),
  "encastre-articulee": t => (Math.sin(B * t) - B * Math.cos(B * t) - B * t + B) / 6.2832,
  "articule-encastree": t => (Math.sin(B * (1 - t)) - B * Math.cos(B * (1 - t)) - B * (1 - t) + B) / 6.2832,
};

// Formes de flambement schématiques, une par axe (mode d'Euler selon les appuis ; demi-sinusoïde si L_cr saisie)
function Forme({ x0, titre, L, cond }) {
  const amp = 28, top = 34, bot = 170;
  const mode = (cond && MODES[`${cond.pied}-${cond.tete}`]) || MODES["articule-articulee"];
  const pts = [...Array(51)].map((_, i) => {
    const t = i / 50;
    return `${(x0 + amp * mode(t)).toFixed(1)},${(bot - t * (bot - top)).toFixed(1)}`;
  }).join(" ");
  return (
    <g>
      <line x1={x0} y1={top} x2={x0} y2={bot} stroke="var(--muted)" strokeDasharray="4 4" />
      <polyline points={pts} fill="none" stroke="var(--text)" strokeWidth="2.5" />
      <line x1={x0 - 14} y1={bot} x2={x0 + 14} y2={bot} stroke="var(--text)" strokeWidth="2" />
      {(!cond || cond.tete !== "libre") && <line x1={x0 - 14} y1={top} x2={x0 + 14} y2={top} stroke="var(--text)" strokeWidth="2" />}
      <text x={x0} y={bot + 22} textAnchor="middle" style={st("var(--text)", 12)}>
        {titre} : L<tspan baselineShift="sub" fontSize="9">cr</tspan> = {fmt(L, 2)} m
      </text>
    </g>
  );
}

export function FormesFlambement({ Ly, Lz, conditions }) {
  return (
    <svg viewBox="0 0 640 210" width="100%" style={{ maxWidth: 640 }} xmlns="http://www.w3.org/2000/svg">
      <text x="20" y="16" style={st("var(--text)", 13, { fontWeight: 600 })}>Formes de flambement (schéma)</text>
      <Forme x0={200} titre="Axe y-y" L={Ly} cond={conditions?.y} />
      <Forme x0={440} titre="Axe z-z" L={Lz} cond={conditions?.z} />
    </svg>
  );
}

// Schéma du poteau : effort normal, appuis en pied et en tête pour chaque plan de flambement (cliquables), longueurs
// de flambement. conditions = { y: { pied, tete, K }, z: {…} } ou null si les longueurs sont saisies.
const ORDRE_PIEDS = Object.keys(PIEDS), ORDRE_TETES = Object.keys(TETES);

function Colonne({ xc, plan, Lcr, cond, H, onAppui }) {
  const yt = 92, yb = 236;
  const nomPied = cond && `Pied (axe ${plan}) : ${PIEDS[cond.pied].toLowerCase()}`;
  const nomTete = cond && `Tête (axe ${plan}) : ${TETES[cond.tete].toLowerCase()}`;
  // tête : maintien latéral dessiné sur le côté (articulée), encastrement et guidage au-dessus
  const typeTete = cond && ({ articulee: "appui", encastree: "encastrement", guidee: "guidee", libre: "libre" })[cond.tete];
  return (
    <g>
      <line x1={xc} y1={yt} x2={xc} y2={yb} stroke="var(--text)" strokeWidth="10" />
      {cond ? (
        <>
          <SymboleAppui id={`t-schema-pied-${plan}`} type={cond.pied === "encastre" ? "encastrement" : "articulation"} x={xc} y={yb}
            orient="bas" nom={nomPied} onClick={onAppui && (() => onAppui(plan, "pied", suivant(ORDRE_PIEDS, cond.pied)))} />
          <SymboleAppui id={`t-schema-tete-${plan}`} type={typeTete} x={cond.tete === "articulee" ? xc + 6 : xc} y={yt}
            orient={cond.tete === "articulee" ? "lateral" : "haut"} nom={nomTete}
            onClick={onAppui && (() => onAppui(plan, "tete", suivant(ORDRE_TETES, cond.tete)))} />
        </>
      ) : (
        <rect x={xc - 40} y={yb} width="80" height="10" fill="var(--muted)" />
      )}
      <line x1={xc - 70} y1={yt} x2={xc - 70} y2={yb} stroke="var(--muted)" />
      <line x1={xc - 76} y1={yt} x2={xc - 64} y2={yt} stroke="var(--muted)" />
      <line x1={xc - 76} y1={yb} x2={xc - 64} y2={yb} stroke="var(--muted)" />
      <text x={xc - 78} y={(yt + yb) / 2 + 4} textAnchor="end" style={st("var(--text)", 12)}>
        {cond ? <>L = {fmt(H, 2)} m</> : <>L<tspan baselineShift="sub" fontSize="9">cr,{plan}</tspan></>}
      </text>
      <text x={xc} y={yb + 68} textAnchor="middle" style={st("var(--muted)", 12, { fontWeight: 600 })}>Flambement autour de {plan}-{plan}</text>
      {cond && !Number.isFinite(cond.K) ? (
        <text x={xc} y={yb + 46} textAnchor="middle" style={st(ROUGE, 12, { fontWeight: 600 })}>Mécanisme : poteau instable</text>
      ) : (
        <text x={xc} y={yb + 46} textAnchor="middle" style={st("var(--text)", 12)}>
          L<tspan baselineShift="sub" fontSize="9">cr,{plan}</tspan> = {cond && <>{fmt(cond.K, cond.K === 0.699 ? 3 : 1)}·L = </>}{fmt(Lcr, 2)} m
        </text>
      )}
    </g>
  );
}

export function SchemaPoteau({ N, Ly, Lz, moments, conditions, H, onAppui }) {
  const W = 640, Ht = moments ? 362 : 340, yt = 92;
  return (
    <svg viewBox={`0 0 ${W} ${Ht}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="pc-fleche" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={BLEU} /></marker>
      </defs>
      <text x={W / 2} y="22" textAnchor="middle" style={st("var(--text)", 13, { fontWeight: 600 })}>
        Effort normal : N<tspan baselineShift="sub" fontSize="9">Ed</tspan> = {fmt(N, 0)} kN (appliqué en tête)
      </text>
      {[[190, "y", Ly], [450, "z", Lz]].map(([xc, plan, Lcr]) => (
        <g key={plan}>
          <line x1={xc + 34} y1="40" x2={xc + 34} y2={yt - 4} stroke={BLEU} strokeWidth="2.5" markerEnd="url(#pc-fleche)" />
          <line x1={xc + 34} y1={yt} x2={xc + 5} y2={yt} stroke={BLEU} strokeWidth="2" />
          <Colonne xc={xc} plan={plan} Lcr={Lcr} cond={conditions?.[plan]} H={H} onAppui={onAppui} />
        </g>
      ))}
      {moments && (
        <text x={W / 2} y={Ht - 26} textAnchor="middle" style={st("#b42318", 12)}>
          Tête : M<tspan baselineShift="sub" fontSize="9">y</tspan> = {fmt(moments.MyT, 1)} ; M<tspan baselineShift="sub" fontSize="9">z</tspan> = {fmt(moments.MzT, 1)} kN·m —
          pied : M<tspan baselineShift="sub" fontSize="9">y</tspan> = {fmt(moments.MyP, 1)} ; M<tspan baselineShift="sub" fontSize="9">z</tspan> = {fmt(moments.MzP, 1)} kN·m
        </text>
      )}
      <text x={W / 2} y={Ht - 8} textAnchor="middle" style={st("var(--muted)", 11)}>
        {conditions
          ? (onAppui ? "Cliquer sur un appui (pied ou tête) pour changer son type" : "Appuis selon les conditions choisies")
          : "Schéma indicatif : longueurs de flambement saisies par l'utilisateur"}
      </text>
    </svg>
  );
}
