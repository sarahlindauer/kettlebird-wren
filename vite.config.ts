import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Only the public API key goes to the browser. The secret stays in the worker.
  const env = loadEnv(mode, process.cwd(), "STREAM_API_KEY");
  return {
    root: "web",
    plugins: [react()],
    define: {
      "import.meta.env.VITE_STREAM_API_KEY": JSON.stringify(env.STREAM_API_KEY),
    },
    server: {
      port: 5173,
      proxy: { "/api": "http://127.0.0.1:3001" },
    },
  };
});
