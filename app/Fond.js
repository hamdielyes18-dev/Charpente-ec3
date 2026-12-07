// Fond animé commun (accueil et rubriques) : papier de plan bleu nuit dont la grille défile, grue à tour qui pivote,
// treillis qui se dessine. Purement décoratif (aria-hidden), derrière tout le contenu.
// Désactivé automatiquement quand le système demande moins d'animations (prefers-reduced-motion) : le décor reste, fixe.

const CSS = `
html, body { background:#0a1826; }
.fond-anime { position:fixed; inset:0; z-index:0; pointer-events:none; overflow:hidden;
  background-color:#0a1826;
  background-image:linear-gradient(rgba(92,200,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(92,200,255,.07) 1px, transparent 1px),
    linear-gradient(rgba(92,200,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(92,200,255,.035) 1px, transparent 1px);
  background-size:80px 80px, 80px 80px, 16px 16px, 16px 16px;
  animation:fond-grille 9s linear infinite; }
@keyframes fond-grille { to { background-position:80px 80px, 80px 80px, 16px 16px, 16px 16px; } }
.fond-anime svg { position:absolute; max-width:none; }
.fond-anime .grue { right:-60px; bottom:-30px; width:min(560px, 70vw); height:auto; opacity:.17; }
.fond-anime .fleche-grue { transform-origin:190px 40px; animation:fond-grue 11s ease-in-out infinite; }
@keyframes fond-grue { 0%,100% { transform:rotate(-4deg); } 50% { transform:rotate(6deg); } }
.fond-anime .cable-grue { transform-origin:360px 56px; animation:fond-cable 11s ease-in-out infinite; }
.fond-anime .charge-grue { animation:fond-levage 11s ease-in-out infinite; }
@keyframes fond-cable { 0%,100% { transform:scaleY(1); } 50% { transform:scaleY(.6); } }
@keyframes fond-levage { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-60px); } }
.fond-anime .treillis { left:-40px; top:62%; width:min(900px, 90vw); height:auto; opacity:.12; }
.fond-anime .treillis path { stroke-dasharray:2400; animation:fond-trace 16s ease-in-out infinite; }
@keyframes fond-trace { 0% { stroke-dashoffset:2400; } 45%,75% { stroke-dashoffset:0; } 100% { stroke-dashoffset:-2400; } }
.fond-anime .halo { position:absolute; width:60vw; height:60vw; left:-20vw; top:-30vw; border-radius:50%;
  background:radial-gradient(circle, rgba(92,200,255,.13), rgba(92,200,255,0) 65%); }
@media (prefers-reduced-motion: reduce) {
  .fond-anime, .fond-anime * { animation:none !important; }
  .fond-anime .treillis path { stroke-dasharray:none; }
}
@media print { .fond-anime { display:none; } html, body { background:#fff; } }`;

export default function Fond() {
  return (
    <div className="fond-anime" aria-hidden="true">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="halo" />
      <svg className="treillis" viewBox="0 0 900 120" fill="none" stroke="#5cc8ff" strokeWidth="2">
        <path d="M0 10h900M0 110h900M0 110L50 10L100 110L150 10L200 110L250 10L300 110L350 10L400 110L450 10L500 110L550 10L600 110L650 10L700 110L750 10L800 110L850 10L900 110M50 10v100M150 10v100M250 10v100M350 10v100M450 10v100M550 10v100M650 10v100M750 10v100M850 10v100" />
      </svg>
      <svg className="grue" viewBox="0 0 420 380">
        <g fill="none" stroke="#5cc8ff" strokeWidth="2">
          <path d="M200 380V40M180 380V40M180 40h20M180 80l20 20M200 100l-20 20M180 120l20 20M200 140l-20 20M180 160l20 20M200 180l-20 20M180 200l20 20M200 220l-20 20M180 240l20 20M200 260l-20 20M180 280l20 20M200 300l-20 20M180 320l20 20M200 340l-20 20" />
        </g>
        <g className="fleche-grue">
          <path d="M20 40h400M20 56h400M40 40l20 16M80 56l20-16M120 40l20 16M160 56l20-16M220 40l20 16M260 56l20-16M300 40l20 16M340 56l20-16M190 40L190 4L20 40M190 4L420 40"
            fill="none" stroke="#5cc8ff" strokeWidth="2" />
          <path className="cable-grue" d="M360 56v150" stroke="#ffb547" strokeWidth="2" />
          <g className="charge-grue">
            <rect x="336" y="206" width="48" height="26" fill="none" stroke="#ffb547" strokeWidth="2" />
          </g>
        </g>
      </svg>
    </div>
  );
}
