import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Le proxy évite les problèmes CORS : /api/* -> API_URL (défaut http://localhost:8000).
// Si le port 8000 est pris : API_URL=http://localhost:8001 npm run dev (ou frontend/.env).
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const target = env.API_URL || "http://localhost:8000";
  return {
    plugins: [react()],
    server: {
      port: Number(env.PORT) || 5173,
      proxy: { "/api": { target, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, "") } },
    },
  };
});
