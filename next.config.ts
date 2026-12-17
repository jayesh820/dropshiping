import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: { "/*": ["./prisma/supabase-ca.crt"] },
  // Allow phones/tablets on local network to access dev resources (JS bundles, HMR)
  allowedDevOrigins: [
    "192.168.0.109",    // Your current LAN IP
    "192.168.1.*",      // Common home network range
    "192.168.0.*",      // Common home network range
    "10.0.0.*",         // Another common range
  ],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cf.cjdropshipping.com", pathname: "/**" },
      { protocol: "https", hostname: "cbu01.alicdn.com", pathname: "/**" },
      {
        // Google OAuth user avatars
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
      {
        // Cloudinary product images
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
