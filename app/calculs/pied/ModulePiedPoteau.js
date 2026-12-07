"use client";

// Module Pied de poteau articulé. Calculs dans lib/ec3/piedPoteau.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D, geo } from "../../vue3d-donnees.js";
import { calculerPiedPoteau, TIGES, CLASSES_TIGES } from "../../../lib/ec3/piedPoteau.js";
import { PROFILS } from "../../../lib/ec3/profils.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ, NUANCES } from "../commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

const LISTE = PROFILS.filter(p => p.t !== "UPN").map(p => [p.n, p.n]);

function Plan({ r }) {
  const W = 300, H = 300, k = Math.min((W - 40) / r.bp, (H - 40) / r.lp), X = x => W / 2 + x * k, Y = y => H / 2 - y * k, p = r.p, c = r.c;
  const ext = [[-p.b / 2 - c, p.b / 2 + c, p.h / 2 - p.tf - c, p.h / 2 + c], [-p.b / 2 - c, p.b / 2 + c, -p.h / 2 - c, -p.h / 2 + p.tf + c],
    [-p.tw / 2 - c, p.tw / 2 + c, -p.h / 2, p.h / 2]];
  const tiges = [];
  for (const sx of [-1, 1]) for (const dy of r.nT === 4 ? [-r.pT / 2, r.pT / 2] : [0]) tiges.push([sx * r.s / 2, dy]);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 320 }} role="img" aria-label="Platine, aire efficace et tiges d'ancrage">
      <defs><clipPath id="ppclip"><rect x={X(-r.bp / 2)} y={Y(r.lp / 2)} width={r.bp * k} height={r.lp * k} /></clipPath></defs>
      <rect x={X(-r.bp / 2)} y={Y(r.lp / 2)} width={r.bp * k} height={r.lp * k} fill="#eee" stroke="#555" />
      <g clipPath="url(#ppclip)">{ext.map(([a, b, cc, dd], i) => <rect key={i} x={X(a)} y={Y(dd)} width={(b - a) * k} height={(dd - cc) * k} fill="rgba(31,111,235,0.25)" />)}</g>
      <rect x={X(-p.b / 2)} y={Y(p.h / 2)} width={p.b * k} height={p.tf * k} fill="#555" />
      <rect x={X(-p.b / 2)} y={Y(-p.h / 2 + p.tf)} width={p.b * k} height={p.tf * k} fill="#555" />
      <rect x={X(-p.tw / 2)} y={Y(p.h / 2 - p.tf)} width={p.tw * k} height={(p.h - 2 * p.tf) * k} fill="#555" />
      {tiges.map(([x, y], i) => <circle key={i} cx={X(x)} cy={Y(y)} r={r.d0 * k / 2} fill="#fff" stroke="#d1242f" strokeWidth="1.5" />)}
      <text x={W / 2} y={H - 4} fontSize="10" textAnchor="middle">Aire efficace (bleu) : {fmt(r.Aeff / 100, 0)} cm² ; c = {fmt(r.c, 1)} mm</text>
    </svg>
  );
}

