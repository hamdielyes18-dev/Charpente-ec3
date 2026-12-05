// Diagramme d'un effort le long de la poutre (SVG), avec la valeur maximale et la résistance en pointillés.
import { fmt } from "../../../lib/format.js";

const W = 640, H = 200, PL = 56, PR = 18, PT = 30, PB = 34;

export default function Diagramme({ titre, X, Y, unite, couleur, resistance, symetrique }) {
  const L = X[X.length - 1];
  let vmax = Math.max(...Y.map(Math.abs));
  if (resistance != null) vmax = Math.max(vmax, Math.abs(resistance));
  if (!(vmax > 0)) vmax = 1;
  vmax *= 1.15;
  const demi = (H - PT - PB) / 2, y0 = PT + demi;
  const sx = x => PL + x / L * (W - PL - PR);
  const sy = v => y0 - v / vmax * demi;
  const poly = X.map((x, i) => `${sx(x).toFixed(1)},${sy(Y[i]).toFixed(1)}`).join(" ");
  const aire = `${sx(0).toFixed(1)},${y0.toFixed(1)} ${poly} ${sx(L).toFixed(1)},${y0.toFixed(1)}`;
  let imax = 0;
  Y.forEach((v, i) => { if (Math.abs(v) > Math.abs(Y[imax])) imax = i; });
  const px = sx(X[imax]), py = sy(Y[imax]);
  const ly = Y[imax] >= 0 ? py - 8 : py + 16;
  // Étiquette du maximum gardée dans le cadre quand le maximum est près d'un appui
  const ancre = px > W - PR - 40 ? "end" : px < PL + 40 ? "start" : "middle";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <text x={PL} y="16" style={{ fill: "var(--text)", fontSize: 13, fontWeight: 600 }}>{titre}</text>
      <line x1={PL} y1={y0} x2={W - PR} y2={y0} style={{ stroke: "var(--muted)" }} />
      <line x1={PL} y1={PT} x2={PL} y2={H - PB} style={{ stroke: "var(--border)" }} />
      <polygon points={aire} fill={couleur} fillOpacity=".18" />
      <polyline points={poly} fill="none" stroke={couleur} strokeWidth="2.2" />
      {resistance != null && (
        <>
          <line x1={PL} y1={sy(resistance)} x2={W - PR} y2={sy(resistance)} stroke={couleur} strokeDasharray="5 4" opacity=".7" />
          <text x={W - PR} y={sy(resistance) - 4} textAnchor="end" style={{ fill: couleur, fontSize: 11 }}>
            résistance {fmt(resistance, 1)} {unite}
          </text>
          {symetrique && (
            <line x1={PL} y1={sy(-resistance)} x2={W - PR} y2={sy(-resistance)} stroke={couleur} strokeDasharray="5 4" opacity=".7" />
          )}
        </>
      )}
      <circle cx={px} cy={py} r="4" fill={couleur} />
      <text x={px} y={ly} textAnchor={ancre} style={{ fill: "var(--text)", fontSize: 12 }}>{fmt(Y[imax], 1)} {unite}</text>
      <text x={PL} y={H - 10} style={{ fill: "var(--muted)", fontSize: 11 }}>0</text>
      <text x={W - PR} y={H - 10} textAnchor="end" style={{ fill: "var(--muted)", fontSize: 11 }}>{fmt(L, 2)} m</text>
    </svg>
  );
}
