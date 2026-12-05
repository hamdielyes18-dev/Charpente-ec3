// Page des calculs (rendu serveur) : lit le CSS et le balisage d'origine des modules non encore migrés,
// puis délègue l'affichage au composant client Calculs.
import fs from "node:fs";
import path from "node:path";
import Calculs from "./Calculs.js";

export const metadata = {
  title: "Calculs charpente métallique — EC3",
};

const dir = path.join(process.cwd(), "app", "calculs");
const css = fs.readFileSync(path.join(dir, "calculs.css"), "utf8");
const MODULES_ORIGINE = ["poteau", "charges", "assemblage", "pluvial", "silo"];
const fragments = Object.fromEntries(MODULES_ORIGINE.map(id =>
  [id, fs.readFileSync(path.join(dir, "legacy", `${id}.html`), "utf8")]));

export default function CalculsPage() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <Calculs fragments={fragments} />
    </>
  );
}
