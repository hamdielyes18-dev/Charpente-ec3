// Page Actions sur les structures (rendu serveur) : injecte le CSS commun des calculs et délègue l'affichage au composant client.
import fs from "node:fs";
import path from "node:path";
import Actions from "./Actions.js";

export const metadata = { title: "Actions sur les structures — Votre guide génie civil" };

const css = fs.readFileSync(path.join(process.cwd(), "app", "calculs", "calculs.css"), "utf8");

export default function Page() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <Actions />
    </>
  );
}
