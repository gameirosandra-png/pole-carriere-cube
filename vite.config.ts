import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Deux pages : l'outil (index.html) et la page de réponse, légère et à part (reponse.html, servie sous /reponse/<jeton>).
export default defineConfig({
  plugins: [react()],
  build: { rollupOptions: { input: ["index.html", "reponse.html"] } },
});
