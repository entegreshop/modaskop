/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "cdn.myikas.com" },
      { protocol: "https", hostname: "cizgibutik.com" },
      { protocol: "https", hostname: "api.cizgibutik.com" },
    ],
  },
};

export default nextConfig;
