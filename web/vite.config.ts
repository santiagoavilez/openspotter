import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The browser itself enforces ADR 0003: the built page cannot send anything anywhere.
// Build only, because the dev server needs inline scripts and a websocket.
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; " +
  "img-src 'self'; media-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";

const noNetwork: Plugin = {
  name: "openspotter-no-network",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: CSP },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  base: "./", // works from any folder of a static host
  build: { assetsInlineLimit: 0 }, // the policy above has no data: sources
  plugins: [react(), tailwindcss(), noNetwork],
});
