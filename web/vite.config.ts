import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "..", "");
  const targetUrl = env.DOC_AGENT_BASE_URL;
  console.log("[Vite Proxy Target]:", targetUrl);

  return {
    plugins: [tailwindcss(), reactRouter()],
    build: {
      sourcemap: false,
    },
    resolve: {
      tsconfigPaths: true,
    },
    server: {
      proxy: {
        "/api": {
          target: targetUrl,
          changeOrigin: true,
        },
        "/a2a/jsonrpc": {
          target: targetUrl,
          changeOrigin: true,
        },
      },
    },
  };
});
