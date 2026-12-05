// Construit la version « page unique » de l'application dans artifact/dist/ (publiée sur claude.ai).
// Usage : npm run artifact
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ici = path.dirname(fileURLToPath(import.meta.url));
const racine = path.join(ici, "..");
const dist = path.join(ici, "dist");
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, "assets"), { recursive: true });

const r = await build({
  entryPoints: [path.join(ici, "entree.js")],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  loader: { ".js": "jsx", ".css": "text", ".html": "text" },
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "error",
});
// Chemins absolus de l'application Next.js (/assets/…) → chemins relatifs à la page publiée
const js = r.outputFiles[0].text.replaceAll("/assets/", "assets/");
fs.writeFileSync(path.join(dist, "app.js"), js);

for (const f of ["structure.webp", "logo-atm-bandeau.webp"])
  fs.copyFileSync(path.join(racine, "public", "assets", f), path.join(dist, "assets", f));

fs.writeFileSync(path.join(dist, "index.html"), `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Calculs charpente métallique</title>
</head>
<body>
<div id="app"></div>
<script src="app.js"></script>
</body>
</html>
`);
console.log(`artifact/dist : app.js ${(js.length / 1024).toFixed(0)} Ko`);
