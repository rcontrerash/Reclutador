/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdf-parse y mammoth son librerías Node; no las empaquetamos para el bundle del servidor.
  serverExternalPackages: ["pdf-parse", "mammoth", "unpdf"],
  experimental: {
    serverActions: {
      // Permite subir CV de hasta ~15 MB vía Server Actions / formData.
      bodySizeLimit: "15mb",
    },
  },
};

export default nextConfig;
