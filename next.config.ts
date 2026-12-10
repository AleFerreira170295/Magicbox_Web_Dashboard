import type { NextConfig } from "next";

// Portal de la empresa para socios (repo Magicbox-ops, carpeta portal/, en AWS Lambda).
// Se sirve en admin.magicbox.education/gestion: Next reenvía esas rutas a la Function URL.
// El portal tiene su propio inicio de sesión (cuenta de MagicBox + lista de invitados);
// esta dirección no es secreta.
const PORTAL_URL = "https://6xjzq2xfrlfqkrctajlrgryaka0gwaik.lambda-url.us-east-1.on.aws";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.4", "127.0.0.1", "localhost"],
  output: "standalone",
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/gestion", destination: `${PORTAL_URL}/gestion` },
        { source: "/gestion/:path*", destination: `${PORTAL_URL}/gestion/:path*` },
      ],
    };
  },
};

export default nextConfig;
