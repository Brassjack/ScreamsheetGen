import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Ports differ from screamsheet (5173/8787) and mapmaker (5174/8788) so all the tools can run at once.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: { "/api": "http://127.0.0.1:8789" },
  },
});
