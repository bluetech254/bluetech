/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  compress: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    unoptimized: true, // required for static export
  },
  // Allow the Next.js dev server to be reached on localhost:3000 (and 3001)
  // without cross-origin warnings. Only active in `next dev`, ignored in builds.
  allowedDevOrigins: ["localhost:3000", "localhost:3001"],
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};
module.exports = nextConfig;
