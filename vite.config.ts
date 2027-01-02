import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { llms, pageFile, pageHTML, publicPages, sitemap } from "./src/seo";

// The build lands in dist/. For now the control plane embeds a copy of it
// (meshly-control-plane's internal/cp/ui), so `go build` there ships the
// dashboard. `npm run dev` proxies the API to a local control plane.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // What search engines get (src/seo.ts). Vite has index.html ready last.
    {
      name: "search-pages",
      enforce: "post",
      generateBundle(_, bundle) {
        const index = bundle["index.html"];
        if (index?.type !== "asset") throw new Error("no index.html to make the public pages from");
        const emit = (fileName: string, source: string) => this.emitFile({ type: "asset", fileName, source });
        for (const p of publicPages) emit(pageFile(p.path), pageHTML(String(index.source), p));
        emit("sitemap.xml", sitemap());
        emit("llms.txt", llms());
      },
    },
  ],
  build: { outDir: "dist", emptyOutDir: true },
  // "/download/" with its slash: /download itself is the download page.
  server: { proxy: { "/api": "http://127.0.0.1:9080", "/download/": "http://127.0.0.1:9080", "/install.sh": "http://127.0.0.1:9080" } },
});
