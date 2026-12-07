"use client";

// Module Prémur (mur à coffrage intégré) : calculs dans lib/prefa/premur.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPremur, GAMMA_FRAIS } from "../../../lib/prefa/premur.js";
import { SURFACES } from "../../../lib/prefa/planchers.js";
import { CLASSES_BETON } from "../../../lib/ba/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

const BETONS = CLASSES_BETON.map(b => [String(b.fck), b.nom]);

export default function ModulePremur() {
  const [H, setH] = useState("2.7"), [e, setE] = useState("200"), [p, setP] = useState("55");
  const [a, setA] = useState("0.6"), [s, setS] = useState("200"), [phiD, setPhiD] = useState("7"), [Rraid, setRraid] = useState("");
  const [hFrais, setHFrais] = useState("1"), [AsP, setAsP] = useState("188"), [fckP, setFckP] = useState("30"), [fck, setFck] = useState("25");
  const [N, setN] = useState("150"), [e0, setE0] = useState("0");
  const [enterre, setEnterre] = useState("oui"), [K, setK] = useState("0.5"), [gs, setGs] = useState("20"), [Ht, setHt] = useState("2.5"), [q, setQ] = useState("5");
  const [As, setAs] = useState("385"), [c, setC] = useState("25"), [phi, setPhi] = useState("7"), [surface, setSurface] = useState("rugueuse");
  const refResultats = useRef(null), refDetail = useRef(null);

  const r = useMemo(() => calculerPremur({ H: +H, e: +e, p: +p, a: +a, s: +s, phiD: +phiD, Rraid: +Rraid, hFrais: +hFrais, AsP: +AsP, fckP: +fckP, fck: +fck,
    N: +N, e0: +e0, enterre: enterre === "oui", K: +K, gammaSol: +gs, Hterre: +Ht, q: +q, As: +As, c: +c, phi: +phi, surface }),
  [H, e, p, a, s, phiD, Rraid, hFrais, AsP, fckP, fck, N, e0, enterre, K, gs, Ht, q, As, c, phi, surface]);

  useVue3D("prefa-premur", { H, e, p, a, enterre, Ht });
  const t = r.terre;
  return (
    <section id="prefa-premur" className="panel active">
      <div className="card"><h2>1. Prémur et raidisseurs</h2>
        <div className="grid">
          <Champ id="pm-H" label="Hauteur du mur H (m)" valeur={H} onChange={setH} min="0.5" step="0.1" />
          <Champ id="pm-e" label="Épaisseur totale e (mm)" valeur={e} onChange={setE} min="150" step="10" aide="Prémurs courants : 160 à 400 mm." />
          <Champ id="pm-p" label="Épaisseur d'une paroi p (mm)" valeur={p} onChange={setP} min="40" step="5" aide="Parois de 50 à 70 mm selon les fabricants." />
          <Choix id="pm-fckP" label="Béton des parois" valeur={fckP} onChange={setFckP} options={BETONS} />
          <Choix id="pm-fck" label="Béton coulé en place" valeur={fck} onChange={setFck} options={BETONS} />
          <Champ id="pm-a" label="Entraxe des raidisseurs a (m)" valeur={a} onChange={setA} min="0.2" step="0.05" />
          <Champ id="pm-s" label="Pas des diagonales s (mm)" valeur={s} onChange={setS} min="100" step="10" />
          <Champ id="pm-phiD" label={<>Diamètre des diagonales φ<sub>d</sub> (mm)</>} valeur={phiD} onChange={setPhiD} min="4" step="0.5" />
          <Champ id="pm-Rraid" label="Résistance d'un raidisseur (kN/m), fabricant" valeur={Rraid} onChange={setRraid} min="0" step="1" placeholder="calculée si vide" />
          <Champ id="pm-AsP" label="Aciers horizontaux d'une paroi (mm²/m)" valeur={AsP} onChange={setAsP} min="0" step="10" aide="Treillis soudé de la paroi (ex. ST 25 : 257 mm²/m)." />
        </div>
      </div>

      <div className="card"><h2>2. Coulage (phase provisoire)</h2>
        <div className="grid">
          <Champ id="pm-hf" label="Hauteur de béton frais (m)" valeur={hFrais} onChange={setHFrais} min="0.1" step="0.1"
            aide="Hauteur non encore prise : dépend de la vitesse de remplissage imposée par le fabricant (souvent ≤ 1 m/h). Prendre H si inconnue." />
        </div>
      </div>

      <div className="card"><h2>3. Mur en service (phase définitive)</h2>
        <div className="grid">
          <Champ id="pm-N" label={<>Effort vertical N<sub>Ed</sub> (kN/m, ELU)</>} valeur={N} onChange={setN} min="0" step="10" />
          <Champ id="pm-e0" label={<>Excentricité du premier ordre e<sub>0</sub> (mm)</>} valeur={e0} onChange={setE0} min="0" step="5" />
          <Choix id="pm-enterre" label="Mur enterré (poussée des terres)" valeur={enterre} onChange={setEnterre} options={[["oui", "Oui"], ["non", "Non"]]} />
          {enterre === "oui" && <>
            <Champ id="pm-K" label="Coefficient de poussée K" valeur={K} onChange={setK} min="0.1" step="0.05" aide={<>Mur tenu en tête : poussée au repos K<sub>0</sub> ≈ 1 − sin φ′.</>} />
            <Champ id="pm-gs" label="Poids volumique du sol (kN/m³)" valeur={gs} onChange={setGs} min="10" step="1" />
            <Champ id="pm-Ht" label="Hauteur de terre (m)" valeur={Ht} onChange={setHt} min="0.1" step="0.1" />
            <Champ id="pm-q" label="Surcharge sur le terrain (kN/m²)" valeur={q} onChange={setQ} min="0" step="1" />
            <Champ id="pm-As" label="Aciers verticaux de la paroi tendue (mm²/m)" valeur={As} onChange={setAs} min="50" step="10" />
            <Champ id="pm-c" label="Enrobage côté intérieur c (mm)" valeur={c} onChange={setC} min="10" step="5" />
            <Champ id="pm-phi" label="Diamètre des aciers φ (mm)" valeur={phi} onChange={setPhi} min="5" step="1" />
            <Choix id="pm-surf" label="Face intérieure des parois" valeur={surface} onChange={setSurface} options={Object.entries(SURFACES).map(([k, x]) => [k, x.nom])} />
          </>}
        </div>
      </div>

      <div className="card" ref={refResultats}><h2>4. Résultats</h2>
        <div id="pm-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && <>
          <p>Noyau coulé en place : {fmt(r.noyau, 0)} mm. Poussée du béton frais : {fmt(r.pk, 1)} kN/m² (× {fmt(GAMMA_FRAIS, 2)} = {fmt(r.pd, 1)} kN/m²) ;
            effort par raidisseur {fmt(r.Fraid, 1)} kN par mètre de hauteur.</p>
          <TableVerifs id="pm-res" verifs={r.verifs} />
        </>}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>

      <div className="card"><h2>Détail des calculs</h2>
        <div id="pm-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Béton frais : p = 25·h<sub>f</sub> = 25·{fmt(r.hf, 2)} = {fmt(r.pk, 1)} kN/m² ; F = 1,5·p·a = {fmt(r.Fraid, 2)} kN/m<br />
            Diagonales : sin θ = {fmt(r.sinT, 3)} ; R = 2·(π·φ<sub>d</sub>²/4)·f<sub>yd</sub>·sin θ / s = {fmt(r.Rdiag, 1)} kN/m{r.Rraid !== r.Rdiag && <> (valeur du fabricant retenue : {fmt(r.Rraid, 1)} kN/m)</>}<br />
            Paroi : M = p<sub>d</sub>·a²/10 = {fmt(r.Mparoi, 2)} kN·m/m{r.mrP && <> ; M<sub>Rd</sub> = {fmt(r.mrP.MRd / 1e6, 2)} kN·m/m (d = p/2)</>}<br />
            Compression : l<sub>0</sub> = H ; e<sub>i</sub> = l<sub>0</sub>/400 = {fmt(r.ei, 1)} mm ; e<sub>tot</sub> = {fmt(r.etot, 1)} mm ;
            Φ = 1,14·(1 − 2e<sub>tot</sub>/e) − 0,02·l<sub>0</sub>/e = {fmt(r.Phi, 3)} ; N<sub>Rd</sub> = e·f<sub>cd,pl</sub>·Φ = {fmt(r.NRd, 0)} kN/m (f<sub>cd,pl</sub> = 0,8·f<sub>ck</sub>/1,5 = {fmt(r.fcdPl, 2)} MPa)<br />
            {t && <>Terres : q<sub>sol</sub> = 1,35·K·γ = {fmt(t.qt, 2)} kN/m³ ; q<sub>surcharge</sub> = 1,5·K·q = {fmt(t.qs, 2)} kN/m² ; réactions : pied {fmt(t.R0, 1)} kN/m, tête {fmt(t.R1, 1)} kN/m ;
              M<sub>max</sub> = {fmt(t.Mmax, 2)} kN·m/m ; d = {fmt(t.dd, 1)} mm ; V<sub>Rd,c</sub> = {fmt(t.VRdc, 1)} kN/m (k = {fmt(t.k, 3)}, ρ = {fmt(t.rho * 100, 3)} %)<br />
              Interface : v<sub>Edi</sub> = {fmt(t.vEdi, 3)} MPa ; v<sub>Rdi</sub> = c·f<sub>ctd</sub> + ρ<sub>i</sub>·f<sub>yd</sub>·μ = {fmt(t.vRdi, 3)} MPa (ρ<sub>i</sub> = {fmt(t.rhoI * 100, 4)} %)</>}
          </div>
        )}</div>
      </div>

      <div className="note"><strong>À vérifier :</strong> pression hydrostatique du béton frais sur la hauteur non prise, pondérée par 1,5 (prudent) ; résistance des
        raidisseurs calculée sur l'acier des diagonales seul (ancrage, soudures et poinçonnement des parois non vérifiés : la valeur de l'Avis Technique
        du fabricant prévaut) ; paroi continue entre raidisseurs (M = p·a²/10) ; compression par la méthode simplifiée du béton non armé (§12.6.5.2,
        armatures négligées, mur tenu en tête et en pied) ; mur enterré articulé en tête et en pied, poussée K·γ·z ; joints entre prémurs, about
        et liaisons avec les planchers selon l'Avis Technique et le NF DTU 23.1.</div>
    </section>
  );
}
