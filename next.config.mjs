// Report-only CSP: surfaces violations in the browser console / reports
// without breaking anything. Inline scripts are needed by the theme
// bootstrap; unpkg + OSM cover the Leaflet map on signup. Tighten to an
// enforced Content-Security-Policy once report-only runs clean.
const CSP_REPORT_ONLY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://unpkg.com",
  "style-src 'self' 'unsafe-inline' https://unpkg.com",
  "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://unpkg.com",
  "connect-src 'self' https://nominatim.openstreetmap.org",
  "font-src 'self' data:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [{ key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY }],
      },
    ];
  },
};

export default nextConfig;
