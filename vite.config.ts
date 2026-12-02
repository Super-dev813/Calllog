import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { calllogDevApi } from "./src/server/devPlugin";

export default defineConfig({
  plugins: [react(), calllogDevApi()],
  server: { port: 6200, strictPort: true },
  test: { environment: "node", setupFiles: ["./vitest.setup.ts"] },
});
