import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "card-michaellee-app",
    compatibilityDate: "2026-12-30",
    domains: ["card.michaellee.app"],
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "single-page-application",
    },
    // Privacy-first school app default: zero server request logging or tracing
    observability: {
      enabled: false,
      traces: { enabled: false },
    },
  },
});
