import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Racha da Viagem",
    short_name: "Racha",
    description: "Divida os gastos da viagem e acerte tudo no Pix.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#F4EEE3",
    theme_color: "#0F5B4C",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
