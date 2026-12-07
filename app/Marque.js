// Marque du site : pictogramme au trait et nom « Votre guide génie civil » (remplace l'ancien logo).
export default function Marque({ href, taille = 40, clair = false }) {
  const contenu = (
    <>
      <svg viewBox="0 0 40 40" width={taille} height={taille} aria-hidden="true" style={{ flex: "none" }}>
        <rect width="40" height="40" rx="9" fill="#0b1f3a" />
        <path d="M8 31h24M11 31V17l9-7 9 7v14M11 17h18M15 17l5 6 5-6M20 23v8" fill="none" stroke="#9cc3f0" strokeWidth="2.2"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="marque-nom">Votre guide <strong>génie civil</strong></span>
    </>
  );
  const style = { display: "inline-flex", alignItems: "center", gap: 10, textDecoration: "none", color: clair ? "#fff" : "inherit" };
  return href ? <a className="marque" href={href} style={style}>{contenu}</a> : <span className="marque" style={style}>{contenu}</span>;
}