export default function ModulePiedPoteau() {
  const [profil, setProfil] = useState("IPE 400"), [fy, setFy] = useState("235");
  const [Nc, setNc] = useState("300"), [Nt, setNt] = useState("40"), [V, setV] = useState("45"), [NcV, setNcV] = useState("0");
  const [bp, setBp] = useState("260"), [lp, setLp] = useState("480"), [tp, setTp] = useState("20"), [fck, setFck] = useState("25"), [kj, setKj] = useState("1");
  const [hef, setHef] = useState("400"), [cB, setCB] = useState("250");
  const [nT, setNT] = useState("2"), [dT, setDT] = useState("24"), [cl, setCl] = useState("4.6"), [s, setS] = useState("120"), [pT, setPT] = useState("150"), [aw, setAw] = useState("5");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerPiedPoteau({ profil, fy: +fy, NcEd: +Nc, NtEd: +Nt, VEd: +V, NcV: +NcV, bp: +bp, lp: +lp, tp: +tp, fck: +fck, kj: +kj,
    nTiges: +nT, dT: +dT, classeT: cl, s: +s, pT: +pT, aw: +aw, hef: +hef || 0, cBord: +cB || Infinity }), [profil, fy, Nc, Nt, V, NcV, bp, lp, tp, fck, kj, nT, dT, cl, s, pT, aw, hef, cB]);

  useVue3D("pied", { profil: geo(PROFILS.find(p => p.n === profil)), bp, lp, tp, nT, dT, s, pT });
  return (
    <section id="pied" className="panel active">
      <div className="card">
        <h2>1. Poteau et efforts en pied (ELU)</h2>
        <div className="grid">
          <Choix id="pp-profil" label="Profilé du poteau" valeur={profil} onChange={setProfil} options={LISTE} />
          <Choix id="pp-fy" label="Nuance (profilé et platine)" valeur={fy} onChange={setFy} options={NUANCES} />
          <Champ id="pp-nc" label={<>Compression maximale N<sub>c,Ed</sub> (kN)</>} valeur={Nc} onChange={setNc} min="0" step="10" />
          <Champ id="pp-nt" label={<>Soulèvement N<sub>t,Ed</sub> (kN, 0 si aucun)</>} valeur={Nt} onChange={setNt} min="0" step="5" aide="Combinaison 1,0G + 1,5W (onglet Portique)." />
          <Champ id="pp-v" label={<>Effort tranchant V<sub>Ed</sub> (kN)</>} valeur={V} onChange={setV} min="0" step="5" />
          <Champ id="pp-ncv" label="Compression concomitante au tranchant (kN)" valeur={NcV} onChange={setNcV} min="0" step="10" aide="Pour le frottement ; 0 par prudence." />
        </div>
        <h2>2. Platine, béton et tiges</h2>
        <div className="grid">
          <Champ id="pp-bp" label={<>Largeur b<sub>p</sub> (mm, parallèle aux semelles)</>} valeur={bp} onChange={setBp} min="50" step="10" />
          <Champ id="pp-lp" label={<>Longueur l<sub>p</sub> (mm, parallèle à l'âme)</>} valeur={lp} onChange={setLp} min="50" step="10" />
          <Champ id="pp-tp" label={<>Épaisseur t<sub>p</sub> (mm)</>} valeur={tp} onChange={setTp} min="5" step="1" />
          <Champ id="pp-fck" label={<>Béton du massif f<sub>ck</sub> (MPa)</>} valeur={fck} onChange={setFck} min="12" step="5" />
          <Champ id="pp-kj" label={<>Coefficient de concentration k<sub>j</sub></>} valeur={kj} onChange={setKj} min="1" max="3" step="0.1" aide="√(Ac1/Ac0) ≤ 3 selon le massif ; 1 par prudence." />
          <Choix id="pp-nT" label="Tiges d'ancrage" valeur={nT} onChange={setNT} options={[["2", "2 tiges (une de chaque côté de l'âme)"], ["4", "4 tiges (deux de chaque côté)"]]} />
          <Choix id="pp-dT" label="Diamètre" valeur={dT} onChange={setDT} options={Object.keys(TIGES).map(v => [v, `M${v}`])} />
          <Choix id="pp-cl" label="Classe des tiges" valeur={cl} onChange={setCl} options={Object.keys(CLASSES_TIGES).map(v => [v, v])} />
          <Champ id="pp-s" label="Entraxe s des deux files de tiges (mm)" valeur={s} onChange={setS} min="40" step="10" />
          {nT === "4" && <Champ id="pp-pT" label="Entraxe p dans une file (mm)" valeur={pT} onChange={setPT} min="40" step="10" />}
          <Champ id="pp-aw" label="Gorge des soudures a (mm)" valeur={aw} onChange={setAw} min="3" step="1" />
          <Champ id="pp-hef" label={<>Profondeur d'ancrage effective h<sub>ef</sub> (mm, 0 = non vérifiée)</>} valeur={hef} onChange={setHef} min="0" step="25" aide="Tiges à tête (plaque ou écrou d'ancrage) : distance du dessus du béton à la face d'appui de la tête." />
          <Champ id="pp-cb" label="Distance des tiges au bord du massif c (mm)" valeur={cB} onChange={setCB} min="50" step="10" aide="Plus petite distance axe de tige – bord libre du massif." />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="pp-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <Plan r={r} />
          <TableVerifs id="pp-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="pp-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            Compression : f<sub>cd</sub> = {fmt(r.fcd, 2)} MPa ; f<sub>jd</sub> = β<sub>j</sub>·k<sub>j</sub>·f<sub>cd</sub> = (2/3) × {fmt(r.kj, 2)} × {fmt(r.fcd, 2)} = {fmt(r.fjd, 2)} MPa ;
            c = t<sub>p</sub>·√(f<sub>y</sub>/(3f<sub>jd</sub>γ<sub>M0</sub>)) = {fmt(r.c, 1)} mm ; A<sub>eff</sub> = {fmt(r.Aeff, 0)} mm² → N<sub>c,Rd</sub> = {fmt(r.NcRd, 0)} kN<br />
            Soulèvement (par côté de l'âme, {r.nc} tige(s)) : m = s/2 − t<sub>w</sub>/2 − 0,8a√2 = {fmt(r.m, 1)} mm ; l<sub>eff</sub> = {fmt(r.leff, 0)} mm ;
            M<sub>pl,Rd</sub> = {fmt(r.Mpl / 1e6, 2)} kN·m ; F<sub>T,1-2</sub> = 2M<sub>pl</sub>/m = {fmt(r.FT12, 1)} kN ; tiges F<sub>T,3</sub> = {fmt(r.FT3, 1)} kN (F<sub>t,Rd</sub> = {fmt(r.FtRd, 1)} kN par tige) ;
            âme tendue {fmt(r.Fwt, 1)} kN → N<sub>t,Rd</sub> = {fmt(r.NtRd, 1)} kN<br />
            Tranchant : α<sub>bc</sub> = 0,44 − 0,0003·f<sub>yb</sub> = {fmt(r.abc, 3)} ; F<sub>vb,Rd</sub> = {fmt(r.FvbRd, 1)} kN par tige ; frottement {fmt(r.FfRd, 1)} kN → V<sub>Rd</sub> = {fmt(r.VRd, 1)} kN<br />
            {r.cone && <>Cône de béton (EN 1992-4) : N⁰<sub>Rk,c</sub> = 8,9·√f<sub>ck</sub>·h<sub>ef</sub><sup>1,5</sup> = {fmt(r.cone.N0, 1)} kN ;
            A<sub>c,N</sub>/A⁰<sub>c,N</sub> = {fmt(r.cone.Ac / r.cone.A0, 3)} ; ψ<sub>s,N</sub> = {fmt(r.cone.psiS, 3)} ; ψ<sub>re,N</sub> = {fmt(r.cone.psiRe, 3)}{" "}
            → N<sub>Rk,c</sub> = {fmt(r.cone.NRk, 1)} kN ; N<sub>Rd,c</sub> = N<sub>Rk,c</sub>/1,5 = {fmt(r.cone.NRd, 1)} kN<br /></>}
            Soudures : f<sub>vw,d</sub> = f<sub>u</sub>/(√3·β<sub>w</sub>·γ<sub>M2</sub>) = {fmt(r.fvw, 0)} MPa ; cordons {fmt(r.Lw, 0)} mm (âme {fmt(r.Lame, 0)} mm) → τ = {fmt(r.tauW, 1)} MPa
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> pied articulé (moment nul) ; calage de qualité courante (β<sub>j</sub> = 2/3, épaisseur ≤ 0,2 fois la
        plus petite dimension de la platine) ; tiges sur l'axe perpendiculaire à l'âme ; pas d'effet de levier (platine sur béton) ;
        cône de béton (EN 1992-4) vérifié pour des tiges à tête en béton fissuré, sans effet favorable de la compression ;
        arrachement des tiges à crosse, fendage, éclatement latéral, bêche de cisaillement, trous surdimensionnés et
        ferraillage du massif non vérifiés.
      </div>
    </section>
  );
}
