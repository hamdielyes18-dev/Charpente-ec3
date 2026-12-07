// Page Béton armé (rendu serveur) : injecte le CSS commun des calculs et délègue l'affichage au composant client.
import fs from "node:fs";
import path from "node:path";
import Beton from "./Beton.js";

export const metadata = {
  title: "Béton armé — Votre guide génie civil",
};

const css = fs.readFileSync(path.join(process.cwd(), "app", "calculs", "calculs.css"), "utf8");

export default function BetonPage() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <Beton />
    </>
  );
}
