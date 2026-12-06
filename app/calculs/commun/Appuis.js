// Symboles d'appui pour les schémas mécaniques (SVG), cliquables pour changer le type d'appui.
// Le symbole est dessiné dans un repère local où l'appui est « sous » le point (axe +y), puis tourné selon
// l'orientation : extrémités de poutre (gauche, droite), pied (bas) ou tête (haut) de poteau.

const COUL = "var(--muted)";

function Hachures({ y, de = -18, a = 18 }) {
  const traits = [];
  for (let x = de; x <= a; x += 6) traits.push(<line key={x} x1={x} y1={y} x2={x - 6} y2={y + 6} stroke={COUL} strokeWidth="1.2" />);
  return <>{traits}</>;
}

function Forme({ type }) {
  switch (type) {
    case "articulation":
      return (
        <>
          <polygon points="0,0 -12,18 12,18" fill={COUL} />
          <line x1="-20" y1="18" x2="20" y2="18" stroke={COUL} strokeWidth="2" />
          <Hachures y={18} />
        </>
      );
    case "appui":
      return (
        <>
          <polygon points="0,0 -12,14 12,14" fill={COUL} />
          <circle cx="-6" cy="18" r="3.2" fill="none" stroke={COUL} strokeWidth="1.6" />
          <circle cx="6" cy="18" r="3.2" fill="none" stroke={COUL} strokeWidth="1.6" />
          <line x1="-20" y1="22" x2="20" y2="22" stroke={COUL} strokeWidth="2" />
          <Hachures y={22} />
        </>
      );
    case "encastrement":
      return (
        <>
          <line x1="-22" y1="0" x2="22" y2="0" stroke={COUL} strokeWidth="3.5" />
          <Hachures y={1} de={-16} a={22} />
        </>
      );
    case "guidee":   // rotation bloquée, translation libre perpendiculaire à l'axe
      return (
        <>
          <line x1="-16" y1="0" x2="16" y2="0" stroke={COUL} strokeWidth="3.5" />
          <circle cx="-9" cy="5" r="3.2" fill="none" stroke={COUL} strokeWidth="1.6" />
          <circle cx="9" cy="5" r="3.2" fill="none" stroke={COUL} strokeWidth="1.6" />
          <line x1="-22" y1="10" x2="22" y2="10" stroke={COUL} strokeWidth="2" />
          <Hachures y={10} de={-16} a={22} />
        </>
      );
    default:          // extrémité libre
      return <circle cx="0" cy="0" r="9" fill="none" stroke={COUL} strokeWidth="1.4" strokeDasharray="3 3" />;
  }
}

// Angle de rotation (degrés) du symbole selon l'orientation. Pour une poutre, les appuis ponctuels restent
// sous la poutre ; l'encastrement (mur) se place au bout, perpendiculaire à l'axe.
function angle(type, orient) {
  if (orient === "haut") return 180;
  if (orient === "lateral") return -90;     // maintien latéral à droite de l'élément
  if (orient === "bas") return 0;
  if (type === "articulation" || type === "appui") return 0;
  return orient === "gauche" ? 90 : -90;
}

export function SymboleAppui({ type, x, y, orient, nom, onClick, id }) {
  const actif = typeof onClick === "function";
  const touche = e => { if (actif && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onClick(); } };
  return (
    <g id={id} transform={`translate(${x},${y})`} className={actif ? "appui-cliquable" : undefined}
      role={actif ? "button" : undefined} tabIndex={actif ? 0 : undefined}
      aria-label={actif ? `${nom} — cliquer pour changer` : nom}
      onClick={actif ? onClick : undefined} onKeyDown={touche} style={actif ? { cursor: "pointer" } : undefined}>
      <title>{actif ? `${nom} (cliquer pour changer)` : nom}</title>
      <rect x="-26" y="-26" width="52" height="52" rx="8" className="appui-zone" fill="transparent" />
      <g transform={`rotate(${angle(type, orient)})`}><Forme type={type} /></g>
    </g>
  );
}

// Type suivant dans la liste (clic sur le symbole).
export const suivant = (liste, actuel) => liste[(liste.indexOf(actuel) + 1) % liste.length];

// Liste déroulante d'un type d'appui (alternative accessible au clic sur le schéma).
export function ChoixAppui({ id, label, valeur, onChange, options }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={valeur} onChange={e => onChange(e.target.value)}>
        {Object.entries(options).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
      </select>
    </div>
  );
}
