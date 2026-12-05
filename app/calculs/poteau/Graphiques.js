// Graphiques du module Poteau : courbes χ(λ̄), formes de flambement, schéma des charges.
import { fmt } from "../../../lib/format.js";
import { ALPHA, chiFl } from "../../../lib/ec3/commun.js";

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

// Formes de flambement schématiques (demi-sinusoïde), une par axe
function Forme({ x0, titre, L }) {
  const amp = 28, top = 34, bot = 170;
  const pts = [...Array(51)].map((_, i) => {
    const t = i / 50;
    return `${(x0 + amp * Math.sin(Math.PI * t)).toFixed(1)},${(top + t * (bot - top)).toFixed(1)}`;
  }).join(" ");
  return (
    <g>
      <line x1={x0} y1={top} x2={x0} y2={bot} stroke="var(--muted)" strokeDasharray="4 4" />
      <polyline points={pts} fill="none" stroke="var(--text)" strokeWidth="2.5" />
      <line x1={x0 - 14} y1={bot} x2={x0 + 14} y2={bot} stroke="var(--text)" strokeWidth="2" />
      <line x1={x0 - 14} y1={top} x2={x0 + 14} y2={top} stroke="var(--text)" strokeWidth="2" />
      <text x={x0} y={bot + 22} textAnchor="middle" style={st("var(--text)", 12)}>
        {titre} : L<tspan baselineShift="sub" fontSize="9">cr</tspan> = {fmt(L, 2)} m
      </text>
    </g>
  );
}

export function FormesFlambement({ Ly, Lz }) {
  return (
    <svg viewBox="0 0 640 210" width="100%" style={{ maxWidth: 640 }} xmlns="http://www.w3.org/2000/svg">
      <text x="20" y="16" style={st("var(--text)", 13, { fontWeight: 600 })}>Formes de flambement (schéma)</text>
      <Forme x0={200} titre="Axe y-y" L={Ly} />
      <Forme x0={440} titre="Axe z-z" L={Lz} />
    </svg>
  );
}

// Schéma indicatif : effort normal et longueurs de flambement saisies
export function SchemaPoteau({ N, Ly, Lz, moments }) {
  const W = 640, H = 270, xc = 320, yt = 80, yb = 230, ym = (yt + yb) / 2 + 4;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="pc-fleche" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={BLEU} /></marker>
      </defs>
      <text x={xc + 90} y="26" style={st("var(--text)", 13, { fontWeight: 600 })}>
        Effort normal : N<tspan baselineShift="sub" fontSize="9">Ed</tspan> = {fmt(N, 0)} kN
      </text>
      <line x1={xc} y1="34" x2={xc} y2={yt - 8} stroke={BLEU} strokeWidth="2.5" markerEnd="url(#pc-fleche)" />
      <rect x={xc - 34} y={yt - 8} width="68" height="8" fill="var(--text)" />
      <line x1={xc} y1={yt} x2={xc} y2={yb} stroke="var(--text)" strokeWidth="12" />
      <rect x={xc - 50} y={yb} width="100" height="12" fill="var(--muted)" />
      <line x1={xc - 60} y1={yb + 12} x2={xc + 60} y2={yb + 12} stroke="var(--muted)" strokeWidth="2" />
      <line x1={xc - 90} y1={yt} x2={xc - 90} y2={yb} stroke="var(--muted)" />
      <line x1={xc - 96} y1={yt} x2={xc - 84} y2={yt} stroke="var(--muted)" />
      <line x1={xc - 96} y1={yb} x2={xc - 84} y2={yb} stroke="var(--muted)" />
      <text x={xc - 100} y={ym} textAnchor="end" style={st("var(--text)", 12)}>
        L<tspan baselineShift="sub" fontSize="9">cr,y</tspan> = {fmt(Ly, 2)} m
      </text>
      <line x1={xc + 90} y1={yt} x2={xc + 90} y2={yb} stroke="var(--muted)" strokeDasharray="4 3" />
      <line x1={xc + 84} y1={yt} x2={xc + 96} y2={yt} stroke="var(--muted)" />
      <line x1={xc + 84} y1={yb} x2={xc + 96} y2={yb} stroke="var(--muted)" />
      <text x={xc + 100} y={ym} textAnchor="start" style={st("var(--muted)", 12)}>
        L<tspan baselineShift="sub" fontSize="9">cr,z</tspan> = {fmt(Lz, 2)} m
      </text>
      {moments && (
        <g style={st("#b42318", 12)}>
          <text x={xc + 104} y={yt + 4}>M<tspan baselineShift="sub" fontSize="9">y</tspan> = {fmt(moments.MyT, 1)} ; M<tspan baselineShift="sub" fontSize="9">z</tspan> = {fmt(moments.MzT, 1)} kN·m</text>
          <text x={xc + 104} y={yb + 4}>M<tspan baselineShift="sub" fontSize="9">y</tspan> = {fmt(moments.MyP, 1)} ; M<tspan baselineShift="sub" fontSize="9">z</tspan> = {fmt(moments.MzP, 1)} kN·m</text>
        </g>
      )}
      <text x={xc} y={H - 8} textAnchor="middle" style={st("var(--muted)", 11)}>
        Schéma indicatif : longueurs de flambement saisies par l'utilisateur (plan y-y et z-z)
      </text>
    </svg>
  );
}
