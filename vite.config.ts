import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const pagesBase = process.env.GITHUB_ACTIONS ? "/ff14-raid-hub/" : "./";

export default defineConfig({
  base: pagesBase,
  plugins: [react()],
  appType: "spa",
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    allowedHosts: true,
  },
});
