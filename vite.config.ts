import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";

export default defineConfig({
  base: process.env.PAGES_BASE || "/",
  plugins: [
    react(),
    viteStaticCopy({
      targets: [
        {
          src: "node_modules/tesseract.js/dist/worker.min.js",
          dest: "ocr",
          rename: { stripBase: true },
        },
        {
          src: "node_modules/tesseract.js-core/tesseract-core*-lstm.wasm.js",
          dest: "ocr",
          rename: { stripBase: true },
        },
        {
          src: "node_modules/@tesseract.js-data/{pol,eng}/4.0.0_best_int/*.traineddata.gz",
          dest: "ocr",
          rename: { stripBase: true },
        },
        {
          src: "node_modules/tesseract.js/LICENSE.md",
          dest: "ocr",
          rename: { stripBase: true, name: "LICENSE-TESSERACT-JS.md" },
        },
        {
          src: "node_modules/tesseract.js-core/LICENSE",
          dest: "ocr",
          rename: { stripBase: true, name: "LICENSE-TESSERACT-CORE" },
        },
        {
          src: "node_modules/pdfjs-dist/wasm/*",
          dest: "pdf-wasm",
          rename: { stripBase: true },
        },
      ],
    }),
  ],
  server: {
    host: "0.0.0.0",
    strictPort: true,
    proxy: {
      "/api/analyze": "http://127.0.0.1:8787",
    },
  },
});
