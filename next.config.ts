import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // O log de Server Functions no `next dev` imprime os argumentos, incluindo senhas dos formulários de auth.
  logging: { serverFunctions: false },
  // next/image só otimiza fotos do bucket público de imóveis do projeto Supabase (Spec 08).
  images: {
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/property-photos/**`)]
      : [],
  },
  // Cabeçalhos de segurança em todas as rotas (a vitrine abre a superfície pública, Fase 4).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Nenhuma página do app pode ser embutida em iframe de outro site (clickjacking).
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
