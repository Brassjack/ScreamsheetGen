import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Ports differ from screamsheet (5173/8787) so both tools can run at once.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: { "/api": "http://127.0.0.1:8788" },
  },
});
