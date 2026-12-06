// Graphiques du poteau en béton armé : coupe ferraillée et diagramme d'interaction N–M.
import { fmt } from "../../../lib/format.js";

export function CoupePoteau({ b, h, c, phiL, phiT, pos, sCadres }) {
  const W = 440, H = 300;
  const k = Math.min(220 / b, 240 / h);
  const x0 = 70, y0 = (H - h * k) / 2;
  const txt = { fill: "var(--text)", fontSize: 12 };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <rect x={x0} y={y0} width={b * k} height={h * k} fill="#e9ecf1" stroke="var(--muted)" strokeWidth="1.5" />
      <rect x={x0 + (c + phiT / 2) * k} y={y0 + (c + phiT / 2) * k} width={(b - 2 * c - phiT) * k} height={(h - 2 * c - phiT) * k}
        rx={phiT * 2 * k} fill="none" stroke="#1f5fa8" strokeWidth={Math.max(phiT * k, 1.5)} />
      {pos.map((p, i) => <circle key={i} cx={x0 + p.u * k} cy={y0 + (h - p.v) * k} r={Math.max(phiL / 2 * k, 3)} fill="var(--text)" />)}
      <text x={x0 + b * k / 2} y={y0 + h * k + 22} textAnchor="middle" style={txt}>b = {fmt(b, 0)} mm (axe z →)</text>
      <text x={x0 - 10} y={y0 + h * k / 2} textAnchor="end" style={txt}>h = {fmt(h, 0)}</text>
      <text x={x0 + b * k + 14} y={y0 + 20} style={txt}>{pos.length} HA{phiL}</text>
      <text x={x0 + b * k + 14} y={y0 + 38} style={{ ...txt, fill: "#1f5fa8" }}>Cadres HA{phiT}</text>
      <text x={x0 + b * k + 14} y={y0 + 54} style={{ ...txt, fill: "#1f5fa8" }}>e ≤ {sCadres} mm</text>
      <text x={x0 + b * k + 14} y={y0 + 72} style={{ ...txt, fill: "var(--muted)", fontSize: 11 }}>enrobage {fmt(c, 0)} mm</text>
    </svg>
  );
}

// Diagramme d'interaction : M en abscisse, N (compression positive) en ordonnée, point de calcul (M_Ed, N_Ed).
export function Interaction({ titre, courbe, NEd, MEd }) {
  const W = 640, H = 300, PL = 64, PR = 20, PT = 28, PB = 40;
  const Mmax = Math.max(...courbe.map(p => Math.abs(p.M)), Math.abs(MEd)) * 1.12 || 1;
  const Nmin = Math.min(...courbe.map(p => p.N), 0) * 1.05, Nmax = Math.max(...courbe.map(p => p.N), NEd) * 1.08;
  const sx = m => PL + (m + Mmax) / (2 * Mmax) * (W - PL - PR);
  const sy = n => PT + (Nmax - n) / (Nmax - Nmin) * (H - PT - PB);
  const pts = courbe.map(p => `${sx(p.M).toFixed(1)},${sy(p.N).toFixed(1)}`).join(" ");
  const st = (fill, size) => ({ fill, fontSize: size });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <text x={PL} y="16" style={{ ...st("var(--text)", 13), fontWeight: 600 }}>{titre}</text>
      <line x1={sx(0)} y1={PT} x2={sx(0)} y2={H - PB} stroke="var(--muted)" />
      <line x1={PL} y1={sy(0)} x2={W - PR} y2={sy(0)} stroke="var(--muted)" />
      <polygon points={pts} fill="#1f5fa8" fillOpacity=".12" stroke="#1f5fa8" strokeWidth="2" />
      <circle cx={sx(MEd)} cy={sy(NEd)} r="5" fill="#b42318" />
      <text x={sx(MEd) + 8} y={sy(NEd) - 6} style={st("#b42318", 12)}>(M<tspan baselineShift="sub" fontSize="9">Ed</tspan> ; N<tspan baselineShift="sub" fontSize="9">Ed</tspan>) = ({fmt(MEd, 1)} ; {fmt(NEd, 0)})</text>
      <text x={sx(0) + 6} y={PT + 10} style={st("var(--muted)", 11)}>N (kN, compression)</text>
      <text x={W - PR} y={sy(0) - 6} textAnchor="end" style={st("var(--muted)", 11)}>M (kN·m)</text>
      <text x={W - PR} y={H - 10} textAnchor="end" style={st("var(--muted)", 11)}>{fmt(Mmax / 1.12, 0)}</text>
      <text x={PL} y={H - 10} style={st("var(--muted)", 11)}>−{fmt(Mmax / 1.12, 0)}</text>
    </svg>
  );
}
