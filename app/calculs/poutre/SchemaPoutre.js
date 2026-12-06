// Schéma des charges appliquées (valeurs caractéristiques) et des appuis d'extrémité (cliquables).
import { fmt } from "../../../lib/format.js";
import { APPUIS } from "../../../lib/ec3/poutre.js";
import { SymboleAppui, suivant } from "../commun/Appuis.js";

const ORDRE = Object.keys(APPUIS);

const W = 640, H = 245, X0 = 60, X1 = 580, YB = 130, N = 24;
const BLEU = "#1f5fa8", ROUGE = "#b42318";

export default function SchemaPoutre({ L, gk, qk, charges, appuis, onAppui }) {
  const tris = charges.filter(c => c.type === "t").map(c => c.valeur);
  const ponctuelles = charges.filter(c => c.type === "p");
  const qAt = s => gk + qk + tris.reduce((acc, w) => acc + w * s / L, 0);
  const qMax = Math.max(qAt(L), gk + qk, 1e-9);
  const X = s => X0 + (X1 - X0) * s / L;
  const hauteur = q => 14 + 46 * q / qMax;
  const pas = [...Array(N + 1)].map((_, i) => L * i / N);
  const haut = pas.map(s => `${X(s).toFixed(1)},${(YB - 6 - hauteur(qAt(s))).toFixed(1)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="pt-fleche-bleue" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={BLEU} /></marker>
        <marker id="pt-fleche-rouge" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={ROUGE} /></marker>
      </defs>
      <text x={W / 2} y="18" textAnchor="middle" style={{ fill: "var(--text)", fontSize: 13, fontWeight: 600 }}>
        Charges appliquées (valeurs caractéristiques)
      </text>
      <text x={W / 2} y="36" textAnchor="middle" style={{ fill: "var(--muted)", fontSize: 11 }}>
        Réparties : g<tspan baselineShift="sub" fontSize="8">k</tspan> = {fmt(gk, 2)} + q<tspan baselineShift="sub" fontSize="8">k</tspan> = {fmt(qk, 2)} kN/m
        {tris.length > 0 && ` ; triangulaires : ${tris.map(w => fmt(w, 2)).join(", ")} kN/m à droite`}
      </text>
      <polyline points={haut} fill="none" stroke={BLEU} strokeWidth="1.5" />
      {pas.map((s, i) => (
        <line key={i} x1={X(s)} y1={YB - 6 - hauteur(qAt(s))} x2={X(s)} y2={YB - 6}
          stroke={BLEU} strokeWidth="1.6" markerEnd="url(#pt-fleche-bleue)" />
      ))}
      {ponctuelles.map(c => (
        <g key={c.id}>
          <line x1={X(c.position)} y1={YB - 80} x2={X(c.position)} y2={YB - 6} stroke={ROUGE} strokeWidth="2.5" markerEnd="url(#pt-fleche-rouge)" />
          <text x={X(c.position) + 6} y={YB - 84} style={{ fill: ROUGE, fontSize: 12 }}>
            {fmt(c.valeur, 1)} kN ({c.nature}) à a = {fmt(c.position, 2)} m
          </text>
        </g>
      ))}
      <line x1={X0} y1={YB} x2={X1} y2={YB} stroke="var(--text)" strokeWidth="6" />
      {["gauche", "droite"].map(cote => (
        <SymboleAppui key={cote} id={`p-schema-appui-${cote}`} type={appuis[cote]} x={cote === "gauche" ? X0 : X1} y={appuis[cote] === "articulation" || appuis[cote] === "appui" ? YB + 3 : YB}
          orient={cote} nom={`Appui ${cote} : ${APPUIS[appuis[cote]].toLowerCase()}`}
          onClick={onAppui && (() => onAppui(cote, suivant(ORDRE, appuis[cote])))} />
      ))}
      <line x1={X0} y1={YB + 40} x2={X1} y2={YB + 40} stroke="var(--muted)" />
      <line x1={X0} y1={YB + 34} x2={X0} y2={YB + 46} stroke="var(--muted)" />
      <line x1={X1} y1={YB + 34} x2={X1} y2={YB + 46} stroke="var(--muted)" />
      <text x={W / 2} y={YB + 58} textAnchor="middle" style={{ fill: "var(--text)", fontSize: 12 }}>L = {fmt(L, 2)} m</text>
      {onAppui && (
        <text x={W / 2} y={H - 6} textAnchor="middle" style={{ fill: "var(--muted)", fontSize: 11 }}>
          Cliquer sur un appui pour changer son type (articulation, appui simple, encastrement, libre)
        </text>
      )}
    </svg>
  );
}
