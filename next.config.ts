import type { NextConfig } from "next";
const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg", "web-push"],
  outputFileTracingIncludes: { "/card/*/*": ["./assets/*.woff"], "/mail/*/*": ["./assets/*.woff"] },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "same-origin" }, // keeps email link tokens out of other sites' logs
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] },
    { source: "/fonts/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] }]; // emails load these
  },
};
export default config;
