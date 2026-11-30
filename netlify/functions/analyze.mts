import type { Config, Context } from "@netlify/functions";
import { handleAnalysis } from "../../api/analyze";
import { createAnalysisRateLimiter } from "../../api/rate-limit";

const rateLimit = createAnalysisRateLimiter();

export default (request: Request, context: Context) =>
  handleAnalysis(request, {
    key: Netlify.env.get("GEMINI_API_KEY"),
    model: Netlify.env.get("GEMINI_MODEL"),
    origin: Netlify.env.get("ALLOWED_ORIGIN") || "https://matafox.github.io",
    rateLimit: () => rateLimit(context.ip),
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
