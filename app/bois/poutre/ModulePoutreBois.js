"use client";

// Module Poutre, solive ou panne en bois (EN 1995-1-1). Calculs dans lib/bois/poutre.js.
import { useMemo, useRef, useState } from "react";
import { useVue3D } from "../../vue3d-donnees.js";
import { calculerPoutreBois } from "../../../lib/bois/poutre.js";
import { NOMS_CLASSES, ACTIONS_Q, DUREES } from "../../../lib/bois/materiaux.js";
import { fmt } from "../../../lib/format.js";
import { Verdict, BoutonCopier, Champ } from "../../calculs/commun/Resultats.js";
import { Choix, TableVerifs } from "../../beton/commun/Outils.js";

export const SERVICES = [["1", "1 — intérieur chauffé (H ≤ 65 %)"], ["2", "2 — abrité, non chauffé (H ≤ 85 %)"], ["3", "3 — extérieur, exposé"]];
export const TYPES_Q = Object.entries(ACTIONS_Q).map(([k, a]) => [k, a.nom]);

export default function ModulePoutreBois() {
  const [classe, setClasse] = useState("C24"), [b, setB] = useState("75"), [h, setH] = useState("200"), [L, setL] = useState("4");
  const [alpha, setAlpha] = useState("0"), [G, setG] = useState("0.5"), [Q, setQ] = useState("1"), [typeQ, setTypeQ] = useState("A");
  const [sc, setSc] = useState("1"), [Ld, setLd] = useState(""), [dessus, setDessus] = useState("oui"), [lAppui, setLAppui] = useState("75");
  const [limInst, setLimInst] = useState("300"), [limFin, setLimFin] = useState("250");
  const [hef, setHef] = useState(""), [xEnt, setXEnt] = useState("50"), [plancher, setPlancher] = useState("non");
  const refResultats = useRef(null), refDetail = useRef(null);
  const r = useMemo(() => calculerPoutreBois({ classe, b: +b, h: +h, L: +L, alpha: +alpha, G: +G, Q: +Q, typeQ, sc: +sc, Ld: +Ld || +L,
    chargeDessus: dessus === "oui", lAppui: +lAppui, limInst: +limInst, limFin: +limFin,
    hef: hef === "" ? null : +hef, xEnt: +xEnt, plancher: plancher === "oui" }),
  [classe, b, h, L, alpha, G, Q, typeQ, sc, Ld, dessus, lAppui, limInst, limFin, hef, xEnt, plancher]);
  const e = r.erreur ? null : r.elu[1];

  useVue3D("bois-poutre", { classe, b, h, L, alpha });
  return (
    <section id="bois-poutre" className="panel active">
      <div className="card">
        <h2>1. Section, matériau, portée</h2>
        <div className="grid">
          <Choix id="bp-classe" label="Classe de résistance" valeur={classe} onChange={setClasse} options={NOMS_CLASSES} />
          <Champ id="bp-b" label="Largeur b (mm)" valeur={b} onChange={setB} min="20" step="5" />
          <Champ id="bp-h" label="Hauteur h (mm)" valeur={h} onChange={setH} min="20" step="5" />
          <Champ id="bp-L" label="Portée L entre appuis (m)" valeur={L} onChange={setL} min="0.5" step="0.1" />
          <Champ id="bp-alpha" label="Pente du versant α (°) — 0 pour une solive" valeur={alpha} onChange={setAlpha} min="0" max="80" step="1"
            aide="Panne posée perpendiculairement au versant : flexion déviée (composantes q·cos α et q·sin α)." />
          <Choix id="bp-sc" label="Classe de service" valeur={sc} onChange={setSc} options={SERVICES} />
        </div>
        <h2>2. Charges (kN/m le long de la poutre, verticales)</h2>
        <div className="grid">
          <Champ id="bp-G" label="Permanentes G, hors poids propre (kN/m)" valeur={G} onChange={setG} min="0" step="0.05" aide="Poids propre ajouté automatiquement (ρ moyen)." />
          <Champ id="bp-Q" label="Variable Q (kN/m)" valeur={Q} onChange={setQ} min="0" step="0.05" aide="Charge par m² × entraxe des solives ou des pannes." />
          <Choix id="bp-typeQ" label="Nature de Q" valeur={typeQ} onChange={setTypeQ} options={TYPES_Q} />
          <Champ id="bp-Ld" label="Distance entre maintiens latéraux de la face comprimée (m)" valeur={Ld} onChange={setLd} min="0.2" step="0.1"
            placeholder={`= L (${L} m)`} aide="Vide : pas de maintien intermédiaire." />
          <Choix id="bp-dessus" label="Point d'application de la charge" valeur={dessus} onChange={setDessus}
            options={[["oui", "Sur la face comprimée (lef + 2h)"], ["non", "Au centre de gravité"]]} />
          <Champ id="bp-lap" label="Longueur d'appui (mm)" valeur={lAppui} onChange={setLAppui} min="20" step="5" />
          <Choix id="bp-li" label="Limite de flèche instantanée (Q)" valeur={limInst} onChange={setLimInst} options={[300, 350, 400, 500].map(v => [String(v), `L/${v}`])} />
          <Choix id="bp-lf" label="Limite de flèche finale nette" valeur={limFin} onChange={setLimFin} options={[200, 250, 300, 350].map(v => [String(v), `L/${v}`])} />
        </div>
        <h2>3. Entaille sur appui et vibrations</h2>
        <div className="grid">
          <Champ id="bp-hef" label={<>Hauteur réduite à l'appui entaillé h<sub>ef</sub> (mm)</>} valeur={hef} onChange={setHef} min="10" step="5"
            placeholder="vide : pas d'entaille" aide="Entaille en partie basse, du côté de l'appui (EN 1995-1-1 figure 6.11 a)." />
          <Champ id="bp-xent" label="Distance de la réaction à l'angle de l'entaille x (mm)" valeur={xEnt} onChange={setXEnt} min="0" step="5" />
          <Choix id="bp-vib" label="Solive de plancher : vérifier les vibrations" valeur={plancher} onChange={setPlancher}
            options={[["non", "Non"], ["oui", "Oui (§7.3, f1 ≥ 8 Hz)"]]} />
        </div>
      </div>
      <div className="card" ref={refResultats}><h2>Résultats</h2>
        <div id="bp-verdict"><Verdict erreur={r.erreur} ok={r.ok} tauxMax={r.tauxMax} /></div>
        {!r.erreur && (<>
          <p>Section {r.b} × {r.h} mm {r.m.type === "lc" ? "lamellé-collé" : "bois massif"} {classe} ; poids propre {fmt(r.pp, 3)} kN/m ;
            Q ({ACTIONS_Q[typeQ].nom}) : durée {DUREES[r.act.duree].toLowerCase()}, k<sub>mod</sub> = {fmt(e.km, 2)} ;
            γ<sub>M</sub> = {fmt(r.gM, 2)}</p>
          <TableVerifs id="bp-res" verifs={r.verifs} />
        </>)}
        <div className="actions"><BoutonCopier refResultats={refResultats} refDetail={refDetail} desactive={!!r.erreur} /></div>
      </div>
      <div className="card"><h2>Détail des calculs</h2>
        <div id="bp-detail" ref={refDetail}>{!r.erreur && (
          <div className="formula">
            A = {fmt(r.A / 100, 1)} cm² ; W<sub>y</sub> = {fmt(r.Wy / 1e3, 1)} cm³ ; W<sub>z</sub> = {fmt(r.Wz / 1e3, 1)} cm³ ; I<sub>y</sub> = {fmt(r.Iy / 1e4, 0)} cm⁴ ;
            k<sub>h,y</sub> = {fmt(r.khy, 3)} ; k<sub>h,z</sub> = {fmt(r.khz, 3)}<br />
            {r.elu.map(x => (
              <span key={x.nom}>{x.nom} : q = {fmt(x.q, 3)} kN/m (k<sub>mod</sub> = {fmt(x.km, 2)}) → M<sub>y</sub> = {fmt(x.My, 2)} kN·m
                {x.Mz > 0 && <> ; M<sub>z</sub> = {fmt(x.Mz, 2)} kN·m</>} ; σ<sub>m,y</sub> = {fmt(x.smy, 2)} MPa ≤ f<sub>m,y,d</sub> = {fmt(x.fmyd, 2)} MPa
                {x.Mz > 0 && <> ; σ<sub>m,z</sub> = {fmt(x.smz, 2)} MPa (f<sub>m,z,d</sub> = {fmt(x.fmzd, 2)})</>} ;
                τ = 1,5V/(k<sub>cr</sub>·b·h) = {fmt(x.tau, 2)} MPa ≤ f<sub>v,d</sub> = {fmt(x.fvd, 2)} MPa<br /></span>
            ))}
            Déversement : l<sub>ef</sub> = {fmt(r.lef, 0)} mm ; σ<sub>m,crit</sub> = 0,78·b²·E<sub>0,05</sub>/(h·l<sub>ef</sub>) = {fmt(r.dev.smcrit, 1)} MPa ;
            λ<sub>rel,m</sub> = {fmt(r.dev.lamRelM, 3)} → k<sub>crit</sub> = {fmt(r.dev.kcrit, 3)}<br />
            Appui : l<sub>ef</sub> = l + 30 mm = {fmt(r.lef90, 0)} mm ; k<sub>c,90</sub> = 1<br />
            Flèches (flexion + cisaillement, E<sub>0,mean</sub> = {r.m.E0mean} MPa, G<sub>mean</sub> = {r.m.Gmean} MPa) : u<sub>inst,G</sub> = {fmt(r.uG, 1)} mm ;
            u<sub>inst,Q</sub> = {fmt(r.uQ, 1)} mm ; k<sub>def</sub> = {fmt(r.kd, 2)} ; ψ<sub>2</sub> = {fmt(r.act.psi2, 1)} →
            u<sub>fin</sub> = u<sub>G</sub>(1 + k<sub>def</sub>) + u<sub>Q</sub>(1 + ψ<sub>2</sub>k<sub>def</sub>) = {fmt(r.wnetfin, 1)} mm
            {r.ent && <><br />Entaille : α = h<sub>ef</sub>/h = {fmt(r.ent.a, 3)} ; k<sub>n</sub> = {fmt(r.ent.kn, 1)} ;
              k<sub>v</sub> = min(1 ; k<sub>n</sub>/(√h·(√(α(1 − α)) + 0,8·(x/h)·√(1/α − α²)))) = <strong>{fmt(r.ent.kv, 3)}</strong> ;
              τ<sub>d</sub> = 1,5V/(k<sub>cr</sub>·b·h<sub>ef</sub>) ≤ k<sub>v</sub>·f<sub>v,d</sub></>}
            {r.vib && <><br />Vibrations : (EI) = {fmt(r.vib.EI / 1e3, 0)} kN·m² ; m = (G + poids propre)/g = {fmt(r.vib.masse, 1)} kg/m ;
              f<sub>1</sub> = π/(2L²)·√(EI/m) = <strong>{fmt(r.vib.f1, 2)} Hz</strong> (≥ 8 Hz)</>}
          </div>
        )}</div>
      </div>
      <div className="note">
        <strong>À vérifier :</strong> poutre isostatique sous charges uniformes ; classes de durée des actions selon l'annexe nationale française
        (exploitation : moyen terme, neige jusqu'à 1000 m et entretien : court terme) ; caractéristiques de l'EN 338:2016 et de l'EN 14080 ;
        déversement en flexion déviée cumulé linéairement (σ<sub>m,y</sub>/(k<sub>crit</sub>f<sub>m,y,d</sub>) + k<sub>m</sub>σ<sub>m,z</sub>/f<sub>m,z,d</sub>,
        non écrit dans l'EC5 : plus sévère que la forme au carré de l'éq. (6.35), puisque x ≤ 1 entraîne x² ≤ x) ;
        k<sub>c,90</sub> = 1 (prudent) ; limites de flèche du tableau 7.2 à adapter à l'ouvrage (AN : selon le type d'élément) ;
        entaille : pente i = 0 (entaille droite) ; vibrations : seule la fréquence propre est contrôlée, les critères de flèche sous 1 kN et
        de vitesse impulsionnelle (§7.3.3(2) à (5), valeurs a et b selon l'annexe nationale) ne sont pas traités ;
        assemblages et résistance au feu (EN 1995-1-2) non traités.
      </div>
    </section>
  );
}
