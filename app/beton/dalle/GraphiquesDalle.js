// Vue en plan de la dalle (bords cliquables : appui simple ↔ continu) et coupe du ferraillage.
import { fmt } from "../../../lib/format.js";

const BLEU = "#1f5fa8", ROUGE = "#b3261e";

// bords : { x0, x1, y0, y1 } ; x0/x1 = rives gauche/droite (portée lx horizontale), y0/y1 = bas/haut
export function PlanDalle({ lx, ly, bords, onBord, unSens }) {
  const W = 460, H = 300, m = 50;
  const ok = lx > 0 && ly > 0;
  const k = ok ? Math.min((W - 2 * m) / lx, (H - 2 * m) / ly) : 1;
  const w = (ok ? lx : 1) * k, h = (ok ? ly : 1) * k;
  const X0 = (W - w) / 2, Y0 = (H - h) / 2;
  const txt = { fill: "var(--text)", fontSize: 12 };
  const bord = (cle, x1, y1, x2, y2, tx, ty, anchor) => {
    const continu = bords[cle] === "continu";
    const lib = continu ? "continu" : "appui simple";
    return (
      <g key={cle} className="appui-cliquable" role="button" tabIndex={0} id={`bd-bord-${cle}`}
        aria-label={`Rive ${cle} : ${lib}. Cliquer pour changer`}
        onClick={() => onBord(cle)} onKeyDown={e => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onBord(cle))}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth="18" />
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={continu ? ROUGE : "var(--text)"} strokeWidth={continu ? 5 : 2}
          strokeDasharray={continu ? "none" : "8 5"} />
        <text x={tx} y={ty} textAnchor={anchor} style={{ ...txt, fontSize: 11, fill: continu ? ROUGE : "var(--muted)" }}>{lib}</text>
      </g>
    );
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <rect x={X0} y={Y0} width={w} height={h} fill="#e9ecf1" />
      {/* sens porteurs */}
      <g stroke={BLEU} strokeWidth="1.5" markerEnd="url(#bd-fl)" markerStart="url(#bd-fl)">
        <defs><marker id="bd-fl" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={BLEU} /></marker></defs>
        <line x1={X0 + 14} y1={Y0 + h / 2} x2={X0 + w - 14} y2={Y0 + h / 2} />
        {!unSens && <line x1={X0 + w / 2} y1={Y0 + 14} x2={X0 + w / 2} y2={Y0 + h - 14} />}
      </g>
      {bord("x0", X0, Y0, X0, Y0 + h, X0 - 6, Y0 + h / 2 + 4, "end")}
      {bord("x1", X0 + w, Y0, X0 + w, Y0 + h, X0 + w + 6, Y0 + h / 2 + 4, "start")}
      {bord("y0", X0, Y0 + h, X0 + w, Y0 + h, X0 + w / 2, Y0 + h + 16, "middle")}
      {bord("y1", X0, Y0, X0 + w, Y0, X0 + w / 2, Y0 - 8, "middle")}
      <text x={W / 2} y={H - 8} textAnchor="middle" style={txt}>
        l<tspan baselineShift="sub" fontSize="9">x</tspan> = {fmt(lx, 2)} m (horizontal) × l<tspan baselineShift="sub" fontSize="9">y</tspan> = {fmt(ly, 2)} m (vertical) —
        <tspan fill={BLEU}> {unSens ? "porte dans un seul sens" : "porte dans les deux sens"}</tspan>
      </text>
    </svg>
  );
}

// Coupe dans le sens x sur 1 m : barres du sens x vues en long, barres du sens y vues en section, chapeaux en partie haute
export function CoupeDalle({ h, c, phi, sx, sy, sChapeau }) {
  const W = 460, H = 190, L = 1000;
  const k = Math.min((W - 120) / L, 110 / h);
  const X0 = 30, Y0 = (H - h * k) / 2;
  const X = v => X0 + v * k, Y = v => Y0 + v * k;
  const txt = { fill: "var(--text)", fontSize: 12 };
  const r = Math.max(phi / 2 * k, 2.5);
  const yInfX = h - c - phi / 2, yInfY = h - c - phi - phi / 2;   // barres sens y vues en coupe = points au-dessus
  const nY = sy > 0 ? Math.floor(L / sy) : 0;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <rect x={X(0)} y={Y(0)} width={L * k} height={h * k} fill="#e9ecf1" stroke="var(--muted)" />
      {/* barres sens x (dans le plan de la coupe) */}
      <line x1={X(c)} y1={Y(yInfX)} x2={X(L - c)} y2={Y(yInfX)} stroke={BLEU} strokeWidth={Math.max(phi * k, 2)} />
      {/* barres sens y : sections circulaires */}
      {[...Array(nY)].map((_, i) => <circle key={i} cx={X(sy / 2 + i * sy)} cy={Y(yInfY)} r={r} fill="var(--text)" />)}
      {sChapeau > 0 && <line x1={X(c)} y1={Y(c + phi / 2)} x2={X(L * 0.3)} y2={Y(c + phi / 2)} stroke={ROUGE} strokeWidth={Math.max(phi * k, 2)} />}
      <line x1={X(L) + 10} y1={Y(0)} x2={X(L) + 10} y2={Y(h)} stroke="var(--muted)" />
      <text x={X(L) + 14} y={Y(h / 2) + 4} style={txt}>h = {fmt(h, 0)} mm</text>
      <text x={X(0)} y={Y(h) + 18} style={{ ...txt, fill: BLEU }}>Lit inférieur sens x : HA{phi} e = {sx} mm</text>
      <text x={X(0)} y={Y(h) + 34} style={txt}>Répartition / sens y : HA{phi} e = {sy} mm</text>
      {sChapeau > 0 && <text x={X(0)} y={Y(0) - 8} style={{ ...txt, fill: ROUGE }}>Chapeaux sur appui : HA{phi} e = {sChapeau} mm</text>}
    </svg>
  );
}
