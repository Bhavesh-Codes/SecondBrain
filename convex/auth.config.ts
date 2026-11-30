import type { AuthConfig } from "convex/server";

export default {
  providers: [
    {
      // Convex provides this environment variable in every deployment.
      domain: process.env.CONVEX_SITE_URL ?? "",
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
