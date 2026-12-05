/** @type {import('next').NextConfig} */
const nextConfig = {
  // Désactivé : le script de calcul manipule le DOM directement. En mode strict,
  // React exécute deux fois les effets en développement et doublerait les écouteurs.
  reactStrictMode: false,
};

export default nextConfig;
