import type { Config } from "@netlify/functions";
import { handleAnalysis } from "../../api/analyze";

export default (request: Request) =>
  handleAnalysis(request, {
    key: Netlify.env.get("GEMINI_API_KEY"),
    model: Netlify.env.get("GEMINI_MODEL"),
    origin: Netlify.env.get("ALLOWED_ORIGIN") || "https://matafox.github.io",
  });

export const config: Config = {
  path: "/api/analyze",
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["ip", "domain"],
    windowSize: 60,
    windowLimit: 8,
  },
};
