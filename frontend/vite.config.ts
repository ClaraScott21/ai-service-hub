import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "../shared"),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": "http://localhost:3001",
      "/preview": "http://localhost:3001",
    },
  },
  build: {
    // wagmi + viem land just over Vite's 500 kB default after minify.
    chunkSizeWarningLimit: 600,
  },
});
