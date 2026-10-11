/** @type {import('next').NextConfig} */
const nextConfig = {
  // Files in /public are re-checked with the server on every visit by default,
  // which makes the developer page's photos pop in late. Let browsers keep them.
  async headers() {
    return [
      {
        source: "/:file(developer-cover.jpg|developer.jpg)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }]
      }
    ];
  }
};
export default nextConfig;
