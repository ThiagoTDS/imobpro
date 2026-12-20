import type { MetadataRoute } from "next";

/** Buscadores indexam a landing e as vitrines; áreas privadas ficam fora. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/c/"],
      disallow: ["/painel", "/portal", "/convite", "/entrar", "/cadastro", "/recuperar-senha", "/redefinir-senha", "/auth"],
    },
  };
}
