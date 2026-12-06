// Schéma mécanique de la poutre de roulement : travées égales, appuis intermédiaires simples, appuis d'extrémité
// cliquables (articulation ou encastrement dans le plan vertical), paire de galets d'entraxe a.
import { fmt } from "../../../lib/format.js";
import { SymboleAppui } from "../commun/Appuis.js";

const W = 640, H = 200, X0 = 50, X1 = 590, YB = 110, ROUGE = "#b42318";
const NOMS = { articulation: "articulation", encastrement: "encastrement" };

export default function SchemaRoulement({ N, L, a, appuis, onAppui }) {
  const Lt = N * L;
  const X = x => X0 + (X1 - X0) * x / Lt;
  const g1 = Math.max(0, L / 2 - a / 2), g2 = g1 + a;            // galets placés dans la première travée
  const extremite = cote => {
    const type = appuis[cote];
    return (
      <SymboleAppui key={cote} id={`pr-schema-appui-${cote}`} type={type} x={cote === "gauche" ? X0 : X1}
        y={type === "encastrement" ? YB : YB + 3} orient={cote} nom={`Extrémité ${cote} : ${NOMS[type]}`}
        onClick={onAppui && (() => onAppui(cote, type === "articulation" ? "encastrement" : "articulation"))} />
    );
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="pr-fleche" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill={ROUGE} /></marker>
      </defs>
      <text x={W / 2} y="18" textAnchor="middle" style={{ fill: "var(--text)", fontSize: 13, fontWeight: 600 }}>
        Poutre de roulement : {N} travée{N > 1 ? "s" : ""} de {fmt(L, 2)} m (plan vertical)
      </text>
      {[g1, g2].map((x, i) => (
        <line key={i} x1={X(x)} y1={YB - 62} x2={X(x)} y2={YB - 6} stroke={ROUGE} strokeWidth="2.5" markerEnd="url(#pr-fleche)" />
      ))}
      <text x={(X(g1) + X(g2)) / 2} y={YB - 68} textAnchor="middle" style={{ fill: ROUGE, fontSize: 12 }}>
        Q<tspan baselineShift="sub" fontSize="8">r</tspan> (convoi mobile, entraxe a = {fmt(a, 2)} m)
      </text>
      <line x1={X0} y1={YB} x2={X1} y2={YB} stroke="var(--text)" strokeWidth="6" />
      {Array.from({ length: N - 1 }, (_, i) => (
        <SymboleAppui key={i} type="appui" x={X((i + 1) * L)} y={YB + 3} orient="bas" nom={`Appui intermédiaire ${i + 2}`} />
      ))}
      {extremite("gauche")}
      {extremite("droite")}
      {Array.from({ length: N + 1 }, (_, i) => (
        <text key={i} x={X(i * L)} y={YB + 50} textAnchor="middle" style={{ fill: "var(--muted)", fontSize: 11 }}>{i + 1}</text>
      ))}
      {onAppui && (
        <text x={W / 2} y={H - 10} textAnchor="middle" style={{ fill: "var(--muted)", fontSize: 11 }}>
          Cliquer sur un appui d'extrémité pour basculer entre articulation et encastrement
        </text>
      )}
    </svg>
  );
}
