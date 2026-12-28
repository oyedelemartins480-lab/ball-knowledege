import type { MetadataRoute } from "next";
import { site } from "@/lib/config";
export default function manifest(): MetadataRoute.Manifest {
  return { name: site.name, short_name: "Ball Know", description: "Prove you know ball. Free football quiz, no betting.", start_url: "/home", display: "standalone", orientation: "portrait", background_color: "#0B5A3C", theme_color: "#0B5A3C",
    icons: [{ src: "/icons/192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/512.png", sizes: "512x512", type: "image/png" }, { src: "/icons/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
