// Enveloppe d'un effort le long d'une poutre continue (SVG) : courbes maximale et minimale, appuis marqués.
import { fmt } from "../../../lib/format.js";

const W = 640, H = 220, PL = 56, PR = 18, PT = 30, PB = 34;

export default function Enveloppe({ titre, X, Ymax, Ymin, unite, N, L }) {
  const Lt = X[X.length - 1];
  let vmax = Math.max(...Ymax.map(Math.abs), ...Ymin.map(Math.abs));
  if (!(vmax > 0)) vmax = 1;
  vmax *= 1.18;
  const demi = (H - PT - PB) / 2, y0 = PT + demi;
  const sx = x => PL + x / Lt * (W - PL - PR);
  const sy = v => y0 - v / vmax * demi;
  const ligne = Y => X.map((x, i) => `${sx(x).toFixed(1)},${sy(Y[i]).toFixed(1)}`).join(" ");
  const aire = Y => `${sx(0).toFixed(1)},${y0.toFixed(1)} ${ligne(Y)} ${sx(Lt).toFixed(1)},${y0.toFixed(1)}`;
  const extremum = (Y, signe) => {
    let k = 0;
    Y.forEach((v, i) => { if (signe * v > signe * Y[k]) k = i; });
    return k;
  };
  const etiquette = (Y, k, couleur, dessous) => {
    const px = sx(X[k]), py = sy(Y[k]);
    const ancre = px > W - PR - 40 ? "end" : px < PL + 40 ? "start" : "middle";
    return Math.abs(Y[k]) > 1e-9 && (
      <g key={`${couleur}-${k}`}>
        <circle cx={px} cy={py} r="4" fill={couleur} />
        <text x={px} y={dessous ? py + 16 : py - 8} textAnchor={ancre} style={{ fill: "var(--text)", fontSize: 12 }}>{fmt(Y[k], 1)} {unite}</text>
      </g>
    );
  };
  const kM = extremum(Ymax, 1), km = extremum(Ymin, -1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <text x={PL} y="16" style={{ fill: "var(--text)", fontSize: 13, fontWeight: 600 }}>{titre}</text>
      <line x1={PL} y1={y0} x2={W - PR} y2={y0} style={{ stroke: "var(--muted)" }} />
      {Array.from({ length: N + 1 }, (_, i) => (
        <path key={i} d={`M${sx(i * L)},${y0} l-6,10 h12 z`} style={{ fill: "var(--muted)" }} />
      ))}
      <polygon points={aire(Ymax)} fill="#b42318" fillOpacity=".16" />
      <polygon points={aire(Ymin)} fill="#1f5fa8" fillOpacity=".16" />
      <polyline points={ligne(Ymax)} fill="none" stroke="#b42318" strokeWidth="2" />
      <polyline points={ligne(Ymin)} fill="none" stroke="#1f5fa8" strokeWidth="2" />
      {etiquette(Ymax, kM, "#b42318", false)}
      {etiquette(Ymin, km, "#1f5fa8", true)}
      <text x={PL} y={H - 10} style={{ fill: "var(--muted)", fontSize: 11 }}>0</text>
      <text x={W - PR} y={H - 10} textAnchor="end" style={{ fill: "var(--muted)", fontSize: 11 }}>{fmt(Lt, 2)} m</text>
    </svg>
  );
}
