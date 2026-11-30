import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: process.env.PAGES_BASE || "/",
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    strictPort: true,
    proxy: {
      "/api/analyze": "http://127.0.0.1:8787",
    },
  },
});
