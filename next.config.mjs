/** @type {import('next').NextConfig} */
const nextConfig = {
  // sharp is a native library: keep it out of the webpack bundle
  experimental: { serverComponentsExternalPackages: ["sharp"] },
};
export default nextConfig;
