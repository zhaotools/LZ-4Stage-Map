import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: "pages-site",
  publicDir: "../public",
  base: process.env.GITHUB_ACTIONS ? "/LZ-4Stage-Map/" : "/",
  plugins: [react(), {
    name: "mobile-release",
    apply: "build",
    transformIndexHtml(_, context) {
      if (context.path === "/mobile/index.html") {
        return [{ tag: "meta", attrs: { name: "mobile-release", content: String(Date.now()) } }];
      }
    },
  }],
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  build: {
    outDir: "../dist-pages", emptyOutDir: true,
    rolldownOptions: {
      input: ["pages-site/index.html", "pages-site/mobile/index.html"]
        .map(path => fileURLToPath(new URL(path, import.meta.url))),
    },
  },
});
