import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({ base: "./", plugins: [react()], build: { target: "es2021", chunkSizeWarningLimit: 900 }, test: { environment: "node", include: ["tests/**/*.test.ts"] } } as any);
