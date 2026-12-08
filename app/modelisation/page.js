// Page Modélisation 3D (rendu serveur) : injecte le CSS commun des calculs et délègue l'affichage au composant client.
import fs from "node:fs";
import path from "node:path";
import Modelisation from "./Modelisation.js";

export const metadata = { title: "Modélisation 3D — Votre guide génie civil" };

const css = fs.readFileSync(path.join(process.cwd(), "app", "calculs", "calculs.css"), "utf8");

export default function Page() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <Modelisation />
    </>
  );
}
