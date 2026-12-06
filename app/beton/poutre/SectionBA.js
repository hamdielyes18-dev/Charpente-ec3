// Coupe transversale de la poutre en béton armé : coffrage, cadre, barres inférieures et supérieures.
import { fmt } from "../../../lib/format.js";

export default function SectionBA({ b, h, c, phiL, phiT, nInf, nSup, sCadres }) {
  const W = 420, H = 300, marge = 40;
  const k = Math.min((W - 200) / b, (H - 2 * marge) / h);
  const x0 = 60, y0 = (H - h * k) / 2;
  const X = v => x0 + v * k, Y = v => y0 + v * k;
  const rangée = (n, y, plein) => {
    const nn = n > 0 ? n : 2;
    const xa = c + phiT + phiL / 2, xb = b - c - phiT - phiL / 2;
    return [...Array(nn)].map((_, i) => {
      const xv = nn === 1 ? b / 2 : xa + (xb - xa) * i / (nn - 1);
      return <circle key={i} cx={X(xv)} cy={Y(y)} r={Math.max(phiL / 2 * k, 3)}
        fill={plein && n > 0 ? "var(--text)" : "none"} stroke="var(--text)" strokeWidth="1.5" />;
    });
  };
  const yInf = h - c - phiT - phiL / 2, ySup = c + phiT + phiL / 2;
  const txt = { fill: "var(--text)", fontSize: 12 };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <rect x={X(0)} y={Y(0)} width={b * k} height={h * k} fill="#e9ecf1" stroke="var(--muted)" strokeWidth="1.5" />
      <rect x={X(c + phiT / 2)} y={Y(c + phiT / 2)} width={(b - 2 * c - phiT) * k} height={(h - 2 * c - phiT) * k}
        rx={phiT * 2 * k} fill="none" stroke="#1f5fa8" strokeWidth={Math.max(phiT * k, 1.5)} />
      {rangée(nInf, yInf, true)}
      {rangée(nSup, ySup, true)}
      <line x1={X(0)} y1={Y(h) + 18} x2={X(b)} y2={Y(h) + 18} stroke="var(--muted)" />
      <text x={X(b / 2)} y={Y(h) + 32} textAnchor="middle" style={txt}>b = {fmt(b, 0)} mm</text>
      <line x1={X(0) - 14} y1={Y(0)} x2={X(0) - 14} y2={Y(h)} stroke="var(--muted)" />
      <text x={X(0) - 18} y={Y(h / 2)} textAnchor="end" style={txt}>h = {fmt(h, 0)}</text>
      <g style={txt}>
        <text x={X(b) + 16} y={Y(ySup) + 4}>{nSup > 0 ? `${nSup} HA${phiL}` : "2 barres de montage (à choisir)"}</text>
        <text x={X(b) + 16} y={Y(yInf) + 4}>{nInf > 0 ? `${nInf} HA${phiL}` : "2 barres de montage (à choisir)"}</text>
        <text x={X(b) + 16} y={Y(h / 2) + 4} style={{ fill: "#1f5fa8" }}>Cadre HA{phiT}{sCadres ? `, e = ${sCadres} mm` : ""}</text>
        <text x={X(b) + 16} y={Y(h / 2) + 20} style={{ fill: "var(--muted)", fontSize: 11 }}>enrobage {fmt(c, 0)} mm</text>
      </g>
    </svg>
  );
}
