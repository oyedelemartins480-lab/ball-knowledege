import type { MetadataRoute } from "next";
import { site } from "@/lib/config";
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/how-it-works", "/about", "/help", "/rules", "/terms", "/privacy", "/ambassadors", "/creators", "/waitlist"].map((p) => ({ url: site.url + p })); }
