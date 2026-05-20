import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// Static-only build. No backend. Output goes to ./dist for S3/CloudFront.
export default defineConfig({
  // Use relative asset URLs so the bundle works under any deployment prefix
  // (S3 static hosting, CloudFront sub-paths, the platform's signed proxy).
  base: "./",
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    target: "es2020",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          pdfjs: ["pdfjs-dist"],
          react: ["react", "react-dom"],
        },
      },
    },
  },
  worker: { format: "es" },
  test: { environment: "node" },
});
