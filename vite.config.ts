import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The build lands in dist/. For now the control plane embeds a copy of it
// (meshly-control-plane's internal/cp/ui), so `go build` there ships the
// dashboard. `npm run dev` proxies the API to a local control plane.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: "dist", emptyOutDir: true },
  // "/download/" with its slash: /download itself is the download page.
  server: { proxy: { "/api": "http://127.0.0.1:9080", "/download/": "http://127.0.0.1:9080", "/install.sh": "http://127.0.0.1:9080" } },
});
