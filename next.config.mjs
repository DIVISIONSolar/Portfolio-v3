/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Docker image sets STATIC_EXPORT=1 to get plain files in out/ for nginx.
  output: process.env.STATIC_EXPORT ? "export" : undefined,
};

export default nextConfig;
