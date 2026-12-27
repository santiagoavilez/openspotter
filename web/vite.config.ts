import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The browser itself enforces ADR 0003: the built page cannot send anything anywhere.
// Build only, because the dev server needs inline scripts and a websocket.
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; " +
  "img-src 'self'; media-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";

// The review page loads its model and its Python from the host that serves it, and nothing else.
// MediaPipe has no switch for the usage metrics it sends to Google: this is what stops them.
const REVIEW_CSP = CSP.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'").replace(
  "connect-src 'none'",
  "connect-src 'self'",
);

const noNetwork: Plugin = {
  name: "openspotter-no-network",
  apply: "build",
  transformIndexHtml: (_html, { path }) => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: path.startsWith("/review/") ? REVIEW_CSP : CSP,
      },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  base: "./", // works from any folder of a static host
  build: {
    assetsInlineLimit: 0, // the policy above has no data: sources
    rolldownOptions: { input: ["index.html", "review/index.html"] },
  },
  optimizeDeps: { exclude: ["pyodide"] },
  server: { fs: { allow: [".."] } }, // the review page bundles the core's Python
  plugins: [react(), tailwindcss(), noNetwork],
});
