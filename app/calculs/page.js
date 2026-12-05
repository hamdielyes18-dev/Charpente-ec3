// Page des calculs : balisage et CSS d'origine lus depuis les fichiers extraits du HTML,
// puis le script d'origine est lancé côté client par Ec3Init.
import fs from "node:fs";
import path from "node:path";
import Ec3Init from "./Ec3Init";

export const metadata = {
  title: "Calculs charpente métallique — EC3",
};

const dir = path.join(process.cwd(), "app", "calculs");
const css = fs.readFileSync(path.join(dir, "calculs.css"), "utf8");
const markup = fs.readFileSync(path.join(dir, "markup.html"), "utf8");

export default function CalculsPage() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: markup }} />
      <Ec3Init />
    </>
  );
}
