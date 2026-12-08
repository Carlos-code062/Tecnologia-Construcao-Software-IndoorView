import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Em desenvolvimento, as chamadas a /api são repassadas para a API (npm start na pasta api).
    proxy: { "/api": "http://localhost:3000" }
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/testes/preparacao.js"],
    include: ["src/**/*.test.{js,jsx}"]
  }
});
