/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allows building into a staging dir for zero-downtime deploys (scripts/deploy.sh)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Native/dynamic-require packages that must not be bundled
  serverExternalPackages: ["puppeteer-core", "puppeteer-extra", "puppeteer-extra-plugin-stealth", "bcrypt", "pdf-parse", "sanitize-html"],
};

export default nextConfig;
