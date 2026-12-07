// Semelle : vue en plan (poteau ou mur, nappes d'aciers) et coupe (sol, profondeur d'assise, diagramme des contraintes).
import { fmt } from "../../../lib/format.js";

const BLEU = "#1f5fa8", BRUN = "#8a6a3b";

export function PlanSemelle({ r }) {
  const W = 420, H = 300, m = 40;
  const Bv = r.filante ? Math.max(r.A * 1.3, 1.2) : r.B;              // filante : tronçon de mur représenté
  const k = Math.min((W - 2 * m) / r.A, (H - 2 * m) / Bv);
  const w = r.A * k, h = Bv * k, X0 = (W - w) / 2, Y0 = (H - h) / 2;
  const txt = { fill: "var(--text)", fontSize: 12 };
  const nA = Math.min(r.filante ? Math.round(Bv * 1000 / r.nappeA.s) : r.nappeA.n, 40), nB = Math.min(r.nappeB.n, 40);
  const ca = r.c / 1000 * k;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <rect x={X0} y={Y0} width={w} height={h} fill="#e9ecf1" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray={r.filante ? "6 4" : "none"} />
      {/* barres parallèles à A (portent dans le sens A), réparties sur B */}
      {[...Array(nA)].map((_, i) => { const y = Y0 + ca + (h - 2 * ca) * (nA === 1 ? 0.5 : i / (nA - 1));
        return <line key={`a${i}`} x1={X0 + ca} y1={y} x2={X0 + w - ca} y2={y} stroke={BLEU} strokeWidth="1.2" />; })}
      {[...Array(nB)].map((_, i) => { const x = X0 + ca + (w - 2 * ca) * (nB === 1 ? 0.5 : i / (nB - 1));
        return <line key={`b${i}`} x1={x} y1={Y0 + ca} x2={x} y2={Y0 + h - ca} stroke="var(--text)" strokeWidth="0.8" opacity="0.6" />; })}
      {r.filante
        ? <rect x={X0 + (w - r.a * k) / 2} y={Y0} width={r.a * k} height={h} fill="#b8bfca" stroke="var(--text)" />
        : <rect x={X0 + (w - r.a * k) / 2} y={Y0 + (h - r.b * k) / 2} width={r.a * k} height={r.b * k} fill="#b8bfca" stroke="var(--text)" />}
      <text x={X0 + w / 2} y={Y0 + h + 18} textAnchor="middle" style={txt}>A = {fmt(r.A, 2)} m</text>
      {!r.filante && <text x={X0 + w + 8} y={Y0 + h / 2 + 4} style={txt}>B = {fmt(r.B, 2)} m</text>}
      <text x={X0} y={Y0 - 8} style={{ ...txt, fill: BLEU }}>{r.filante ? "Barres transversales" : "Barres // A"} : HA{r.phi} e = {fmt(r.nappeA.s, 0)} mm</text>
    </svg>
  );
}

export function CoupeSemelle({ r }) {
  const W = 420, H = 290;
  const k = Math.min(300 / r.A, 170 / Math.max(r.D, r.h) / 1.3);
  const w = r.A * k, X0 = (W - w) / 2, Ysol = 40, Yb = Ysol + Math.max(r.D, r.h) * k, hh = r.h * k;
  const txt = { fill: "var(--text)", fontSize: 12 };
  const qmax = r.els.q, Ar = r.els.Ar * k, sc = 50 / Math.max(qmax, 1);
  const cote = r.els.e >= 0 ? X0 : X0 + w - Ar;                       // zone comprimée (Meyerhof) côté opposé au moment
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <line x1={10} y1={Ysol} x2={W - 10} y2={Ysol} stroke={BRUN} strokeWidth="1.5" />
      <text x={12} y={Ysol - 6} style={{ ...txt, fill: BRUN, fontSize: 11 }}>terrain</text>
      <rect x={X0} y={Yb - hh} width={w} height={hh} fill="#e9ecf1" stroke="var(--muted)" strokeWidth="1.5" />
      <rect x={X0 + (w - r.a * k) / 2} y={Ysol - 25} width={r.a * k} height={Yb - hh - Ysol + 25} fill="#b8bfca" stroke="var(--text)" />
      <line x1={X0 + r.c / 1000 * k} y1={Yb - r.c / 1000 * k} x2={X0 + w - r.c / 1000 * k} y2={Yb - r.c / 1000 * k} stroke={BLEU} strokeWidth="2.5" />
      {r.crochetsA && <>
        <line x1={X0 + r.c / 1000 * k} y1={Yb - r.c / 1000 * k} x2={X0 + r.c / 1000 * k} y2={Yb - hh * 0.6} stroke={BLEU} strokeWidth="2.5" />
        <line x1={X0 + w - r.c / 1000 * k} y1={Yb - r.c / 1000 * k} x2={X0 + w - r.c / 1000 * k} y2={Yb - hh * 0.6} stroke={BLEU} strokeWidth="2.5" />
      </>}
      {/* contrainte uniforme de Meyerhof sur A − 2e */}
      <rect x={cote} y={Yb + 4} width={Ar} height={qmax * sc} fill="rgba(31,95,168,.15)" stroke={BLEU} />
      <text x={cote + Ar / 2} y={Yb + qmax * sc + 18} textAnchor="middle" style={{ ...txt, fill: BLEU }}>q = {fmt(qmax, 0)} kPa (ELS) sur {fmt(r.els.Ar, 2)} m</text>
      <line x1={X0 + w + 12} y1={Yb - hh} x2={X0 + w + 12} y2={Yb} stroke="var(--muted)" />
      <text x={X0 + w + 16} y={Yb - hh / 2 + 4} style={txt}>h = {fmt(r.h * 1000, 0)} mm</text>
      <line x1={X0 - 12} y1={Ysol} x2={X0 - 12} y2={Yb} stroke="var(--muted)" />
      <text x={X0 - 16} y={(Ysol + Yb) / 2 + 4} textAnchor="end" style={txt}>D = {fmt(r.D, 2)} m</text>
    </svg>
  );
}
