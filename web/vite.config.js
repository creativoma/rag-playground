import { defineConfig } from "vite";

// Proxies /api to the local backend (src/server.js) so the browser never
// needs to know the backend's port, and we avoid dealing with CORS.
export default defineConfig({
  server: {
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
});
