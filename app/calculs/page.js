// Page des calculs (rendu serveur) : injecte le CSS de la page et délègue l'affichage au composant client Calculs.
import fs from "node:fs";
import path from "node:path";
import Calculs from "./Calculs.js";

export const metadata = {
  title: "Charpente métallique — Votre guide génie civil",
};

const css = fs.readFileSync(path.join(process.cwd(), "app", "calculs", "calculs.css"), "utf8");

export default function CalculsPage() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <Calculs />
    </>
  );
}
