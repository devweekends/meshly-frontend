import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The build lands in the control plane's embedded folder, so `go build`
// ships the dashboard. `npm run dev` proxies the API to a local control plane.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { outDir: "../internal/cp/ui", emptyOutDir: true },
  // "/download/" with its slash: /download itself is the download page.
  server: { proxy: { "/api": "http://127.0.0.1:9080", "/download/": "http://127.0.0.1:9080", "/install.sh": "http://127.0.0.1:9080" } },
});
